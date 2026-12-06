import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatRupiah, ORDER_STATUS_USER_LABELS } from '../shared/pricing';
import type { Category, Order, OrderStatus } from '../shared/types';

const ADMIN_TOKEN_KEY = 'streetcoffee_admin_token';

function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.setValueAtTime(1046, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Audio playback optional
  }
}

export function AdminPage() {
  const { products, toppings, settings, refreshCatalog, navigate, showToast } = useApp();

  const [token, setToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(ADMIN_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState<'orders' | 'menu' | 'settings'>('orders');

  const [orders, setOrders] = useState<Order[]>([]);
  const prevOrderCountRef = useRef<number>(0);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // New menu form
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<Category>('Kopi');
  const [newPrice, setNewPrice] = useState('25000');
  const [newDesc, setNewDesc] = useState('');

  // Settings form
  const [openHours, setOpenHours] = useState(settings.openHours);
  const [closedMessage, setClosedMessage] = useState(settings.closedMessage);
  const [taxPercent, setTaxPercent] = useState(String(Math.round(settings.taxRate * 100)));
  const [serviceFee, setServiceFee] = useState(String(settings.serviceFee));
  const [bannerText, setBannerText] = useState(settings.banners[0]?.text || '');

  useEffect(() => {
    setOpenHours(settings.openHours);
    setClosedMessage(settings.closedMessage);
    setTaxPercent(String(Math.round(settings.taxRate * 100)));
    setServiceFee(String(settings.serviceFee));
    setBannerText(settings.banners[0]?.text || '');
  }, [settings]);

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setToken(null);
        sessionStorage.removeItem(ADMIN_TOKEN_KEY);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { orders: Order[] };
      if (
        prevOrderCountRef.current > 0 &&
        data.orders.length > prevOrderCountRef.current
      ) {
        playOrderChime();
      }
      prevOrderCountRef.current = data.orders.length;
      setOrders(data.orders);
    } catch {
      // Ignore transient errors
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    fetchOrders();
    const timer = window.setInterval(fetchOrders, 5000);
    return () => window.clearInterval(timer);
  }, [token, fetchOrders]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'PIN/Password salah.');
        return;
      }
      sessionStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      setToken(data.token);
      setPassword('');
    } catch {
      setLoginError('Gagal menghubungi server.');
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    body: {
      status?: OrderStatus;
      confirmPayment?: boolean;
      cancelReason?: string;
      complaintTag?: string;
      markRefunded?: boolean;
    }
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      await fetchOrders();
      await refreshCatalog();
      showToast({ message: 'Status pesanan diperbarui.' });
    }
  };

  const toggleProductSoldOut = async (productId: string, currentSoldOut: boolean) => {
    if (!token) return;
    const res = await fetch(`/api/admin/products/${productId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isSoldOut: !currentSoldOut }),
    });
    if (res.ok) {
      await refreshCatalog();
      showToast({ message: !currentSoldOut ? 'Menu ditandai Habis.' : 'Menu tersedia lagi.' });
    }
  };

  const toggleToppingSoldOut = async (toppingId: string, currentSoldOut: boolean) => {
    if (!token) return;
    const res = await fetch(`/api/admin/toppings/${toppingId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isSoldOut: !currentSoldOut }),
    });
    if (res.ok) {
      await refreshCatalog();
      showToast({
        message: !currentSoldOut ? 'Topping ditandai Habis.' : 'Topping tersedia lagi.',
      });
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: newName,
        category: newCategory,
        basePrice: Number(newPrice),
        description: newDesc,
      }),
    });
    if (res.ok) {
      setNewName('');
      setNewDesc('');
      await refreshCatalog();
      showToast({ message: 'Menu baru berhasil ditambahkan!' });
    }
  };

  const updateSettings = async (patch: Record<string, unknown>) => {
    if (!token) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await refreshCatalog();
      showToast({ message: 'Pengaturan outlet disimpan.' });
    }
  };

  if (!token) {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl py-section flex justify-center">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-[448px] bg-oat rounded-xl p-xl md:p-2xl flex flex-col gap-lg"
        >
          <div className="flex flex-col gap-xs">
            <span className="font-label text-label-sm uppercase text-forest font-bold">
              Staff &amp; Owner
            </span>
            <h1 className="font-headline text-headline-lg uppercase text-plum">ADMIN DASHBOARD</h1>
            <p className="font-body text-body-md text-muted">
              Masuk untuk kelola pesanan masuk, stok menu, dan jam buka outlet.
            </p>
          </div>

          <div className="flex flex-col gap-xs">
            <label htmlFor="admin-pass" className="font-label text-label-sm uppercase text-plum">
              PIN / Password Staff
            </label>
            <input
              id="admin-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password staff"
              className="w-full min-h-[48px] px-md rounded-md bg-cream text-plum border border-plum/15 font-body text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-forest"
            />
            <span className="font-label text-label-sm text-muted">
              Demo sandi: <code className="font-bold text-plum">streetcoffee2026</code>
            </span>
          </div>

          {loginError && (
            <p role="alert" className="font-body text-body-md text-danger">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-forest text-on-forest font-label text-label-md uppercase tracking-wider hover:opacity-90"
          >
            Masuk Admin
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl pt-xl pb-section flex flex-col gap-xl">
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div>
          <span className="font-label text-label-sm uppercase text-forest font-bold">
            Panel Operasional
          </span>
          <h1 className="font-headline text-display-lg uppercase text-plum">ADMIN STREETCOFFEE</h1>
        </div>

        <div className="flex items-center gap-sm">
          <button
            type="button"
            onClick={() => updateSettings({ isOpen: !settings.isOpen })}
            className={`inline-flex items-center gap-xs min-h-[44px] px-lg py-sm rounded-full font-label text-label-sm uppercase ${
              settings.isOpen ? 'bg-forest text-on-forest' : 'bg-danger text-on-danger'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-cream" />
            <span>{settings.isOpen ? 'Outlet Buka' : 'Outlet Tutup'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem(ADMIN_TOKEN_KEY);
              setToken(null);
            }}
            className="inline-flex items-center min-h-[44px] px-md rounded bg-oat text-plum font-label text-label-sm uppercase hover:bg-latte/40"
          >
            Keluar
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-sm border-b border-plum/15 pb-md" role="tablist">
        {(
          [
            { id: 'orders' as const, label: `Pesanan (${orders.length})` },
            { id: 'menu' as const, label: `Menu & Stok (${products.length})` },
            { id: 'settings' as const, label: 'Pengaturan Outlet' },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`min-h-[44px] px-lg py-sm rounded-full font-label text-label-md uppercase transition-colors ${
                active
                  ? 'bg-forest text-on-forest'
                  : 'bg-oat text-plum hover:bg-latte/40'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ORDERS */}
      {tab === 'orders' && (
        <section aria-label="Antrean pesanan masuk" className="flex flex-col gap-md">
          {orders.length === 0 ? (
            <div className="bg-oat rounded-xl p-xl text-center">
              <p className="font-body text-body-md text-muted">Belum ada pesanan masuk.</p>
            </div>
          ) : (
            orders.map((order) => (
              <article
                key={order.id}
                className="bg-oat rounded-xl p-xl flex flex-col gap-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-md pb-md border-b border-plum/10">
                  <div className="flex flex-col gap-xs">
                    <div className="flex flex-wrap items-center gap-sm">
                      <span className="font-headline text-headline-md text-plum tabular-nums">
                        {order.orderCode}
                      </span>
                      <span className="px-md py-xs rounded-full bg-cream text-plum font-label text-label-sm uppercase">
                        {order.method}
                        {order.tableNumber ? ` · Meja ${order.tableNumber}` : ''}
                      </span>
                      <span
                        className={`px-md py-xs rounded-full font-label text-label-sm uppercase ${
                          order.status === 'READY' || order.status === 'COMPLETED'
                            ? 'bg-forest text-on-forest'
                            : order.status === 'CANCELLED' || order.status === 'EXPIRED'
                            ? 'bg-danger text-on-danger'
                            : 'bg-plum text-on-plum'
                        }`}
                      >
                        {ORDER_STATUS_USER_LABELS[order.status]}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-plum">
                      {order.customerName} · {order.customerPhone} ·{' '}
                      <strong>
                        {order.paymentMethod} ({order.paymentStatus})
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-md">
                    <span className="font-label text-label-md font-bold text-plum tabular-nums">
                      {formatRupiah(order.total)}
                    </span>
                    <a
                      href={`/order/${order.token}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/order/${order.token}`);
                      }}
                      className="font-label text-label-sm uppercase text-forest underline underline-offset-4"
                    >
                      Buka Live View
                    </a>
                  </div>
                </div>

                <ul className="flex flex-col gap-xs">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="font-body text-body-md text-plum">
                      <strong>
                        {item.qty}× {item.name}
                      </strong>{' '}
                      <span className="font-label text-label-sm text-muted">
                        ({item.variantSummary})
                      </span>
                      {item.note && (
                        <span className="font-label text-label-sm text-danger ml-sm">
                          Catatan: {item.note}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-md pt-sm border-t border-plum/10">
                  <div className="flex flex-wrap items-center gap-sm">
                    {order.status === 'PENDING_PAYMENT' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateOrderStatus(order.id, {
                            status: 'RECEIVED',
                            confirmPayment: true,
                          })
                        }
                        className="min-h-[44px] px-lg rounded bg-forest text-on-forest font-label text-label-sm uppercase"
                      >
                        Konfirmasi Bayar &amp; Proses
                      </button>
                    )}

                    {order.status === 'RECEIVED' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, { status: 'PREPARING' })}
                        className="min-h-[44px] px-lg rounded bg-forest text-on-forest font-label text-label-sm uppercase"
                      >
                        Mulai Racik
                      </button>
                    )}

                    {order.status === 'PREPARING' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, { status: 'READY' })}
                        className="min-h-[44px] px-lg rounded bg-forest text-on-forest font-label text-label-sm uppercase"
                      >
                        Tandai Siap Diambil
                      </button>
                    )}

                    {order.status === 'READY' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, { status: 'COMPLETED' })}
                        className="min-h-[44px] px-lg rounded bg-plum text-on-plum font-label text-label-sm uppercase"
                      >
                        Selesaikan Pesanan
                      </button>
                    )}

                    {(order.status === 'PENDING_PAYMENT' ||
                      order.status === 'RECEIVED' ||
                      order.status === 'PREPARING') && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancellingId(order.id);
                          setCancelReason('');
                        }}
                        className="min-h-[44px] px-md rounded bg-cream text-danger border border-danger/30 font-label text-label-sm uppercase"
                      >
                        Batalkan
                      </button>
                    )}

                    {order.paymentStatus === 'REFUND_PENDING' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, { markRefunded: true })}
                        className="min-h-[44px] px-md rounded bg-plum text-on-plum font-label text-label-sm uppercase"
                      >
                        Tandai Sudah Refund
                      </button>
                    )}
                  </div>

                  {/* Complaint Tag for Metric G2 */}
                  <div className="flex items-center gap-xs">
                    <label
                      htmlFor={`complaint-${order.id}`}
                      className="font-label text-label-sm uppercase text-muted"
                    >
                      Tag Komplain:
                    </label>
                    <select
                      id={`complaint-${order.id}`}
                      value={order.complaintTag || ''}
                      onChange={(e) =>
                        updateOrderStatus(order.id, { complaintTag: e.target.value })
                      }
                      className="min-h-[40px] rounded bg-cream text-plum font-label text-label-sm border border-plum/15 px-sm"
                    >
                      <option value="">Tidak ada</option>
                      <option value="Salah varian">Salah varian</option>
                      <option value="Terlambat">Terlambat</option>
                      <option value="Kurang item">Kurang item</option>
                    </select>
                  </div>
                </div>

                {cancellingId === order.id && (
                  <div className="bg-cream rounded-md p-md flex flex-wrap items-center gap-sm">
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Alasan pembatalan (wajib)"
                      className="flex-1 min-w-[200px] min-h-[44px] px-md rounded bg-oat text-plum border border-plum/15"
                    />
                    <button
                      type="button"
                      disabled={!cancelReason.trim()}
                      onClick={() => {
                        updateOrderStatus(order.id, {
                          status: 'CANCELLED',
                          cancelReason,
                        });
                        setCancellingId(null);
                      }}
                      className="min-h-[44px] px-lg rounded bg-danger text-on-danger font-label text-label-sm uppercase disabled:opacity-40"
                    >
                      Konfirmasi Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancellingId(null)}
                      className="min-h-[44px] px-md rounded bg-oat text-plum font-label text-label-sm uppercase"
                    >
                      Tutup
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 2: MENU & STOK */}
      {tab === 'menu' && (
        <div className="flex flex-col gap-2xl">
          <section aria-label="Stok menu utama" className="flex flex-col gap-md">
            <h2 className="font-headline text-headline-md uppercase text-plum">
              Daftar Menu (Toggle Habis)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="bg-oat rounded-md p-lg flex items-center justify-between gap-md"
                >
                  <div>
                    <span className="font-label text-label-sm uppercase text-muted">
                      {p.category} · Stok: {p.stock}
                    </span>
                    <h3 className="font-body text-body-lg font-bold text-plum">{p.name}</h3>
                    <span className="font-label text-label-sm text-plum tabular-nums">
                      {formatRupiah(p.basePrice)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleProductSoldOut(p.id, p.isSoldOut)}
                    className={`min-h-[44px] px-lg rounded-full font-label text-label-sm uppercase shrink-0 ${
                      p.isSoldOut
                        ? 'bg-danger text-on-danger'
                        : 'bg-forest text-on-forest'
                    }`}
                  >
                    {p.isSoldOut ? 'Habis' : 'Tersedia'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section aria-label="Stok topping" className="flex flex-col gap-md">
            <h2 className="font-headline text-headline-md uppercase text-plum">
              Stok Bahan &amp; Topping
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
              {toppings.map((t) => (
                <div
                  key={t.id}
                  className="bg-oat rounded-md p-lg flex items-center justify-between gap-sm"
                >
                  <div>
                    <p className="font-body text-body-md font-bold text-plum">{t.name}</p>
                    <span className="font-label text-label-sm text-muted tabular-nums">
                      +{formatRupiah(t.price)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleToppingSoldOut(t.id, t.isSoldOut)}
                    className={`min-h-[40px] px-md rounded-full font-label text-label-sm uppercase ${
                      t.isSoldOut ? 'bg-danger text-on-danger' : 'bg-forest text-on-forest'
                    }`}
                  >
                    {t.isSoldOut ? 'Habis' : 'Ready'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <form
            onSubmit={handleAddProduct}
            className="bg-oat rounded-xl p-xl flex flex-col gap-md max-w-[672px]"
          >
            <h2 className="font-headline text-headline-md uppercase text-plum">
              Tambah Menu Baru
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama menu"
                className="min-h-[44px] px-md rounded bg-cream border border-plum/15"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as Category)}
                className="min-h-[44px] px-md rounded bg-cream border border-plum/15"
              >
                <option value="Kopi">Kopi</option>
                <option value="Non-Kopi">Non-Kopi</option>
                <option value="Makanan Berat">Makanan Berat</option>
                <option value="Camilan">Camilan</option>
              </select>
            </div>
            <input
              type="number"
              required
              min={1000}
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="Harga dasar (Rp)"
              className="min-h-[44px] px-md rounded bg-cream border border-plum/15"
            />
            <textarea
              required
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Deskripsi singkat menu"
              className="p-md rounded bg-cream border border-plum/15"
            />
            <button
              type="submit"
              className="self-start min-h-[48px] px-xl rounded bg-forest text-on-forest font-label text-label-md uppercase"
            >
              Simpan Menu Baru
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: SETTINGS */}
      {tab === 'settings' && (
        <section aria-label="Pengaturan outlet" className="bg-oat rounded-xl p-xl max-w-[672px] flex flex-col gap-lg">
          <h2 className="font-headline text-headline-md uppercase text-plum">
            Jam Buka, Pajak &amp; Banner
          </h2>

          <div className="flex flex-col gap-xs">
            <label htmlFor="set-hours" className="font-label text-label-sm uppercase text-plum">
              Jam Buka
            </label>
            <input
              id="set-hours"
              type="text"
              value={openHours}
              onChange={(e) => setOpenHours(e.target.value)}
              className="min-h-[44px] px-md rounded bg-cream border border-plum/15"
            />
          </div>

          <div className="flex flex-col gap-xs">
            <label htmlFor="set-closed" className="font-label text-label-sm uppercase text-plum">
              Pesan Saat Tutup
            </label>
            <input
              id="set-closed"
              type="text"
              value={closedMessage}
              onChange={(e) => setClosedMessage(e.target.value)}
              className="min-h-[44px] px-md rounded bg-cream border border-plum/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <div className="flex flex-col gap-xs">
              <label htmlFor="set-tax" className="font-label text-label-sm uppercase text-plum">
                Tarif Pajak (%)
              </label>
              <input
                id="set-tax"
                type="number"
                min={0}
                max={25}
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
                className="min-h-[44px] px-md rounded bg-cream border border-plum/15"
              />
            </div>

            <div className="flex flex-col gap-xs">
              <label htmlFor="set-fee" className="font-label text-label-sm uppercase text-plum">
                Biaya Layanan (Rp)
              </label>
              <input
                id="set-fee"
                type="number"
                min={0}
                value={serviceFee}
                onChange={(e) => setServiceFee(e.target.value)}
                className="min-h-[44px] px-md rounded bg-cream border border-plum/15"
              />
            </div>
          </div>

          <div className="flex flex-col gap-xs">
            <label htmlFor="set-banner" className="font-label text-label-sm uppercase text-plum">
              Banner Promo Homepage
            </label>
            <input
              id="set-banner"
              type="text"
              value={bannerText}
              onChange={(e) => setBannerText(e.target.value)}
              className="min-h-[44px] px-md rounded bg-cream border border-plum/15"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              updateSettings({
                openHours,
                closedMessage,
                taxRate: (Number(taxPercent) || 0) / 100,
                serviceFee: Number(serviceFee) || 0,
                banners: [{ id: 'b1', text: bannerText, active: Boolean(bannerText.trim()) }],
              })
            }
            className="self-start min-h-[48px] px-xl rounded bg-forest text-on-forest font-label text-label-md uppercase"
          >
            Simpan Pengaturan
          </button>
        </section>
      )}
    </div>
  );
}
