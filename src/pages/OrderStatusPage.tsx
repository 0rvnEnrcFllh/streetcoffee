import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatRupiah } from '../shared/pricing';
import type { Order, OrderStatus } from '../shared/types';

type PublicOrder = Omit<Order, 'customerPhone' | 'customerName'> & {
  customerInitials: string;
};

function formatTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB`;
}

export function OrderStatusPage({ token }: { token: string }) {
  const { navigate, settings, showToast, setActiveOrderToken, activeOrderToken } = useApp();
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [qrisFeedback, setQrisFeedback] = useState<string>('');
  const [showOutletPhone, setShowOutletPhone] = useState(false);
  const [paying, setPaying] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(token)}`);
      if (!res.ok) {
        setError('Pesanan tidak ditemukan atau token tidak valid.');
        return;
      }
      const data = await res.json();
      setOrder(data.order);
      setLastUpdated(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setError(null);
    } catch {
      setConnected(false);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  // SSE live updates with 10s polling fallback (OS-03)
  useEffect(() => {
    let es: EventSource | null = null;
    let pollInterval: number | null = null;

    const startPolling = () => {
      if (pollInterval) return;
      pollInterval = window.setInterval(fetchOrder, 10000);
    };

    try {
      es = new EventSource(`/api/orders/${encodeURIComponent(token)}/stream`);
      es.addEventListener('status', (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as PublicOrder;
          setOrder(parsed);
          setConnected(true);
          setLastUpdated(
            new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        } catch {
          // Ignore malformed event
        }
      });
      es.onopen = () => setConnected(true);
      es.onerror = () => {
        setConnected(false);
        startPolling();
      };
    } catch {
      startPolling();
    }

    return () => {
      es?.close();
      if (pollInterval) window.clearInterval(pollInterval);
    };
  }, [token, fetchOrder]);

  // Clear activeOrderToken when order reaches terminal state
  useEffect(() => {
    if (order && (order.status === 'COMPLETED' || order.status === 'CANCELLED' || order.status === 'EXPIRED')) {
      if (activeOrderToken === token) {
        setActiveOrderToken(null);
      }
    }
  }, [order?.status, activeOrderToken, token, setActiveOrderToken]);

  // Countdown timer for PENDING_PAYMENT
  useEffect(() => {
    if (!order?.qrisExpiresAt || order.status !== 'PENDING_PAYMENT') {
      setCountdownSec(0);
      return;
    }
    const update = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(order.qrisExpiresAt!).getTime() - Date.now()) / 1000)
      );
      setCountdownSec(diff);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [order?.qrisExpiresAt, order?.status]);

  const handleCheckPayment = async () => {
    if (!order || paying) return;
    setPaying(true);
    setQrisFeedback('');
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.token)}`);
      const data = await res.json();
      if (!res.ok) {
        setQrisFeedback(data.error || 'Gagal memeriksa status.');
      } else {
        setOrder(data.order);
        if (data.order.paymentStatus === 'PAID') {
          showToast({ message: 'Pembayaran terverifikasi! Pesanan masuk antrean bar.' });
        } else {
          setQrisFeedback('Pembayaran belum terverifikasi. Scan QR dan bayar dulu ya.');
        }
      }
    } catch {
      setQrisFeedback('Koneksi putus. Coba lagi ya.');
    } finally {
      setPaying(false);
    }
  };

  const handleRefreshQr = async () => {
    if (!order) return;
    setQrisFeedback('Mengecek status lama dan membuat QR baru...');
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.token)}/refresh-qr`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        setOrder(data.order);
        setQrisFeedback('QR baru siap dipakai.');
      } else {
        setQrisFeedback(data.error || 'Gagal memperbarui QR.');
      }
    } catch {
      setQrisFeedback('Gagal memperbarui QR.');
    }
  };

  const handleDownloadQr = () => {
    if (!order?.qrisImageUrl) {
      setQrisFeedback('QR tidak tersedia.');
      return;
    }
    const link = document.createElement('a');
    link.href = order.qrisImageUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = `QRIS-${order.orderCode.replace('#', '')}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setQrisFeedback('QR dibuka di tab baru untuk disimpan.');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast({ message: 'Link pantau pesanan berhasil disalin!' });
    } catch {
      showToast({ message: 'Salin URL dari address bar browser lo.' });
    }
  };

  if (loading) {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl py-section">
        <div className="rounded-xl bg-oat p-2xl animate-pulse flex flex-col gap-md">
          <div className="h-8 w-48 bg-cream rounded" />
          <div className="h-24 w-full bg-cream rounded" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl py-section flex flex-col items-center gap-lg text-center">
        <h1 className="font-headline text-headline-lg uppercase text-plum">
          Pesanan Tidak Ditemukan
        </h1>
        <p className="font-body text-body-md text-muted">{error}</p>
        <a
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            navigate('/menu');
          }}
          className="inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-forest text-on-forest font-label text-label-md uppercase"
        >
          Lihat Menu
        </a>
      </div>
    );
  }

  const mm = String(Math.floor(countdownSec / 60)).padStart(2, '0');
  const ss = String(countdownSec % 60).padStart(2, '0');

  // Screen A: QRIS Payment Pending matching code_8ac48c42.html
  if (order.status === 'PENDING_PAYMENT' && order.paymentMethod === 'QRIS') {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl pt-xl pb-section flex flex-col gap-xl">
        <div className="flex items-center justify-between gap-md">
          <div className="flex items-center gap-md">
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                navigate('/menu');
              }}
              aria-label="Kembali ke menu"
              className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-oat text-plum hover:bg-latte/40"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                arrow_back
              </span>
            </a>
            <h1 className="font-headline text-display-lg uppercase text-plum">BAYAR QRIS</h1>
          </div>
          <span className="font-label text-label-md uppercase text-muted tabular-nums">
            {order.orderCode}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-start">
          <section
            aria-label="Kode QRIS"
            className="lg:col-span-7 bg-oat rounded-xl p-xl md:p-2xl flex flex-col items-center gap-lg text-center"
          >
            <span className="font-label text-label-sm uppercase text-plum font-bold">
              StreetCoffee · QRIS Dinamis
            </span>

            <div id="qris-svg-wrap" className="bg-cream p-xl rounded-md border border-plum/10 flex items-center justify-center">
              {order.qrisImageUrl ? (
                <img
                  src={order.qrisImageUrl}
                  alt="QRIS pembayaran"
                  className="max-w-[280px] max-h-[280px] w-full h-auto"
                  loading="eager"
                />
              ) : (
                <div className="flex flex-col items-center gap-sm text-muted">
                  <span className="material-symbols-outlined text-[48px]">qr_code</span>
                  <span className="font-label text-label-sm">QR belum tersedia</span>
                </div>
              )}
            </div>

            <p className="font-body text-body-md text-plum text-pretty max-w-prose">
              Scan langsung pakai kamera HP atau buka di tab baru lalu bayar lewat aplikasi e-wallet
              atau m-banking lo.
            </p>
          </section>

          <aside
            aria-label="Batas waktu dan aksi pembayaran QRIS"
            className="lg:col-span-5 bg-oat rounded-xl p-xl flex flex-col gap-lg lg:sticky lg:top-[88px]"
          >
            <div className="flex items-center justify-between gap-md pb-md border-b border-plum/15">
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-sm uppercase text-muted">Total Bayar</span>
                <span className="font-headline text-headline-lg text-plum tabular-nums">
                  {formatRupiah(order.total)}
                </span>
              </div>
              <div className="flex flex-col items-end gap-xs">
                <span className="font-label text-label-sm uppercase text-muted">Batas Waktu</span>
                <span className="px-md py-xs rounded-full bg-plum text-on-plum font-label text-label-md font-bold tabular-nums">
                  {mm}:{ss}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-md">
              <button
                type="button"
                onClick={handleCheckPayment}
                disabled={paying}
                className="w-full inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-forest text-on-forest font-label text-label-md uppercase tracking-wider transition-colors duration-150 hover:opacity-90 active:scale-[0.98]"
              >
                {paying ? 'Memeriksa...' : 'Cek Status Pembayaran'}
              </button>

              <button
                type="button"
                onClick={handleDownloadQr}
                className="w-full inline-flex items-center justify-center gap-sm min-h-[48px] px-xl py-md rounded bg-cream text-plum border border-plum/15 font-label text-label-md uppercase tracking-wider hover:bg-latte/40 transition-colors duration-150"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  download
                </span>
                <span>Simpan QR</span>
              </button>

              <button
                type="button"
                onClick={handleRefreshQr}
                className="w-full inline-flex items-center justify-center min-h-[44px] px-lg py-sm rounded font-label text-label-sm uppercase text-forest underline underline-offset-4"
              >
                Buat QR Baru
              </button>

              {qrisFeedback && (
                <p role="status" className="text-center font-label text-label-sm text-forest">
                  {qrisFeedback}
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // Timeline step evaluation
  const statusOrder: OrderStatus[] = ['RECEIVED', 'PREPARING', 'READY', 'COMPLETED'];
  const currentIdx = statusOrder.indexOf(order.status);
  const isReady = order.status === 'READY';
  const isCompleted = order.status === 'COMPLETED';
  const isCancelledOrExpired = order.status === 'CANCELLED' || order.status === 'EXPIRED';

  const stepEntries = [
    {
      key: 'RECEIVED' as const,
      title: 'Pesanan masuk',
      icon: 'check',
      subDone: formatTime(order.history.find((h) => h.status === 'RECEIVED')?.timestamp) || 'Terkonfirmasi',
      subPending: 'Menunggu konfirmasi',
      activeDesc: 'Pesanan lo sudah diterima dapur.',
    },
    {
      key: 'PREPARING' as const,
      title: 'Lagi diracik',
      icon: 'local_cafe',
      subDone: formatTime(order.history.find((h) => h.status === 'PREPARING')?.timestamp) || 'Selesai diracik',
      subPending: 'Menunggu antrean bar',
      activeDesc: 'Barista lagi nyiapin kopi dan camilan lo.',
    },
    {
      key: 'READY' as const,
      title: order.method === 'Dine-in' ? 'Siap diantar ke meja' : 'Siap diambil',
      icon: 'shopping_bag',
      subDone: formatTime(order.history.find((h) => h.status === 'READY')?.timestamp) || 'Siap diambil',
      subPending: 'Menunggu racikan selesai',
      activeDesc:
        order.method === 'Dine-in'
          ? `Segera diantar ke Meja ${order.tableNumber || '-'}.`
          : 'Sudah nunggu di counter pickup.',
    },
    {
      key: 'COMPLETED' as const,
      title: 'Selesai',
      icon: 'done_all',
      subDone: 'Pesanan sudah diterima. Enjoy!',
      subPending: 'Pesanan sudah diterima',
      activeDesc: 'Terima kasih udah jajan di StreetCoffee!',
    },
  ];

  return (
    <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl pt-xl pb-section flex flex-col gap-xl">
      {/* TOP BAR */}
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-md">
          <a
            href="/menu"
            onClick={(e) => {
              e.preventDefault();
              navigate('/menu');
            }}
            aria-label="Kembali ke menu"
            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-oat text-plum hover:bg-latte/40"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              arrow_back
            </span>
          </a>
          <h1 className="font-headline text-display-lg uppercase text-plum">STATUS PESANAN</h1>
        </div>
        <div className="flex items-center gap-sm">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-xs min-h-[44px] px-md rounded-full bg-oat text-plum font-label text-label-sm uppercase hover:bg-latte/40"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              link
            </span>
            <span>Salin Link</span>
          </button>
          <span className="px-md py-xs rounded-full bg-forest text-on-forest font-label text-label-md uppercase tabular-nums">
            {order.orderCode}
          </span>
        </div>
      </div>

      {!connected && (
        <div role="status" className="rounded-md bg-oat border border-plum/20 p-md flex items-center justify-between">
          <span className="font-label text-label-sm text-plum">
            Koneksi realtime terputus · menyambung ulang otomatis (polling 10 detik)
          </span>
          <button
            type="button"
            onClick={fetchOrder}
            className="font-label text-label-sm uppercase text-forest underline"
          >
            Refresh
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-start">
        {/* LEFT COLUMN: Highlight Banner + 4-Step Vertical Timeline */}
        <div className="lg:col-span-7 flex flex-col gap-xl">
          {order.status === 'PENDING_PAYMENT' && order.paymentMethod === 'Kasir' ? (
            <section
              aria-label="Menunggu pembayaran di kasir"
              className="bg-latte text-on-latte rounded-xl p-xl md:p-2xl flex flex-col gap-md"
            >
              <div className="flex items-center justify-between gap-sm">
                <span className="px-md py-xs rounded-full bg-plum text-on-plum font-label text-label-sm font-bold uppercase tabular-nums">
                  Bayar di Kasir · {mm}:{ss}
                </span>
                <span className="font-label text-label-sm text-plum">
                  Terakhir diperbarui {lastUpdated}
                </span>
              </div>
              <h2 className="font-headline text-headline-lg uppercase text-plum text-balance">
                Tunjukin kode {order.orderCode} ke kasir buat bayar.
              </h2>
              <p className="font-body text-body-md text-plum">
                Pesanan mulai diracik setelah kasir mengonfirmasi pembayaran lo.
              </p>
            </section>
          ) : isReady ? (
            <section
              aria-label="Pesanan siap diambil"
              className="bg-forest text-on-forest rounded-xl p-xl md:p-2xl flex flex-col gap-md"
            >
              <div className="flex items-center justify-between gap-sm">
                <span className="px-md py-xs rounded-full bg-cream text-plum font-label text-label-sm font-bold uppercase tabular-nums">
                  {order.orderCode}
                </span>
                <span className="font-label text-label-sm text-cream/90">
                  Terakhir diperbarui {lastUpdated || formatTime(order.updatedAt)}
                </span>
              </div>

              <h2 className="font-headline text-headline-lg uppercase text-sage text-balance">
                Udah ready! Ambil selagi fresh 🔥
              </h2>

              <p className="font-body text-body-lg text-cream">
                {order.method === 'Dine-in'
                  ? `Pesanan ${order.orderCode} lagi meluncur ke Meja ${order.tableNumber || '-'}.`
                  : `Tunjukin nomor pesanan ${order.orderCode} di counter pickup ya.`}
              </p>
            </section>
          ) : isCompleted ? (
            <section
              aria-label="Pesanan selesai"
              className="bg-forest text-on-forest rounded-xl p-xl md:p-2xl flex flex-col gap-md"
            >
              <div className="flex items-center justify-between gap-sm">
                <span className="px-md py-xs rounded-full bg-cream text-plum font-label text-label-sm font-bold uppercase tabular-nums">
                  {order.orderCode}
                </span>
                <span className="font-label text-label-sm text-cream/90">
                  Terakhir diperbarui {lastUpdated || formatTime(order.updatedAt)}
                </span>
              </div>

              <h2 className="font-headline text-headline-lg uppercase text-sage text-balance">
                Pesanan selesai. Enjoy kopi dan camilan lo! ☕
              </h2>

              <p className="font-body text-body-lg text-cream">
                {order.method === 'Dine-in'
                  ? `Pesanan ${order.orderCode} sudah diantar ke Meja ${order.tableNumber || '-'}.`
                  : `Pesanan ${order.orderCode} sudah diambil di counter pickup.`}
              </p>
            </section>
          ) : isCancelledOrExpired ? (
            <section
              aria-label="Pesanan dibatalkan atau kedaluwarsa"
              className="bg-danger text-on-danger rounded-xl p-xl flex flex-col gap-sm"
            >
              <span className="font-label text-label-sm uppercase">
                {order.status === 'EXPIRED' ? 'Waktu Bayar Habis' : 'Pesanan Dibatalkan'}
              </span>
              <h2 className="font-headline text-headline-lg uppercase">
                {order.status === 'EXPIRED'
                  ? 'Waktu pembayaran sudah habis.'
                  : `Pesanan ${order.orderCode} dibatalkan.`}
              </h2>
              {order.cancelReason && (
                <p className="font-body text-body-md">Alasan: {order.cancelReason}</p>
              )}
              {order.paymentStatus === 'REFUND_PENDING' && (
                <p className="font-label text-label-sm">
                  Status dana: Sedang diproses refund oleh admin.
                </p>
              )}
              {order.paymentStatus === 'REFUNDED' && (
                <p className="font-label text-label-sm">Status dana: Sudah direfund.</p>
              )}
            </section>
          ) : (
            <section
              aria-label="Status pesanan"
              className="bg-oat rounded-xl p-xl flex flex-col gap-sm"
            >
              <div className="flex items-center justify-between gap-sm">
                <span className="font-label text-label-sm uppercase text-forest font-bold">
                  Pesanan Aktif
                </span>
                <span className="font-label text-label-sm text-muted">
                  Terakhir diperbarui {lastUpdated || formatTime(order.updatedAt)}
                </span>
              </div>
              <h2 className="font-headline text-headline-lg uppercase text-plum text-balance">
                Pesanan masuk! Santai dulu, kita proses.
              </h2>
            </section>
          )}

          {/* 4-Step Vertical Timeline */}
          {!isCancelledOrExpired && (
            <section
              aria-label="Progres pembuatan pesanan"
              className="bg-oat rounded-xl p-xl flex flex-col gap-lg"
            >
              <h2 className="font-headline text-headline-md uppercase text-plum">
                Progres Pesanan
              </h2>

              <ol className="flex flex-col">
                {stepEntries.map((st, idx) => {
                  const isDone = currentIdx > idx || isCompleted;
                  const isCurrent = currentIdx === idx && !isCompleted;
                  const isLast = idx === stepEntries.length - 1;

                  return (
                    <li
                      key={st.key}
                      className="flex gap-lg"
                      aria-current={isCurrent ? 'step' : undefined}
                    >
                      <div className="flex flex-col items-center">
                        <span
                          className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 ${
                            isDone || isCurrent
                              ? 'bg-forest text-on-forest'
                              : 'bg-cream border border-plum/20 text-muted'
                          } ${isCurrent ? 'ring-4 ring-forest/20' : ''}`}
                        >
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                            {isDone ? 'check' : st.icon}
                          </span>
                        </span>
                        {!isLast && (
                          <span
                            className={`w-0.5 flex-1 my-xs min-h-[28px] ${
                              isDone ? 'bg-forest' : 'bg-plum/15'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      {isCurrent ? (
                        <div className={`flex-1 ${!isLast ? 'pb-xl' : ''}`}>
                          <div className="bg-forest text-on-forest rounded-md p-lg flex flex-col gap-xs step-active-in">
                            <div className="flex items-center justify-between gap-sm">
                              <span className="font-body text-body-lg font-bold text-cream">
                                {st.title}
                              </span>
                              <span className="px-md py-xs rounded-full bg-cream text-plum font-label text-label-sm uppercase tabular-nums">
                                {st.key === 'READY'
                                  ? 'Sekarang'
                                  : order.estimatedMinutes
                                  ? `Estimasi ± ${order.estimatedMinutes} menit`
                                  : 'Diproses'}
                              </span>
                            </div>
                            <p className="font-label text-label-sm text-cream/90">
                              {st.activeDesc}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className={`${!isLast ? 'pb-xl' : ''} flex flex-col gap-xs`}>
                          <span
                            className={`font-body text-body-lg ${
                              isDone ? 'font-bold text-plum' : 'text-muted'
                            }`}
                          >
                            {st.title}
                          </span>
                          <span className="font-label text-label-sm text-muted tabular-nums">
                            {isDone ? st.subDone : st.subPending}
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN: Order Details & Hubungi Outlet */}
        <aside
          aria-label="Detail pesanan"
          className="lg:col-span-5 bg-oat rounded-xl p-xl flex flex-col gap-lg lg:sticky lg:top-[88px]"
        >
          <div className="flex items-center justify-between gap-sm">
            <h2 className="font-headline text-headline-md uppercase text-plum">Detail Pesanan</h2>
            <span className="px-md py-xs rounded-full bg-cream text-plum font-label text-label-sm uppercase">
              {order.method}
              {order.tableNumber ? ` · Meja ${order.tableNumber}` : ''}
            </span>
          </div>

          <div className="flex items-center justify-between font-label text-label-sm text-muted">
            <span>Pemesan: {order.customerInitials}</span>
            <span>{order.maskedPhone}</span>
          </div>

          <div className="flex items-center justify-between font-label text-label-sm">
            <span className="text-muted">Status Bayar</span>
            <span
              className={`uppercase font-bold ${
                order.paymentStatus === 'PAID'
                  ? 'text-forest'
                  : order.paymentStatus === 'UNPAID'
                  ? 'text-plum'
                  : 'text-danger'
              }`}
            >
              {order.paymentStatus === 'PAID'
                ? `Lunas (${order.paymentMethod})`
                : order.paymentStatus === 'UNPAID'
                ? `Belum Bayar (${order.paymentMethod})`
                : order.paymentStatus}
            </span>
          </div>

          <div className="flex flex-col gap-sm divide-y divide-plum/10">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-start justify-between gap-md pt-sm first:pt-0">
                <div>
                  <p className="font-body text-body-md font-bold text-plum">
                    {item.qty}× {item.name}
                  </p>
                  <span className="font-label text-label-sm text-muted">{item.variantSummary}</span>
                </div>
                <span className="font-label text-label-md font-bold text-plum tabular-nums">
                  {formatRupiah(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-md border-t border-plum/15 flex flex-col gap-xs">
            <div className="flex justify-between font-label text-label-sm text-muted">
              <span>Pajak ({Math.round(order.taxRate * 100)}%)</span>
              <span className="tabular-nums">{formatRupiah(order.tax)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-headline text-headline-md uppercase text-plum">Total</span>
              <span className="font-label text-label-md font-bold text-plum tabular-nums">
                {formatRupiah(order.total)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowOutletPhone(!showOutletPhone)}
            className="w-full inline-flex items-center justify-center gap-sm min-h-[48px] px-xl py-md rounded bg-cream text-plum border border-plum/15 font-label text-label-md uppercase tracking-wider hover:bg-latte/40 transition-colors duration-150"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              chat
            </span>
            <span>{showOutletPhone ? 'Sembunyikan Nomor' : 'Hubungi Outlet'}</span>
          </button>

          {showOutletPhone && (
            <p role="status" className="text-center font-label text-label-sm text-forest">
              Kasir Outlet Kebayoran Baru: {settings.phone} (WhatsApp / Telepon).
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
