export type CategoryName = 'Kopi' | 'Non-Kopi' | 'Makanan Berat' | 'Camilan';

export type TagName = 'Best Seller' | 'Pedas' | 'Vegan';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'RECEIVED'
  | 'PREPARING'
  | 'READY'
  | 'COMPLETED'
  | 'EXPIRED'
  | 'CANCELLED';

export type PaymentStatus = 'UNPAID' | 'PAID' | 'REFUND_PENDING' | 'REFUNDED';

export type PaymentMethod = 'QRIS' | 'CASHIER';

export type PickupMode = 'PICKUP' | 'DINE_IN';

export interface OptionChoice {
  id: string;
  label: string;
  delta: number;
  available: boolean;
  isNonVegan?: boolean;
  description?: string;
  volumeMl?: number;
}

export type OptionGroupKey = 'size' | 'temp' | 'sugar' | 'ice' | 'topping' | 'spice';

export interface OptionGroup {
  id: string;
  key: OptionGroupKey;
  label: string;
  required: boolean;
  maxSelect: number;
  defaultChoiceId?: string;
  showOnlyWhenTemp?: 'Iced' | 'Hot';
  choices: OptionChoice[];
}

export interface ProductGuideNotes {
  sizeInfo?: string;
  tempInfo?: string;
  sugarInfo?: string;
  iceInfo?: string;
  toppingInfo?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: CategoryName;
  basePrice: number;
  description: string;
  image: string;
  tags: TagName[];
  available: boolean;
  sortOrder: number;
  mainIngredients: string;
  allergens: string;
  guideNotes: ProductGuideNotes;
  optionGroups: OptionGroup[];
}

export interface SelectedOptions {
  size?: string;
  temp?: string;
  sugar?: string;
  ice?: string;
  toppings: string[];
  spice?: string;
}

export interface CartItem {
  id: string;
  productId: string;
  slug: string;
  name: string;
  image: string;
  category: CategoryName;
  selectedOptions: SelectedOptions;
  note: string;
  qty: number;
  unitBasePrice: number;
  unitAddonPrice: number;
  unitTotalPrice: number;
  variantSummary: string;
}

export interface PromoBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  active: boolean;
}

export interface OutletSettings {
  isOpen: boolean;
  openHoursText: string;
  nextOpenText: string;
  taxRatePercent: number;
  serviceFee: number;
  address: string;
  phone: string;
  email: string;
  banners: PromoBanner[];
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  timestamp: string;
  label: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  token: string;
  customerName: string;
  maskedPhone: string;
  phone?: string;
  pickupMode: PickupMode;
  tableNumber?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  cancelReason?: string;
  complaintTags: string[];
  estimatedMinutes?: number;
  items: CartItem[];
  subtotalMenu: number;
  subtotalAddon: number;
  serviceFee: number;
  taxAmount: number;
  grandTotal: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  statusHistory: StatusHistoryEntry[];
}

export interface CatalogFilters {
  category: CategoryName | 'Semua';
  tags: TagName[];
  budget: number | null;
  query: string;
}
