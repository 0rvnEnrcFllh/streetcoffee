import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  buildVariantSummary,
  canTransitionOrderStatus,
  filterProducts,
  maskPhone,
  ORDER_STATUS_USER_LABELS,
  validateCheckoutStep1,
  validateCheckoutStep2,
} from './src/shared/pricing';
import { INITIAL_PRODUCTS } from './src/shared/seed';
import type {
  CartItem,
  Order,
  OrderItemSnapshot,
  OrderMethod,
  OrderStatus,
  OutletSettings,
  PaymentMethod,
  Product,
  Topping,
} from './src/shared/types';
import {
  getCatalog,
  getProductById,
  getProducts,
  getSettings,
  getToppings,
  releaseStock,
  reserveStock,
  saveProduct,
  saveSettings,
  saveTopping,
} from './src/server/store';
import {
  claimExpired,
  claimPaid,
  claimPendingTerminal,
  deleteOrder,
  findExpiredPending,
  getOrderById,
  getOrderByIdempotencyKey,
  getOrderByMidtransOrderId,
  getOrderByToken,
  insertOrder,
  listOrders,
  logPaymentEvent,
  nextOrderSeq,
  saveOrder,
} from './src/server/orders';
import { createQrisCharge, expireTransaction, getTransactionStatus, isMidtransConfigured, verifySignature } from './src/server/midtrans';

const IS_VERCEL = Boolean(process.env.VERCEL);
const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORDS = new Set([process.env.ADMIN_PASSWORD || 'streetcoffee2026']);
const ADMIN_TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET || 'streetcoffee-admin-hmac-2026';
const ADMIN_TOKENS = new Set<string>();

function createAdminToken(): string {
  const payload = `${Date.now()}.${crypto.randomBytes(8).toString('hex')}`;
  const sig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('hex');
  const token = `${payload}.${sig}`;
  ADMIN_TOKENS.add(token);
  return token;
}

