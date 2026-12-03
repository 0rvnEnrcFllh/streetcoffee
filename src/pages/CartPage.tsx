import { EmptyCupDoodle } from '../components/DoodleIcons';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../context/StoreContext';
import { formatRupiah } from '../shared/pricing';

export function CartPage() {
  const {
    cart,
    totals,
    products,
    settings,
    navigate,
    updateCartItemQty,
    removeCartItem,
    addToCart,
    showToast,
    canUndo,
    undoRemove,
  } = useStore();

  const upsellProduct =
    products.find((p) => p.slug === 'es-cokelat-aren' && p.available) ||
    products.find((p) => p.available && !cart.some((c) => c.productId === p.id));

  if (cart.length === 0) {
    return (
      <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 py-12 flex flex-col justify-center items-center">
        <div className="w-full max-w-xl rounded-[32px] bg-oat p-8 md:p-10 flex flex-col items-center text-center gap-6">
          <div className="w-24 h-24 rounded-full bg-cream flex items-center justify-center" aria-hidden="true">
            <EmptyCupDoodle className="w-14 h-14" />
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-[32px] md:text-[40px] uppercase text-plum">
              KERANJANG KOSONG
            </h1>
            <p className="font-body text-[18px] text-plum text-pretty max-w-prose">
              Keranjang lo masih kosong. Yuk isi dulu ☕
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {canUndo && (
              <button
                type="button"
                onClick={undoRemove}
                className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-plum text-on-plum font-label text-[14px] uppercase tracking-wider"
              >
                Urungkan Hapus
              </button>
            )}
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                navigate('/menu');
              }}
              className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider transition-colors hover:opacity-90 active:scale-[0.98]"
            >
              Lihat Menu
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 pt-6 pb-12 flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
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
          <h1 className="font-headline text-[36px] leading-[40px] md:text-[64px] md:leading-[68px] uppercase text-plum">
            KERANJANG
          </h1>
        </div>
        <span className="font-label text-[12px] uppercase text-muted tabular-nums">
          {totals.totalQty} Item
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT: Item list + Suggestion strip */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <section aria-label="Daftar item keranjang" className="flex flex-col gap-3">
            {cart.map((item) => (
              <article
                key={item.id}
                data-testid={`cart-row-${item.slug}`}
                className="bg-oat text-on-oat rounded-[16px] p-4 flex items-start sm:items-center gap-4"
              >
                <SafeImage
                  src={item.image}
                  alt={item.name}
                  className="w-20 h-24 sm:w-24 sm:h-28 rounded-[12px] object-cover shrink-0 bg-cream"
                />

                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-body text-[18px] font-bold text-plum">{item.name}</h2>
                      <p className="font-label text-[12px] text-muted">{item.variantSummary}</p>
                      {item.note && (
                        <p className="font-label text-[12px] text-plum/80 mt-0.5">
                          Catatan: "{item.note}"
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      aria-label={`Hapus ${item.name}`}
                      className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full text-muted hover:text-danger hover:bg-cream/60 shrink-0"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        delete_outline
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-3">
                      <span className="font-label text-[12px] text-plum tabular-nums">
                        {formatRupiah(item.unitTotalPrice)} / porsi
                      </span>
                      <a
                        href={`/menu/${item.slug}?editItemId=${encodeURIComponent(item.id)}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/menu/${item.slug}?editItemId=${encodeURIComponent(item.id)}`);
                        }}
                        className="inline-flex items-center min-h-[44px] px-1 font-label text-[12px] uppercase text-forest underline underline-offset-4"
                      >
                        Ubah
                      </a>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(item.id, -1)}
                          aria-label={`Kurangi ${item.name}`}
                          className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-cream text-plum border border-plum/15"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            remove
                          </span>
                        </button>
                        <span className="font-label text-[14px] font-bold text-plum min-w-6 text-center tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(item.id, 1)}
                          aria-label={`Tambah ${item.name}`}
                          className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-forest text-on-forest"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            add
                          </span>
                        </button>
                      </div>
                      <span className="font-label text-[14px] font-bold text-plum min-w-[88px] text-right tabular-nums">
                        {formatRupiah(item.unitTotalPrice * item.qty)}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </section>

          {upsellProduct && (
            <section
              aria-labelledby="upsell-heading"
              className="bg-latte/45 rounded-[16px] p-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <SafeImage
                  src={upsellProduct.image}
                  alt={upsellProduct.name}
                  className="w-14 h-16 rounded-[10px] object-cover bg-oat shrink-0"
                />
                <div>
                  <span id="upsell-heading" className="font-label text-[12px] uppercase text-plum block">
                    Mau tambah camilan atau minuman?
                  </span>
                  <p className="font-body text-[16px] font-bold text-plum">
                    {upsellProduct.name} · {formatRupiah(upsellProduct.basePrice)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  addToCart(upsellProduct);
                  showToast({ message: `${upsellProduct.name} masuk keranjang!` });
                }}
                aria-label={`Tambah ${upsellProduct.name}`}
                className="inline-flex items-center justify-center gap-1 min-h-[44px] px-4 py-2 rounded-full bg-forest text-on-forest font-label text-[12px] uppercase shrink-0"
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
          className="lg:col-span-5 bg-oat rounded-[32px] p-6 flex flex-col gap-4 lg:sticky lg:top-[88px]"
        >
          <h2 className="font-headline text-[24px] uppercase text-plum">Rincian Biaya</h2>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between font-body text-[16px] text-plum">
              <span>Subtotal menu</span>
              <span className="font-label text-[14px] tabular-nums">
                {formatRupiah(totals.subtotalMenu)}
              </span>
            </div>
            <div className="flex items-center justify-between font-body text-[16px] text-plum">
              <span>Add-ons (topping)</span>
              <span className="font-label text-[14px] tabular-nums">
                {formatRupiah(totals.subtotalAddon)}
              </span>
            </div>
            {totals.serviceFee > 0 && (
              <div className="flex items-center justify-between font-body text-[16px] text-plum">
                <span>Biaya layanan</span>
                <span className="font-label text-[14px] tabular-nums">
                  {formatRupiah(totals.serviceFee)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between font-body text-[16px] text-plum">
              <span>Pajak ({settings.taxRatePercent}%)</span>
              <span className="font-label text-[14px] tabular-nums">
                {formatRupiah(totals.taxAmount)}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-plum/15 flex items-center justify-between">
            <span className="font-headline text-[24px] uppercase text-plum">Total</span>
            <span
              data-testid="cart-grand-total"
              className="font-label text-[16px] font-bold text-plum tabular-nums"
            >
              {formatRupiah(totals.grandTotal)}
            </span>
          </div>

          {!settings.isOpen && (
            <p role="status" className="font-body text-[14px] text-danger">
              Outlet lagi tutup sementara. Checkout dibuka lagi saat outlet buka ({settings.nextOpenText}).
            </p>
          )}

          <button
            type="button"
            disabled={!settings.isOpen}
            onClick={() => navigate('/checkout')}
            className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider transition-colors duration-150 hover:opacity-90 active:scale-[0.98] disabled:bg-cream disabled:text-muted disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
          >
            Lanjut Bayar
          </button>
        </aside>
      </div>

      {/* 5-Second Undo Snackbar */}
      {canUndo && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 bg-plum text-on-plum rounded-[16px] px-4 py-2 flex items-center gap-4"
        >
          <span className="font-body text-[16px] text-cream">Item dihapus.</span>
          <button
            type="button"
            onClick={undoRemove}
            className="inline-flex items-center min-h-[44px] px-2 font-label text-[12px] uppercase text-sage font-bold shrink-0"
          >
            Urungkan
          </button>
        </div>
      )}
    </div>
  );
}
