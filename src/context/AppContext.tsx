import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCartMergeKey,
  calculateCartBreakdown,
  getDefaultVariant,
} from '../shared/pricing';
import { INITIAL_PRODUCTS, INITIAL_SETTINGS, INITIAL_TOPPINGS } from '../shared/seed';
import { scrollToElement, scrollToTop } from '../lib/smoothScroll';
import type {
  CartItem,
  OrderMethod,
  OutletSettings,
  PaymentMethod,
  Product,
  SelectedVariant,
  Topping,
} from '../shared/types';

const CART_STORAGE_KEY = 'streetcoffee_cart_v1';
const CHECKOUT_STORAGE_KEY = 'streetcoffee_checkout_v1';
const ACTIVE_ORDER_KEY = 'streetcoffee_active_order_v1';
const CART_TTL_MS = 24 * 60 * 60 * 1000;

export interface CheckoutDraft {
  step: 1 | 2 | 3;
  name: string;
  phone: string;
  method: OrderMethod;
  tableNumber: string;
  paymentMethod: PaymentMethod | null;
  saveDetails: boolean;
}

const DEFAULT_CHECKOUT_DRAFT: CheckoutDraft = {
  step: 1,
  name: '',
  phone: '',
  method: 'Pickup',
  tableNumber: '',
  paymentMethod: 'QRIS',
  saveDetails: true,
};

interface ToastState {
  message: string;
  actionLabel?: string;
  actionPath?: string;
}

interface AppContextValue {
  products: Product[];
  toppings: Topping[];
  settings: OutletSettings;
  loading: boolean;
  refreshCatalog: () => Promise<void>;
  pathname: string;
  search: string;
  navigate: (to: string, opts?: { replace?: boolean; scroll?: boolean }) => void;
  cart: CartItem[];
  cartSummary: ReturnType<typeof calculateCartBreakdown>;
  addToCart: (input: {
    product: Product;
    variant: SelectedVariant;
    qty: number;
    note: string;
    replaceItemId?: string;
  }) => void;
  addOneTap: (product: Product) => void;
  updateCartQty: (itemId: string, delta: number) => void;
  removeCartItem: (itemId: string) => void;
  undoRemove: () => void;
  canUndoRemove: boolean;
  clearCart: () => void;
  checkoutDraft: CheckoutDraft;
  setCheckoutDraft: React.Dispatch<React.SetStateAction<CheckoutDraft>>;
  activeOrderToken: string | null;
  setActiveOrderToken: (token: string | null) => void;
  toast: ToastState | null;
  dismissToast: () => void;
  showToast: (toast: ToastState) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadCartFromStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { savedAt: number; items: CartItem[] };
    if (!parsed.savedAt || Date.now() - parsed.savedAt > CART_TTL_MS) {
      localStorage.removeItem(CART_STORAGE_KEY);
      return [];
    }
    return Array.isArray(parsed.items) ? parsed.items : [];
  } catch {
    return [];
  }
}