function isValidAdminToken(token: string): boolean {
  if (!token) return false;
  if (ADMIN_TOKENS.has(token)) return true;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [tsStr, nonce, sig] = parts;
  const ts = Number(tsStr);
  if (!Number.isFinite(ts) || Date.now() - ts > 24 * 60 * 60 * 1000) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(`${tsStr}.${nonce}`)
    .digest('hex');
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

// SSE subscribers keyed by order token
const sseClients = new Map<string, Set<Response>>();

function sanitizePublicOrder(order: Order): Omit<Order, 'customerPhone' | 'customerName'> & {
  customerInitials: string;
} {
  const { customerPhone: _phone, customerName, ...rest } = order;
  const initials = customerName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() || ''}${'•'.repeat(Math.max(1, part.length - 1))}`)
    .join(' ');
  return {
    ...rest,
    customerInitials: initials || 'Guest',
  };
}

function broadcastOrderUpdate(order: Order) {
  const clients = sseClients.get(order.token);
  if (!clients || clients.size === 0) return;
  const payload = JSON.stringify(sanitizePublicOrder(order));
  for (const res of clients) {
    res.write(`event: status\ndata: ${payload}\n\n`);
  }
}

function stockItems(order: Pick<Order, 'items'>) {
  return order.items.map((item) => ({ productId: item.productId, qty: item.qty }));
}

async function expirePendingOrdersIfNeeded(): Promise<void> {
  const candidates = await findExpiredPending(new Date().toISOString());
  for (const found of candidates) {
    const now = new Date().toISOString();

    // Reconcile with Midtrans before expiring
    let shouldExpire = true;
    let shouldMarkPaid = false;
    if (found.midtransOrderId && isMidtransConfigured()) {
      try {
        const status = await getTransactionStatus(found.midtransOrderId);
        if (status.transaction_status === 'settlement' || status.transaction_status === 'capture') {
          shouldExpire = false;
          shouldMarkPaid = true;
        }
      } catch (err) {
        console.warn(`Rekonsiliasi Midtrans gagal untuk ${found.midtransOrderId}, lanjut expire lokal`, err);
      }
    }

    if (shouldMarkPaid) {
      const paid: Order = {
        ...found,
        paymentStatus: 'PAID',
        paymentRawStatus: 'settlement',
        status: 'RECEIVED',
        estimatedMinutes: 10,
        updatedAt: now,
        history: [
          ...found.history,
          {
            status: 'RECEIVED',
            label: ORDER_STATUS_USER_LABELS.RECEIVED,
            timestamp: now,
            note: 'Pembayaran QRIS terverifikasi (rekonsiliasi otomatis).',
          },
        ],
      };
      if (await claimPaid(paid)) {
        broadcastOrderUpdate(paid);
      }
      continue;
    }

    if (shouldExpire) {
      const expired: Order = {
        ...found,
        status: 'EXPIRED',
        updatedAt: now,
        history: [
          ...found.history,
          {
            status: 'EXPIRED',
            label: ORDER_STATUS_USER_LABELS.EXPIRED,
            timestamp: now,
            note: 'Batas waktu pembayaran telah habis.',
          },
        ],
      };
      if (!(await claimExpired(expired))) continue;
      await releaseStock(stockItems(expired));
      broadcastOrderUpdate(expired);
    }
  }
}

function validateAndPriceCartItems(
  clientItems: CartItem[],
  products: Product[],
  toppings: Topping[],
  settings: OutletSettings
): {
  ok: boolean;
  warnings: string[];
  snapshots: OrderItemSnapshot[];
  subtotalMenu: number;
  subtotalAddon: number;
  serviceFee: number;
  taxRate: number;
  tax: number;
  total: number;
  requestedQtyByProduct: Map<string, number>;
} {
  const warnings: string[] = [];
  const snapshots: OrderItemSnapshot[] = [];
  const requestedQtyByProduct = new Map<string, number>();

  for (const rawItem of clientItems) {
    const prod = products.find((p) => p.id === rawItem.productId);
    if (!prod) {
      warnings.push(`Menu "${rawItem.name}" tidak ditemukan lagi.`);
      continue;
    }

    const qty = Math.max(1, Math.min(20, Math.floor(Number(rawItem.qty) || 1)));
    const prevQty = requestedQtyByProduct.get(prod.id) || 0;
    requestedQtyByProduct.set(prod.id, prevQty + qty);

    if (prod.isSoldOut || prod.stock < prevQty + qty) {
      warnings.push(`Yah, ${prod.name} baru aja habis atau stok tidak cukup.`);
    }

    // Validate selected size & spice against authoritative server options
    let sizeDelta = 0;
    let sizeLabel = rawItem.variant.sizeLabel;
    if (prod.sizes && prod.sizes.length > 0) {
      const sizeOpt =
        prod.sizes.find((s) => s.id === rawItem.variant.sizeId) ||
        prod.sizes.find((s) => s.isDefault) ||
        prod.sizes[0];
      if (sizeOpt.isSoldOut) {
        warnings.push(`Ukuran ${sizeOpt.label} untuk ${prod.name} sedang habis.`);
      }
      sizeDelta = sizeOpt.priceDelta;
      sizeLabel = sizeOpt.label;
    }

    let spiceDelta = 0;
    let spiceLabel = rawItem.variant.spiceLabel;
    if (prod.spiceLevels && prod.spiceLevels.length > 0) {
      const spiceOpt =
        prod.spiceLevels.find((s) => s.id === rawItem.variant.spiceId) ||
        prod.spiceLevels.find((s) => s.isDefault) ||
        prod.spiceLevels[0];
      if (spiceOpt.isSoldOut) {
        warnings.push(`Level pedas ${spiceOpt.label} untuk ${prod.name} sedang habis.`);
      }
      spiceDelta = spiceOpt.priceDelta;
      spiceLabel = spiceOpt.label;
    }

    // Validate toppings against authoritative topping list
    let toppingTotal = 0;
    const toppingLabels: string[] = [];
    const toppingIds = Array.isArray(rawItem.variant.toppingIds)
      ? rawItem.variant.toppingIds.slice(0, 3)
      : [];

    for (const tId of toppingIds) {
      const topping = toppings.find((t) => t.id === tId);
      if (!topping) {
        warnings.push(`Topping tidak ditemukan.`);
        continue;
      }
      if (topping.isSoldOut) {
        warnings.push(`Topping ${topping.name} baru aja habis.`);
        continue;
      }
      toppingTotal += topping.price;
      toppingLabels.push(topping.name);
    }

    const expectedClientUnit =
      rawItem.basePrice +
      (rawItem.variant.sizeDelta || 0) +
      (rawItem.variant.spiceDelta || 0) +
      (rawItem.variant.toppingTotal || 0);
    const unitBase = prod.basePrice + sizeDelta + spiceDelta;
    const unitAddon = toppingTotal;
    const serverUnit = unitBase + unitAddon;

    if (expectedClientUnit !== serverUnit) {
      warnings.push(
        `Harga ${prod.name} berubah jadi Rp${serverUnit.toLocaleString('id-ID')}. Cek total baru sebelum lanjut.`
      );
    }

    const summary = buildVariantSummary(prod.category, {
      ...rawItem.variant,
      sizeLabel,
      spiceLabel,
      toppingLabels,
    });

    snapshots.push({
      productId: prod.id,
      name: prod.name,
      category: prod.category,
      image: prod.image,
      qty,
      unitBase,
      unitAddon,
      lineTotal: serverUnit * qty,
      variantSummary: summary,
      note: String(rawItem.note || '').slice(0, 100).trim(),
    });
  }

  let subtotalMenu = 0;
  let subtotalAddon = 0;
  for (const s of snapshots) {
    subtotalMenu += s.unitBase * s.qty;
    subtotalAddon += s.unitAddon * s.qty;
  }

  const serviceFee = snapshots.length > 0 ? settings.serviceFee : 0;
  const taxRate = settings.taxRate;
  const tax = Math.round((subtotalMenu + subtotalAddon + serviceFee) * taxRate);
  const total = subtotalMenu + subtotalAddon + serviceFee + tax;

  return {
    ok: warnings.length === 0 && snapshots.length > 0,
    warnings,
    snapshots,
    subtotalMenu,
    subtotalAddon,
    serviceFee,
    taxRate,
    tax,
    total,
    requestedQtyByProduct,
  };
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!isValidAdminToken(token)) {
    res.status(401).json({ error: 'Silakan login sebagai staff/owner terlebih dahulu.' });
    return;
  }
  next();
}

type AsyncHandler = (req: Request, res: Response) => Promise<unknown>;

function route(fn: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch((err) => {
      console.error(err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Terjadi kesalahan server.' });
      } else {
        next(err);
      }
    });
  };
}

function stockUnavailableId(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  const marker = 'STOCK_UNAVAILABLE:';
  const index = message.indexOf(marker);
  if (index === -1) return '';
  return message.slice(index + marker.length).split(/["'\n]/)[0].trim();
}

export function createApiApp() {
  const app = express();
  app.use(express.json());

  app.get(
    '/api/bootstrap',
    route(async (_req, res) => {
      await expirePendingOrdersIfNeeded();
      res.json(await getCatalog());
    })
  );

  app.get(
    '/api/products',
    route(async (req, res) => {
      const category = String(req.query.category || 'Semua');
      const tagsParam = String(req.query.tags || '').trim();
      const tags = tagsParam ? tagsParam.split(',').filter(Boolean) : [];
      const budgetRaw = req.query.budget ? Number(req.query.budget) : null;
      const budget = budgetRaw && !Number.isNaN(budgetRaw) ? budgetRaw : null;
      const query = String(req.query.q || '');

      const [products, toppings] = await Promise.all([getProducts(), getToppings()]);
      const filtered = filterProducts(products, { category, tags, budget, query });
      res.json({ products: filtered, toppings });
    })
  );

  app.get(
    '/api/products/:slug',
    route(async (req, res) => {
      const [products, toppings] = await Promise.all([getProducts(), getToppings()]);
      const product = products.find((p) => p.slug === req.params.slug);
      if (!product) {
        res.status(404).json({ error: 'Menu tidak ditemukan.' });
        return;
      }
      res.json({ product, toppings });
    })
  );

  app.post(
    '/api/cart/validate',
    route(async (req, res) => {
      const [products, toppings, settings] = await Promise.all([
        getProducts(),
        getToppings(),
        getSettings(),
      ]);
      if (!settings.isOpen) {
        res.status(409).json({
          ok: false,
          outletClosed: true,
          warnings: [settings.closedMessage],
        });
        return;
      }
      const items = Array.isArray(req.body?.items) ? (req.body.items as CartItem[]) : [];
      const validated = validateAndPriceCartItems(items, products, toppings, settings);
      res.json({
        ok: validated.ok,
        warnings: validated.warnings,
        items: validated.snapshots,
        subtotalMenu: validated.subtotalMenu,
        subtotalAddon: validated.subtotalAddon,
        serviceFee: validated.serviceFee,
        taxRate: validated.taxRate,
        tax: validated.tax,
        total: validated.total,
      });
    })
  );

  app.post(
    '/api/orders',
    route(async (req, res) => {
      await expirePendingOrdersIfNeeded();

      const settings = await getSettings();
      if (!settings.isOpen) {
        res.status(409).json({ error: settings.closedMessage });
        return;
      }

      const idempotencyKey = String(req.body?.idempotencyKey || '').trim();
      if (!idempotencyKey) {
        res.status(400).json({ error: 'Idempotency key wajib dikirim.' });
        return;
      }

      const existing = await getOrderByIdempotencyKey(idempotencyKey);
      if (existing) {
        res.json({ order: sanitizePublicOrder(existing) });
        return;
      }

      const customerName = String(req.body?.customerName || '');
      const customerPhone = String(req.body?.customerPhone || '');
      const method = (req.body?.method === 'Dine-in' ? 'Dine-in' : 'Pickup') as OrderMethod;
      const tableNumber = String(req.body?.tableNumber || '');
      const paymentMethod = req.body?.paymentMethod as PaymentMethod | null;

      const step1 = validateCheckoutStep1({
        name: customerName,
        phone: customerPhone,
        method,
        tableNumber,
      });
      if (!step1.valid) {
        res.status(400).json({ error: 'Data pemesan belum lengkap.', fieldErrors: step1.errors });
        return;
      }

      const step2 = validateCheckoutStep2(paymentMethod || null);
      if (!step2.valid) {
        res.status(400).json({ error: step2.error });
        return;
      }

      const [products, toppings] = await Promise.all([getProducts(), getToppings()]);
      const items = Array.isArray(req.body?.items) ? (req.body.items as CartItem[]) : [];
      const validated = validateAndPriceCartItems(items, products, toppings, settings);
      if (!validated.ok) {
        res.status(409).json({
          error: validated.warnings[0] || 'Keranjang perlu dicek ulang.',
          warnings: validated.warnings,
        });
        return;
      }

      const stock = [...validated.requestedQtyByProduct.entries()].map(([productId, qty]) => ({
        productId,
        qty,
      }));
      try {
        await reserveStock(stock);
      } catch (err) {
        const productId = stockUnavailableId(err);
        const prod = products.find((p) => p.id === productId);
        res.status(409).json({
          error: `Yah, ${prod?.name || 'menu'} baru aja habis. Hapus atau ganti menu buat lanjut.`,
        });
        return;
      }

      const now = new Date().toISOString();
      let newOrder: Order;
      try {
        const seq = await nextOrderSeq();
        const padded = String(seq).padStart(4, '0');
        const deadlineMinutes =
          paymentMethod === 'QRIS'
            ? settings.qrisDeadlineMinutes
            : settings.cashDeadlineMinutes;

        newOrder = {
          id: crypto.randomUUID(),
          token: `${padded}-${crypto.randomBytes(6).toString('hex')}`,
          orderCode: `#SC-${padded}`,
          idempotencyKey,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          maskedPhone: maskPhone(customerPhone),
          method,
          tableNumber: method === 'Dine-in' ? tableNumber.trim() : undefined,
          paymentMethod: paymentMethod!,
          status: 'PENDING_PAYMENT',
          paymentStatus: 'UNPAID',
          items: validated.snapshots,
          subtotalMenu: validated.subtotalMenu,
          subtotalAddon: validated.subtotalAddon,
          serviceFee: validated.serviceFee,
          taxRate: validated.taxRate,
          tax: validated.tax,
          total: validated.total,
          qrisExpiresAt: new Date(Date.now() + deadlineMinutes * 60 * 1000).toISOString(),
          qrisRef:
            paymentMethod === 'QRIS'
              ? `QR-${padded}-${Date.now().toString().slice(-4)}`
              : undefined,
          createdAt: now,
          updatedAt: now,
          history: [
            {
              status: 'PENDING_PAYMENT',
              label: ORDER_STATUS_USER_LABELS.PENDING_PAYMENT,
              timestamp: now,
              note:
                paymentMethod === 'QRIS'
                  ? 'Menunggu pembayaran QRIS.'
                  : 'Menunggu konfirmasi bayar di kasir.',
            },
          ],
        };

        await insertOrder(newOrder);
      } catch (err) {
        await releaseStock(stock);
        const raced = await getOrderByIdempotencyKey(idempotencyKey);
        if (raced) {
          res.json({ order: sanitizePublicOrder(raced) });
          return;
        }
        throw err;
      }

      // Midtrans QRIS charge
      if (newOrder.paymentMethod === 'QRIS') {
        try {
          const charge = await createQrisCharge({
            midtransOrderId: newOrder.orderCode.replace('#', ''),
            grossAmount: newOrder.total,
            customerName: newOrder.customerName,
            phone: newOrder.customerPhone,
            expiryMinutes: settings.qrisDeadlineMinutes,
          });
          newOrder.paymentProvider = 'midtrans';
          newOrder.midtransOrderId = charge.midtransOrderId;
          newOrder.midtransTransactionId = charge.transactionId || undefined;
          newOrder.qrisImageUrl = charge.qrisImageUrl;
          if (charge.expiresAt) newOrder.qrisExpiresAt = charge.expiresAt;
          newOrder.paymentRawStatus = charge.rawStatus;
          newOrder.paymentAttempt = 1;
          await saveOrder(newOrder);
        } catch (err) {
          console.error('Midtrans charge gagal', err);
          await releaseStock(stock);
          await deleteOrder(newOrder.id);
          res.status(502).json({ error: 'Pembayaran QRIS lagi gangguan. Coba lagi atau pilih bayar di kasir.' });
          return;
        }
      }

      res.status(201).json({ order: sanitizePublicOrder(newOrder) });
    })
  );

  app.get(
    '/api/orders/:token',
    route(async (req, res) => {
      await expirePendingOrdersIfNeeded();
      const order = await getOrderByToken(req.params.token);
      if (!order) {
        res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
        return;
      }
      res.json({ order: sanitizePublicOrder(order) });
    })
  );

  app.get(
    '/api/orders/:token/stream',
    route(async (req, res) => {
      await expirePendingOrdersIfNeeded();
      const order = await getOrderByToken(req.params.token);
      if (!order) {
        res.status(404).end();
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const initialPayload = JSON.stringify(sanitizePublicOrder(order));
      res.write(`event: status\ndata: ${initialPayload}\n\n`);

      if (!sseClients.has(order.token)) {
        sseClients.set(order.token, new Set());
      }
      sseClients.get(order.token)!.add(res);

      const heartbeat = setInterval(() => {
        res.write(': ping\n\n');
      }, 20000);

      req.on('close', () => {
        clearInterval(heartbeat);
        sseClients.get(order.token)?.delete(res);
      });
    })
  );

  // Sandbox QRIS webhook simulator (verifies order, idempotent)
  // Disabled when Midtrans is configured to avoid bypassing real gateway.
  app.post(
    '/api/orders/:token/pay-sandbox',
    route(async (req, res) => {
      if (isMidtransConfigured()) {
        res.status(404).json({ error: 'Endpoint simulasi dinonaktifkan. Gunakan webhook Midtrans.' });
        return;
      }
      await expirePendingOrdersIfNeeded();
      const order = await getOrderByToken(req.params.token);
      if (!order) {
        res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
        return;
      }

      if (order.status === 'EXPIRED') {
        res.status(409).json({
          error: 'Waktu bayar habis. Dana akan masuk antrean refund jika sudah terpotong.',
          order: sanitizePublicOrder(order),
        });
        return;
      }

      if (order.paymentStatus === 'PAID') {
        res.json({ order: sanitizePublicOrder(order) });
        return;
      }

      const now = new Date().toISOString();
      order.paymentStatus = 'PAID';
      if (order.status === 'PENDING_PAYMENT') {
        order.status = 'RECEIVED';
        order.estimatedMinutes = 10;
        order.history.push({
          status: 'RECEIVED',
          label: ORDER_STATUS_USER_LABELS.RECEIVED,
          timestamp: now,
          note: 'Pembayaran QRIS terverifikasi.',
        });
      }
      order.updatedAt = now;
      await saveOrder(order);
      broadcastOrderUpdate(order);

      res.json({ order: sanitizePublicOrder(order) });
    })
  );

  app.post(
    '/api/orders/:token/refresh-qr',
    route(async (req, res) => {
      await expirePendingOrdersIfNeeded();
      const order = await getOrderByToken(req.params.token);
      if (!order) {
        res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
        return;
      }
      if (order.paymentStatus === 'PAID') {
        res.json({ order: sanitizePublicOrder(order) });
        return;
      }
      if (order.status === 'EXPIRED' || order.status === 'CANCELLED') {
        res.status(409).json({ error: 'Order sudah tidak aktif.' });
        return;
      }

      const settings = await getSettings();

      // Check old Midtrans transaction if exists
      if (order.midtransOrderId && isMidtransConfigured()) {
        try {
          const status = await getTransactionStatus(order.midtransOrderId);
          if (status.transaction_status === 'settlement' || status.transaction_status === 'capture') {
            // Already paid - mark paid instead of refreshing
            order.paymentStatus = 'PAID';
            order.paymentRawStatus = status.transaction_status;
            order.status = 'RECEIVED';
            order.estimatedMinutes = 10;
            const now = new Date().toISOString();
            order.history.push({
              status: 'RECEIVED',
              label: ORDER_STATUS_USER_LABELS.RECEIVED,
              timestamp: now,
              note: 'Pembayaran QRIS terverifikasi (refreshed).',
            });
            order.updatedAt = now;
            await saveOrder(order);
            broadcastOrderUpdate(order);
            res.json({ order: sanitizePublicOrder(order) });
            return;
          }
          // Pending - expire old transaction
          if (status.transaction_status === 'pending') {
            await expireTransaction(order.midtransOrderId);
          }
        } catch (err) {
          console.warn('Cek status transaksi lama gagal, lanjut buat QR baru', err);
        }
      }

      // Generate new Midtrans order_id with suffix
      const attempt = (order.paymentAttempt || 1) + 1;
      const baseOrderId = order.orderCode.replace('#', '');
      const newMidtransOrderId = `${baseOrderId}-R${attempt}`;

      try {
        const charge = await createQrisCharge({
          midtransOrderId: newMidtransOrderId,
          grossAmount: order.total,
          customerName: order.customerName,
          phone: order.customerPhone,
          expiryMinutes: settings.qrisDeadlineMinutes,
        });
        order.paymentProvider = 'midtrans';
        order.midtransOrderId = charge.midtransOrderId;
        order.midtransTransactionId = charge.transactionId || undefined;
        order.qrisImageUrl = charge.qrisImageUrl;
        if (charge.expiresAt) order.qrisExpiresAt = charge.expiresAt;
        order.paymentRawStatus = charge.rawStatus;
        order.paymentAttempt = attempt;
        order.qrisRef = `QR-${baseOrderId}-R${attempt}`;
        order.updatedAt = new Date().toISOString();
        await saveOrder(order);
        broadcastOrderUpdate(order);
        res.json({ order: sanitizePublicOrder(order) });
      } catch (err) {
        console.error('Midtrans charge gagal saat refresh', err);
        res.status(502).json({ error: 'Gagal membuat QR baru. Coba lagi.' });
      }
    })
  );

  // Midtrans webhook
  app.post(
    '/api/payments/webhook',
    route(async (req, res) => {
      const payload = req.body || {};
      const orderId = String(payload.order_id || '');
      const statusCode = String(payload.status_code || '');
      const grossAmount = String(payload.gross_amount || '');
      const signature = String(payload.signature_key || '');
      const transactionStatus = String(payload.transaction_status || '');
      const fraudStatus = String(payload.fraud_status || '');

      const valid = Boolean(orderId) && verifySignature({
        order_id: orderId,
        status_code: statusCode,
        gross_amount: grossAmount,
        signature_key: signature,
      });

      await logPaymentEvent({
        midtransOrderId: orderId,
        transactionStatus,
        statusCode,
        grossAmount,
        signatureValid: valid,
        payload,
      });

      if (!valid) {
        res.status(401).json({ error: 'Signature tidak valid.' });
        return;
      }

      if (!orderId) {
        res.json({ ok: true });
        return;
      }

      const order = await getOrderByMidtransOrderId(orderId);
      if (!order) {
        // Unknown order – acknowledge to stop retries
        res.json({ ok: true });
        return;
      }

      const amount = Number(grossAmount);
      if (!Number.isFinite(amount) || amount !== order.total) {
        console.warn(`Midtrans webhook amount mismatch: expected ${order.total}, got ${grossAmount}`);
        res.json({ ok: true });
        return;
      }

      const now = new Date().toISOString();
      const paid = transactionStatus === 'settlement' || (transactionStatus === 'capture' && fraudStatus === 'accept');

      // Already PAID – idempotent
      if (order.paymentStatus === 'PAID') {
        if (paid) {
          order.paymentRawStatus = transactionStatus;
          order.updatedAt = now;
          await saveOrder(order);
        }
        res.json({ ok: true });
        return;
      }

      if (paid) {
        if (order.status === 'PENDING_PAYMENT') {
          order.paymentStatus = 'PAID';
          order.paymentRawStatus = transactionStatus;
          order.status = 'RECEIVED';
          order.estimatedMinutes = 10;
          order.history.push({
            status: 'RECEIVED',
            label: ORDER_STATUS_USER_LABELS.RECEIVED,
            timestamp: now,
            note: 'Pembayaran QRIS terverifikasi Midtrans.',
          });
          order.updatedAt = now;
          const claimed = await claimPaid(order);
          if (claimed) {
            broadcastOrderUpdate(order);
          }
        } else {
          // Late settlement after expiry/cancel – mark refund pending, don't revive
          order.paymentStatus = 'REFUND_PENDING';
          order.paymentRawStatus = transactionStatus;
          order.updatedAt = now;
          await saveOrder(order);
        }
        res.json({ ok: true });
        return;
      }

      // Terminal: expire, cancel, deny, failure
      if (transactionStatus === 'expire' || transactionStatus === 'cancel' || transactionStatus === 'deny' || transactionStatus === 'failure') {
        if (order.status !== 'PENDING_PAYMENT') {
          res.json({ ok: true });
          return;
        }
        const nextStatus = transactionStatus === 'expire' ? 'EXPIRED' : 'CANCELLED';
        order.status = nextStatus;
        order.paymentRawStatus = transactionStatus;
        order.updatedAt = now;
        order.history.push({
          status: nextStatus,
          label: ORDER_STATUS_USER_LABELS[nextStatus],
          timestamp: now,
          note:
            transactionStatus === 'expire'
              ? 'Batas waktu pembayaran di gateway telah habis.'
              : 'Pembayaran dibatalkan atau gagal di gateway.',
        });
        const claimed = await claimPendingTerminal(order);
        if (claimed) {
          await releaseStock(stockItems(order));
          broadcastOrderUpdate(order);
        }
        res.json({ ok: true });
        return;
      }

      // Refund notifications
      if (transactionStatus === 'refund' || transactionStatus === 'partial_refund') {
        order.paymentStatus = transactionStatus === 'refund' ? 'REFUNDED' : 'REFUND_PENDING';
        order.paymentRawStatus = transactionStatus;
        order.updatedAt = now;
        await saveOrder(order);
        broadcastOrderUpdate(order);
        res.json({ ok: true });
        return;
      }

      // Pending or other – just record raw status
      order.paymentRawStatus = transactionStatus;
      order.updatedAt = now;
      await saveOrder(order);
      res.json({ ok: true });
    })
  );

  // Admin API
  app.post('/api/admin/login', (req, res) => {
    const password = String(req.body?.password || '').trim();
    if (!ADMIN_PASSWORDS.has(password)) {
      res.status(401).json({ error: 'PIN/Password staff salah.' });
      return;
    }
    const token = createAdminToken();
    res.json({ token, role: 'owner' });
  });

  app.get(
    '/api/admin/orders',
    requireAdmin,
    route(async (_req, res) => {
      await expirePendingOrdersIfNeeded();
      res.json({ orders: await listOrders() });
    })
  );

  app.patch(
    '/api/admin/orders/:id/status',
    requireAdmin,
    route(async (req, res) => {
      const order = await getOrderById(req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
        return;
      }

      const nextStatus = req.body?.status as OrderStatus | undefined;
      const confirmPayment = Boolean(req.body?.confirmPayment);
      const cancelReason = req.body?.cancelReason ? String(req.body.cancelReason) : undefined;
      const complaintTag =
        req.body?.complaintTag !== undefined ? String(req.body.complaintTag) : undefined;
      const estimatedMinutes =
        req.body?.estimatedMinutes !== undefined ? Number(req.body.estimatedMinutes) : undefined;
      const markRefunded = Boolean(req.body?.markRefunded);

      const now = new Date().toISOString();

      if (confirmPayment && order.paymentStatus === 'UNPAID') {
        order.paymentStatus = 'PAID';
      }

      if (markRefunded && order.paymentStatus === 'REFUND_PENDING') {
        order.paymentStatus = 'REFUNDED';
      }

      if (complaintTag !== undefined) {
        order.complaintTag = complaintTag || undefined;
      }

      if (estimatedMinutes !== undefined && !Number.isNaN(estimatedMinutes)) {
        order.estimatedMinutes = Math.max(0, Math.round(estimatedMinutes));
      }

      if (nextStatus && nextStatus !== order.status) {
        if (!canTransitionOrderStatus(order.status, nextStatus)) {
          res.status(400).json({
            error: `Transisi status dari ${order.status} ke ${nextStatus} tidak diperbolehkan.`,
          });
          return;
        }

        if (nextStatus === 'CANCELLED') {
          if (!cancelReason || !cancelReason.trim()) {
            res.status(400).json({ error: 'Alasan pembatalan wajib diisi.' });
            return;
          }
          order.cancelReason = cancelReason.trim();
          if (order.paymentStatus === 'PAID') {
            order.paymentStatus = 'REFUND_PENDING';
          }
          await releaseStock(stockItems(order));
        }

        order.status = nextStatus;
        order.history.push({
          status: nextStatus,
          label: ORDER_STATUS_USER_LABELS[nextStatus],
          timestamp: now,
          note: nextStatus === 'CANCELLED' ? cancelReason : undefined,
        });
      }

      order.updatedAt = now;
      await saveOrder(order);
      broadcastOrderUpdate(order);
      res.json({ order });
    })
  );

  app.patch(
    '/api/admin/products/:id',
    requireAdmin,
    route(async (req, res) => {
      const prod = await getProductById(req.params.id);
      if (!prod) {
        res.status(404).json({ error: 'Menu tidak ditemukan.' });
        return;
      }
      if (typeof req.body?.isSoldOut === 'boolean') {
        prod.isSoldOut = req.body.isSoldOut;
        if (!prod.isSoldOut && prod.stock <= 0) {
          prod.stock = 15;
        }
      }
      if (typeof req.body?.basePrice === 'number' && req.body.basePrice > 0) {
        prod.basePrice = Math.round(req.body.basePrice);
      }
      if (typeof req.body?.stock === 'number' && req.body.stock >= 0) {
        prod.stock = Math.round(req.body.stock);
        if (prod.stock === 0) prod.isSoldOut = true;
      }
      if (typeof req.body?.name === 'string' && req.body.name.trim()) {
        prod.name = req.body.name.trim();
      }
      if (Array.isArray(req.body?.tags)) {
        prod.tags = req.body.tags;
      }
      await saveProduct(prod);
      res.json({ product: prod });
    })
  );

  app.post(
    '/api/admin/products',
    requireAdmin,
    route(async (req, res) => {
      const name = String(req.body?.name || '').trim();
      const basePrice = Number(req.body?.basePrice || 0);
      const category = (req.body?.category || 'Kopi') as Product['category'];
      const description = String(req.body?.description || '').trim();
      if (!name || basePrice <= 0 || !description) {
        res.status(400).json({ error: 'Nama, harga, dan deskripsi wajib diisi.' });
        return;
      }
      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const products = await getProducts();
      const newProd: Product = {
        id: `prod-${crypto.randomUUID().slice(0, 8)}`,
        slug: `${slug}-${Date.now().toString().slice(-3)}`,
        name,
        description,
        category,
        tags: Array.isArray(req.body?.tags) ? req.body.tags : [],
        basePrice: Math.round(basePrice),
        image: String(req.body?.image || INITIAL_PRODUCTS[0].image),
        isSoldOut: false,
        stock: 25,
        sortOrder: products.length + 1,
        searchKeywords: `${name} ${category}`.toLowerCase(),
        ingredients: ['Racikan dapur StreetCoffee'],
        allergens: [],
        guide: {
          regularVolumeMl: category === 'Kopi' || category === 'Non-Kopi' ? 350 : undefined,
          largeVolumeMl: category === 'Kopi' || category === 'Non-Kopi' ? 500 : undefined,
          sugarNote: 'Disesuaikan dengan standar racikan dapur StreetCoffee.',
        },
        sizes:
          category === 'Kopi' || category === 'Non-Kopi'
            ? [
                { id: 'regular', label: 'Regular', priceDelta: 0, isDefault: true, volumeMl: 350 },
                { id: 'large', label: 'Large', priceDelta: 5000, isDefault: false, volumeMl: 500 },
              ]
            : [{ id: 'regular', label: 'Regular', priceDelta: 0, isDefault: true }],
        allowedToppingIds:
          category === 'Kopi' || category === 'Non-Kopi' ? ['boba', 'cheese-foam', 'extra-shot'] : [],
      };
      await saveProduct(newProd);
      res.status(201).json({ product: newProd });
    })
  );

  app.patch(
    '/api/admin/toppings/:id',
    requireAdmin,
    route(async (req, res) => {
      const toppings = await getToppings();
      const topping = toppings.find((t) => t.id === req.params.id);
      if (!topping) {
        res.status(404).json({ error: 'Topping tidak ditemukan.' });
        return;
      }
      if (typeof req.body?.isSoldOut === 'boolean') {
        topping.isSoldOut = req.body.isSoldOut;
      }
      await saveTopping(topping);
      res.json({ topping });
    })
  );

  app.patch(
    '/api/admin/settings',
    requireAdmin,
    route(async (req, res) => {
      const settings = await getSettings();
      if (typeof req.body?.isOpen === 'boolean') {
        settings.isOpen = req.body.isOpen;
      }
      if (typeof req.body?.openHours === 'string') {
        settings.openHours = req.body.openHours;
      }
      if (typeof req.body?.closedMessage === 'string') {
        settings.closedMessage = req.body.closedMessage;
      }
      if (typeof req.body?.taxRate === 'number' && req.body.taxRate >= 0) {
        settings.taxRate = req.body.taxRate;
      }
      if (typeof req.body?.serviceFee === 'number' && req.body.serviceFee >= 0) {
        settings.serviceFee = Math.round(req.body.serviceFee);
      }
      if (Array.isArray(req.body?.banners)) {
        settings.banners = req.body.banners.slice(0, 3);
      }
      await saveSettings(settings);
      res.json({ settings });
    })
  );

  return app;
}

async function startServer() {
  const app = createApiApp();

  // Periodic expiration sweep every 30s
  setInterval(() => {
    expirePendingOrdersIfNeeded().catch((err) => console.error('Expire sweep gagal', err));
  }, 30000);

  // Vite or static production middleware
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StreetCoffee server running at http://localhost:${PORT}`);
  });
}

if (!IS_VERCEL) {
  startServer();
}
