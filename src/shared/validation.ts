import type { CatalogFilters, OrderStatus, PickupMode, Product } from './types';

export function getCheapestProductPrice(product: Product): number {
  let minTotal = product.basePrice;
  for (const group of product.optionGroups) {
    if (!group.required || group.key === 'topping' || group.showOnlyWhenTemp) continue;
    const availableChoices = group.choices.filter((c) => c.available);
    if (availableChoices.length > 0) {
      const minDelta = Math.min(...availableChoices.map((c) => c.delta));
      minTotal += minDelta;
    }
  }
  return minTotal;
}

export function isProductSoldOut(product: Product): boolean {
  if (!product.available) return true;
  for (const group of product.optionGroups) {
    if (group.required && !group.showOnlyWhenTemp) {
      if (!group.choices.some((c) => c.available)) {
        return true;
      }
    }
  }
  return false;
}

export function filterProducts(products: Product[], filters: CatalogFilters): Product[] {
  const q = filters.query.trim().toLowerCase();

  const filtered = products.filter((product) => {
    const matchCategory = filters.category === 'Semua' || product.category === filters.category;
    if (!matchCategory) return false;

    const matchTags = filters.tags.every((tag) => product.tags.includes(tag));
    if (!matchTags) return false;

    const effectivePrice = getCheapestProductPrice(product);
    const matchBudget = filters.budget === null || effectivePrice <= filters.budget;
    if (!matchBudget) return false;

    if (q) {
      const hay = `${product.name} ${product.description} ${product.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  // Sort available items first by sortOrder, sold-out items at the bottom (PRD CT-09)
  return filtered.sort((a, b) => {
    const aOut = isProductSoldOut(a) ? 1 : 0;
    const bOut = isProductSoldOut(b) ? 1 : 0;
    if (aOut !== bOut) return aOut - bOut;
    return a.sortOrder - b.sortOrder;
  });
}

export function isValidIndonesianPhone(raw: string): boolean {
  const cleaned = raw.replace(/[\s-]/g, '');
  return /^(08\d{8,12}|\+628\d{8,12})$/.test(cleaned);
}

export function maskPhoneNumber(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, '');
  if (cleaned.length <= 6) return '***';
  const head = cleaned.slice(0, 4);
  const tail = cleaned.slice(-4);
  return `${head}****${tail}`;
}

export function validateCheckoutStep1(input: {
  customerName: string;
  whatsapp: string;
  pickupMode: PickupMode;
  tableNumber: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.customerName.trim()) {
    errors.customerName = 'Isi nama dulu ya, biar pesanan lo nggak ketuker.';
  }

  if (!isValidIndonesianPhone(input.whatsapp)) {
    errors.whatsapp = 'Nomornya belum pas. Contoh: 081234567890.';
  }

  if (input.pickupMode === 'DINE_IN' && !input.tableNumber.trim()) {
    errors.tableNumber = 'Isi nomor meja. Cek angka yang ada di meja lo.';
  }

  return errors;
}

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['RECEIVED', 'EXPIRED', 'CANCELLED'],
  RECEIVED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  EXPIRED: [],
  CANCELLED: [],
};

export function isValidOrderTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getStatusLabel(status: OrderStatus, pickupMode?: PickupMode): string {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 'Menunggu pembayaran';
    case 'RECEIVED':
      return 'Pesanan masuk ✅';
    case 'PREPARING':
      return 'Lagi diracik ☕';
    case 'READY':
      return pickupMode === 'DINE_IN'
        ? 'Siap diantar ke meja 🔥'
        : 'Siap diambil 🔥';
    case 'COMPLETED':
      return 'Selesai. Enjoy!';
    case 'EXPIRED':
      return 'Waktu bayar habis';
    case 'CANCELLED':
      return 'Pesanan dibatalkan';
  }
}
