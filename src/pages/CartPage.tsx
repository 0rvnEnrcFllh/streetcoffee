import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Flip } from '../lib/flip';
import { EmptyCartCupDoodle, ResilientImage } from '../components/Doodles';
import { useApp } from '../context/AppContext';
import { prefersReducedMotion } from '../lib/smoothScroll';
import { buildVariantSummary, formatRupiah } from '../shared/pricing';

export function CartPage() {
  const {
    cart,
    cartSummary,
    products,
    settings,
    navigate,
    updateCartQty,
    removeCartItem,
    undoRemove,
    canUndoRemove,
    addOneTap,
  } = useApp();

  const [validating, setValidating] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const listRef = useRef<HTMLElement>(null);
  const flipState = useRef<ReturnType<typeof Flip.getState> | null>(null);

  useLayoutEffect(() => {
    const state = flipState.current;
    flipState.current = null;
    if (!state || !listRef.current || cart.length === 0) return;
    Flip.from(state, { duration: 0.25, ease: 'power2.out' } as Flip.FromToVars);
  }, [cart]);

  const handleRemove = (id: string) => {
    if (removingId) return;
    setRemovingId(id);
    window.setTimeout(() => {
      if (!prefersReducedMotion() && listRef.current) {
        const nodes = Array.from(
          listRef.current.querySelectorAll<HTMLElement>('[data-flip-id]')
        ).filter((el) => el.dataset.flipId !== id);
        flipState.current = Flip.getState(nodes);
      }
      removeCartItem(id);
      setRemovingId(null);
    }, 220);
  };

  const suggestionProduct = useMemo(() => {
    const inCartIds = new Set(cart.map((c) => c.productId));
    return (
      products.find((p) => !p.isSoldOut && p.stock > 0 && !inCartIds.has(p.id) && p.category === 'Camilan') ||
      products.find((p) => !p.isSoldOut && p.stock > 0 && !inCartIds.has(p.id)) ||
      null
    );
  }, [cart, products]);

  const handleCheckout = async () => {
    if (!settings.isOpen || cart.length === 0 || validating) return;
    setValidating(true);
    setWarnings([]);
    try {
      const res = await fetch('/api/cart/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: cart }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setWarnings(data.warnings || [data.error || 'Ada perubahan harga atau stok. Cek lagi ya.']);
        return;
      }
      navigate('/checkout');
    } catch {
      // Fallback allow proceeding if transient
      navigate('/checkout');
    } finally {
      setValidating(false);
    }
  };

  // Empty cart screen matching code_63d88e3c.html
  if (cart.length === 0) {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl py-section flex flex-col justify-center items-center flex-1">
        <div className="w-full max-w-[576px] rounded-xl bg-oat p-xl md:p-2xl flex flex-col items-center text-center gap-xl">
          <div
            className="w-24 h-24 rounded-full bg-cream flex items-center justify-center"
            aria-hidden="true"
          >
            <EmptyCartCupDoodle />
          </div>

          <div className="flex flex-col gap-sm">
            <h1 className="font-headline text-headline-lg uppercase text-plum">
              KERANJANG KOSONG
            </h1>
            <p className="font-body text-body-lg text-plum text-pretty max-w-prose">
              Keranjang lo masih kosong. Yuk isi dulu ☕
            </p>
          </div>

          <a
            href="/menu"
            onClick={(e) => {
              e.preventDefault();
              navigate('/menu');
            }}
            className="inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-forest text-on-forest font-label text-label-md uppercase tracking-wider transition-colors duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
          >
            Lihat Menu
          </a>
        </div>

        {canUndoRemove && (
          <div
            role="status"
            className="fixed bottom-xl right-xl z-40 bg-plum text-on-plum rounded-md px-lg py-sm flex items-center gap-lg shadow-lg toast-enter"
          >
            <span className="font-body text-body-md text-cream">Item dihapus.</span>
            <button
              type="button"
              onClick={undoRemove}
              className="inline-flex items-center min-h-[44px] px-sm font-label text-label-sm uppercase text-sage font-bold shrink-0"
            >
              Urungkan
            </button>
          </div>
        )}
      </div>
    );
  }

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
          <h1 className="font-headline text-display-lg uppercase text-plum">KERANJANG</h1>
        </div>
        <span className="font-label text-label-sm uppercase text-muted tabular-nums">
          {cartSummary.totalQty} Item
        </span>
      </div>

      {warnings.length > 0 && (
        <div
          role="alert"
          className="rounded-md bg-danger text-on-danger p-lg flex flex-col gap-xs"
        >
          {warnings.map((w, idx) => (
            <p key={idx} className="font-body text-body-md flex items-center gap-sm">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                error
              </span>
              <span>{w}</span>
            </p>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-start">
        {/* LEFT: Item list + Suggestion strip */}
        <div className="lg:col-span-7 flex flex-col gap-xl">
          <section ref={listRef} aria-label="Daftar item keranjang" className="flex flex-col gap-md">
            {cart.map((item) => {
              const unitPrice =
                item.basePrice +
                item.variant.sizeDelta +
                item.variant.spiceDelta +
                item.variant.toppingTotal;
              const lineTotal = unitPrice * item.qty;
              const variantSummary = buildVariantSummary(item.category, item.variant);

              return (
                <article
                  key={item.id}
                  data-flip-id={item.id}
                  className={`bg-oat text-on-oat rounded-md p-md md:p-lg flex items-start sm:items-center gap-md md:gap-lg ${
                    removingId === item.id ? 'cart-item-exit' : ''
                  }`}
                >
                  <ResilientImage
                    src={item.image}
                    alt={item.name}
                    className="w-20 h-24 sm:w-24 sm:h-28 rounded-md object-cover shrink-0 bg-cream"
                  />

                  <div className="flex-1 min-w-0 flex flex-col gap-xs">
                    <div className="flex items-start justify-between gap-md">
                      <div>
                        <h2 className="font-body text-body-lg font-bold text-plum">{item.name}</h2>
                        <p className="font-label text-label-sm text-muted">{variantSummary}</p>
                        {item.note && (
                          <p className="font-label text-label-sm text-plum/80 mt-xs">
                            Catatan: &ldquo;{item.note}&rdquo;
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        aria-label={`Hapus ${item.name}`}
                        className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full text-muted hover:text-danger hover:bg-cream/60 shrink-0"
                      >
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                          delete_outline
                        </span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-md pt-sm">
                      <div className="flex items-center gap-md">
                        <span className="font-label text-label-sm text-plum tabular-nums">
                          {formatRupiah(unitPrice)} / pcs
                        </span>
                        <a
                          href={`/menu/${item.slug}?editCartItemId=${encodeURIComponent(item.id)}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(
                              `/menu/${item.slug}?editCartItemId=${encodeURIComponent(item.id)}`
                            );
                          }}
                          className="inline-flex items-center min-h-[44px] px-xs font-label text-label-sm uppercase text-forest underline underline-offset-4"
                        >
                          Ubah
                        </a>
                      </div>

                      <div className="flex items-center gap-md">
                        <div className="flex items-center gap-sm">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, -1)}
                            disabled={item.qty <= 1}
                            aria-label={`Kurangi ${item.name}`}
                            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-cream text-plum border border-plum/15 disabled:opacity-40"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              remove
                            </span>
                          </button>
                          <span className="font-label text-label-md font-bold text-plum min-w-6 text-center tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, 1)}
                            disabled={item.qty >= 20}
                            aria-label={`Tambah ${item.name}`}
                            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-forest text-on-forest disabled:opacity-40"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              add
                            </span>
                          </button>
                        </div>
                        <span className="font-label text-label-md font-bold text-plum min-w-[88px] text-right tabular-nums">
                          {formatRupiah(lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Suggestion Strip */}
          {suggestionProduct && (
            <section
              aria-labelledby="upsell-heading"
              className="bg-latte/45 rounded-md p-lg flex items-center justify-between gap-lg"
            >
              <div className="flex items-center gap-md min-w-0">
                <ResilientImage
                  src={suggestionProduct.image}
                  alt={suggestionProduct.name}
                  className="w-14 h-16 rounded object-cover bg-oat shrink-0"
                />
                <div className="min-w-0">
                  <span
                    id="upsell-heading"
                    className="font-label text-label-sm uppercase text-plum block"
                  >
                    Mau tambah camilan?
                  </span>
                  <p className="font-body text-body-md font-bold text-plum truncate">
                    {suggestionProduct.name} · {formatRupiah(suggestionProduct.basePrice)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={!settings.isOpen}
                onClick={() => addOneTap(suggestionProduct)}
                aria-label={`Tambah ${suggestionProduct.name}`}
                className="inline-flex items-center justify-center gap-xs min-h-[44px] px-lg py-sm rounded-full bg-forest text-on-forest font-label text-label-sm uppercase shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
                <span>Tambah</span>
              </button>
            </section>
          )}
        </div>

        {/* RIGHT: Price Breakdown + Lanjut Bayar */}
        <aside
          aria-label="Ringkasan pembayaran"
          className="lg:col-span-5 bg-oat rounded-xl p-xl flex flex-col gap-lg lg:sticky lg:top-[88px]"
        >
          <h2 className="font-headline text-headline-md uppercase text-plum">Rincian Biaya</h2>

          <div className="flex flex-col gap-sm">
            <div className="flex items-center justify-between font-body text-body-md text-plum">
              <span>Subtotal menu</span>
              <span className="font-label text-label-md tabular-nums">
                {formatRupiah(cartSummary.subtotalMenu)}
              </span>
            </div>
            <div className="flex items-center justify-between font-body text-body-md text-plum">
              <span>Add-ons (topping)</span>
              <span className="font-label text-label-md tabular-nums">
                {formatRupiah(cartSummary.subtotalAddon)}
              </span>
            </div>
            {cartSummary.serviceFee > 0 && (
              <div className="flex items-center justify-between font-body text-body-md text-plum">
                <span>Biaya layanan</span>
                <span className="font-label text-label-md tabular-nums">
                  {formatRupiah(cartSummary.serviceFee)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between font-body text-body-md text-plum">
              <span>Pajak ({Math.round(settings.taxRate * 100)}%)</span>
              <span className="font-label text-label-md tabular-nums">
                {formatRupiah(cartSummary.tax)}
              </span>
            </div>
          </div>

          <div className="pt-md border-t border-plum/15 flex items-center justify-between">
            <span className="font-headline text-headline-md uppercase text-plum">Total</span>
            <span className="font-label text-label-md font-bold text-plum tabular-nums">
              {formatRupiah(cartSummary.total)}
            </span>
          </div>

          <button
            type="button"
            disabled={!settings.isOpen || validating}
            onClick={handleCheckout}
            className={`w-full inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded font-label text-label-md uppercase tracking-wider transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
              settings.isOpen && !validating
                ? 'bg-forest text-on-forest hover:opacity-90 active:scale-[0.98]'
                : 'bg-cream text-muted cursor-not-allowed'
            }`}
          >
            {!settings.isOpen
              ? 'Outlet Lagi Tutup'
              : validating
              ? 'Mengecek Stok...'
              : 'Lanjut Bayar'}
          </button>
        </aside>
      </div>

      {/* 5-SECOND UNDO SNACKBAR */}
      {canUndoRemove && (
        <div
          role="status"
          className="fixed bottom-xl right-xl z-40 bg-plum text-on-plum rounded-md px-lg py-sm flex items-center gap-lg shadow-lg toast-enter"
        >
          <span className="font-body text-body-md text-cream">Item dihapus.</span>
          <button
            type="button"
            onClick={undoRemove}
            className="inline-flex items-center min-h-[44px] px-sm font-label text-label-sm uppercase text-sage font-bold shrink-0"
          >
            Urungkan
          </button>
        </div>
      )}
    </div>
  );
}
