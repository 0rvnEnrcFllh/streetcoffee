import type {
  CartItem,
  OrderMethod,
  OrderStatus,
  PaymentMethod,
  Product,
  SelectedVariant,
  Topping,
} from './types';

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  return `${sign}Rp${abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '');
  if (digits.length <= 6) return digits;
  const start = digits.slice(0, 4);
  const end = digits.slice(-4);
  return `${start}••••${end}`;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[\s-]/g, '').trim();
}

export function isValidIndonesianPhone(phone: string): boolean {
  const cleaned = normalizePhone(phone);
  return /^(08\d{8,12}|\+628\d{8,12})$/.test(cleaned);
}

export function validateCheckoutStep1(input: {
  name: string;
  phone: string;
  method: OrderMethod;
  tableNumber: string;
}): {
  valid: boolean;
  errors: {
    name?: string;
    phone?: string;
    tableNumber?: string;
  };
} {
  const errors: { name?: string; phone?: string; tableNumber?: string } = {};

  if (!input.name.trim()) {
    errors.name = 'Isi nama dulu ya, biar pesanan lo nggak ketuker.';
  }

  if (!isValidIndonesianPhone(input.phone)) {
    errors.phone = 'Nomornya belum pas. Contoh: 081234567890.';
  }

  if (input.method === 'Dine-in' && !input.tableNumber.trim()) {
    errors.tableNumber = 'Isi nomor meja. Cek angka yang ada di meja lo.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCheckoutStep2(paymentMethod: PaymentMethod | null): {
  valid: boolean;
  error?: string;
} {
  if (!paymentMethod) {
    return {
      valid: false,
      error: 'Pilih QRIS atau bayar di kasir buat lanjut.',
    };
  }
  return { valid: true };
}

export function getCheapestAvailablePrice(product: Product): number {
  let minSizeDelta = 0;
  if (product.sizes && product.sizes.length > 0) {
    const availableSizes = product.sizes.filter((s) => !s.isSoldOut);
    if (availableSizes.length > 0) {
      minSizeDelta = Math.min(...availableSizes.map((s) => s.priceDelta));
    }
  }
  let minSpiceDelta = 0;
  if (product.spiceLevels && product.spiceLevels.length > 0) {
    const availableSpice = product.spiceLevels.filter((s) => !s.isSoldOut);
    if (availableSpice.length > 0) {
      minSpiceDelta = Math.min(...availableSpice.map((s) => s.priceDelta));
    }
  }
  return product.basePrice + minSizeDelta + minSpiceDelta;
}

export function getDefaultVariant(
  product: Product,
  toppings: Topping[]
): { variant: SelectedVariant; hasRequiredAvailable: boolean } {
  const pickChoice = (choices?: Product['sizes']) => {
    if (!choices || choices.length === 0) return { choice: undefined, ok: true };
    const available = choices.filter((c) => !c.isSoldOut);
    if (available.length === 0) return { choice: undefined, ok: false };
    const def = available.find((c) => c.isDefault) || available[0];
    return { choice: def, ok: true };
  };

  const sizeRes = pickChoice(product.sizes);
  const tempRes = pickChoice(product.temps);
  const sugarRes = pickChoice(product.sugars);
  const isHot = tempRes.choice?.id === 'hot' || tempRes.choice?.label === 'Hot';
  const iceRes = isHot ? { choice: undefined, ok: true } : pickChoice(product.ices);
  const spiceRes = pickChoice(product.spiceLevels);

  const hasRequiredAvailable =
    sizeRes.ok && tempRes.ok && sugarRes.ok && iceRes.ok && spiceRes.ok;

  const variant: SelectedVariant = {
    sizeId: sizeRes.choice?.id,
    sizeLabel: sizeRes.choice?.label,
    sizeDelta: sizeRes.choice?.priceDelta || 0,
    tempId: tempRes.choice?.id,
    tempLabel: tempRes.choice?.label,
    sugarId: sugarRes.choice?.id,
    sugarLabel: sugarRes.choice?.label,
    iceId: iceRes.choice?.id,
    iceLabel: iceRes.choice?.label,
    spiceId: spiceRes.choice?.id,
    spiceLabel: spiceRes.choice?.label,
    spiceDelta: spiceRes.choice?.priceDelta || 0,
    toppingIds: [],
    toppingLabels: [],
    toppingTotal: 0,
  };

  void toppings;
  return { variant, hasRequiredAvailable };
}

export function buildVariantSummary(category: Product['category'], variant: SelectedVariant): string {
  const parts: string[] = [];
  if (variant.sizeLabel) parts.push(variant.sizeLabel);
  if (variant.tempLabel) parts.push(variant.tempLabel);
  if (variant.sugarLabel) parts.push(`${variant.sugarLabel} gula`);
  if (variant.iceLabel && variant.tempLabel !== 'Hot') parts.push(`${variant.iceLabel} es`);
  if (variant.spiceLabel) parts.push(variant.spiceLabel);
  if (variant.toppingLabels.length > 0) parts.push(...variant.toppingLabels);
  if (parts.length === 0) return category;
  return parts.join(' · ');
}

export function buildCartMergeKey(
  productId: string,
  variant: SelectedVariant,
  note: string
): string {
  const sortedToppings = [...variant.toppingIds].sort().join(',');
  return [
    productId,
    variant.sizeId || '',
    variant.tempId || '',
    variant.sugarId || '',
    variant.iceId || '',
    variant.spiceId || '',
    sortedToppings,
    note.trim(),
  ].join('|');
}

export function calculateCartBreakdown(
  items: CartItem[],
  taxRate: number,
  serviceFee: number
): {
  totalQty: number;
  subtotalMenu: number;
  subtotalAddon: number;
  serviceFee: number;
  tax: number;
  total: number;
} {
  let totalQty = 0;
  let subtotalMenu = 0;
  let subtotalAddon = 0;

  for (const item of items) {
    const unitBase = item.basePrice + item.variant.sizeDelta + item.variant.spiceDelta;
    const unitAddon = item.variant.toppingTotal;
    totalQty += item.qty;
    subtotalMenu += unitBase * item.qty;
    subtotalAddon += unitAddon * item.qty;
  }

  const appliedServiceFee = items.length > 0 ? serviceFee : 0;
  const taxableBase = subtotalMenu + subtotalAddon + appliedServiceFee;
  const tax = Math.round(taxableBase * taxRate);
  const total = subtotalMenu + subtotalAddon + appliedServiceFee + tax;

  return {
    totalQty,
    subtotalMenu,
    subtotalAddon,
    serviceFee: appliedServiceFee,
    tax,
    total,
  };
}

export function filterProducts(
  products: Product[],
  filters: {
    category: string;
    tags: string[];
    budget: number | null;
    query: string;
  }
): Product[] {
  const q = filters.query.trim().toLowerCase();

  const matched = products.filter((p) => {
    const matchCategory = filters.category === 'Semua' || p.category === filters.category;
    const matchTags = filters.tags.every((t) => p.tags.includes(t as Product['tags'][number]));
    const minPrice = getCheapestAvailablePrice(p);
    const matchBudget = !filters.budget || minPrice <= filters.budget;
    const haystack = `${p.name} ${p.description} ${p.searchKeywords}`.toLowerCase();
    const matchQuery = !q || haystack.includes(q);
    return matchCategory && matchTags && matchBudget && matchQuery;
  });

  // Sort sold-out items to the bottom while preserving admin sortOrder
  return [...matched].sort((a, b) => {
    const aOut = a.isSoldOut || a.stock <= 0 ? 1 : 0;
    const bOut = b.isSoldOut || b.stock <= 0 ? 1 : 0;
    if (aOut !== bOut) return aOut - bOut;
    return a.sortOrder - b.sortOrder;
  });
}

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['RECEIVED', 'EXPIRED', 'CANCELLED'],
  RECEIVED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  EXPIRED: [],
  CANCELLED: [],
};

export const ORDER_STATUS_USER_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Menunggu pembayaran',
  RECEIVED: 'Pesanan masuk',
  PREPARING: 'Lagi diracik',
  READY: 'Siap diambil',
  COMPLETED: 'Selesai. Enjoy!',
  EXPIRED: 'Waktu bayar habis',
  CANCELLED: 'Pesanan dibatalkan',
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}
