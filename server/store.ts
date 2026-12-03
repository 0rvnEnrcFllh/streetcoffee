import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { INITIAL_PRODUCTS, INITIAL_SETTINGS } from '../src/shared/seed';
import type { OrderRecord, OrderStatus, OutletSettings, Product } from '../src/shared/types';

export interface AdminCredential {
  salt: string;
  hash: string;
}

export interface PersistedStore {
  products: Product[];
  settings: OutletSettings;
  orders: OrderRecord[];
  idempotencyMap: Record<string, string>;
  nextOrderSeq: number;
  adminCredential?: AdminCredential;
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'streetcoffee-data')
  : path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

function createSeedOrders(): OrderRecord[] {
  const now = new Date();
  const t1 = new Date(now.getTime() - 7 * 60 * 1000).toISOString();
  const t2 = new Date(now.getTime() - 2 * 60 * 1000).toISOString();
  const exp = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

  return [
    {
      id: 'ord-demo-0142',
      orderNumber: '#SC-0142',
      token: 'demo-sc-0142',
      customerName: 'Tamu StreetCoffee',
      maskedPhone: '0812****7890',
      pickupMode: 'PICKUP',
      paymentMethod: 'QRIS',
      paymentStatus: 'PAID',
      status: 'PREPARING',
      complaintTags: [],
      estimatedMinutes: 8,
      items: [
        {
          id: 'item-1',
          productId: 'prod-kopi-susu-street',
          slug: 'kopi-susu-street',
          name: 'Kopi Susu Street',
          image: INITIAL_PRODUCTS[0].image,
          category: 'Kopi',
          selectedOptions: {
            size: 'size-lrg',
            temp: 'temp-iced',
            sugar: 'sugar-50',
            ice: 'ice-normal',
            toppings: ['top-boba'],
          },
          note: '',
          qty: 2,
          unitBasePrice: 27000,
          unitAddonPrice: 6000,
          unitTotalPrice: 33000,
          variantSummary: 'Large · Iced · 50% gula · Es Normal · Boba',
        },
        {
          id: 'item-2',
          productId: 'prod-kentang-goreng-herb',
          slug: 'kentang-goreng-herb',
          name: 'Kentang Goreng Herb',
          image: INITIAL_PRODUCTS[6].image,
          category: 'Camilan',
          selectedOptions: {
            size: 'size-reg',
            spice: 'sauce-sambal',
            toppings: [],
          },
          note: '',
          qty: 1,
          unitBasePrice: 18000,
          unitAddonPrice: 0,
          unitTotalPrice: 18000,
          variantSummary: 'Regular · Sambal',
        },
      ],
      subtotalMenu: 72000,
      subtotalAddon: 12000,
      serviceFee: 0,
      taxAmount: 8400,
      grandTotal: 92400,
      createdAt: t1,
      updatedAt: t2,
      expiresAt: exp,
      statusHistory: [
        { status: 'RECEIVED', timestamp: t1, label: 'Pesanan masuk ✅' },
        { status: 'PREPARING', timestamp: t2, label: 'Lagi diracik ☕' },
      ],
    },
    {
      id: 'ord-demo-0141',
      orderNumber: '#SC-0141',
      token: 'demo-sc-0141',
      customerName: 'Tamu StreetCoffee',
      maskedPhone: '0813****2211',
      pickupMode: 'PICKUP',
      paymentMethod: 'QRIS',
      paymentStatus: 'PAID',
      status: 'READY',
      complaintTags: [],
      estimatedMinutes: 0,
      items: [
        {
          id: 'item-3',
          productId: 'prod-matcha-oat-latte',
          slug: 'matcha-oat-latte',
          name: 'Matcha Oat Latte',
          image: INITIAL_PRODUCTS[2].image,
          category: 'Non-Kopi',
          selectedOptions: {
            size: 'size-reg',
            temp: 'temp-iced',
            sugar: 'sugar-50',
            ice: 'ice-less',
            toppings: [],
          },
          note: '',
          qty: 1,
          unitBasePrice: 28000,
          unitAddonPrice: 0,
          unitTotalPrice: 28000,
          variantSummary: 'Regular · Iced · 50% gula · Es Less',
        },
      ],
      subtotalMenu: 28000,
      subtotalAddon: 0,
      serviceFee: 0,
      taxAmount: 2800,
      grandTotal: 30800,
      createdAt: t1,
      updatedAt: t2,
      expiresAt: exp,
      statusHistory: [
        { status: 'RECEIVED', timestamp: t1, label: 'Pesanan masuk ✅' },
        { status: 'PREPARING', timestamp: t1, label: 'Lagi diracik ☕' },
        { status: 'READY', timestamp: t2, label: 'Siap diambil 🔥' },
      ],
    },
  ];
}

