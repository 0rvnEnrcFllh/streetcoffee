export type Category = 'Kopi' | 'Non-Kopi' | 'Makanan Berat' | 'Camilan';
export type ProductTag = 'Best Seller' | 'Pedas' | 'Vegan';

export type OrderMethod = 'Pickup' | 'Dine-in';
export type PaymentMethod = 'QRIS' | 'Kasir';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'RECEIVED'
  | 'PREPARING'
  | 'READY'
  | 'COMPLETED'
  | 'EXPIRED'
  | 'CANCELLED';

export type PaymentStatus = 'UNPAID' | 'PAID' | 'REFUND_PENDING' | 'REFUNDED';

export interface OptionChoice {
  id: string;
  label: string;
  priceDelta: number;
  isDefault?: boolean;
  isSoldOut?: boolean;
  volumeMl?: number;
}

export interface ProductGuide {
  regularVolumeMl?: number;
  largeVolumeMl?: number;
  sugarNote: string;
  iceNote?: string;
  tempNote?: string;
  spiceNote?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: Category;
  tags: ProductTag[];
  basePrice: number;
  image: string;
  isSoldOut: boolean;
  stock: number;
  sortOrder: number;
  searchKeywords: string;
  ingredients: string[];
  allergens: string[];
  guide: ProductGuide;
  sizes?: OptionChoice[];
  temps?: OptionChoice[];
  sugars?: OptionChoice[];
  ices?: OptionChoice[];
  spiceLevels?: OptionChoice[];
  allowedToppingIds?: string[];
}

export interface Topping {
  id: string;
  name: string;
  price: number;
  isSoldOut: boolean;
  isVegan: boolean;
  allergens: string[];
  description: string;
}

export interface SelectedVariant {
  sizeId?: string;
  sizeLabel?: string;
  sizeDelta: number;
  tempId?: string;
  tempLabel?: string;
  sugarId?: string;
  sugarLabel?: string;
  iceId?: string;
  iceLabel?: string;
  spiceId?: string;
  spiceLabel?: string;
  spiceDelta: number;
  toppingIds: string[];
  toppingLabels: string[];
  toppingTotal: number;
}

export interface CartItem {
  id: string;
  productId: string;
  slug: string;
  name: string;
  category: Category;
  image: string;
  basePrice: number;
  qty: number;
  note: string;
  variant: SelectedVariant;
}

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  category: Category;
  image: string;
  qty: number;
  unitBase: number;
  unitAddon: number;
  lineTotal: number;
  variantSummary: string;
  note: string;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  label: string;
  timestamp: string;
  note?: string;
}

export interface Order {
  id: string;
  token: string;
  orderCode: string;
  idempotencyKey: string;
  customerName: string;
  customerPhone: string;
  maskedPhone: string;
  method: OrderMethod;
  tableNumber?: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  items: OrderItemSnapshot[];
  subtotalMenu: number;
  subtotalAddon: number;
  serviceFee: number;
  taxRate: number;
  tax: number;
  total: number;
  estimatedMinutes?: number;
  cancelReason?: string;
  complaintTag?: string;
  qrisExpiresAt?: string;
  qrisRef?: string;
  paymentProvider?: 'midtrans';
  midtransOrderId?: string;
  midtransTransactionId?: string;
  qrisImageUrl?: string;
  paymentAttempt?: number;
  paymentRawStatus?: string;
  createdAt: string;
  updatedAt: string;
  history: OrderStatusHistoryEntry[];
}

export interface OutletSettings {
  name: string;
  isOpen: boolean;
  closedMessage: string;
  openHours: string;
  address: string;
  phone: string;
  email: string;
  taxRate: number;
  serviceFee: number;
  qrisDeadlineMinutes: number;
  cashDeadlineMinutes: number;
  banners: {
    id: string;
    text: string;
    active: boolean;
  }[];
}

export interface StoreState {
  products: Product[];
  toppings: Topping[];
  orders: Order[];
  settings: OutletSettings;
  nextOrderSeq: number;
}
