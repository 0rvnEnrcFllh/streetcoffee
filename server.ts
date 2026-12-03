import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';
import {
  expirePendingOrdersIfNeeded,
  formatOrderStatusLabel,
  hashPasscode,
  notifyOrderUpdated,
  safeCompareStrings,
  sanitizeOrderForPublic,
  saveStore,
  store,
  subscribeAdminOrders,
  subscribeOrder,
  verifyPasscode,
} from './server/store';
import { computeCartTotals, computeItemPricing } from './src/shared/pricing';
import {
  filterProducts,
  isValidOrderTransition,
  maskPhoneNumber,
  validateCheckoutStep1,
} from './src/shared/validation';
import type {
  CartItem,
  CategoryName,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PickupMode,
  SelectedOptions,
  TagName,
} from './src/shared/types';

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function signAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'staff',
      iat: Date.now(),
      exp: Date.now() + 12 * 60 * 60 * 1000,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeCompareStrings(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (parsed.role !== 'staff') return false;
    if (!parsed.exp || parsed.exp < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

function extractBearerToken(req: express.Request): string | undefined {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.length > 0) {
    return queryToken;
  }
  return undefined;
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau sudah habis. Silakan masuk ulang.' });
    return;
  }
  next();
}

interface IncomingCartLine {
  id?: string;
  productId: string;
  selectedOptions: SelectedOptions;
  note?: string;
  qty: number;
}