function loadStore(): PersistedStore {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PersistedStore;
      if (parsed && Array.isArray(parsed.products) && parsed.settings && Array.isArray(parsed.orders)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed store if file is unreadable
  }

  const initial: PersistedStore = {
    products: structuredClone(INITIAL_PRODUCTS),
    settings: structuredClone(INITIAL_SETTINGS),
    orders: createSeedOrders(),
    idempotencyMap: {},
    nextOrderSeq: 143,
  };
  saveStore(initial);
  return initial;
}

export function saveStore(data: PersistedStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export const store: PersistedStore = loadStore();

export function sanitizeOrderForPublic(order: OrderRecord): Omit<OrderRecord, 'phone'> {
  const { phone: _omit, ...safe } = order;
  return safe;
}

export function hashPasscode(passcode: string, salt?: string): AdminCredential {
  const usedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

export function verifyPasscode(passcode: string, credential: AdminCredential): boolean {
  const derived = crypto.scryptSync(passcode, credential.salt, 64);
  const expected = Buffer.from(credential.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export type OrderListener = (order: OrderRecord) => void;
const orderListeners = new Map<string, Set<OrderListener>>();
const adminOrderListeners = new Set<() => void>();

export function subscribeOrder(token: string, listener: OrderListener): () => void {
  let set = orderListeners.get(token);
  if (!set) {
    set = new Set();
    orderListeners.set(token, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      orderListeners.delete(token);
    }
  };
}

export function subscribeAdminOrders(listener: () => void): () => void {
  adminOrderListeners.add(listener);
  return () => {
    adminOrderListeners.delete(listener);
  };
}

export function notifyOrderUpdated(order: OrderRecord): void {
  const set = orderListeners.get(order.token);
  if (set) {
    for (const listener of set) {
      listener(order);
    }
  }
  for (const listener of adminOrderListeners) {
    listener();
  }
}

export function expirePendingOrdersIfNeeded(): void {
  const nowMs = Date.now();
  let changed = false;
  for (const order of store.orders) {
    if (order.status === 'PENDING_PAYMENT' && new Date(order.expiresAt).getTime() <= nowMs) {
      const ts = new Date().toISOString();
      order.status = 'EXPIRED';
      order.updatedAt = ts;
      order.statusHistory.push({
        status: 'EXPIRED',
        timestamp: ts,
        label: 'Waktu bayar habis',
      });
      notifyOrderUpdated(order);
      changed = true;
    }
  }
  if (changed) {
    saveStore(store);
  }
}

export function formatOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 'Menunggu pembayaran';
    case 'RECEIVED':
      return 'Pesanan masuk ✅';
    case 'PREPARING':
      return 'Lagi diracik ☕';
    case 'READY':
      return 'Siap diambil 🔥';
    case 'COMPLETED':
      return 'Selesai. Enjoy!';
    case 'EXPIRED':
      return 'Waktu bayar habis';
    case 'CANCELLED':
      return 'Pesanan dibatalkan';
  }
}
