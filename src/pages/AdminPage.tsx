import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { formatRupiah } from '../shared/pricing';
import type { OrderRecord, OrderStatus, OutletSettings, Product, PromoBanner } from '../shared/types';
import { getStatusLabel, isValidOrderTransition } from '../shared/validation';

type AdminTab = 'orders' | 'menu' | 'settings';
type OrderFilter = 'active' | 'all' | 'done';

const COMPLAINT_TAGS = ['Salah ukuran', 'Salah gula/es', 'Salah topping', 'Lainnya'];

function playNotificationTone() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // ignore audio restrictions
  }
}

export function AdminPage() {
  const { adminToken, setAdminToken, products, settings, refreshCatalog, showToast } = useStore();

  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('active');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const knownOrderIdsRef = useRef<Set<string> | null>(null);

  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReasonText, setCancelReasonText] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<OutletSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Product basePrice draft map
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const p of products) {
      next[p.id] = String(p.basePrice);
    }
    setPriceDrafts(next);
  }, [products]);

  const checkAuthStatus = useCallback(async () => {
    setAuthStatusLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
      const res = await fetch('/api/admin/auth/status', { headers });
      if (res.ok) {
        const data = (await res.json()) as {
          needsSetup: boolean;
          authenticated: boolean;
        };
        setNeedsSetup(data.needsSetup);
        if (adminToken && !data.authenticated) {
          setAdminToken(null);
        }
      }
    } catch {
      // ignore
    } finally {
      setAuthStatusLoading(false);
    }
  }, [adminToken, setAdminToken]);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const fetchOrders = useCallback(async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { orders?: OrderRecord[] };
      if (Array.isArray(data.orders)) {
        if (knownOrderIdsRef.current) {
          const hasNew = data.orders.some((o) => !knownOrderIdsRef.current?.has(o.id));
          if (hasNew && soundEnabled) playNotificationTone();
        }
        knownOrderIdsRef.current = new Set(data.orders.map((o) => o.id));
        setOrders(data.orders);
      }
    } catch {
      // ignore
    }
  }, [adminToken, setAdminToken, soundEnabled]);

  useEffect(() => {
    if (!adminToken) return;
    fetchOrders();

    const es = new EventSource(`/api/admin/orders/stream?token=${encodeURIComponent(adminToken)}`);
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as { orders?: OrderRecord[] };
        if (Array.isArray(data.orders)) {
          if (knownOrderIdsRef.current) {
            const hasNew = data.orders.some((o) => !knownOrderIdsRef.current?.has(o.id));
            if (hasNew && soundEnabled) playNotificationTone();
          }
          knownOrderIdsRef.current = new Set(data.orders.map((o) => o.id));
          setOrders(data.orders);
        }
      } catch {
        // ignore
      }
    };

    const pollId = window.setInterval(fetchOrders, 10000);
    return () => {
      es.close();
      window.clearInterval(pollId);
    };
  }, [adminToken, fetchOrders, soundEnabled]);

  const handleSetupPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcodeInput.trim().length < 6) {
      setAuthError('Passcode minimal 6 karakter.');
      return;
    }
    if (passcodeInput.trim() !== confirmPasscodeInput.trim()) {
      setAuthError('Konfirmasi passcode belum sama.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Gagal membuat passcode.');
        return;
      }
      setNeedsSetup(false);
      setAdminToken(data.token);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      showToast({ message: 'Passcode staff tersimpan. Selamat bertugas!' });
    } catch {
      setAuthError('Koneksi gagal. Coba lagi.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passcodeInput.trim()) {
      setAuthError('Masukkan passcode staff.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Passcode salah.');
        return;
      }
      setAdminToken(data.token);
      setPasscodeInput('');
    } catch {
      setAuthError('Koneksi gagal. Coba lagi.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    cancelReason?: string,
  ) => {
    if (!adminToken) return;
    setBusyOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status, cancelReason }),
      });
      const data = (await res.json()) as { order?: OrderRecord; error?: string };
      if (!res.ok || !data.order) {
        showToast({ message: data.error || 'Gagal memperbarui status pesanan.' });
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order! : o)));
      setCancellingId(null);
      setCancelReasonText('');
      showToast({ message: `Pesanan ${data.order.orderNumber} -> ${getStatusLabel(status, data.order.pickupMode)}` });
    } catch {
      showToast({ message: 'Koneksi gagal.' });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleMarkRefunded = async (orderId: string) => {
    if (!adminToken) return;
    setBusyOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/refund`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json()) as { order?: OrderRecord; error?: string };
      if (res.ok && data.order) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order! : o)));
        showToast({ message: `Refund ${data.order.orderNumber} ditandai selesai.` });
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleToggleComplaintTag = async (order: OrderRecord, tag: string) => {
    if (!adminToken) return;
    const exists = order.complaintTags.includes(tag);
    const nextTags = exists
      ? order.complaintTags.filter((t) => t !== tag)
      : [...order.complaintTags, tag];

    const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/complaints`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ complaintTags: nextTags }),
    });
    const data = (await res.json()) as { order?: OrderRecord };
    if (res.ok && data.order) {
      setOrders((prev) => prev.map((o) => (o.id === order.id ? data.order! : o)));
    }
  };

  const handlePatchProduct = async (
    productId: string,
    payload: Record<string, unknown>,
    successMsg: string,
  ) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refreshCatalog();
      showToast({ message: successMsg });
    } else {
      showToast({ message: 'Gagal update menu.' });
    }
  };

  const handleSaveSettings = async (override?: Partial<OutletSettings>) => {
    if (!adminToken) return;
    setSavingSettings(true);
    const body = { ...settingsDraft, ...override };
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { settings?: OutletSettings };
      if (res.ok && data.settings) {
        setSettingsDraft(data.settings);
        await refreshCatalog();
        showToast({ message: 'Pengaturan outlet diperbarui.' });
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const activeCount = useMemo(
    () =>
      orders.filter((o) =>
        ['PENDING_PAYMENT', 'RECEIVED', 'PREPARING', 'READY'].includes(o.status),
      ).length,
    [orders],
  );

  const visibleOrders = useMemo(() => {
    if (orderFilter === 'active') {
      return orders.filter((o) =>
        ['PENDING_PAYMENT', 'RECEIVED', 'PREPARING', 'READY'].includes(o.status),
      );
    }
    if (orderFilter === 'done') {
      return orders.filter((o) => ['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(o.status));
    }
    return orders;
  }, [orders, orderFilter]);

  if (authStatusLoading) {
    return (
      <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 py-12">
        <div className="h-64 max-w-md mx-auto rounded-[32px] bg-oat animate-pulse" />
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 py-12 flex items-center justify-center">
        <div className="w-full max-w-md rounded-[32px] bg-oat p-6 md:p-8 flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[12px] uppercase text-forest font-bold">
              Portal Staff · StreetCoffee
            </span>
            <h1 className="font-headline text-[32px] leading-[36px] uppercase text-plum">
              {needsSetup ? 'Buat Passcode Staff' : 'Masuk Portal Staff'}
            </h1>
            <p className="font-body text-[15px] text-muted">
              {needsSetup
                ? 'Atur passcode admin pertama kali untuk mengelola pesanan masuk, stok menu, dan status outlet.'
                : 'Masukkan passcode outlet untuk mengelola pesanan masuk dan stok.'}
            </p>
          </div>

          <form
            onSubmit={needsSetup ? handleSetupPasscode : handleLogin}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-passcode" className="font-label text-[12px] uppercase text-plum">
                Passcode Staff
              </label>
              <input
                id="admin-passcode"
                type="password"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={needsSetup ? 'Minimal 6 karakter' : 'Masukkan passcode'}
                className="w-full min-h-[48px] px-3 rounded-[16px] bg-cream text-plum border border-plum/15 font-body text-[16px] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest"
              />
            </div>

            {needsSetup && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-passcode-confirm"
                  className="font-label text-[12px] uppercase text-plum"
                >
                  Ulangi Passcode
                </label>
                <input
                  id="admin-passcode-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="Ketik ulang passcode"
                  className="w-full min-h-[48px] px-3 rounded-[16px] bg-cream text-plum border border-plum/15 font-body text-[16px] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest"
                />
              </div>
            )}

            {authError && (
              <p role="alert" className="font-body text-[14px] text-danger">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              data-testid="admin-auth-submit"
              className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider hover:opacity-90 disabled:opacity-50"
            >
              {authSubmitting
                ? 'Memproses...'
                : needsSetup
                  ? 'Simpan & Masuk Portal'
                  : 'Masuk Portal'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 pt-6 pb-12 flex flex-col gap-6">
      {/* Top Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-label text-[12px] uppercase text-forest font-bold">
            Portal Staff ·{' '}
            {settings.isOpen ? 'Outlet Buka' : 'Outlet Tutup Sementara'}
          </span>
          <h1 className="font-headline text-[36px] leading-[40px] md:text-[52px] md:leading-[56px] uppercase text-plum">
            DAPUR &amp; KASIR
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={soundEnabled}
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playNotificationTone();
            }}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full font-label text-[12px] uppercase ${
              soundEnabled
                ? 'bg-forest text-on-forest'
                : 'bg-oat text-plum border border-plum/15'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {soundEnabled ? 'notifications_active' : 'notifications_off'}
            </span>
            <span>Suara {soundEnabled ? 'Aktif' : 'Mati'}</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-plum text-on-plum font-label text-[12px] uppercase"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-plum/15 pb-3" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'orders'}
          onClick={() => setActiveTab('orders')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full font-label text-[13px] uppercase ${
            activeTab === 'orders' ? 'bg-plum text-on-plum font-bold' : 'bg-oat text-plum'
          }`}
        >
          <span>Pesanan Masuk</span>
          <span className="px-2 py-0.5 rounded-full bg-sage text-on-sage text-[11px] font-bold tabular-nums">
            {activeCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'menu'}
          onClick={() => setActiveTab('menu')}
          className={`inline-flex items-center min-h-[44px] px-5 rounded-full font-label text-[13px] uppercase ${
            activeTab === 'menu' ? 'bg-plum text-on-plum font-bold' : 'bg-oat text-plum'
          }`}
        >
          Menu &amp; Stok
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settings'}
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center min-h-[44px] px-5 rounded-full font-label text-[13px] uppercase ${
            activeTab === 'settings' ? 'bg-plum text-on-plum font-bold' : 'bg-oat text-plum'
          }`}
        >
          Pengaturan Outlet
        </button>
      </div>

      {/* TAB 1: ORDERS */}
      {activeTab === 'orders' && (
        <section aria-label="Daftar pesanan masuk" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'active', label: `Aktif (${activeCount})` },
                  { id: 'all', label: `Semua (${orders.length})` },
                  { id: 'done', label: 'Riwayat / Batal' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={orderFilter === f.id}
                  onClick={() => setOrderFilter(f.id)}
                  className={`inline-flex items-center min-h-[44px] px-4 rounded-full font-label text-[12px] uppercase ${
                    orderFilter === f.id
                      ? 'bg-forest text-on-forest'
                      : 'bg-oat text-plum border border-plum/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={fetchOrders}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-oat text-plum font-label text-[12px] uppercase hover:bg-latte/40"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                refresh
              </span>
              <span>Muat Ulang</span>
            </button>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="rounded-[32px] bg-oat p-10 text-center">
              <p className="font-body text-[18px] text-plum">Belum ada pesanan di kategori ini.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {visibleOrders.map((order) => (
                <article
                  key={order.id}
                  data-testid={`admin-order-${order.orderNumber}`}
                  className="rounded-[24px] bg-oat p-5 md:p-6 flex flex-col gap-4 border border-plum/10"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-headline text-[24px] text-plum tabular-nums">
                          {order.orderNumber}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-plum text-on-plum font-label text-[11px] uppercase">
                          {order.pickupMode === 'DINE_IN'
                            ? `Dine-in Meja ${order.tableNumber || '-'}`
                            : 'Pickup'}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-[11px] uppercase font-bold ${
                            order.paymentStatus === 'PAID'
                              ? 'bg-sage text-on-sage'
                              : order.paymentStatus === 'REFUND_PENDING'
                                ? 'bg-danger text-on-danger'
                                : 'bg-cream text-plum border border-plum/15'
                          }`}
                        >
                          {order.paymentMethod} · {order.paymentStatus}
                        </span>
                      </div>
                      <p className="font-body text-[16px] font-bold text-plum mt-1">
                        {order.customerName}{' '}
                        <span className="font-label text-[12px] font-normal text-muted">
                          ({order.phone || order.maskedPhone})
                        </span>
                      </p>
                    </div>
                    <span className="font-label text-[14px] font-bold text-plum tabular-nums shrink-0">
                      {formatRupiah(order.grandTotal)}
                    </span>
                  </div>

                  {/* Items */}
                  <div className="rounded-[16px] bg-cream p-3.5 flex flex-col gap-2">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex justify-between gap-2 text-[14px]">
                        <div>
                          <span className="font-body font-bold text-plum">
                            {item.qty}× {item.name}
                          </span>
                          <span className="font-label text-[11px] text-muted block">
                            {item.variantSummary}
                          </span>
                          {item.note && (
                            <span className="font-label text-[11px] text-forest block">
                              Catatan: "{item.note}"
                            </span>
                          )}
                        </div>
                        <span className="font-label text-[12px] text-plum tabular-nums shrink-0">
                          {formatRupiah(item.unitTotalPrice * item.qty)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Current Status + Valid Next Transitions */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-[12px] uppercase text-forest font-bold">
                      Status: {getStatusLabel(order.status, order.pickupMode)}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {isValidOrderTransition(order.status, 'RECEIVED') && (
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => handleUpdateOrderStatus(order.id, 'RECEIVED')}
                          className="inline-flex items-center min-h-[44px] px-4 rounded-[10px] bg-forest text-on-forest font-label text-[12px] uppercase"
                        >
                          {order.paymentMethod === 'CASHIER'
                            ? 'Konfirmasi Bayar Kasir'
                            : 'Terima Pesanan'}
                        </button>
                      )}
                      {isValidOrderTransition(order.status, 'PREPARING') && (
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => handleUpdateOrderStatus(order.id, 'PREPARING')}
                          className="inline-flex items-center min-h-[44px] px-4 rounded-[10px] bg-forest text-on-forest font-label text-[12px] uppercase"
                        >
                          Mulai Racik
                        </button>
                      )}
                      {isValidOrderTransition(order.status, 'READY') && (
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => handleUpdateOrderStatus(order.id, 'READY')}
                          className="inline-flex items-center min-h-[44px] px-4 rounded-[10px] bg-forest text-on-forest font-label text-[12px] uppercase"
                        >
                          Siap Diambil / Antar
                        </button>
                      )}
                      {isValidOrderTransition(order.status, 'COMPLETED') && (
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => handleUpdateOrderStatus(order.id, 'COMPLETED')}
                          className="inline-flex items-center min-h-[44px] px-4 rounded-[10px] bg-plum text-on-plum font-label text-[12px] uppercase"
                        >
                          Selesai
                        </button>
                      )}
                      {isValidOrderTransition(order.status, 'CANCELLED') && (
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => {
                            setCancellingId(cancellingId === order.id ? null : order.id);
                            setCancelReasonText('');
                          }}
                          className="inline-flex items-center min-h-[44px] px-3.5 rounded-[10px] bg-cream text-danger border border-danger/30 font-label text-[12px] uppercase"
                        >
                          Batalkan
                        </button>
                      )}
                      {order.paymentStatus === 'REFUND_PENDING' && (
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => handleMarkRefunded(order.id)}
                          className="inline-flex items-center min-h-[44px] px-4 rounded-[10px] bg-danger text-on-danger font-label text-[12px] uppercase"
                        >
                          Tandai Refund Selesai
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Cancel Reason Form */}
                  {cancellingId === order.id && (
                    <div className="rounded-[16px] bg-cream p-3 border border-danger/30 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={cancelReasonText}
                        onChange={(e) => setCancelReasonText(e.target.value)}
                        placeholder="Alasan pembatalan (contoh: Oat milk habis)"
                        className="flex-1 min-h-[44px] px-3 rounded-[10px] bg-oat text-plum font-body text-[14px]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateOrderStatus(order.id, 'CANCELLED', cancelReasonText)
                        }
                        className="min-h-[44px] px-4 rounded-[10px] bg-danger text-on-danger font-label text-[12px] uppercase"
                      >
                        Konfirmasi Batal
                      </button>
                    </div>
                  )}

                  {/* Complaint Tagging (PRD AD-07) */}
                  <div className="pt-2 border-t border-plum/10 flex flex-wrap items-center gap-1.5">
                    <span className="font-label text-[11px] uppercase text-muted mr-1">
                      Tag Komplain:
                    </span>
                    {COMPLAINT_TAGS.map((tag) => {
                      const selected = order.complaintTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleToggleComplaintTag(order, tag)}
                          className={`min-h-[34px] px-2.5 rounded-full font-label text-[11px] ${
                            selected
                              ? 'bg-danger text-on-danger'
                              : 'bg-cream text-muted border border-plum/15'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: MENU & STOK */}
      {activeTab === 'menu' && (
        <section aria-label="Kelola menu dan stok" className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {products.map((product: Product) => {
            const toppingGroup = product.optionGroups.find((g) => g.key === 'topping');
            return (
              <article
                key={product.id}
                className="rounded-[24px] bg-oat p-5 flex flex-col gap-4 border border-plum/10"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-label text-[11px] uppercase text-muted">
                      {product.category}
                    </span>
                    <h2 className="font-headline text-[24px] uppercase text-plum">{product.name}</h2>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handlePatchProduct(
                        product.id,
                        { available: !product.available },
                        `${product.name} ditandai ${!product.available ? 'Tersedia' : 'Habis'}.`,
                      )
                    }
                    className={`min-h-[44px] px-4 rounded-full font-label text-[12px] uppercase font-bold ${
                      product.available
                        ? 'bg-forest text-on-forest'
                        : 'bg-danger text-on-danger'
                    }`}
                  >
                    {product.available ? 'Tersedia' : 'Habis'}
                  </button>
                </div>

                {/* Base Price Edit */}
                <div className="flex items-center gap-2">
                  <label
                    htmlFor={`price-${product.id}`}
                    className="font-label text-[12px] uppercase text-muted shrink-0"
                  >
                    Harga Dasar (Rp)
                  </label>
                  <input
                    id={`price-${product.id}`}
                    type="number"
                    min={0}
                    step={500}
                    value={priceDrafts[product.id] ?? String(product.basePrice)}
                    onChange={(e) =>
                      setPriceDrafts((prev) => ({ ...prev, [product.id]: e.target.value }))
                    }
                    className="w-32 min-h-[44px] px-3 rounded-[10px] bg-cream text-plum border border-plum/15 font-label text-[13px] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = Number(priceDrafts[product.id]);
                      if (Number.isFinite(val) && val >= 0) {
                        handlePatchProduct(
                          product.id,
                          { basePrice: val },
                          `Harga ${product.name} diperbarui.`,
                        );
                      }
                    }}
                    className="min-h-[44px] px-3.5 rounded-[10px] bg-plum text-on-plum font-label text-[12px] uppercase"
                  >
                    Simpan
                  </button>
                </div>

                {/* Topping Toggles */}
                {toppingGroup && (
                  <div className="pt-2 border-t border-plum/10 flex flex-col gap-2">
                    <span className="font-label text-[11px] uppercase text-muted">
                      Stok Add-on / Topping
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {toppingGroup.choices.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() =>
                            handlePatchProduct(
                              product.id,
                              {
                                toggleChoice: { choiceId: ch.id, available: !ch.available },
                              },
                              `${ch.label} (${product.name}) ${!ch.available ? 'aktif' : 'habis'}.`,
                            )
                          }
                          className={`min-h-[40px] px-3 rounded-full font-label text-[12px] ${
                            ch.available
                              ? 'bg-cream text-plum border border-plum/15'
                              : 'bg-danger/15 text-danger line-through border border-danger/30'
                          }`}
                        >
                          {ch.label} ({ch.available ? 'Ada' : 'Habis'})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* TAB 3: SETTINGS */}
      {activeTab === 'settings' && (
        <section aria-label="Pengaturan outlet" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-[32px] bg-oat p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-[24px] uppercase text-plum">Status Outlet</h2>
                <p className="font-body text-[14px] text-muted">
                  Tutup sementara akan menonaktifkan checkout di perangkat pelanggan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSaveSettings({ isOpen: !settingsDraft.isOpen })}
                className={`min-h-[48px] px-5 rounded-full font-label text-[13px] uppercase font-bold shrink-0 ${
                  settingsDraft.isOpen
                    ? 'bg-forest text-on-forest'
                    : 'bg-danger text-on-danger'
                }`}
              >
                {settingsDraft.isOpen ? 'Outlet Buka' : 'Tutup Sementara'}
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="open-hours" className="font-label text-[12px] uppercase text-plum">
                Jam Operasional
              </label>
              <input
                id="open-hours"
                type="text"
                value={settingsDraft.openHoursText}
                onChange={(e) =>
                  setSettingsDraft((s) => ({ ...s, openHoursText: e.target.value }))
                }
                className="min-h-[48px] px-3 rounded-[16px] bg-cream text-plum border border-plum/15 font-body text-[15px]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="next-open" className="font-label text-[12px] uppercase text-plum">
                Info Buka Kembali
              </label>
              <input
                id="next-open"
                type="text"
                value={settingsDraft.nextOpenText}
                onChange={(e) =>
                  setSettingsDraft((s) => ({ ...s, nextOpenText: e.target.value }))
                }
                className="min-h-[48px] px-3 rounded-[16px] bg-cream text-plum border border-plum/15 font-body text-[15px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="tax-rate" className="font-label text-[12px] uppercase text-plum">
                  Pajak (%)
                </label>
                <input
                  id="tax-rate"
                  type="number"
                  min={0}
                  max={30}
                  value={settingsDraft.taxRatePercent}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, taxRatePercent: Number(e.target.value) }))
                  }
                  className="min-h-[48px] px-3 rounded-[16px] bg-cream text-plum border border-plum/15 font-label text-[14px] tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="service-fee" className="font-label text-[12px] uppercase text-plum">
                  Biaya Layanan (Rp)
                </label>
                <input
                  id="service-fee"
                  type="number"
                  min={0}
                  step={500}
                  value={settingsDraft.serviceFee}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, serviceFee: Number(e.target.value) }))
                  }
                  className="min-h-[48px] px-3 rounded-[16px] bg-cream text-plum border border-plum/15 font-label text-[14px] tabular-nums"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={savingSettings}
              onClick={() => handleSaveSettings()}
              className="w-full min-h-[48px] px-6 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider"
            >
              {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>

          <div className="lg:col-span-6 rounded-[32px] bg-oat p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[24px] uppercase text-plum">Banner Promo Beranda</h2>
              <span className="font-label text-[11px] uppercase text-muted">Maks. 3 Banner</span>
            </div>

            {settingsDraft.banners.map((banner: PromoBanner, idx: number) => (
              <div
                key={banner.id}
                className="rounded-[16px] bg-cream p-4 flex flex-col gap-3 border border-plum/10"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-[12px] uppercase text-muted">
                    Banner #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextBanners = settingsDraft.banners.map((b, i) =>
                        i === idx ? { ...b, active: !b.active } : b,
                      );
                      setSettingsDraft((s) => ({ ...s, banners: nextBanners }));
                    }}
                    className={`min-h-[36px] px-3 rounded-full font-label text-[11px] uppercase ${
                      banner.active ? 'bg-forest text-on-forest' : 'bg-oat text-muted'
                    }`}
                  >
                    {banner.active ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>

                <input
                  type="text"
                  value={banner.title}
                  onChange={(e) => {
                    const nextBanners = settingsDraft.banners.map((b, i) =>
                      i === idx ? { ...b, title: e.target.value } : b,
                    );
                    setSettingsDraft((s) => ({ ...s, banners: nextBanners }));
                  }}
                  placeholder="Judul promo"
                  className="min-h-[44px] px-3 rounded-[10px] bg-oat text-plum font-body text-[14px]"
                />
                <input
                  type="text"
                  value={banner.subtitle}
                  onChange={(e) => {
                    const nextBanners = settingsDraft.banners.map((b, i) =>
                      i === idx ? { ...b, subtitle: e.target.value } : b,
                    );
                    setSettingsDraft((s) => ({ ...s, banners: nextBanners }));
                  }}
                  placeholder="Subjudul promo"
                  className="min-h-[44px] px-3 rounded-[10px] bg-oat text-plum font-body text-[14px]"
                />
              </div>
            ))}

            <button
              type="button"
              disabled={savingSettings}
              onClick={() => handleSaveSettings()}
              className="w-full min-h-[48px] px-6 rounded-[10px] bg-plum text-on-plum font-label text-[14px] uppercase tracking-wider"
            >
              Terapkan Banner Promo
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
