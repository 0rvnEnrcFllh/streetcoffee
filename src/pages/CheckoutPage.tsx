import { useEffect, useMemo, useRef, useState } from 'react';
import { QrisCodeSvg } from '../components/DoodleIcons';
import { useStore } from '../context/StoreContext';
import { formatRupiah } from '../shared/pricing';
import { validateCheckoutStep1 } from '../shared/validation';
import type { OrderRecord } from '../shared/types';

export function CheckoutPage() {
  const {
    cart,
    totals,
    settings,
    navigate,
    checkoutDraft,
    setCheckoutDraft,
    clearCart,
    setActiveOrderToken,
    showToast,
    search,
  } = useStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverAlert, setServerAlert] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [pendingQrisOrder, setPendingQrisOrder] = useState<OrderRecord | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(15 * 60);
  const [qrisFeedback, setQrisFeedback] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>('');
  const qrSvgRef = useRef<SVGSVGElement | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const waInputRef = useRef<HTMLInputElement | null>(null);
  const tableInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `sc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }
  }, []);

  // Load existing QRIS order if ?qris=<token> in URL
  useEffect(() => {
    const sp = new URLSearchParams(search);
    const qrisToken = sp.get('qris');
    if (qrisToken && !pendingQrisOrder) {
      fetch(`/api/orders/${encodeURIComponent(qrisToken)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { order?: OrderRecord } | null) => {
          if (data?.order) {
            if (data.order.status !== 'PENDING_PAYMENT') {
              navigate(`/order/${data.order.token}`);
            } else {
              setPendingQrisOrder(data.order);
            }
          }
        })
        .catch(() => {});
    }
  }, [search, pendingQrisOrder, navigate]);

  // Countdown timer for QRIS screen
  useEffect(() => {
    if (!pendingQrisOrder) return;
    const updateRemaining = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(pendingQrisOrder.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(diff);
    };
    updateRemaining();
    const interval = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(interval);
  }, [pendingQrisOrder]);

  // Revalidate cart with server when entering Step 3
  useEffect(() => {
    if (step !== 3 || cart.length === 0) return;
    fetch('/api/cart/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: cart }),
    })
      .then((r) => r.json())
      .then((data: { valid?: boolean; errors?: string[]; isOpen?: boolean }) => {
        if (!data.isOpen) {
          setServerAlert(`Outlet lagi tutup sementara. ${settings.nextOpenText}.`);
        } else if (data.errors && data.errors.length > 0) {
          setServerAlert(data.errors[0]);
        } else {
          setServerAlert(null);
        }
      })
      .catch(() => {});
  }, [step, cart, settings.nextOpenText]);

  const formattedTimer = useMemo(() => {
    const m = Math.floor(secondsLeft / 60);
    const s = secondsLeft % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }, [secondsLeft]);

  // If cart is empty and not on QRIS pending screen, prompt user back to menu
  if (cart.length === 0 && !pendingQrisOrder) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-12 flex flex-col items-center text-center gap-4">
        <h1 className="font-headline text-[36px] uppercase text-plum">Keranjang Kosong</h1>
        <p className="font-body text-[16px] text-muted">
          Isi menu dulu sebelum masuk checkout ya.
        </p>
        <a
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            navigate('/menu');
          }}
          className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase"
        >
          Lihat Menu
        </a>
      </div>
    );
  }

  // QRIS Payment Screen
  if (pendingQrisOrder) {
    const handleCheckStatus = async () => {
      setQrisFeedback('Mengecek status pembayaran...');
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(pendingQrisOrder.token)}`);
        if (!res.ok) {
          setQrisFeedback('Gagal mengecek status. Coba lagi.');
          return;
        }
        const data = (await res.json()) as { order: OrderRecord };
        setPendingQrisOrder(data.order);
        if (data.order.paymentStatus === 'PAID' || data.order.status !== 'PENDING_PAYMENT') {
          navigate(`/order/${data.order.token}`);
        } else {
          setQrisFeedback('Menunggu konfirmasi pembayaran QRIS...');
        }
      } catch {
        setQrisFeedback('Koneksi lo putus. Cek internet, terus tap Coba Lagi.');
      }
    };

    const handleSimulatePay = async () => {
      setSubmitting(true);
      setQrisFeedback(null);
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(pendingQrisOrder.token)}/pay`, {
          method: 'POST',
        });
        const data = (await res.json()) as { order?: OrderRecord; error?: string };
        if (!res.ok) {
          setQrisFeedback(data.error || 'Pembayaran belum berhasil.');
          if (data.order) setPendingQrisOrder(data.order);
          return;
        }
        if (data.order) {
          setActiveOrderToken(data.order.token);
          navigate(`/order/${data.order.token}`);
        }
      } catch {
        setQrisFeedback('Koneksi lo putus. Cek internet, terus tap Coba Lagi.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleRegenerateQr = async () => {
      setSubmitting(true);
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(pendingQrisOrder.token)}/regenerate-qr`,
          { method: 'POST' },
        );
        const data = (await res.json()) as { order?: OrderRecord; error?: string };
        if (res.ok && data.order) {
          setPendingQrisOrder(data.order);
          setQrisFeedback('QRIS baru berhasil dibuat. Berlaku 15 menit.');
        } else {
          setQrisFeedback(data.error || 'Tidak bisa membuat QR baru.');
        }
      } catch {
        setQrisFeedback('Koneksi lo putus. Coba lagi.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleDownloadQr = () => {
      if (!qrSvgRef.current) return;
      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(qrSvgRef.current);
      const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `QRIS-StreetCoffee-${pendingQrisOrder.orderNumber.replace('#', '')}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setQrisFeedback('QR siap disimpan ke perangkat lo.');
    };

    return (
      <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 pt-6 pb-12 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/order/${pendingQrisOrder.token}`)}
              aria-label="Lihat halaman status pesanan"
              className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-oat text-plum hover:bg-latte/40"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                arrow_back
              </span>
            </button>
            <h1 className="font-headline text-[36px] md:text-[64px] md:leading-[68px] uppercase text-plum">
              BAYAR QRIS
            </h1>
          </div>
          <span className="font-label text-[14px] uppercase text-muted tabular-nums">
            {pendingQrisOrder.orderNumber}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section
            aria-label="Kode QRIS"
            className="lg:col-span-7 bg-oat rounded-[32px] p-6 md:p-8 flex flex-col items-center gap-4 text-center"
          >
            <span className="font-label text-[12px] uppercase text-plum font-bold">
              StreetCoffee · QRIS Dinamis
            </span>

            <div className="bg-cream p-6 rounded-[16px] border border-plum/10">
              <QrisCodeSvg svgRef={qrSvgRef} />
            </div>

            <p className="font-body text-[16px] text-plum text-pretty max-w-prose">
              Scan langsung pakai kamera HP atau simpan gambar QR lalu bayar lewat aplikasi e-wallet
              atau m-banking lo.
            </p>
          </section>

          <aside
            aria-label="Batas waktu dan aksi pembayaran QRIS"
            className="lg:col-span-5 bg-oat rounded-[32px] p-6 flex flex-col gap-4 lg:sticky lg:top-[88px]"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-plum/15">
              <div className="flex flex-col gap-1">
                <span className="font-label text-[12px] uppercase text-muted">Total Bayar</span>
                <span className="font-headline text-[36px] leading-[40px] text-plum tabular-nums">
                  {formatRupiah(pendingQrisOrder.grandTotal)}
                </span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="font-label text-[12px] uppercase text-muted">Batas Waktu</span>
                <span
                  data-testid="qris-timer"
                  className={`px-3 py-1 rounded-full font-label text-[14px] font-bold tabular-nums ${
                    secondsLeft === 0 ? 'bg-danger text-on-danger' : 'bg-plum text-on-plum'
                  }`}
                >
                  {formattedTimer}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                disabled={submitting || secondsLeft === 0}
                onClick={handleSimulatePay}
                data-testid="qris-simulate-pay-btn"
                className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider transition-colors hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? 'Memverifikasi...' : 'Konfirmasi Bayar Lunas (Demo)'}
              </button>

              <button
                type="button"
                onClick={handleCheckStatus}
                className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-plum text-on-plum font-label text-[14px] uppercase tracking-wider transition-colors hover:opacity-90"
              >
                Cek Status Pembayaran
              </button>

              <button
                type="button"
                onClick={handleDownloadQr}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-[10px] bg-cream text-plum border border-plum/15 font-label text-[14px] uppercase tracking-wider hover:bg-latte/40 transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  download
                </span>
                <span>Download QR</span>
              </button>

              {secondsLeft === 0 && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleRegenerateQr}
                  className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-danger text-on-danger font-label text-[14px] uppercase"
                >
                  Buat Ulang QR
                </button>
              )}

              {qrisFeedback && (
                <p role="status" className="text-center font-label text-[12px] text-forest">
                  {qrisFeedback}
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    );
  }

  const runStep1Validation = () => {
    const nextErrors = validateCheckoutStep1({
      customerName: checkoutDraft.customerName,
      whatsapp: checkoutDraft.whatsapp,
      pickupMode: checkoutDraft.pickupMode,
      tableNumber: checkoutDraft.tableNumber,
    });
    setErrors(nextErrors);
    return nextErrors;
  };

  const handleBlurField = (field: 'customerName' | 'whatsapp' | 'tableNumber') => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    runStep1Validation();
  };

  const handleNextFromStep1 = () => {
    setTouched({ customerName: true, whatsapp: true, tableNumber: true });
    const nextErrors = runStep1Validation();
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.customerName) nameInputRef.current?.focus();
      else if (nextErrors.whatsapp) waInputRef.current?.focus();
      else if (nextErrors.tableNumber) tableInputRef.current?.focus();
      return;
    }
    setStep(2);
  };

  const handlePlaceOrder = async () => {
    if (submitting) return;
    setSubmitting(true);
    setServerAlert(null);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: idempotencyKeyRef.current,
          customerName: checkoutDraft.customerName,
          whatsapp: checkoutDraft.whatsapp,
          pickupMode: checkoutDraft.pickupMode,
          tableNumber: checkoutDraft.tableNumber,
          paymentMethod: checkoutDraft.paymentMethod,
          items: cart.map((i) => ({
            id: i.id,
            productId: i.productId,
            selectedOptions: i.selectedOptions,
            note: i.note,
            qty: i.qty,
          })),
        }),
      });

      const data = (await res.json()) as { order?: OrderRecord; error?: string };
      if (!res.ok || !data.order) {
        setServerAlert(data.error || 'Pembayaran belum berhasil. Coba lagi atau ganti metode.');
        return;
      }

      clearCart();
      setActiveOrderToken(data.order.token);
      idempotencyKeyRef.current = `sc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

      if (data.order.paymentMethod === 'QRIS') {
        setPendingQrisOrder(data.order);
        window.history.replaceState({}, '', `/checkout?qris=${encodeURIComponent(data.order.token)}`);
      } else {
        showToast({ message: 'Pesanan dibuat! Silakan konfirmasi & bayar di kasir.' });
        navigate(`/order/${data.order.token}`);
      }
    } catch {
      setServerAlert('Koneksi lo putus. Cek internet, terus tap Coba Lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepLabel =
    step === 1 ? '1. Data & Pengambilan' : step === 2 ? '2. Pembayaran' : '3. Review & Bayar';

  return (
    <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 pt-6 pb-12 flex flex-col gap-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (step === 1 ? navigate('/cart') : setStep((s) => (s === 3 ? 2 : 1)))}
            aria-label={step === 1 ? 'Kembali ke keranjang' : 'Kembali ke langkah sebelumnya'}
            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-oat text-plum hover:bg-latte/40"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <h1 className="font-headline text-[36px] leading-[40px] md:text-[64px] md:leading-[68px] uppercase text-plum">
            {step === 3 ? 'REVIEW & BAYAR' : 'CHECKOUT'}
          </h1>
        </div>
        <span className="font-label text-[14px] uppercase text-muted tabular-nums">
          Step {step} of 3
        </span>
      </div>

      {/* Progress Indicator */}
      <div aria-label="Progres checkout" className="flex flex-col gap-1.5">
        <div className="grid grid-cols-3 gap-2">
          <span className="h-2 rounded-full bg-forest" />
          <span className={`h-2 rounded-full ${step >= 2 ? 'bg-forest' : 'bg-oat'}`} />
          <span className={`h-2 rounded-full ${step >= 3 ? 'bg-forest' : 'bg-oat'}`} />
        </div>
        <span className="font-label text-[12px] uppercase text-forest">{stepLabel}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {step === 1 && (
            <section aria-labelledby="step1-heading" className="bg-oat rounded-[32px] p-6 flex flex-col gap-5">
              <h2 id="step1-heading" className="font-headline text-[32px] md:text-[40px] uppercase text-plum">
                DATA &amp; PENGAMBILAN
              </h2>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cust-name"
                  className={`font-label text-[12px] uppercase ${
                    touched.customerName && errors.customerName ? 'text-danger font-bold' : 'text-plum'
                  }`}
                >
                  Nama Pemesan
                </label>
                <input
                  ref={nameInputRef}
                  id="cust-name"
                  type="text"
                  autoComplete="name"
                  value={checkoutDraft.customerName}
                  onChange={(e) =>
                    setCheckoutDraft((d) => ({ ...d, customerName: e.target.value }))
                  }
                  onBlur={() => handleBlurField('customerName')}
                  aria-invalid={Boolean(touched.customerName && errors.customerName)}
                  aria-describedby={errors.customerName ? 'err-name' : undefined}
                  placeholder="Contoh: Raka"
                  className={`w-full min-h-[48px] px-3 rounded-[16px] bg-cream text-plum placeholder:text-muted font-body text-[16px] focus:outline-none ${
                    touched.customerName && errors.customerName
                      ? 'border-2 border-danger focus-visible:ring-2 focus-visible:ring-danger'
                      : 'border border-plum/15 focus-visible:ring-2 focus-visible:ring-forest focus:border-forest'
                  }`}
                />
                {touched.customerName && errors.customerName && (
                  <p id="err-name" className="font-body text-[15px] text-danger flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                      error
                    </span>
                    <span>{errors.customerName}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cust-wa"
                  className={`font-label text-[12px] uppercase ${
                    touched.whatsapp && errors.whatsapp ? 'text-danger font-bold' : 'text-plum'
                  }`}
                >
                  Nomor WhatsApp
                </label>
                <input
                  ref={waInputRef}
                  id="cust-wa"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={checkoutDraft.whatsapp}
                  onChange={(e) => setCheckoutDraft((d) => ({ ...d, whatsapp: e.target.value }))}
                  onBlur={() => handleBlurField('whatsapp')}
                  aria-invalid={Boolean(touched.whatsapp && errors.whatsapp)}
                  aria-describedby={errors.whatsapp ? 'err-wa' : 'hint-wa'}
                  placeholder="081234567890"
                  className={`w-full min-h-[48px] px-3 rounded-[16px] bg-cream text-plum placeholder:text-muted font-body text-[16px] focus:outline-none ${
                    touched.whatsapp && errors.whatsapp
                      ? 'border-2 border-danger focus-visible:ring-2 focus-visible:ring-danger'
                      : 'border border-plum/15 focus-visible:ring-2 focus-visible:ring-forest focus:border-forest'
                  }`}
                />
                {touched.whatsapp && errors.whatsapp ? (
                  <p id="err-wa" className="font-body text-[15px] text-danger flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                      error
                    </span>
                    <span>{errors.whatsapp}</span>
                  </p>
                ) : (
                  <p id="hint-wa" className="font-label text-[12px] text-muted">
                    Dipakai buat info kalau pesanan lo udah siap (sesuai kebijakan privasi data pesanan).
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <span className="font-label text-[12px] uppercase text-plum">Metode Pengambilan</span>
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Metode pengambilan">
                  <button
                    type="button"
                    aria-pressed={checkoutDraft.pickupMode === 'PICKUP'}
                    onClick={() => setCheckoutDraft((d) => ({ ...d, pickupMode: 'PICKUP' }))}
                    className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-3 rounded-[16px] font-label text-[14px] uppercase transition-colors ${
                      checkoutDraft.pickupMode === 'PICKUP'
                        ? 'bg-forest text-on-forest'
                        : 'bg-cream text-plum border border-plum/15'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      takeout_dining
                    </span>
                    <span>Pickup</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={checkoutDraft.pickupMode === 'DINE_IN'}
                    onClick={() => setCheckoutDraft((d) => ({ ...d, pickupMode: 'DINE_IN' }))}
                    className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-3 rounded-[16px] font-label text-[14px] uppercase transition-colors ${
                      checkoutDraft.pickupMode === 'DINE_IN'
                        ? 'bg-forest text-on-forest'
                        : 'bg-cream text-plum border border-plum/15'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      restaurant
                    </span>
                    <span>Dine-in</span>
                  </button>
                </div>
              </div>

              {checkoutDraft.pickupMode === 'DINE_IN' && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="table-number"
                    className={`font-label text-[12px] uppercase ${
                      touched.tableNumber && errors.tableNumber ? 'text-danger font-bold' : 'text-plum'
                    }`}
                  >
                    Nomor Meja
                  </label>
                  <input
                    ref={tableInputRef}
                    id="table-number"
                    type="text"
                    inputMode="numeric"
                    value={checkoutDraft.tableNumber}
                    onChange={(e) =>
                      setCheckoutDraft((d) => ({ ...d, tableNumber: e.target.value }))
                    }
                    onBlur={() => handleBlurField('tableNumber')}
                    aria-invalid={Boolean(touched.tableNumber && errors.tableNumber)}
                    aria-describedby={errors.tableNumber ? 'err-table' : undefined}
                    placeholder="Contoh: 07"
                    className={`w-full min-h-[48px] px-3 rounded-[16px] bg-cream text-plum placeholder:text-muted font-body text-[16px] focus:outline-none ${
                      touched.tableNumber && errors.tableNumber
                        ? 'border-2 border-danger focus-visible:ring-2 focus-visible:ring-danger'
                        : 'border border-plum/15 focus-visible:ring-2 focus-visible:ring-forest focus:border-forest'
                    }`}
                  />
                  {touched.tableNumber && errors.tableNumber && (
                    <p id="err-table" className="font-body text-[15px] text-danger flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                        error
                      </span>
                      <span>{errors.tableNumber}</span>
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="step2-heading" className="flex flex-col gap-4">
              <h2 id="step2-heading" className="font-headline text-[32px] md:text-[40px] uppercase text-plum">
                PILIH PEMBAYARAN
              </h2>

              <div className="flex flex-col gap-3" role="radiogroup" aria-label="Metode pembayaran">
                <button
                  type="button"
                  aria-pressed={checkoutDraft.paymentMethod === 'QRIS'}
                  onClick={() => setCheckoutDraft((d) => ({ ...d, paymentMethod: 'QRIS' }))}
                  className={`w-full text-left rounded-[32px] p-6 flex items-start justify-between gap-4 transition-colors ${
                    checkoutDraft.paymentMethod === 'QRIS'
                      ? 'bg-forest text-on-forest'
                      : 'bg-oat text-on-oat border border-plum/15'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-[28px] shrink-0 mt-1" aria-hidden="true">
                      qr_code_2
                    </span>
                    <div className="flex flex-col gap-1">
                      <span className="font-headline text-[24px] uppercase">QRIS</span>
                      <p
                        className={`font-body text-[16px] ${
                          checkoutDraft.paymentMethod === 'QRIS' ? 'text-cream/90' : 'text-muted'
                        }`}
                      >
                        Scan langsung dari HP, otomatis terkonfirmasi dalam hitungan detik.
                      </p>
                    </div>
                  </div>
                  <span
                    className={`material-symbols-outlined text-[24px] shrink-0 ${
                      checkoutDraft.paymentMethod === 'QRIS' ? 'material-symbols-filled' : 'text-muted'
                    }`}
                    aria-hidden="true"
                  >
                    {checkoutDraft.paymentMethod === 'QRIS'
                      ? 'check_circle'
                      : 'radio_button_unchecked'}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={checkoutDraft.paymentMethod === 'CASHIER'}
                  onClick={() => setCheckoutDraft((d) => ({ ...d, paymentMethod: 'CASHIER' }))}
                  className={`w-full text-left rounded-[32px] p-6 flex items-start justify-between gap-4 transition-colors ${
                    checkoutDraft.paymentMethod === 'CASHIER'
                      ? 'bg-forest text-on-forest'
                      : 'bg-oat text-on-oat border border-plum/15'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-[28px] shrink-0 mt-1" aria-hidden="true">
                      point_of_sale
                    </span>
                    <div className="flex flex-col gap-1">
                      <span className="font-headline text-[24px] uppercase">Bayar di Kasir</span>
                      <p
                        className={`font-body text-[16px] ${
                          checkoutDraft.paymentMethod === 'CASHIER' ? 'text-cream/90' : 'text-muted'
                        }`}
                      >
                        Pesanan mulai diracik setelah lo konfirmasi bayar di kasir.
                      </p>
                    </div>
                  </div>
                  <span
                    className={`material-symbols-outlined text-[24px] shrink-0 ${
                      checkoutDraft.paymentMethod === 'CASHIER' ? 'material-symbols-filled' : 'text-muted'
                    }`}
                    aria-hidden="true"
                  >
                    {checkoutDraft.paymentMethod === 'CASHIER'
                      ? 'check_circle'
                      : 'radio_button_unchecked'}
                  </span>
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4">
              {serverAlert && (
                <div role="alert" className="rounded-[16px] bg-danger text-on-danger p-4 font-body text-[15px]">
                  {serverAlert}
                </div>
              )}

              <section aria-label="Daftar item" className="bg-oat rounded-[32px] p-6 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-headline text-[24px] uppercase text-plum">Pesanan Lo</h2>
                  <button
                    type="button"
                    onClick={() => navigate('/cart')}
                    className="inline-flex items-center min-h-[44px] px-1 font-label text-[12px] uppercase text-forest underline underline-offset-4"
                  >
                    Ubah
                  </button>
                </div>

                <div className="flex flex-col gap-2 divide-y divide-plum/10">
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 pt-2 first:pt-0">
                      <div>
                        <p className="font-body text-[16px] font-bold text-plum">
                          {item.qty}× {item.name}
                        </p>
                        <span className="font-label text-[12px] text-muted">
                          {item.variantSummary}
                        </span>
                      </div>
                      <span className="font-label text-[14px] font-bold text-plum tabular-nums">
                        {formatRupiah(item.unitTotalPrice * item.qty)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section aria-label="Data pemesan" className="bg-oat rounded-[32px] p-6 flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[12px] uppercase text-muted">
                    Data &amp; Pengambilan
                  </span>
                  <p className="font-body text-[18px] font-bold text-plum">
                    {checkoutDraft.customerName} ·{' '}
                    {checkoutDraft.pickupMode === 'DINE_IN'
                      ? `Dine-in (Meja ${checkoutDraft.tableNumber})`
                      : 'Pickup'}
                  </p>
                  <span className="font-label text-[12px] text-plum tabular-nums">
                    {checkoutDraft.whatsapp}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center min-h-[44px] px-1 font-label text-[12px] uppercase text-forest underline underline-offset-4 shrink-0"
                >
                  Ubah
                </button>
              </section>

              <section aria-label="Metode pembayaran" className="bg-oat rounded-[32px] p-6 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[12px] uppercase text-muted">
                    Metode Pembayaran
                  </span>
                  <p className="font-body text-[18px] font-bold text-plum">
                    {checkoutDraft.paymentMethod === 'QRIS' ? 'QRIS (Instan)' : 'Bayar di Kasir'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center min-h-[44px] px-1 font-label text-[12px] uppercase text-forest underline underline-offset-4 shrink-0"
                >
                  Ubah
                </button>
              </section>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Sticky Collapsible Summary + Action CTA */}
        <aside
          aria-label="Ringkasan pesanan"
          className="lg:col-span-5 bg-oat rounded-[32px] p-6 flex flex-col gap-4 lg:sticky lg:top-[88px]"
        >
          <details open className="group">
            <summary className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer list-none">
              <div className="flex flex-col">
                <span className="font-label text-[12px] uppercase text-muted">
                  Ringkasan Pesanan · {totals.totalQty} Item
                </span>
                <span className="font-headline text-[24px] uppercase text-plum">Rincian Biaya</span>
              </div>
              <span
                className="material-symbols-outlined text-[22px] text-plum transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              >
                expand_more
              </span>
            </summary>

            <div className="pt-3 mt-3 border-t border-plum/10 flex flex-col gap-2 font-body text-[16px] text-plum">
              {cart.map((item) => (
                <div key={item.id} className="flex justify-between gap-2">
                  <span>
                    {item.qty}× {item.name}
                  </span>
                  <span className="font-label text-[12px] tabular-nums">
                    {formatRupiah(item.unitTotalPrice * item.qty)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between gap-2 text-muted pt-2 border-t border-plum/10">
                <span>Subtotal menu</span>
                <span className="font-label text-[12px] tabular-nums">
                  {formatRupiah(totals.subtotalMenu)}
                </span>
              </div>
              <div className="flex justify-between gap-2 text-muted">
                <span>Add-ons</span>
                <span className="font-label text-[12px] tabular-nums">
                  {formatRupiah(totals.subtotalAddon)}
                </span>
              </div>
              <div className="flex justify-between gap-2 text-muted">
                <span>Pajak ({settings.taxRatePercent}%)</span>
                <span className="font-label text-[12px] tabular-nums">
                  {formatRupiah(totals.taxAmount)}
                </span>
              </div>
            </div>
          </details>

          <div className="pt-3 border-t border-plum/15 flex items-center justify-between">
            <span className="font-headline text-[24px] uppercase text-plum">Total</span>
            <span className="font-label text-[16px] font-bold text-plum tabular-nums">
              {formatRupiah(totals.grandTotal)}
            </span>
          </div>

          {step === 1 && (
            <button
              type="button"
              onClick={handleNextFromStep1}
              className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider transition-colors hover:opacity-90 active:scale-[0.98]"
            >
              Lanjut ke Pembayaran
            </button>
          )}

          {step === 2 && (
            <button
              type="button"
              onClick={() => setStep(3)}
              className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider transition-colors hover:opacity-90 active:scale-[0.98]"
            >
              Lanjut Review
            </button>
          )}

          {step === 3 && (
            <button
              type="button"
              disabled={submitting || Boolean(serverAlert)}
              onClick={handlePlaceOrder}
              data-testid="checkout-submit-btn"
              className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider transition-colors hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed tabular-nums"
            >
              {submitting
                ? 'Memproses...'
                : checkoutDraft.paymentMethod === 'QRIS'
                  ? `Bayar Sekarang · ${formatRupiah(totals.grandTotal)}`
                  : 'Buat Pesanan'}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
