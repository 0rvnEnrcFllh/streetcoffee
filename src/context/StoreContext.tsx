import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_PRODUCTS, INITIAL_SETTINGS } from '../shared/seed';
import { computeCartTotals, computeItemPricing, getDefaultSelectedOptions } from '../shared/pricing';
import type { CartItem, OutletSettings, PaymentMethod, PickupMode, Product, SelectedOptions } from '../shared/types';

const CART_STORAGE_KEY = 'streetcoffee_cart_v1';
const CHECKOUT_DRAFT_KEY = 'streetcoffee_checkout_draft_v1';
const ACTIVE_ORDER_KEY = 'streetcoffee_active_order_v1';
const CART_TTL_MS = 24 * 60 * 60 * 1000;

export interface CheckoutDraft {
  customerName: string;
  whatsapp: string;
  pickupMode: PickupMode;
  tableNumber: string;
  paymentMethod: PaymentMethod;
  rememberProfile: boolean;
}

const DEFAULT_DRAFT: CheckoutDraft = {
  customerName: '',
  whatsapp: '',
  pickupMode: 'PICKUP',
  tableNumber: '',
  paymentMethod: 'QRIS',
  rememberProfile: true,
};

interface StoredCartPayload {
  savedAt: number;
  items: CartItem[];
}

function loadCartFromStorage(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredCartPayload;
    if (!parsed || !Array.isArray(parsed.items)) return [];
    if (Date.now() - parsed.savedAt > CART_TTL_MS) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      return [];
    }
    return parsed.items;
  } catch {
    return [];
  }
}

function loadCheckoutDraft(): CheckoutDraft {
  try {
    const raw = window.localStorage.getItem(CHECKOUT_DRAFT_KEY);
    if (!raw) return DEFAULT_DRAFT;
    const parsed = JSON.parse(raw) as Partial<CheckoutDraft>;
    return { ...DEFAULT_DRAFT, ...parsed };
  } catch {
    return DEFAULT_DRAFT;
  }
}

function loadActiveOrderToken(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_ORDER_KEY);
  } catch {
    return null;
  }
}

export interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface StoreContextValue {
  pathname: string;
  search: string;
  navigate: (to: string) => void;
  products: Product[];
  settings: OutletSettings;
  refreshCatalog: () => Promise<void>;
  cart: CartItem[];
  totals: ReturnType<typeof computeCartTotals>;
  addToCart: (
    product: Product,
    selectedOptions?: SelectedOptions,
    qty?: number,
    note?: string,
    editItemId?: string,
  ) => { ok: boolean; error?: string };
  updateCartItemQty: (itemId: string, deltaOrNext: number, isAbsolute?: boolean) => void;
  removeCartItem: (itemId: string) => void;
  clearCart: () => void;
  undoRemove: () => void;
  canUndo: boolean;
  toast: ToastState | null;
  showToast: (toast: ToastState) => void;
  dismissToast: () => void;
  checkoutDraft: CheckoutDraft;
  setCheckoutDraft: React.Dispatch<React.SetStateAction<CheckoutDraft>>;
  activeOrderToken: string | null;
  setActiveOrderToken: (token: string | null) => void;
  adminToken: string | null;
  setAdminToken: (token: string | null) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function normalizeOptionsKey(opts: SelectedOptions): string {
  const sortedToppings = [...(opts.toppings || [])].sort();
  return JSON.stringify({
    size: opts.size || '',
    temp: opts.temp || '',
    sugar: opts.sugar || '',
    ice: opts.ice || '',
    spice: opts.spice || '',
    toppings: sortedToppings,
  });
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  }));

  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [settings, setSettings] = useState<OutletSettings>(INITIAL_SETTINGS);
  const [cart, setCart] = useState<CartItem[]>(loadCartFromStorage);
  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutDraft>(loadCheckoutDraft);
  const [activeOrderToken, setActiveOrderTokenState] = useState<string | null>(loadActiveOrderToken);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [deletedBackup, setDeletedBackup] = useState<{ item: CartItem; index: number } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    if (url.pathname + url.search !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', url.pathname + url.search);
      setLocationState({ pathname: url.pathname, search: url.search });
      window.scrollTo({ top: 0 });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/products');
      if (!res.ok) return;
      const data = (await res.json()) as { products?: Product[]; settings?: OutletSettings };
      if (Array.isArray(data.products)) setProducts(data.products);
      if (data.settings) setSettings(data.settings);
    } catch {
      // Keep local fallback if offline
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    try {
      const payload: StoredCartPayload = { savedAt: Date.now(), items: cart };
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(checkoutDraft));
    } catch {
      // ignore
    }
  }, [checkoutDraft]);

  const setActiveOrderToken = useCallback((token: string | null) => {
    setActiveOrderTokenState(token);
    try {
      if (token) {
        window.localStorage.setItem(ACTIVE_ORDER_KEY, token);
      } else {
        window.localStorage.removeItem(ACTIVE_ORDER_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  const addToCart = useCallback(
    (
      product: Product,
      selectedOptions?: SelectedOptions,
      qty = 1,
      note = '',
      editItemId?: string,
    ): { ok: boolean; error?: string } => {
      const options = selectedOptions ?? getDefaultSelectedOptions(product);
      const pricing = computeItemPricing(product, options);
      if (!pricing.valid) {
        return { ok: false, error: pricing.error };
      }

      const cleanNote = note.trim().slice(0, 100);
      const cleanQty = Math.max(1, Math.min(20, Math.floor(qty)));
      const optsKey = normalizeOptionsKey(options);

      setCart((prev) => {
        const list = editItemId ? prev.filter((item) => item.id !== editItemId) : [...prev];
        const matchIdx = list.findIndex(
          (item) =>
            item.productId === product.id &&
            item.note === cleanNote &&
            normalizeOptionsKey(item.selectedOptions) === optsKey,
        );

        if (matchIdx >= 0) {
          const existing = list[matchIdx];
          list[matchIdx] = {
            ...existing,
            qty: Math.min(20, existing.qty + cleanQty),
            unitBasePrice: pricing.unitBasePrice,
            unitAddonPrice: pricing.unitAddonPrice,
            unitTotalPrice: pricing.unitTotalPrice,
            variantSummary: pricing.variantSummary,
          };
          return list;
        }

        const newItem: CartItem = {
          id: editItemId || `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          slug: product.slug,
          name: product.name,
          image: product.image,
          category: product.category,
          selectedOptions: options,
          note: cleanNote,
          qty: cleanQty,
          unitBasePrice: pricing.unitBasePrice,
          unitAddonPrice: pricing.unitAddonPrice,
          unitTotalPrice: pricing.unitTotalPrice,
          variantSummary: pricing.variantSummary,
        };
        return [...list, newItem];
      });

      return { ok: true };
    },
    [],
  );

  const updateCartItemQty = useCallback((itemId: string, deltaOrNext: number, isAbsolute = false) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const nextQty = isAbsolute ? deltaOrNext : item.qty + deltaOrNext;
        return { ...item, qty: Math.max(1, Math.min(20, nextQty)) };
      }),
    );
  }, []);

  const removeCartItem = useCallback((itemId: string) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.id === itemId);
      if (idx === -1) return prev;
      const removed = prev[idx];
      setDeletedBackup({ item: removed, index: idx });
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => {
        setDeletedBackup(null);
      }, 5000);
      return prev.filter((i) => i.id !== itemId);
    });
  }, []);

  const undoRemove = useCallback(() => {
    if (!deletedBackup) return;
    const backup = deletedBackup;
    setDeletedBackup(null);
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setCart((prev) => {
      const next = [...prev];
      const insertAt = Math.min(backup.index, next.length);
      next.splice(insertAt, 0, backup.item);
      return next;
    });
  }, [deletedBackup]);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const totals = useMemo(() => computeCartTotals(cart, settings), [cart, settings]);

  const value: StoreContextValue = {
    pathname: locationState.pathname,
    search: locationState.search,
    navigate,
    products,
    settings,
    refreshCatalog,
    cart,
    totals,
    addToCart,
    updateCartItemQty,
    removeCartItem,
    clearCart,
    undoRemove,
    canUndo: deletedBackup !== null,
    toast,
    showToast,
    dismissToast,
    checkoutDraft,
    setCheckoutDraft,
    activeOrderToken,
    setActiveOrderToken,
    adminToken,
    setAdminToken,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
