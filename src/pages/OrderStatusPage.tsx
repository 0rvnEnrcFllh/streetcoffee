import { useCallback, useEffect, useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../context/StoreContext';
import { formatRupiah } from '../shared/pricing';
import type { OrderRecord, OrderStatus, OutletSettings, PaymentStatus } from '../shared/types';
import { getStatusLabel } from '../shared/validation';

interface OrderStatusPageProps {
  token: string;
}

const STEPS: Array<{ status: OrderStatus; title: string; dineInTitle?: string }> = [
  { status: 'RECEIVED', title: 'Pesanan masuk' },
  { status: 'PREPARING', title: 'Lagi diracik' },
  { status: 'READY', title: 'Siap diambil', dineInTitle: 'Siap diantar ke meja' },
  { status: 'COMPLETED', title: 'Selesai' },
];

const ORDER_RANK: Record<OrderStatus, number> = {
  PENDING_PAYMENT: 0,
  RECEIVED: 1,
  PREPARING: 2,
  READY: 3,
  COMPLETED: 4,
  EXPIRED: -1,
  CANCELLED: -1,
};

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

function getPaymentBadge(status: PaymentStatus): { label: string; className: string } {
  switch (status) {
    case 'PAID':
      return { label: 'Lunas', className: 'bg-sage text-on-sage' };
    case 'REFUND_PENDING':
      return { label: 'Menunggu Refund', className: 'bg-latte text-plum' };
    case 'REFUNDED':
      return { label: 'Refund Selesai', className: 'bg-oat border border-plum/20 text-plum' };
    default:
      return { label: 'Belum Bayar', className: 'bg-plum text-on-plum' };
  }
}

export function OrderStatusPage({ token }: OrderStatusPageProps) {
  const { products, settings: storeSettings, addToCart, navigate, showToast, setActiveOrderToken } =
    useStore();

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [outletInfo, setOutletInfo] = useState<OutletSettings>(storeSettings);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [streamState, setStreamState] = useState<'connected' | 'reconnecting'>('reconnecting');
  const [copiedLink, setCopiedLink] = useState(false);
  const [showContactCard, setShowContactCard] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(token)}`);
      if (res.status === 404) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { order?: OrderRecord; settings?: OutletSettings };
      if (data.order) {
        setOrder(data.order);
        setNotFound(false);
        setActiveOrderToken(data.order.token);
      }
      if (data.settings) {
        setOutletInfo(data.settings);
      }
      setLoading(false);
    } catch {
      setLoading(false);
    }
  }, [token, setActiveOrderToken]);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    fetchOrder();

    const es = new EventSource(`/api/orders/${encodeURIComponent(token)}/stream`);
    es.onopen = () => {
      setStreamState('connected');
    };
    es.onmessage = (event) => {
      try {
        const nextOrder = JSON.parse(event.data) as OrderRecord;
        setOrder(nextOrder);
        setStreamState('connected');
        setLoading(false);
      } catch {
        // ignore parse errors
      }
    };
    es.onerror = () => {
      setStreamState('reconnecting');
    };

    const pollId = window.setInterval(() => {
      fetchOrder();
    }, 10000);

    return () => {
      es.close();
      window.clearInterval(pollId);
    };
  }, [token, fetchOrder]);

  const historyMap = useMemo(() => {
    const map = new Map<OrderStatus, string>();
    if (!order) return map;
    for (const entry of order.statusHistory) {
      map.set(entry.status, entry.timestamp);
    }
    return map;
  }, [order]);

  const handleReorder = () => {
    if (!order) return;
    let addedCount = 0;
    let skippedNames: string[] = [];

    for (const item of order.items) {
      const catalogProduct = products.find((p) => p.id === item.productId || p.slug === item.slug);
      if (!catalogProduct) {
        skippedNames.push(item.name);
        continue;
      }
      const res = addToCart(catalogProduct, item.selectedOptions, item.qty, item.note);
      if (res.ok) {
        addedCount += 1;
      } else {
        skippedNames.push(item.name);
      }
    }

    if (addedCount > 0) {
      showToast({
        message:
          skippedNames.length > 0
            ? `${addedCount} menu masuk keranjang. (${skippedNames.join(', ')} lagi habis)`
            : 'Pesanan lo masuk keranjang lagi!',
      });
      navigate('/cart');
    } else {
      showToast({ message: 'Menu di pesanan ini lagi habis. Cek menu lain yuk!' });
      navigate('/menu');
    }
  };

  const handleCopyLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      showToast({ message: `Link pesanan: ${url}` });
    }
  };

  if (loading) {
    return (
      <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 py-12 flex flex-col gap-6">
        <div className="h-12 w-64 rounded-[16px] bg-oat animate-pulse" />
        <div className="h-44 w-full rounded-[32px] bg-oat animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 h-72 rounded-[32px] bg-oat animate-pulse" />
          <div className="lg:col-span-5 h-72 rounded-[32px] bg-oat animate-pulse" />
        </div>
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 py-12 flex flex-col items-center text-center gap-4">
        <h1 className="font-headline text-[36px] uppercase text-plum">Pesanan Nggak Ketemu</h1>
        <p className="font-body text-[16px] text-muted max-w-prose">
          Link pelacakan pesanan ini tidak valid atau sudah tidak tersedia.
        </p>
        <a
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            navigate('/menu');
          }}
          className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase"
        >
          Ke Menu StreetCoffee
        </a>
      </div>
    );
  }

  const currentRank = ORDER_RANK[order.status];
  const paymentBadge = getPaymentBadge(order.paymentStatus);
  const isTerminalProblem = order.status === 'CANCELLED' || order.status === 'EXPIRED';

  return (
    <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 pt-6 pb-12 flex flex-col gap-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <a
            href="/menu"
            onClick={(e) => {
              e.preventDefault();
              navigate('/menu');
            }}
            aria-label="Kembali ke katalog menu"
            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-oat text-plum hover:bg-latte/40"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              arrow_back
            </span>
          </a>
          <div>
            <span className="font-label text-[12px] uppercase text-muted block">
              Order {order.orderNumber} · {order.customerName}
            </span>
            <h1 className="font-headline text-[36px] leading-[40px] md:text-[56px] md:leading-[60px] uppercase text-plum">
              STATUS PESANAN
            </h1>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-[12px] uppercase ${
              streamState === 'connected' ? 'bg-sage/40 text-plum' : 'bg-oat text-muted'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                streamState === 'connected' ? 'bg-forest' : 'bg-muted'
              }`}
              aria-hidden="true"
            />
            {streamState === 'connected' ? 'Terhubung live' : 'Menyambung ulang...'}
          </span>
          <span className="font-label text-[12px] text-muted tabular-nums">
            Terakhir diperbarui {formatTime(order.updatedAt)}
          </span>
        </div>
      </div>

      {/* Status Hero Banner */}
      {order.status === 'READY' && (
        <section
          aria-live="polite"
          data-testid="order-ready-banner"
          className="rounded-[32px] bg-forest text-on-forest p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex flex-col gap-2">
            <span className="font-label text-[12px] uppercase text-sage tracking-wider">
              {order.orderNumber} · Siap Sekarang
            </span>
            <h2 className="font-headline text-[36px] leading-[40px] md:text-[52px] md:leading-[56px] uppercase text-sage">
              Udah ready! Ambil selagi fresh 🔥
            </h2>
            <p className="font-body text-[18px] text-cream max-w-prose">
              {order.pickupMode === 'DINE_IN'
                ? `Pesanan lo siap diantar ke Meja ${order.tableNumber || '-'}.`
                : 'Tunjukkan nomor pesanan ke kasir/bar pickup StreetCoffee.'}
            </p>
          </div>
          <div className="rounded-[16px] bg-cream text-plum px-5 py-4 shrink-0 text-center">
            <span className="font-label text-[12px] uppercase text-muted block">Kode Ambil</span>
            <span className="font-headline text-[32px] leading-[36px] text-plum tabular-nums">
              {order.orderNumber}
            </span>
          </div>
        </section>
      )}

      {order.status === 'PENDING_PAYMENT' && (
        <section
          aria-live="polite"
          className="rounded-[32px] bg-oat text-on-oat p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-plum/15"
        >
          <div className="flex flex-col gap-2">
            <span className="font-label text-[12px] uppercase text-plum">
              {order.paymentMethod === 'QRIS' ? 'Pembayaran QRIS' : 'Bayar di Kasir'}
            </span>
            <h2 className="font-headline text-[32px] md:text-[40px] uppercase text-plum">
              {order.paymentMethod === 'QRIS'
                ? 'Menunggu Pembayaran QRIS'
                : 'Menunggu Konfirmasi Kasir'}
            </h2>
            <p className="font-body text-[16px] text-plum max-w-prose">
              {order.paymentMethod === 'QRIS'
                ? 'Selesaikan scan QRIS supaya barista bisa langsung meracik pesanan lo.'
                : `Sebutkan kode ${order.orderNumber} ke kasir. Pesanan mulai diracik setelah lo konfirmasi bayar di kasir.`}
            </p>
          </div>
          {order.paymentMethod === 'QRIS' && (
            <button
              type="button"
              onClick={() => navigate(`/checkout?qris=${encodeURIComponent(order.token)}`)}
              className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider shrink-0"
            >
              Buka Kode QRIS
            </button>
          )}
        </section>
      )}

      {(order.status === 'RECEIVED' || order.status === 'PREPARING' || order.status === 'COMPLETED') && (
        <section
          aria-live="polite"
          className="rounded-[32px] bg-oat text-on-oat p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] uppercase text-forest font-bold">
              {order.orderNumber} ·{' '}
              {order.pickupMode === 'DINE_IN'
                ? `Dine-in Meja ${order.tableNumber || '-'}`
                : 'Pickup Counter'}
            </span>
            <h2 className="font-headline text-[32px] md:text-[44px] uppercase text-plum flex items-center gap-3">
              <span>{getStatusLabel(order.status, order.pickupMode).replace(/\s*[✅☕🔥]/g, '')}</span>
              <span
                className="material-symbols-outlined material-symbols-filled text-[32px] md:text-[40px] text-forest"
                aria-hidden="true"
              >
                {order.status === 'RECEIVED'
                  ? 'check_circle'
                  : order.status === 'PREPARING'
                    ? 'coffee_maker'
                    : 'verified'}
              </span>
            </h2>
            {order.status !== 'COMPLETED' && (
              <p className="font-body text-[16px] text-muted">
                Estimasi siap ~{order.estimatedMinutes ?? 8} menit. Halaman ini update otomatis.
              </p>
            )}
          </div>
          <span className={`px-4 py-2 rounded-full font-label text-[12px] uppercase font-bold self-start md:self-center ${paymentBadge.className}`}>
            {paymentBadge.label}
          </span>
        </section>
      )}

      {isTerminalProblem && (
        <section
          role="alert"
          className="rounded-[32px] bg-danger/10 border border-danger/30 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] uppercase text-danger font-bold">
              {order.orderNumber}
            </span>
            <h2 className="font-headline text-[32px] md:text-[40px] uppercase text-danger">
              {getStatusLabel(order.status, order.pickupMode)}
            </h2>
            <p className="font-body text-[16px] text-plum max-w-prose">
              {order.status === 'CANCELLED'
                ? order.cancelReason || 'Pesanan dibatalkan oleh outlet.'
                : 'Batas waktu pembayaran habis. Lo bisa buat ulang pesanan atau pesan lagi di bawah.'}
            </p>
          </div>
          <span className={`px-4 py-2 rounded-full font-label text-[12px] uppercase font-bold self-start md:self-center ${paymentBadge.className}`}>
            {paymentBadge.label}
          </span>
        </section>
      )}

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT: Vertical Timeline */}
        <section
          aria-label="Timeline status pesanan"
          className="lg:col-span-7 bg-oat rounded-[32px] p-6 md:p-8 flex flex-col gap-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[24px] uppercase text-plum">Progres Pesanan</h2>
            <span className="font-label text-[12px] uppercase text-muted">
              Update Otomatis
            </span>
          </div>

          <ol className="flex flex-col gap-0">
            {STEPS.map((step, index) => {
              const stepRank = index + 1;
              const isDone = currentRank > stepRank || order.status === 'COMPLETED';
              const isCurrent = currentRank === stepRank && order.status !== 'COMPLETED';
              const isUpcoming = !isDone && !isCurrent;
              const ts = historyMap.get(step.status);
              const title =
                step.status === 'READY' && order.pickupMode === 'DINE_IN' && step.dineInTitle
                  ? step.dineInTitle
                  : step.title;

              return (
                <li key={step.status} className="flex items-stretch gap-4">
                  <div className="flex flex-col items-center">
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isDone
                          ? 'bg-forest text-on-forest'
                          : isCurrent
                            ? 'bg-plum text-on-plum ring-4 ring-sage/50'
                            : 'bg-cream text-muted border border-plum/20'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {isDone ? 'check' : isCurrent ? 'local_cafe' : 'radio_button_unchecked'}
                      </span>
                    </span>
                    {index < STEPS.length - 1 && (
                      <span
                        className={`w-0.5 flex-1 min-h-8 my-1 ${
                          isDone ? 'bg-forest' : 'bg-plum/15'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="pb-6 flex-1 flex items-start justify-between gap-3 pt-1">
                    <div>
                      <p
                        className={`font-body text-[18px] font-bold ${
                          isUpcoming ? 'text-muted' : 'text-plum'
                        }`}
                      >
                        {title}
                      </p>
                      <p className="font-label text-[12px] text-muted">
                        {isCurrent
                          ? 'Sedang berlangsung'
                          : isDone
                            ? 'Selesai'
                            : 'Menunggu giliran'}
                      </p>
                    </div>
                    {ts && (
                      <span className="font-label text-[12px] text-muted tabular-nums shrink-0">
                        {formatTime(ts)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* RIGHT: Order Details + Reorder + Copy Link + Contact */}
        <aside
          aria-label="Detail pesanan"
          className="lg:col-span-5 bg-oat rounded-[32px] p-6 flex flex-col gap-5"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-plum/15">
            <h2 className="font-headline text-[24px] uppercase text-plum">Detail Pesanan</h2>
            <span className={`px-3 py-1 rounded-full font-label text-[11px] uppercase font-bold ${paymentBadge.className}`}>
              {paymentBadge.label}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-left font-label text-[12px]">
            <div>
              <span className="text-muted uppercase block">Pemesan</span>
              <span className="text-plum font-bold text-[14px]">{order.customerName}</span>
            </div>
            <div>
              <span className="text-muted uppercase block">WhatsApp</span>
              <span className="text-plum font-bold tabular-nums">{order.maskedPhone}</span>
            </div>
            <div>
              <span className="text-muted uppercase block">Pengambilan</span>
              <span className="text-plum font-bold">
                {order.pickupMode === 'DINE_IN'
                  ? `Dine-in · Meja ${order.tableNumber || '-'}`
                  : 'Pickup Counter'}
              </span>
            </div>
            <div>
              <span className="text-muted uppercase block">Pembayaran</span>
              <span className="text-plum font-bold">
                {order.paymentMethod === 'QRIS' ? 'QRIS' : 'Bayar di Kasir'}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-3 border-t border-plum/15">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <SafeImage
                    src={item.image}
                    alt={item.name}
                    className="w-12 h-14 rounded-[10px] object-cover bg-cream shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-body text-[15px] font-bold text-plum">
                      {item.qty}× {item.name}
                    </p>
                    <p className="font-label text-[12px] text-muted">{item.variantSummary}</p>
                    {item.note && (
                      <p className="font-label text-[11px] text-plum/80">Catatan: "{item.note}"</p>
                    )}
                  </div>
                </div>
                <span className="font-label text-[13px] font-bold text-plum tabular-nums shrink-0">
                  {formatRupiah(item.unitTotalPrice * item.qty)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1.5 pt-3 border-t border-plum/15 font-body text-[15px]">
            <div className="flex justify-between text-muted">
              <span>Subtotal menu</span>
              <span className="font-label text-[13px] tabular-nums">
                {formatRupiah(order.subtotalMenu)}
              </span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Add-ons</span>
              <span className="font-label text-[13px] tabular-nums">
                {formatRupiah(order.subtotalAddon)}
              </span>
            </div>
            {order.serviceFee > 0 && (
              <div className="flex justify-between text-muted">
                <span>Biaya layanan</span>
                <span className="font-label text-[13px] tabular-nums">
                  {formatRupiah(order.serviceFee)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-muted">
              <span>Pajak</span>
              <span className="font-label text-[13px] tabular-nums">
                {formatRupiah(order.taxAmount)}
              </span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-plum/15">
              <span className="font-headline text-[22px] uppercase text-plum">Total</span>
              <span className="font-label text-[16px] font-bold text-plum tabular-nums">
                {formatRupiah(order.grandTotal)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleReorder}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider hover:opacity-90 active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                replay
              </span>
              <span>Pesan Lagi</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-[10px] bg-cream text-plum border border-plum/15 font-label text-[13px] uppercase tracking-wider hover:bg-latte/40"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {copiedLink ? 'check' : 'content_copy'}
              </span>
              <span>{copiedLink ? 'Link Disalin!' : 'Salin Link Pesanan'}</span>
            </button>

            <button
              type="button"
              aria-expanded={showContactCard}
              onClick={() => setShowContactCard((v) => !v)}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-[10px] bg-plum text-on-plum font-label text-[13px] uppercase tracking-wider hover:opacity-90"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                support_agent
              </span>
              <span>Hubungi Outlet</span>
            </button>

            {showContactCard && (
              <div className="rounded-[16px] bg-cream p-4 border border-plum/15 flex flex-col gap-1.5 font-body text-[14px] text-plum">
                <span className="font-label text-[12px] uppercase text-forest font-bold">
                  Kontak StreetCoffee
                </span>
                <p>{outletInfo.address}</p>
                <p className="font-label text-[13px]">
                  Telp/WA:{' '}
                  <a href={`tel:${outletInfo.phone}`} className="underline text-forest font-bold">
                    {outletInfo.phone}
                  </a>
                </p>
                <p className="font-label text-[12px] text-muted">{outletInfo.openHoursText}</p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
