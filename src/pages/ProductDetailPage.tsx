import { useEffect, useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../context/StoreContext';
import { computeItemPricing, formatRupiah, getDefaultSelectedOptions } from '../shared/pricing';
import { isProductSoldOut } from '../shared/validation';
import type { SelectedOptions } from '../shared/types';

interface ProductDetailPageProps {
  slug: string;
}

export function ProductDetailPage({ slug }: ProductDetailPageProps) {
  const { products, cart, search, navigate, addToCart, showToast } = useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug),
    [products, slug],
  );

  const editItemId = useMemo(() => {
    const sp = new URLSearchParams(search);
    return sp.get('editItemId') || undefined;
  }, [search]);

  const editingItem = useMemo(
    () => (editItemId ? cart.find((i) => i.id === editItemId) : undefined),
    [cart, editItemId],
  );

  const [selected, setSelected] = useState<SelectedOptions>({ toppings: [] });
  const [qty, setQty] = useState<number>(1);
  const [note, setNote] = useState<string>('');
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    if (editingItem && editingItem.productId === product.id) {
      setSelected(editingItem.selectedOptions);
      setQty(editingItem.qty);
      setNote(editingItem.note);
    } else {
      setSelected(getDefaultSelectedOptions(product));
      setQty(1);
      setNote('');
    }
    setActionError(null);
  }, [product, editingItem]);

  if (!product) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-12 flex flex-col items-center gap-4 text-center">
        <h1 className="font-headline text-[36px] uppercase text-plum">Menu Tidak Ditemukan</h1>
        <p className="font-body text-[16px] text-muted">
          Menu yang lo cari nggak tersedia atau sudah pindah.
        </p>
        <a
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            navigate('/menu');
          }}
          className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase"
        >
          Kembali ke Menu
        </a>
      </div>
    );
  }

  const soldOut = isProductSoldOut(product);

  const tempGroup = product.optionGroups.find((g) => g.key === 'temp');
  const currentTempLabel = tempGroup?.choices.find((c) => c.id === selected.temp)?.label;

  const pricing = computeItemPricing(product, selected);
  const lineTotal = pricing.unitTotalPrice * qty;

  const handleSelectSingle = (key: 'size' | 'temp' | 'sugar' | 'ice' | 'spice', choiceId: string) => {
    setActionError(null);
    setSelected((prev) => ({ ...prev, [key]: choiceId }));
  };

  const handleToggleTopping = (choiceId: string, maxSelect: number) => {
    setActionError(null);
    setSelected((prev) => {
      const current = prev.toppings || [];
      if (current.includes(choiceId)) {
        return { ...prev, toppings: current.filter((t) => t !== choiceId) };
      }
      if (current.length >= maxSelect) {
        return prev;
      }
      return { ...prev, toppings: [...current, choiceId] };
    });
  };

  const handleSubmit = () => {
    if (soldOut) return;
    const res = addToCart(product, selected, qty, note, editItemId);
    if (!res.ok) {
      setActionError(res.error || 'Pilihan varian belum lengkap.');
      return;
    }

    if (editItemId) {
      showToast({ message: 'Varian keranjang berhasil diperbarui!' });
      navigate('/cart');
    } else {
      showToast({
        message: 'Masuk keranjang! Mau tambah camilan?',
        actionLabel: 'Lihat Keranjang',
        onAction: () => navigate('/cart'),
      });
    }
  };

  const primaryTag = product.tags[0];

  return (
    <div className="w-full max-w-[1200px] mx-auto px-4 md:px-6 pt-6 pb-12 flex flex-col gap-6">
      <div>
        <a
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            navigate('/menu');
          }}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-oat text-plum font-label text-[12px] uppercase hover:bg-latte/40 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Kembali ke Menu</span>
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Photo + Customization Guide */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="relative w-full rounded-[32px] overflow-hidden bg-oat">
            <SafeImage
              src={product.image}
              alt={product.name}
              className={`w-full aspect-[4/5] object-cover block ${
                soldOut ? 'opacity-45 grayscale' : ''
              }`}
            />
            {soldOut ? (
              <div className="absolute bottom-0 left-0 bg-cream pt-2 pr-3 pb-1.5 pl-1.5 rounded-tr-[20px]">
                <span
                  role="status"
                  className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-danger text-on-danger font-label text-[12px] uppercase"
                >
                  Habis
                </span>
              </div>
            ) : primaryTag ? (
              <div className="absolute bottom-0 left-0 bg-cream pt-2 pr-3 pb-1.5 pl-1.5 rounded-tr-[20px]">
                <span
                  className={`inline-block px-3 py-1 rounded-full font-label text-[12px] uppercase ${
                    primaryTag === 'Best Seller'
                      ? 'bg-forest text-on-forest'
                      : 'bg-plum text-on-plum'
                  }`}
                >
                  {primaryTag}
                </span>
              </div>
            ) : null}
          </div>

          {/* Expandable Guide: Bingung pilih yang mana? (PRD PD-03 / Section 7.3) */}
          <details className="group bg-oat rounded-[16px] p-4">
            <summary className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer list-none font-headline text-[22px] md:text-[24px] uppercase text-plum focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum">
              <span>Bingung pilih yang mana?</span>
              <span
                className="material-symbols-outlined text-[22px] text-forest transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              >
                expand_more
              </span>
            </summary>

            <div className="pt-3 mt-3 border-t border-plum/10 flex flex-col gap-3">
              {product.category === 'Kopi' || product.category === 'Non-Kopi' ? (
                <div className="bg-cream rounded-[12px] p-3 flex items-end justify-around gap-3">
                  <div className="flex flex-col items-center gap-1">
                    <svg width="32" height="44" viewBox="0 0 32 44" fill="none" stroke="#3A2A2E" strokeWidth="1.5" aria-hidden="true">
                      <path d="M6 10h20l-2.5 28h-15L6 10Z" />
                      <path d="M4 10h24" />
                    </svg>
                    <span className="font-label text-[12px] uppercase text-plum">Regular · 350ml</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <svg width="40" height="56" viewBox="0 0 40 56" fill="none" stroke="#426B55" strokeWidth="1.5" aria-hidden="true">
                      <path d="M7 10h26l-3.5 40h-19L7 10Z" />
                      <path d="M4 10h32" />
                    </svg>
                    <span className="font-label text-[12px] uppercase text-forest font-bold">
                      Large · 500ml
                    </span>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-col gap-2 font-body text-[15px] text-plum">
                {product.guideNotes.sizeInfo && (
                  <p>
                    <strong>Ukuran:</strong> {product.guideNotes.sizeInfo}
                  </p>
                )}
                {product.guideNotes.tempInfo && (
                  <p>
                    <strong>Suhu:</strong> {product.guideNotes.tempInfo}
                  </p>
                )}
                {product.guideNotes.sugarInfo && (
                  <p>
                    <strong>Gula:</strong> {product.guideNotes.sugarInfo}
                  </p>
                )}
                {product.guideNotes.iceInfo && (
                  <p>
                    <strong>Es:</strong> {product.guideNotes.iceInfo}
                  </p>
                )}
                {product.guideNotes.toppingInfo && (
                  <p>
                    <strong>Topping:</strong> {product.guideNotes.toppingInfo}
                  </p>
                )}
                <div className="pt-2 border-t border-plum/10 text-[14px] text-muted flex flex-col gap-1">
                  <p>
                    <strong className="text-plum">Bahan utama:</strong> {product.mainIngredients}
                  </p>
                  <p>
                    <strong className="text-plum">Info alergen:</strong> {product.allergens}
                  </p>
                </div>
              </div>
            </div>
          </details>
        </div>

        {/* RIGHT COLUMN: Info, Options, Note, Stepper + CTA */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="font-label text-[12px] uppercase text-muted">
                  {product.category}
                </span>
                {product.tags.map((t) => (
                  <span key={t} className="font-label text-[12px] text-forest">
                    · {t}
                  </span>
                ))}
              </div>
              <span
                className={`font-label text-[14px] font-bold tabular-nums ${
                  soldOut ? 'text-muted' : 'text-plum'
                }`}
              >
                {formatRupiah(product.basePrice)}
              </span>
            </div>

            <h1
              className={`font-headline text-[36px] leading-[40px] md:text-[64px] md:leading-[68px] uppercase ${
                soldOut ? 'text-muted' : 'text-plum'
              }`}
            >
              {product.name}
            </h1>

            <p className="font-body text-[18px] leading-[27px] text-muted text-pretty max-w-prose">
              {product.description}
            </p>
          </div>

          {soldOut ? (
            <>
              <section aria-label="Status stok habis" className="bg-oat rounded-[16px] p-6 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[22px] text-danger" aria-hidden="true">
                    error_outline
                  </span>
                  <h2 className="font-headline text-[24px] uppercase text-plum">Stok Lagi Habis</h2>
                </div>
                <p className="font-body text-[16px] text-plum text-pretty">
                  Yah, {product.name} lagi kosong hari ini. Cek menu lain yang masih ready di katalog.
                </p>
                <a
                  href="/menu"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/menu');
                  }}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-[10px] bg-plum text-on-plum font-label text-[12px] uppercase self-start"
                >
                  Lihat Menu Lain
                </a>
              </section>

              <button
                type="button"
                disabled
                className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-oat text-muted font-label text-[14px] uppercase tracking-wider cursor-not-allowed"
              >
                Habis · Tidak Tersedia
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-4">
                {product.optionGroups.map((group) => {
                  if (group.showOnlyWhenTemp && currentTempLabel !== group.showOnlyWhenTemp) {
                    return null;
                  }

                  const isTopping = group.key === 'topping';
                  const currentSingle =
                    group.key === 'size'
                      ? selected.size
                      : group.key === 'temp'
                        ? selected.temp
                        : group.key === 'sugar'
                          ? selected.sugar
                          : group.key === 'ice'
                            ? selected.ice
                            : selected.spice;

                  return (
                    <div key={group.id} className="bg-oat rounded-[16px] p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-headline text-[22px] md:text-[24px] uppercase text-plum">
                          {group.label}
                        </h2>
                        <span className="font-label text-[12px] uppercase text-muted">
                          {group.showOnlyWhenTemp
                            ? `Khusus ${group.showOnlyWhenTemp}`
                            : isTopping
                              ? `Opsional · Maks ${group.maxSelect}`
                              : 'Wajib · Pilih 1'}
                        </span>
                      </div>

                      <div
                        className="flex flex-wrap gap-2"
                        role={isTopping ? 'group' : 'radiogroup'}
                        aria-label={group.label}
                      >
                        {group.choices.map((choice) => {
                          const active = isTopping
                            ? selected.toppings.includes(choice.id)
                            : currentSingle === choice.id;

                          if (!choice.available) {
                            return (
                              <button
                                key={choice.id}
                                type="button"
                                disabled
                                aria-label={`${choice.label} habis`}
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-cream/60 text-muted border border-plum/10 font-label text-[14px] cursor-not-allowed"
                              >
                                <span>{choice.label}</span>
                                <span className="px-2 py-0.5 rounded-full bg-danger text-on-danger font-label text-[11px] uppercase">
                                  Habis
                                </span>
                              </button>
                            );
                          }

                          const priceSuffix =
                            choice.delta > 0 ? ` +${formatRupiah(choice.delta)}` : '';
                          const veganSuffix = choice.isNonVegan ? ' (Non-Vegan)' : '';

                          return (
                            <button
                              key={choice.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                isTopping
                                  ? handleToggleTopping(choice.id, group.maxSelect)
                                  : handleSelectSingle(
                                      group.key as 'size' | 'temp' | 'sugar' | 'ice' | 'spice',
                                      choice.id,
                                    )
                              }
                              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full font-label text-[14px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
                                active
                                  ? 'bg-forest text-on-forest'
                                  : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                              }`}
                            >
                              {active && (
                                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                  check
                                </span>
                              )}
                              <span>
                                {choice.label}
                                {priceSuffix}
                                {veganSuffix}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optional Note */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="order-note" className="font-label text-[12px] uppercase text-plum">
                    Catatan (Opsional)
                  </label>
                  <span className="font-label text-[12px] text-muted tabular-nums">
                    {note.length}/100
                  </span>
                </div>
                <textarea
                  id="order-note"
                  maxLength={100}
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, 100))}
                  placeholder="Contoh: esnya dipisah ya"
                  className="w-full rounded-[16px] bg-oat text-plum placeholder:text-muted font-body text-[16px] p-3 border border-plum/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest focus:border-forest"
                />
                <p className="font-label text-[12px] text-muted">
                  Catatan tidak menambah harga dan mengikuti ketersediaan dapur.
                </p>
              </div>

              {actionError && (
                <p role="alert" className="font-body text-[15px] text-danger font-medium">
                  {actionError}
                </p>
              )}

              {/* Stepper + Sticky/Primary CTA */}
              <div className="sticky bottom-3 z-20 bg-cream/95 backdrop-blur-xs py-2 flex items-center gap-4">
                <div className="flex items-center gap-3 bg-oat rounded-[16px] px-3 py-1">
                  <button
                    type="button"
                    aria-label="Kurangi jumlah"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-cream text-plum border border-plum/15 hover:bg-latte/40"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      remove
                    </span>
                  </button>
                  <span
                    data-testid="detail-qty-value"
                    className="font-label text-[14px] font-bold text-plum min-w-6 text-center tabular-nums"
                  >
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label="Tambah jumlah"
                    onClick={() => setQty((q) => Math.min(20, q + 1))}
                    className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-forest text-on-forest hover:opacity-90"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      add
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="add-to-cart-submit"
                  onClick={handleSubmit}
                  className="flex-1 inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider transition-colors duration-150 hover:opacity-90 active:scale-[0.98] tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
                >
                  {editItemId ? 'Simpan Perubahan' : 'Masukin Keranjang'} · {formatRupiah(lineTotal)}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