function validateAndPriceCartLines(lines: IncomingCartLine[]): {
  items: CartItem[];
  errors: string[];
} {
  const items: CartItem[] = [];
  const errors: string[] = [];

  for (const line of lines) {
    if (!line || typeof line.productId !== 'string') {
      errors.push('Item keranjang tidak valid.');
      continue;
    }
    const product = store.products.find((p) => p.id === line.productId || p.slug === line.productId);
    if (!product) {
      errors.push('Ada menu yang sudah tidak tersedia di katalog.');
      continue;
    }

    const qty = Math.max(1, Math.min(20, Math.floor(Number(line.qty) || 1)));
    const selected: SelectedOptions = line.selectedOptions || { toppings: [] };
    const pricing = computeItemPricing(product, selected);

    if (!pricing.valid) {
      errors.push(pricing.error || `Stok ${product.name} sedang habis.`);
      continue;
    }

    const cleanNote = typeof line.note === 'string' ? line.note.trim().slice(0, 100) : '';

    items.push({
      id: typeof line.id === 'string' && line.id ? line.id : crypto.randomUUID(),
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.image,
      category: product.category,
      selectedOptions: selected,
      note: cleanNote,
      qty,
      unitBasePrice: pricing.unitBasePrice,
      unitAddonPrice: pricing.unitAddonPrice,
      unitTotalPrice: pricing.unitTotalPrice,
      variantSummary: pricing.variantSummary,
    });
  }

  return { items, errors };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Periodically expire timed-out pending orders
  setInterval(() => {
    expirePendingOrdersIfNeeded();
  }, 15000);

  // Public Storefront & Catalog APIs
  app.get('/api/settings', (_req, res) => {
    res.json(store.settings);
  });

  app.get('/api/products', (req, res) => {
    const category = (typeof req.query.cat === 'string' ? req.query.cat : 'Semua') as
      | CategoryName
      | 'Semua';
    const tagsRaw = typeof req.query.tags === 'string' ? req.query.tags : '';
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean) as TagName[];
    const budgetRaw = typeof req.query.budget === 'string' ? Number(req.query.budget) : null;
    const budget = budgetRaw && Number.isFinite(budgetRaw) ? budgetRaw : null;
    const query = typeof req.query.q === 'string' ? req.query.q : '';

    const filtered = filterProducts(store.products, { category, tags, budget, query });
    res.json({
      products: filtered,
      settings: store.settings,
    });
  });

  app.get('/api/products/:slug', (req, res) => {
    const product = store.products.find(
      (p) => p.slug === req.params.slug || p.id === req.params.slug,
    );
    if (!product) {
      res.status(404).json({ error: 'Menu tidak ditemukan.' });
      return;
    }
    res.json({ product, settings: store.settings });
  });

  app.post('/api/cart/validate', (req, res) => {
    const lines = Array.isArray(req.body?.items) ? (req.body.items as IncomingCartLine[]) : [];
    const { items, errors } = validateAndPriceCartLines(lines);
    const totals = computeCartTotals(items, store.settings);

    res.json({
      valid: errors.length === 0 && store.settings.isOpen,
      isOpen: store.settings.isOpen,
      errors,
      items,
      totals,
      settings: store.settings,
    });
  });

  app.post('/api/orders', (req, res) => {
    expirePendingOrdersIfNeeded();

    if (!store.settings.isOpen) {
      res.status(400).json({
        error: `Outlet lagi tutup sementara. ${store.settings.nextOpenText}.`,
      });
      return;
    }

    const idempotencyKey =
      typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey.trim() : '';
    if (idempotencyKey && store.idempotencyMap[idempotencyKey]) {
      const existingOrder = store.orders.find(
        (o) => o.id === store.idempotencyMap[idempotencyKey],
      );
      if (existingOrder) {
        res.status(200).json({ order: sanitizeOrderForPublic(existingOrder) });
        return;
      }
    }

    const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim() : '';
    const whatsapp = typeof req.body?.whatsapp === 'string' ? req.body.whatsapp.trim() : '';
    const pickupMode: PickupMode = req.body?.pickupMode === 'DINE_IN' ? 'DINE_IN' : 'PICKUP';
    const tableNumber = typeof req.body?.tableNumber === 'string' ? req.body.tableNumber.trim() : '';
    const paymentMethod: PaymentMethod =
      req.body?.paymentMethod === 'CASHIER' ? 'CASHIER' : 'QRIS';

    const fieldErrors = validateCheckoutStep1({
      customerName,
      whatsapp,
      pickupMode,
      tableNumber,
    });
    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: Object.values(fieldErrors)[0], fieldErrors });
      return;
    }

    const incomingLines = Array.isArray(req.body?.items)
      ? (req.body.items as IncomingCartLine[])
      : [];
    if (incomingLines.length === 0) {
      res.status(400).json({ error: 'Keranjang masih kosong.' });
      return;
    }

    const { items, errors } = validateAndPriceCartLines(incomingLines);
    if (errors.length > 0 || items.length === 0) {
      res.status(409).json({
        error: errors[0] || 'Sebagian menu habis atau berubah. Cek keranjang lo lagi.',
        errors,
        items,
      });
      return;
    }

    const totals = computeCartTotals(items, store.settings);
    const seq = store.nextOrderSeq++;
    const orderNumber = `#SC-${String(seq).padStart(4, '0')}`;
    const token = crypto.randomBytes(12).toString('hex');
    const now = new Date();
    const expiresMinutes = paymentMethod === 'QRIS' ? 15 : 20;
    const expiresAt = new Date(now.getTime() + expiresMinutes * 60 * 1000).toISOString();

    const order: OrderRecord = {
      id: `ord-${crypto.randomUUID()}`,
      orderNumber,
      token,
      customerName,
      maskedPhone: maskPhoneNumber(whatsapp),
      phone: whatsapp,
      pickupMode,
      tableNumber: pickupMode === 'DINE_IN' ? tableNumber : undefined,
      paymentMethod,
      paymentStatus: 'UNPAID',
      status: 'PENDING_PAYMENT',
      complaintTags: [],
      estimatedMinutes: 8,
      items,
      subtotalMenu: totals.subtotalMenu,
      subtotalAddon: totals.subtotalAddon,
      serviceFee: totals.serviceFee,
      taxAmount: totals.taxAmount,
      grandTotal: totals.grandTotal,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      expiresAt,
      statusHistory: [
        {
          status: 'PENDING_PAYMENT',
          timestamp: now.toISOString(),
          label:
            paymentMethod === 'QRIS'
              ? 'Menunggu pembayaran QRIS'
              : 'Menunggu konfirmasi bayar di kasir',
        },
      ],
    };

    store.orders.unshift(order);
    if (idempotencyKey) {
      store.idempotencyMap[idempotencyKey] = order.id;
    }
    saveStore(store);
    notifyOrderUpdated(order);

    res.status(201).json({ order: sanitizeOrderForPublic(order) });
  });

  app.get('/api/orders/:token', (req, res) => {
    expirePendingOrdersIfNeeded();
    const order = store.orders.find((o) => o.token === req.params.token);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    res.json({ order: sanitizeOrderForPublic(order), settings: store.settings });
  });

  // Verified QRIS payment confirmation (sandbox webhook endpoint)
  app.post('/api/orders/:token/pay', (req, res) => {
    expirePendingOrdersIfNeeded();
    const order = store.orders.find((o) => o.token === req.params.token);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    if (order.paymentMethod !== 'QRIS') {
      res.status(400).json({ error: 'Pesanan ini menggunakan metode bayar di kasir.' });
      return;
    }
    if (order.status === 'EXPIRED') {
      res.status(409).json({
        error: 'Waktu bayar habis. Silakan buat pesanan atau QR baru.',
        order: sanitizeOrderForPublic(order),
      });
      return;
    }
    if (order.paymentStatus === 'PAID') {
      res.json({ order: sanitizeOrderForPublic(order) });
      return;
    }

    const ts = new Date().toISOString();
    order.paymentStatus = 'PAID';
    order.status = 'RECEIVED';
    order.updatedAt = ts;
    order.statusHistory.push({
      status: 'RECEIVED',
      timestamp: ts,
      label: 'Pesanan masuk ✅',
    });
    saveStore(store);
    notifyOrderUpdated(order);

    res.json({ order: sanitizeOrderForPublic(order) });
  });

  // Regenerate QRIS timer if pending/expired (CO-06)
  app.post('/api/orders/:token/regenerate-qr', (req, res) => {
    expirePendingOrdersIfNeeded();
    const order = store.orders.find((o) => o.token === req.params.token);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    if (order.paymentStatus === 'PAID') {
      res.json({ order: sanitizeOrderForPublic(order) });
      return;
    }
    if (order.status === 'CANCELLED') {
      res.status(409).json({ error: 'Pesanan sudah dibatalkan.' });
      return;
    }

    const now = new Date();
    order.status = 'PENDING_PAYMENT';
    order.expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
    order.updatedAt = now.toISOString();
    order.statusHistory.push({
      status: 'PENDING_PAYMENT',
      timestamp: now.toISOString(),
      label: 'QRIS baru dibuat (15 menit)',
    });
    saveStore(store);
    notifyOrderUpdated(order);

    res.json({ order: sanitizeOrderForPublic(order) });
  });

  // Real-time Server-Sent Events stream for live order status (OS-03)
  app.get('/api/orders/:token/stream', (req, res) => {
    expirePendingOrdersIfNeeded();
    const order = store.orders.find((o) => o.token === req.params.token);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendOrder = (o: OrderRecord) => {
      res.write(`data: ${JSON.stringify(sanitizeOrderForPublic(o))}\n\n`);
    };

    sendOrder(order);

    const unsubscribe = subscribeOrder(order.token, sendOrder);
    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  // Admin Auth APIs
  app.get('/api/admin/auth/status', (req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const hasEnv = Boolean(envPass && envPass.length > 0);
    const configured = hasEnv || Boolean(store.adminCredential);
    const authenticated = verifyAdminToken(extractBearerToken(req));
    res.json({
      configured,
      needsSetup: !configured,
      authenticated,
    });
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass && envPass.length > 0) {
      res.status(409).json({ error: 'Passcode admin sudah dikonfigurasi di server.' });
      return;
    }
    if (store.adminCredential) {
      res.status(409).json({ error: 'Passcode admin sudah diklaim sebelumnya.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Passcode minimal 6 karakter.' });
      return;
    }

    store.adminCredential = hashPasscode(passcode);
    saveStore(store);

    const token = signAdminToken();
    res.status(201).json({ token });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Masukkan passcode admin.' });
      return;
    }

    const envPass = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;
    if (envPass && envPass.length > 0) {
      valid = safeCompareStrings(passcode, envPass);
    } else if (store.adminCredential) {
      valid = verifyPasscode(passcode, store.adminCredential);
    }

    if (!valid) {
      res.status(401).json({ error: 'Passcode salah.' });
      return;
    }

    res.json({ token: signAdminToken() });
  });

  // Protected Admin Endpoints
  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    expirePendingOrdersIfNeeded();
    res.json({ orders: store.orders });
  });

  app.get('/api/admin/orders/stream', requireAdmin, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendAll = () => {
      res.write(`data: ${JSON.stringify({ orders: store.orders })}\n\n`);
    };
    sendAll();

    const unsubscribe = subscribeAdminOrders(sendAll);
    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }

    const nextStatus = req.body?.status as OrderStatus;
    const cancelReason =
      typeof req.body?.cancelReason === 'string' ? req.body.cancelReason.trim() : undefined;
    const estimatedMinutes =
      typeof req.body?.estimatedMinutes === 'number' ? req.body.estimatedMinutes : undefined;

    if (!isValidOrderTransition(order.status, nextStatus)) {
      res.status(400).json({
        error: `Perpindahan status dari ${order.status} ke ${nextStatus} tidak valid.`,
      });
      return;
    }

    const ts = new Date().toISOString();
    order.status = nextStatus;
    order.updatedAt = ts;

    if (estimatedMinutes !== undefined) {
      order.estimatedMinutes = Math.max(0, Math.round(estimatedMinutes));
    }

    // Confirming cashier payment moves PENDING_PAYMENT -> RECEIVED and sets PAID
    if (nextStatus === 'RECEIVED' && order.paymentStatus === 'UNPAID') {
      order.paymentStatus = 'PAID';
    }

    if (nextStatus === 'CANCELLED') {
      order.cancelReason = cancelReason || 'Dibatalkan oleh kasir';
      if (order.paymentStatus === 'PAID') {
        order.paymentStatus = 'REFUND_PENDING';
      }
    }

    order.statusHistory.push({
      status: nextStatus,
      timestamp: ts,
      label: formatOrderStatusLabel(nextStatus),
    });

    saveStore(store);
    notifyOrderUpdated(order);
    res.json({ order });
  });

  app.patch('/api/admin/orders/:id/refund', requireAdmin, (req, res) => {
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    if (order.paymentStatus !== 'REFUND_PENDING') {
      res.status(400).json({ error: 'Pesanan tidak dalam status menunggu refund.' });
      return;
    }
    order.paymentStatus = 'REFUNDED';
    order.updatedAt = new Date().toISOString();
    saveStore(store);
    notifyOrderUpdated(order);
    res.json({ order });
  });

  app.patch('/api/admin/orders/:id/complaints', requireAdmin, (req, res) => {
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    const tags = Array.isArray(req.body?.complaintTags)
      ? req.body.complaintTags.filter((t: unknown): t is string => typeof t === 'string')
      : [];
    order.complaintTags = tags;
    order.updatedAt = new Date().toISOString();
    saveStore(store);
    notifyOrderUpdated(order);
    res.json({ order });
  });

  app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
    const product = store.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Menu tidak ditemukan.' });
      return;
    }

    if (typeof req.body?.available === 'boolean') {
      product.available = req.body.available;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      product.name = req.body.name.trim();
    }
    if (typeof req.body?.basePrice === 'number' && req.body.basePrice >= 0) {
      product.basePrice = Math.round(req.body.basePrice);
    }
    if (Array.isArray(req.body?.tags)) {
      product.tags = req.body.tags;
    }
    if (req.body?.toggleChoice && typeof req.body.toggleChoice.choiceId === 'string') {
      for (const group of product.optionGroups) {
        const ch = group.choices.find((c) => c.id === req.body.toggleChoice.choiceId);
        if (ch && typeof req.body.toggleChoice.available === 'boolean') {
          ch.available = req.body.toggleChoice.available;
        }
      }
    }

    saveStore(store);
    res.json({ product });
  });

  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    if (typeof req.body?.isOpen === 'boolean') {
      store.settings.isOpen = req.body.isOpen;
    }
    if (typeof req.body?.openHoursText === 'string' && req.body.openHoursText.trim()) {
      store.settings.openHoursText = req.body.openHoursText.trim();
    }
    if (typeof req.body?.nextOpenText === 'string' && req.body.nextOpenText.trim()) {
      store.settings.nextOpenText = req.body.nextOpenText.trim();
    }
    if (typeof req.body?.taxRatePercent === 'number' && req.body.taxRatePercent >= 0) {
      store.settings.taxRatePercent = Math.min(30, req.body.taxRatePercent);
    }
    if (typeof req.body?.serviceFee === 'number' && req.body.serviceFee >= 0) {
      store.settings.serviceFee = Math.round(req.body.serviceFee);
    }
    if (Array.isArray(req.body?.banners)) {
      store.settings.banners = req.body.banners.slice(0, 3);
    }

    saveStore(store);
    res.json({ settings: store.settings });
  });

  // Vite middleware in dev, or serve dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StreetCoffee server listening on http://localhost:${PORT}`);
  });
}

startServer();
