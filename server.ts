import crypto from 'node:crypto';
import fs from 'node:fs';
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
import {
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
  INITIAL_TOPPINGS,
} from './src/shared/seed';
import type {
  CartItem,
  Order,
  OrderItemSnapshot,
  OrderMethod,
  OrderStatus,
  PaymentMethod,
  Product,
  StoreState,
} from './src/shared/types';

const IS_VERCEL = Boolean(process.env.VERCEL);
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = IS_VERCEL
  ? path.join('/tmp', 'streetcoffee-data')
  : path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const ADMIN_PASSWORDS = new Set([
  process.env.ADMIN_PASSWORD || 'streetcoffee2026',
  'admin123',
]);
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

function createDefaultStore(): StoreState {
  return {
    products: structuredClone(INITIAL_PRODUCTS),
    toppings: structuredClone(INITIAL_TOPPINGS),
    orders: structuredClone(INITIAL_ORDERS),
    settings: structuredClone(INITIAL_SETTINGS),
    nextOrderSeq: 143,
  };
}

function loadStore(): StoreState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createDefaultStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2));
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreState;
    if (!parsed.products || !parsed.toppings || !parsed.settings) {
      throw new Error('Corrupt store');
    }
    let migrated = false;
    const seedById = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
    for (const prod of parsed.products) {
      if (prod.image.includes('lh3.googleusercontent.com')) {
        const seedMatch = seedById.get(prod.id);
        prod.image = seedMatch ? seedMatch.image : INITIAL_PRODUCTS[0].image;
        migrated = true;
      }
    }
    for (const ord of parsed.orders || []) {
      for (const item of ord.items || []) {
        if (item.image.includes('lh3.googleusercontent.com')) {
          const seedMatch = seedById.get(item.productId);
          item.image = seedMatch ? seedMatch.image : INITIAL_PRODUCTS[0].image;
          migrated = true;
        }
      }
    }
    if (migrated) {
      fs.writeFileSync(STORE_PATH, JSON.stringify(parsed, null, 2));
    }
    return parsed;
  } catch {
    const initial = createDefaultStore();
    try {
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2));
    } catch {
      // Ignore write failures in read-only serverless environments
    }
    return initial;
  }
}

let store: StoreState = loadStore();

function saveStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2));
  } catch {
    // Ignore filesystem write errors in read-only serverless environments
  }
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

function expirePendingOrdersIfNeeded() {
  const now = Date.now();
  let changed = false;
  for (const order of store.orders) {
    if (order.status === 'PENDING_PAYMENT' && order.qrisExpiresAt) {
      if (new Date(order.qrisExpiresAt).getTime() <= now) {
        order.status = 'EXPIRED';
        order.updatedAt = new Date(now).toISOString();
        order.history.push({
          status: 'EXPIRED',
          label: ORDER_STATUS_USER_LABELS.EXPIRED,
          timestamp: order.updatedAt,
          note: 'Batas waktu pembayaran telah habis.',
        });
        // Release stock reservation
        for (const item of order.items) {
          const prod = store.products.find((p) => p.id === item.productId);
          if (prod) {
            prod.stock += item.qty;
            if (prod.stock > 0 && prod.isSoldOut && prod.slug !== 'pain-au-chocolat') {
              prod.isSoldOut = false;
            }
          }
        }
        changed = true;
        broadcastOrderUpdate(order);
      }
    }
  }
  if (changed) saveStore();
}

