import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  buildVariantSummary,
  formatRupiah,
  validateCheckoutStep1,
  validateCheckoutStep2,
} from '../shared/pricing';

export function CheckoutPage() {
  const {
    cart,
    cartSummary,
    settings,
    checkoutDraft,
    setCheckoutDraft,
    clearCart,
    setActiveOrderToken,
    navigate,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(checkoutDraft.step || 1);
  const [errors, setErrors] = useState<{
    name?: string;
    phone?: string;
    tableNumber?: string;
    paymentMethod?: string;
    submit?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey] = useState(
    () => `idem-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  );

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const tableRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCheckoutDraft((prev) => ({ ...prev, step }));
  }, [step, setCheckoutDraft]);

  if (cart.length === 0) {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl py-section flex flex-col items-center gap-lg text-center">
        <h1 className="font-headline text-headline-lg uppercase text-plum">
          Keranjang Masih Kosong
        </h1>
        <p className="font-body text-body-md text-muted">
          Pilih menu favorit lo dulu sebelum lanjut ke checkout.
        </p>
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

  const validateSingleField = (field: 'name' | 'phone' | 'tableNumber') => {
    const res = validateCheckoutStep1({
      name: checkoutDraft.name,
      phone: checkoutDraft.phone,
      method: checkoutDraft.method,
      tableNumber: checkoutDraft.tableNumber,
    });
    setErrors((prev) => ({
      ...prev,
      [field]: res.errors[field],
    }));
  };

  const handleStep1Next = () => {
    const res = validateCheckoutStep1({
      name: checkoutDraft.name,
      phone: checkoutDraft.phone,
      method: checkoutDraft.method,
      tableNumber: checkoutDraft.tableNumber,
    });
    setErrors(res.errors);
    if (!res.valid) {
      if (res.errors.name) nameRef.current?.focus();
      else if (res.errors.phone) phoneRef.current?.focus();
      else if (res.errors.tableNumber) tableRef.current?.focus();
      return;
    }
    setStep(2);
  };

  const handleStep2Next = () => {
    const res = validateCheckoutStep2(checkoutDraft.paymentMethod);
    if (!res.valid) {
      setErrors({ paymentMethod: res.error });
      return;
    }
    setErrors({});
    setStep(3);
  };

  const handleCreateOrder = async () => {
    if (submitting || !settings.isOpen) return;
    setSubmitting(true);
    setErrors({});
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey,
          customerName: checkoutDraft.name,
          customerPhone: checkoutDraft.phone,
          method: checkoutDraft.method,
          tableNumber: checkoutDraft.tableNumber,
          paymentMethod: checkoutDraft.paymentMethod,
          items: cart,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Specific error handling for gateway failures
        let message = data.error || 'Gagal membuat pesanan. Cek koneksi atau stok menu lo.';
        if (res.status === 502) {
          message =
            'Pembayaran QRIS lagi gangguan. Coba lagi sebentar atau pilih Bayar di Kasir.';
        }
        setErrors({ submit: message });
        setSubmitting(false);
        return;
      }

      const createdToken = data.order.token as string;
      setActiveOrderToken(createdToken);
      clearCart();
      setCheckoutDraft((prev) => ({
        ...prev,
        step: 1,
        ...(prev.saveDetails ? {} : { name: '', phone: '', tableNumber: '' }),
      }));
      navigate(`/order/${createdToken}`);
    } catch {
      setErrors({
        submit: 'Koneksi lo putus. Cek internet, terus tap Coba Lagi.',
      });
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (step === 1) navigate('/cart');
    else setStep((step - 1) as 1 | 2);
  };

  return (
    <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl pt-xl pb-section flex flex-col gap-xl">
      {/* TOP BAR */}
      <div className="flex items-center justify-between gap-md">
        <div className="flex items-center gap-md">
          <button
            type="button"
            onClick={handleBack}
            aria-label={
              step === 1
                ? 'Kembali ke keranjang'
                : step === 2
                ? 'Kembali ke data pengambilan'
                : 'Kembali ke metode pembayaran'
            }
            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-oat text-plum hover:bg-latte/40"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <h1 className="font-headline text-display-lg uppercase text-plum">
            {step === 3 ? 'REVIEW & BAYAR' : 'CHECKOUT'}
          </h1>
        </div>
        <span className="font-label text-label-md uppercase text-muted tabular-nums">
          Step {step} of 3
        </span>
      </div>

      {/* PROGRESS INDICATOR */}
      <div aria-label="Progres checkout" className="flex flex-col gap-xs">
        <div className="grid grid-cols-3 gap-sm">
          <span className="h-2 rounded-full bg-forest" />
          <span className={`h-2 rounded-full ${step >= 2 ? 'bg-forest' : 'bg-oat'}`} />
          <span className={`h-2 rounded-full ${step >= 3 ? 'bg-forest' : 'bg-oat'}`} />
        </div>
        <span className="font-label text-label-sm uppercase text-forest">
          {step === 1
            ? '1. Data & Pengambilan'
            : step === 2
            ? '2. Pembayaran'
            : '3. Review & Bayar'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 flex flex-col gap-lg">
          {step === 1 && (
            <section
              aria-labelledby="step1-heading"
              className="bg-oat rounded-xl p-xl flex flex-col gap-lg step-panel-in"
            >
              <h2 id="step1-heading" className="font-headline text-headline-lg uppercase text-plum">
                DATA &amp; PENGAMBILAN
              </h2>

              <div className="flex flex-col gap-xs">
                <label
                  htmlFor="cust-name"
                  className={`font-label text-label-sm uppercase ${
                    errors.name ? 'text-danger font-bold' : 'text-plum'
                  }`}
                >
                  Nama Pemesan
                </label>
                <input
                  ref={nameRef}
                  id="cust-name"
                  type="text"
                  autoComplete="name"
                  value={checkoutDraft.name}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'err-name' : undefined}
                  onChange={(e) =>
                    setCheckoutDraft((prev) => ({ ...prev, name: e.target.value }))
                  }
                  onBlur={() => validateSingleField('name')}
                  placeholder="Contoh: Raka"
                  className={`w-full min-h-[48px] px-md rounded-md bg-cream text-plum placeholder:text-muted font-body text-body-md focus:outline-none focus-visible:ring-2 ${
                    errors.name
                      ? 'border-2 border-danger focus-visible:ring-danger'
                      : 'border border-plum/15 focus-visible:ring-forest focus:border-forest'
                  }`}
                />
                {errors.name && (
                  <p id="err-name" className="font-body text-body-md text-danger flex items-center gap-xs">
                    <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                      error
                    </span>
                    <span>{errors.name}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-xs">
                <label
                  htmlFor="cust-wa"
                  className={`font-label text-label-sm uppercase ${
                    errors.phone ? 'text-danger font-bold' : 'text-plum'
                  }`}
                >
                  Nomor WhatsApp
                </label>
                <input
                  ref={phoneRef}
                  id="cust-wa"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={checkoutDraft.phone}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'err-wa' : 'wa-helper'}
                  onChange={(e) =>
                    setCheckoutDraft((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  onBlur={() => validateSingleField('phone')}
                  placeholder="081234567890"
                  className={`w-full min-h-[48px] px-md rounded-md bg-cream text-plum placeholder:text-muted font-body text-body-md focus:outline-none focus-visible:ring-2 ${
                    errors.phone
                      ? 'border-2 border-danger focus-visible:ring-danger'
                      : 'border border-plum/15 focus-visible:ring-forest focus:border-forest'
                  }`}
                />
                {errors.phone ? (
                  <p id="err-wa" className="font-body text-body-md text-danger flex items-center gap-xs">
                    <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                      error
                    </span>
                    <span>{errors.phone}</span>
                  </p>
                ) : (
                  <p id="wa-helper" className="font-label text-label-sm text-muted">
                    Dipakai buat info kalau pesanan lo udah siap (sesuai standar privasi data pribadi).
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-sm">
                <span className="font-label text-label-sm uppercase text-plum">
                  Metode Pengambilan
                </span>
                <div className="grid grid-cols-2 gap-md" role="radiogroup" aria-label="Metode pengambilan">
                  {(['Pickup', 'Dine-in'] as const).map((m) => {
                    const active = checkoutDraft.method === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setCheckoutDraft((prev) => ({ ...prev, method: m }));
                          if (m === 'Pickup') {
                            setErrors((prev) => ({ ...prev, tableNumber: undefined }));
                          }
                        }}
                        className={`inline-flex items-center justify-center gap-xs min-h-[48px] px-md rounded-md font-label text-label-md uppercase transition-colors duration-150 ${
                          active
                            ? 'bg-forest text-on-forest'
                            : 'bg-cream text-plum border border-plum/15 hover:bg-latte/40'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {m === 'Pickup' ? 'takeout_dining' : 'restaurant'}
                        </span>
                        <span>{m}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {checkoutDraft.method === 'Dine-in' && (
                <div className="flex flex-col gap-xs">
                  <label
                    htmlFor="table-number"
                    className={`font-label text-label-sm uppercase ${
                      errors.tableNumber ? 'text-danger font-bold' : 'text-plum'
                    }`}
                  >
                    Nomor Meja
                  </label>
                  <input
                    ref={tableRef}
                    id="table-number"
                    type="text"
                    inputMode="numeric"
                    value={checkoutDraft.tableNumber}
                    aria-invalid={Boolean(errors.tableNumber)}
                    aria-describedby={errors.tableNumber ? 'err-table' : undefined}
                    onChange={(e) =>
                      setCheckoutDraft((prev) => ({ ...prev, tableNumber: e.target.value }))
                    }
                    onBlur={() => validateSingleField('tableNumber')}
                    placeholder="Contoh: 07"
                    className={`w-full min-h-[48px] px-md rounded-md bg-cream text-plum placeholder:text-muted font-body text-body-md focus:outline-none focus-visible:ring-2 ${
                      errors.tableNumber
                        ? 'border-2 border-danger focus-visible:ring-danger'
                        : 'border border-plum/15 focus-visible:ring-forest focus:border-forest'
                    }`}
                  />
                  {errors.tableNumber && (
                    <p id="err-table" className="font-body text-body-md text-danger flex items-center gap-xs">
                      <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                        error
                      </span>
                      <span>{errors.tableNumber}</span>
                    </p>
                  )}
                </div>
              )}

              <label className="inline-flex items-center gap-sm cursor-pointer pt-xs">
                <input
                  type="checkbox"
                  checked={checkoutDraft.saveDetails}
                  onChange={(e) =>
                    setCheckoutDraft((prev) => ({ ...prev, saveDetails: e.target.checked }))
                  }
                  className="w-5 h-5 rounded text-forest focus:ring-forest border-plum/30"
                />
                <span className="font-body text-body-md text-plum">
                  Simpan nama &amp; WhatsApp di perangkat ini buat pesan lebih cepat nanti.
                </span>
              </label>
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="step2-heading" className="flex flex-col gap-lg step-panel-in">
              <h2 id="step2-heading" className="font-headline text-headline-lg uppercase text-plum">
                PILIH PEMBAYARAN
              </h2>

              <div className="flex flex-col gap-md" role="radiogroup" aria-label="Metode pembayaran">
                {(
                  [
                    {
                      id: 'QRIS' as const,
                      title: 'QRIS',
                      desc: 'Scan langsung dari HP, otomatis terkonfirmasi dalam hitungan detik.',
                      icon: 'qr_code_2',
                    },
                    {
                      id: 'Kasir' as const,
                      title: 'Bayar di Kasir',
                      desc: 'Pesanan mulai diracik setelah lo konfirmasi bayar di kasir.',
                      icon: 'point_of_sale',
                    },
                  ] as const
                ).map((opt) => {
                  const active = checkoutDraft.paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setCheckoutDraft((prev) => ({ ...prev, paymentMethod: opt.id }));
                        setErrors({});
                      }}
                      className={`w-full text-left rounded-xl p-xl flex items-start justify-between gap-md transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
                        active
                          ? 'bg-forest text-on-forest'
                          : 'bg-oat text-on-oat border border-plum/15 hover:bg-latte/40'
                      }`}
                    >
                      <div className="flex items-start gap-md">
                        <span
                          className={`material-symbols-outlined text-[28px] shrink-0 mt-xs ${
                            active ? 'text-cream' : 'text-plum'
                          }`}
                          aria-hidden="true"
                        >
                          {opt.icon}
                        </span>
                        <div className="flex flex-col gap-xs">
                          <span className="font-headline text-headline-md uppercase">{opt.title}</span>
                          <p
                            className={`font-body text-body-md ${
                              active ? 'text-cream/90' : 'text-muted'
                            }`}
                          >
                            {opt.desc}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`material-symbols-outlined text-[24px] shrink-0 ${
                          active ? 'material-symbols-filled text-cream' : 'text-muted'
                        }`}
                        aria-hidden="true"
                      >
                        {active ? 'check_circle' : 'radio_button_unchecked'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {errors.paymentMethod && (
                <p role="alert" className="font-body text-body-md text-danger flex items-center gap-xs">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    error
                  </span>
                  <span>{errors.paymentMethod}</span>
                </p>
              )}
            </section>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-lg step-panel-in">
              {errors.submit && (
                <div
                  role="alert"
                  className="rounded-md bg-danger text-on-danger p-lg flex items-center gap-sm"
                >
                  <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                    error
                  </span>
                  <p className="font-body text-body-md">{errors.submit}</p>
                </div>
              )}

              <section aria-label="Daftar item" className="bg-oat rounded-xl p-xl flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <h2 className="font-headline text-headline-md uppercase text-plum">Pesanan Lo</h2>
                  <a
                    href="/cart"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/cart');
                    }}
                    className="inline-flex items-center min-h-[44px] px-xs font-label text-label-sm uppercase text-forest underline underline-offset-4"
                  >
                    Ubah
                  </a>
                </div>

                <div className="flex flex-col gap-sm divide-y divide-plum/10">
                  {cart.map((item) => {
                    const unit =
                      item.basePrice +
                      item.variant.sizeDelta +
                      item.variant.spiceDelta +
                      item.variant.toppingTotal;
                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-md pt-sm first:pt-0"
                      >
                        <div>
                          <p className="font-body text-body-md font-bold text-plum">
                            {item.qty}× {item.name}
                          </p>
                          <span className="font-label text-label-sm text-muted">
                            {buildVariantSummary(item.category, item.variant)}
                          </span>
                        </div>
                        <span className="font-label text-label-md font-bold text-plum tabular-nums">
                          {formatRupiah(unit * item.qty)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section
                aria-label="Data pemesan"
                className="bg-oat rounded-xl p-xl flex items-start justify-between gap-md"
              >
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-sm uppercase text-muted">
                    Data &amp; Pengambilan
                  </span>
                  <p className="font-body text-body-lg font-bold text-plum">
                    {checkoutDraft.name} · {checkoutDraft.method}
                    {checkoutDraft.method === 'Dine-in' && checkoutDraft.tableNumber
                      ? ` (Meja ${checkoutDraft.tableNumber})`
                      : ''}
                  </p>
                  <span className="font-label text-label-sm text-plum tabular-nums">
                    {checkoutDraft.phone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center min-h-[44px] px-xs font-label text-label-sm uppercase text-forest underline underline-offset-4 shrink-0"
                >
                  Ubah
                </button>
              </section>

              <section
                aria-label="Metode pembayaran"
                className="bg-oat rounded-xl p-xl flex items-center justify-between gap-md"
              >
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-sm uppercase text-muted">
                    Metode Pembayaran
                  </span>
                  <p className="font-body text-body-lg font-bold text-plum">
                    {checkoutDraft.paymentMethod === 'QRIS'
                      ? 'QRIS (Instan)'
                      : 'Bayar di Kasir'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center min-h-[44px] px-xs font-label text-label-sm uppercase text-forest underline underline-offset-4 shrink-0"
                >
                  Ubah
                </button>
              </section>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Sticky Collapsible Order Summary + Action CTA */}
        <aside
          aria-label="Ringkasan pesanan"
          className="lg:col-span-5 bg-oat rounded-xl p-xl flex flex-col gap-lg lg:sticky lg:top-[88px]"
        >
          <details open className="group">
            <summary className="flex items-center justify-between gap-md min-h-[44px] cursor-pointer list-none">
              <div className="flex flex-col">
                <span className="font-label text-label-sm uppercase text-muted">
                  Ringkasan Pesanan · {cartSummary.totalQty} Item
                </span>
                <span className="font-headline text-headline-md uppercase text-plum">
                  Rincian Biaya
                </span>
              </div>
              <span
                className="material-symbols-outlined text-[22px] text-plum transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              >
                expand_more
              </span>
            </summary>

            <div className="pt-md mt-md border-t border-plum/10 flex flex-col gap-sm font-body text-body-md text-plum">
              <div className="flex justify-between gap-sm">
                <span>Subtotal menu</span>
                <span className="font-label text-label-sm tabular-nums">
                  {formatRupiah(cartSummary.subtotalMenu)}
                </span>
              </div>
              <div className="flex justify-between gap-sm">
                <span>Add-ons</span>
                <span className="font-label text-label-sm tabular-nums">
                  {formatRupiah(cartSummary.subtotalAddon)}
                </span>
              </div>
              {cartSummary.serviceFee > 0 && (
                <div className="flex justify-between gap-sm">
                  <span>Biaya layanan</span>
                  <span className="font-label text-label-sm tabular-nums">
                    {formatRupiah(cartSummary.serviceFee)}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-sm text-muted pt-xs border-t border-plum/10">
                <span>Pajak ({Math.round(settings.taxRate * 100)}%)</span>
                <span className="font-label text-label-sm tabular-nums">
                  {formatRupiah(cartSummary.tax)}
                </span>
              </div>
            </div>
          </details>

          <div className="pt-md border-t border-plum/15 flex items-center justify-between">
            <span className="font-headline text-headline-md uppercase text-plum">Total</span>
            <span className="font-label text-label-md font-bold text-plum tabular-nums">
              {formatRupiah(cartSummary.total)}
            </span>
          </div>

          {step === 1 && (
            <button
              type="button"
              onClick={handleStep1Next}
              className="w-full inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-forest text-on-forest font-label text-label-md uppercase tracking-wider transition-colors duration-150 hover:opacity-90 active:scale-[0.98]"
            >
              Lanjut ke Pembayaran
            </button>
          )}

          {step === 2 && (
            <button
              type="button"
              onClick={handleStep2Next}
              className="w-full inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-forest text-on-forest font-label text-label-md uppercase tracking-wider transition-colors duration-150 hover:opacity-90 active:scale-[0.98]"
            >
              Lanjut Review
            </button>
          )}

          {step === 3 && (
            <button
              type="button"
              disabled={submitting || !settings.isOpen}
              onClick={handleCreateOrder}
              className={`w-full inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded font-label text-label-md uppercase tracking-wider tabular-nums transition-colors duration-150 ${
                submitting || !settings.isOpen
                  ? 'bg-cream text-muted cursor-not-allowed'
                  : 'bg-forest text-on-forest hover:opacity-90 active:scale-[0.98]'
              }`}
            >
              {submitting
                ? 'Memproses Pesanan...'
                : checkoutDraft.paymentMethod === 'QRIS'
                ? `Bayar Sekarang · ${formatRupiah(cartSummary.total)}`
                : 'Buat Pesanan'}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