function loadCheckoutDraft(): CheckoutDraft {
  try {
    const raw = localStorage.getItem(CHECKOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_CHECKOUT_DRAFT;
    return { ...DEFAULT_CHECKOUT_DRAFT, ...(JSON.parse(raw) as Partial<CheckoutDraft>) };
  } catch {
    return DEFAULT_CHECKOUT_DRAFT;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [toppings, setToppings] = useState<Topping[]>(INITIAL_TOPPINGS);
  const [settings, setSettings] = useState<OutletSettings>(INITIAL_SETTINGS);
  const [loading, setLoading] = useState<boolean>(true);

  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [search, setSearch] = useState<string>(() => window.location.search || '');

  const [cart, setCart] = useState<CartItem[]>(loadCartFromStorage);
  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutDraft>(loadCheckoutDraft);
  const [activeOrderToken, setActiveOrderTokenState] = useState<string | null>(() => {
    try {
      const val = localStorage.getItem(ACTIVE_ORDER_KEY);
      // ponytail: reset stale order tokens from seed demo, upgrade via real order creation.
      if (val === 'SC-0142') {
        localStorage.removeItem(ACTIVE_ORDER_KEY);
        return null;
      }
      return val;
    } catch {
      return null;
    }
  });

  const [deletedBackup, setDeletedBackup] = useState<{ item: CartItem; index: number } | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const refreshCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) return;
      const data = (await res.json()) as {
        products: Product[];
        toppings: Topping[];
        settings: OutletSettings;
      };
      setProducts(data.products);
      setToppings(data.toppings);
      setSettings(data.settings);
    } catch {
      // Keep current state if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
      setSearch(window.location.search || '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ savedAt: Date.now(), items: cart })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(checkoutDraft));
    } catch {
      // Ignore
    }
  }, [checkoutDraft]);

  const setActiveOrderToken = useCallback((token: string | null) => {
    setActiveOrderTokenState(token);
    try {
      if (token) localStorage.setItem(ACTIVE_ORDER_KEY, token);
      else localStorage.removeItem(ACTIVE_ORDER_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const navigate = useCallback((to: string, opts?: { replace?: boolean; scroll?: boolean }) => {
    const url = new URL(to, window.location.origin);
    if (opts?.replace) {
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } else {
      window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
    setPathname(url.pathname);
    setSearch(url.search);
    if (opts?.scroll === false) return;
    if (url.hash) {
      const el = document.getElementById(url.hash.slice(1));
      if (el) scrollToElement(el);
      return;
    }
    scrollToTop();
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const showToast = useCallback((nextToast: ToastState) => {
    setToast(nextToast);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4000);
  }, []);

  const addToCart = useCallback(
    (input: {
      product: Product;
      variant: SelectedVariant;
      qty: number;
      note: string;
      replaceItemId?: string;
    }) => {
      const { product, variant, qty, note, replaceItemId } = input;
      const safeQty = Math.max(1, Math.min(20, qty));
      const cleanNote = note.trim().slice(0, 100);
      const mergeKey = buildCartMergeKey(product.id, variant, cleanNote);

      setCart((prev) => {
        const baseList = replaceItemId ? prev.filter((x) => x.id !== replaceItemId) : prev;
        const existingIndex = baseList.findIndex(
          (item) => buildCartMergeKey(item.productId, item.variant, item.note) === mergeKey
        );
        if (existingIndex >= 0) {
          const updated = [...baseList];
          updated[existingIndex] = {
            ...updated[existingIndex],
            qty: Math.min(20, updated[existingIndex].qty + safeQty),
          };
          return updated;
        }
        const newItem: CartItem = {
          id: replaceItemId || `ci-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          productId: product.id,
          slug: product.slug,
          name: product.name,
          category: product.category,
          image: product.image,
          basePrice: product.basePrice,
          qty: safeQty,
          note: cleanNote,
          variant,
        };
        return [...baseList, newItem];
      });
    },
    []
  );

  const addOneTap = useCallback(
    (product: Product) => {
      if (product.isSoldOut || product.stock <= 0) return;
      const { variant, hasRequiredAvailable } = getDefaultVariant(product, toppings);
      if (!hasRequiredAvailable) {
        navigate(`/menu/${product.slug}`);
        return;
      }
      addToCart({ product, variant, qty: 1, note: '' });
      showToast({
        message: `${product.name} masuk keranjang! Mau tambah camilan?`,
        actionLabel: 'Ubah',
        actionPath: `/menu/${product.slug}`,
      });
    },
    [addToCart, navigate, showToast, toppings]
  );

  const updateCartQty = useCallback((itemId: string, delta: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, qty: Math.max(1, Math.min(20, item.qty + delta)) }
          : item
      )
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
    const { item, index } = deletedBackup;
    setCart((prev) => {
      if (prev.some((p) => p.id === item.id)) return prev;
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, item);
      return next;
    });
    setDeletedBackup(null);
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, [deletedBackup]);

  const clearCart = useCallback(() => {
    setCart([]);
    setDeletedBackup(null);
  }, []);

  const cartSummary = useMemo(
    () => calculateCartBreakdown(cart, settings.taxRate, settings.serviceFee),
    [cart, settings.serviceFee, settings.taxRate]
  );

  const value: AppContextValue = {
    products,
    toppings,
    settings,
    loading,
    refreshCatalog,
    pathname,
    search,
    navigate,
    cart,
    cartSummary,
    addToCart,
    addOneTap,
    updateCartQty,
    removeCartItem,
    undoRemove,
    canUndoRemove: Boolean(deletedBackup),
    clearCart,
    checkoutDraft,
    setCheckoutDraft,
    activeOrderToken,
    setActiveOrderToken,
    toast,
    dismissToast,
    showToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