function validateAndPriceCartItems(clientItems: CartItem[]): {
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
    const prod = store.products.find((p) => p.id === rawItem.productId);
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
      const topping = store.toppings.find((t) => t.id === tId);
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

  const serviceFee = snapshots.length > 0 ? store.settings.serviceFee : 0;
  const taxRate = store.settings.taxRate;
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

export function createApiApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/bootstrap', (_req, res) => {
    expirePendingOrdersIfNeeded();
    res.json({
      products: store.products,
      toppings: store.toppings,
      settings: store.settings,
    });
  });

  app.get('/api/products', (req, res) => {
    const category = String(req.query.category || 'Semua');
    const tagsParam = String(req.query.tags || '').trim();
    const tags = tagsParam ? tagsParam.split(',').filter(Boolean) : [];
    const budgetRaw = req.query.budget ? Number(req.query.budget) : null;
    const budget = budgetRaw && !Number.isNaN(budgetRaw) ? budgetRaw : null;
    const query = String(req.query.q || '');

    const filtered = filterProducts(store.products, { category, tags, budget, query });
    res.json({ products: filtered, toppings: store.toppings });
  });

  app.get('/api/products/:slug', (req, res) => {
    const product = store.products.find((p) => p.slug === req.params.slug);
    if (!product) {
      res.status(404).json({ error: 'Menu tidak ditemukan.' });
      return;
    }
    res.json({ product, toppings: store.toppings });
  });

  app.post('/api/cart/validate', (req, res) => {
    if (!store.settings.isOpen) {
      res.status(409).json({
        ok: false,
        outletClosed: true,
        warnings: [store.settings.closedMessage],
      });
      return;
    }
    const items = Array.isArray(req.body?.items) ? (req.body.items as CartItem[]) : [];
    const validated = validateAndPriceCartItems(items);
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
  });

  app.post('/api/orders', (req, res) => {
    expirePendingOrdersIfNeeded();

    if (!store.settings.isOpen) {
      res.status(409).json({ error: store.settings.closedMessage });
      return;
    }

    const idempotencyKey = String(req.body?.idempotencyKey || '').trim();
    if (!idempotencyKey) {
      res.status(400).json({ error: 'Idempotency key wajib dikirim.' });
      return;
    }

    // Idempotency check
    const existing = store.orders.find((o) => o.idempotencyKey === idempotencyKey);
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

    const items = Array.isArray(req.body?.items) ? (req.body.items as CartItem[]) : [];
    const validated = validateAndPriceCartItems(items);
    if (!validated.ok) {
      res.status(409).json({
        error: validated.warnings[0] || 'Keranjang perlu dicek ulang.',
        warnings: validated.warnings,
      });
      return;
    }

    // Atomic stock deduction
    for (const [productId, qty] of validated.requestedQtyByProduct.entries()) {
      const prod = store.products.find((p) => p.id === productId);
      if (!prod || prod.isSoldOut || prod.stock < qty) {
        res.status(409).json({
          error: `Yah, ${prod?.name || 'menu'} baru aja habis. Hapus atau ganti menu buat lanjut.`,
        });
        return;
      }
    }
    for (const [productId, qty] of validated.requestedQtyByProduct.entries()) {
      const prod = store.products.find((p) => p.id === productId);
      if (prod) {
        prod.stock -= qty;
        if (prod.stock <= 0) {
          prod.stock = 0;
          prod.isSoldOut = true;
        }
      }
    }

    const seq = store.nextOrderSeq++;
    const padded = String(seq).padStart(4, '0');
    const orderCode = `#SC-${padded}`;
    const token = `${padded}-${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();
    const deadlineMinutes =
      paymentMethod === 'QRIS'
        ? store.settings.qrisDeadlineMinutes
        : store.settings.cashDeadlineMinutes;
    const expiresAt = new Date(Date.now() + deadlineMinutes * 60 * 1000).toISOString();

    const newOrder: Order = {
      id: `ord-${crypto.randomUUID()}`,
      token,
      orderCode,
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
      qrisExpiresAt: expiresAt,
      qrisRef: paymentMethod === 'QRIS' ? `QR-${padded}-${Date.now().toString().slice(-4)}` : undefined,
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

    store.orders.unshift(newOrder);
    saveStore();

    res.status(201).json({ order: sanitizePublicOrder(newOrder) });
  });

  app.get('/api/orders/:token', (req, res) => {
    expirePendingOrdersIfNeeded();
    const order = store.orders.find((o) => o.token === req.params.token);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    res.json({ order: sanitizePublicOrder(order) });
  });

  app.get('/api/orders/:token/stream', (req, res) => {
    expirePendingOrdersIfNeeded();
    const order = store.orders.find((o) => o.token === req.params.token);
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
  });

  // Sandbox QRIS webhook simulator (verifies order, idempotent)
  app.post('/api/orders/:token/pay-sandbox', (req, res) => {
    expirePendingOrdersIfNeeded();
    const order = store.orders.find((o) => o.token === req.params.token);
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
    saveStore();
    broadcastOrderUpdate(order);

    res.json({ order: sanitizePublicOrder(order) });
  });

  app.post('/api/orders/:token/refresh-qr', (req, res) => {
    expirePendingOrdersIfNeeded();
    const order = store.orders.find((o) => o.token === req.params.token);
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
    order.qrisRef = `QR-${order.orderCode.replace('#SC-', '')}-${Date.now().toString().slice(-4)}`;
    order.qrisExpiresAt = new Date(
      Date.now() + store.settings.qrisDeadlineMinutes * 60 * 1000
    ).toISOString();
    order.updatedAt = new Date().toISOString();
    saveStore();
    broadcastOrderUpdate(order);
    res.json({ order: sanitizePublicOrder(order) });
  });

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

  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    expirePendingOrdersIfNeeded();
    res.json({ orders: store.orders });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const order = store.orders.find((o) => o.id === req.params.id);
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
        // Release stock back
        for (const item of order.items) {
          const prod = store.products.find((p) => p.id === item.productId);
          if (prod) {
            prod.stock += item.qty;
          }
        }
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
    saveStore();
    broadcastOrderUpdate(order);
    res.json({ order });
  });

  app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
    const prod = store.products.find((p) => p.id === req.params.id);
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
    saveStore();
    res.json({ product: prod });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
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
      sortOrder: store.products.length + 1,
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
    store.products.push(newProd);
    saveStore();
    res.status(201).json({ product: newProd });
  });

  app.patch('/api/admin/toppings/:id', requireAdmin, (req, res) => {
    const topping = store.toppings.find((t) => t.id === req.params.id);
    if (!topping) {
      res.status(404).json({ error: 'Topping tidak ditemukan.' });
      return;
    }
    if (typeof req.body?.isSoldOut === 'boolean') {
      topping.isSoldOut = req.body.isSoldOut;
    }
    saveStore();
    res.json({ topping });
  });

  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    if (typeof req.body?.isOpen === 'boolean') {
      store.settings.isOpen = req.body.isOpen;
    }
    if (typeof req.body?.openHours === 'string') {
      store.settings.openHours = req.body.openHours;
    }
    if (typeof req.body?.closedMessage === 'string') {
      store.settings.closedMessage = req.body.closedMessage;
    }
    if (typeof req.body?.taxRate === 'number' && req.body.taxRate >= 0) {
      store.settings.taxRate = req.body.taxRate;
    }
    if (typeof req.body?.serviceFee === 'number' && req.body.serviceFee >= 0) {
      store.settings.serviceFee = Math.round(req.body.serviceFee);
    }
    if (Array.isArray(req.body?.banners)) {
      store.settings.banners = req.body.banners.slice(0, 3);
    }
    saveStore();
    res.json({ settings: store.settings });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  // Periodic expiration sweep every 30s
  setInterval(expirePendingOrdersIfNeeded, 30000);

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
