import React, { useEffect, useMemo, useState } from 'react';
import { CupSizeComparison, ResilientImage } from '../components/Doodles';
import { useApp } from '../context/AppContext';
import { formatRupiah } from '../shared/pricing';
import type { SelectedVariant } from '../shared/types';

export function ProductDetailPage({ slug }: { slug: string }) {
  const { products, toppings, settings, cart, search, navigate, addToCart, showToast } = useApp();

  const product = useMemo(() => products.find((p) => p.slug === slug), [products, slug]);
  const editCartItemId = useMemo(
    () => new URLSearchParams(search).get('editCartItemId') || undefined,
    [search]
  );
  const editingCartItem = useMemo(
    () => (editCartItemId ? cart.find((c) => c.id === editCartItemId) : undefined),
    [cart, editCartItemId]
  );

  const [sizeId, setSizeId] = useState<string>('');
  const [tempId, setTempId] = useState<string>('');
  const [sugarId, setSugarId] = useState<string>('');
  const [iceId, setIceId] = useState<string>('');
  const [spiceId, setSpiceId] = useState<string>('');
  const [selectedToppings, setSelectedToppings] = useState<string[]>([]);
  const [note, setNote] = useState<string>('');
  const [qty, setQty] = useState<number>(1);

  // Initialize selections from editing item or product defaults
  useEffect(() => {
    if (!product) return;
    if (editingCartItem && editingCartItem.productId === product.id) {
      setSizeId(editingCartItem.variant.sizeId || '');
      setTempId(editingCartItem.variant.tempId || '');
      setSugarId(editingCartItem.variant.sugarId || '');
      setIceId(editingCartItem.variant.iceId || '');
      setSpiceId(editingCartItem.variant.spiceId || '');
      setSelectedToppings(editingCartItem.variant.toppingIds || []);
      setNote(editingCartItem.note || '');
      setQty(editingCartItem.qty || 1);
      return;
    }

    const pickDefault = (opts?: { id: string; isDefault?: boolean; isSoldOut?: boolean }[]) => {
      if (!opts || opts.length === 0) return '';
      const available = opts.filter((o) => !o.isSoldOut);
      if (available.length === 0) return '';
      return (available.find((o) => o.isDefault) || available[0]).id;
    };

    setSizeId(pickDefault(product.sizes));
    setTempId(pickDefault(product.temps));
    setSugarId(pickDefault(product.sugars));
    setIceId(pickDefault(product.ices));
    setSpiceId(pickDefault(product.spiceLevels));
    setSelectedToppings([]);
    setNote('');
    setQty(1);
  }, [product, editingCartItem]);

  const productToppings = useMemo(() => {
    const allowed = product?.allowedToppingIds || [];
    return toppings.filter((t) => allowed.includes(t.id));
  }, [product?.allowedToppingIds, toppings]);

  if (!product) {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl py-section flex flex-col items-center gap-lg text-center">
        <h1 className="font-headline text-headline-lg uppercase text-plum">Menu Tidak Ditemukan</h1>
        <p className="font-body text-body-md text-muted">
          Menu yang lo cari nggak ada atau udah dihapus.
        </p>
        <a
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            navigate('/menu');
          }}
          className="inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-forest text-on-forest font-label text-label-md uppercase"
        >
          Kembali ke Menu
        </a>
      </div>
    );
  }

  const isSoldOut = product.isSoldOut || product.stock <= 0;
  const isHot = tempId === 'hot';

  const selectedSize = product.sizes?.find((s) => s.id === sizeId);
  const selectedTemp = product.temps?.find((t) => t.id === tempId);
  const selectedSugar = product.sugars?.find((s) => s.id === sugarId);
  const selectedIce = !isHot ? product.ices?.find((i) => i.id === iceId) : undefined;
  const selectedSpice = product.spiceLevels?.find((s) => s.id === spiceId);

  const activeToppings = productToppings.filter(
    (t) => selectedToppings.includes(t.id) && !t.isSoldOut
  );
  const toppingTotal = activeToppings.reduce((sum, t) => sum + t.price, 0);

  const unitPrice =
    product.basePrice +
    (selectedSize?.priceDelta || 0) +
    (selectedSpice?.priceDelta || 0) +
    toppingTotal;
  const liveTotal = unitPrice * qty;

  const toggleTopping = (tId: string, tSoldOut: boolean) => {
    if (tSoldOut) return;
    setSelectedToppings((prev) => {
      if (prev.includes(tId)) return prev.filter((id) => id !== tId);
      if (prev.length >= 3) return prev;
      return [...prev, tId];
    });
  };

  const handleSubmit = () => {
    if (isSoldOut || !settings.isOpen) return;

    const variant: SelectedVariant = {
      sizeId: selectedSize?.id,
      sizeLabel: selectedSize?.label,
      sizeDelta: selectedSize?.priceDelta || 0,
      tempId: selectedTemp?.id,
      tempLabel: selectedTemp?.label,
      sugarId: selectedSugar?.id,
      sugarLabel: selectedSugar?.label,
      iceId: selectedIce?.id,
      iceLabel: selectedIce?.label,
      spiceId: selectedSpice?.id,
      spiceLabel: selectedSpice?.label,
      spiceDelta: selectedSpice?.priceDelta || 0,
      toppingIds: activeToppings.map((t) => t.id),
      toppingLabels: activeToppings.map((t) => t.name),
      toppingTotal,
    };

    addToCart({
      product,
      variant,
      qty,
      note,
      replaceItemId: editingCartItem?.id,
    });

    if (editingCartItem) {
      navigate('/cart');
      showToast({ message: `Varian ${product.name} berhasil diubah.` });
    } else {
      showToast({
        message: 'Masuk keranjang! Mau tambah camilan?',
        actionLabel: 'Lihat Keranjang',
        actionPath: '/cart',
      });
    }
  };

  // Sold Out layout matching code_76f49916.html
  if (isSoldOut) {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl pt-xl pb-section flex flex-col gap-xl">
        <div>
          <a
            href="/menu"
            onClick={(e) => {
              e.preventDefault();
              navigate('/menu');
            }}
            className="inline-flex items-center gap-sm min-h-[44px] px-md rounded-full bg-oat text-plum font-label text-label-sm uppercase hover:bg-latte/40 transition-colors duration-150"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Kembali ke Menu</span>
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-start">
          <div className="lg:col-span-5">
            <div className="relative w-full rounded-xl overflow-hidden bg-oat">
              <ResilientImage
                src={product.image}
                alt={`${product.name} sedang habis`}
                className="w-full aspect-[4/5] object-cover block opacity-45 grayscale"
              />
              <div className="absolute bottom-0 left-0 bg-cream pt-sm pr-md rounded-tr-lg">
                <span
                  role="status"
                  className="inline-flex items-center justify-center px-md py-xs rounded-full bg-danger text-on-danger font-label text-label-sm uppercase"
                >
                  Habis
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-xl">
            <div className="flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-md">
                <span className="font-label text-label-sm uppercase text-muted">
                  {product.category}
                </span>
                <span className="font-label text-label-md font-bold text-muted tabular-nums">
                  {formatRupiah(product.basePrice)}
                </span>
              </div>
              <h1 className="font-headline text-display-lg uppercase text-muted">
                {product.name}
              </h1>
              <p className="font-body text-body-lg text-muted text-pretty max-w-prose">
                {product.description}
              </p>
            </div>

            <section aria-label="Status stok habis" className="bg-oat rounded-md p-xl flex flex-col gap-md">
              <div className="flex items-center gap-sm">
                <span className="material-symbols-outlined text-[22px] text-danger" aria-hidden="true">
                  error_outline
                </span>
                <h2 className="font-headline text-headline-md uppercase text-plum">
                  Stok Lagi Habis
                </h2>
              </div>
              <p className="font-body text-body-md text-plum text-pretty">
                Yah, {product.name} lagi kosong hari ini. Cek menu lain yang masih ready di katalog.
              </p>
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/menu');
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-lg py-sm rounded bg-plum text-on-plum font-label text-label-sm uppercase self-start"
              >
                Lihat Menu Lain
              </a>
            </section>

            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-oat text-muted font-label text-label-md uppercase tracking-wider cursor-not-allowed"
            >
              Habis · Tidak Tersedia
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1200px] mx-auto px-lg md:px-xl pt-xl pb-40 lg:pb-section flex flex-col gap-xl">
      <div>
        <a
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            navigate('/menu');
          }}
          className="inline-flex items-center gap-sm min-h-[44px] px-md rounded-full bg-oat text-plum font-label text-label-sm uppercase hover:bg-latte/40 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Kembali ke Menu</span>
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-start">
        {/* LEFT COLUMN: Photo + Expandable Guide + Ingredients */}
        <div className="lg:col-span-5 flex flex-col gap-lg">
          <div className="relative w-full rounded-xl overflow-hidden bg-oat">
            <ResilientImage
              src={product.image}
              alt={product.name}
              className="w-full aspect-[4/5] object-cover block"
            />
            {product.tags[0] && (
              <div className="absolute bottom-0 left-0 bg-cream pt-sm pr-md rounded-tr-lg">
                <span
                  className={`inline-block px-md py-xs rounded-full font-label text-label-sm uppercase ${
                    product.tags[0] === 'Best Seller'
                      ? 'bg-forest text-on-forest'
                      : 'bg-plum text-on-plum'
                  }`}
                >
                  {product.tags[0]}
                </span>
              </div>
            )}
          </div>

          <details className="group bg-oat rounded-md p-lg">
            <summary className="flex items-center justify-between gap-md min-h-[44px] cursor-pointer list-none font-headline text-headline-md uppercase text-plum focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum">
              <span>Bingung pilih yang mana?</span>
              <span
                className="material-symbols-outlined text-[22px] text-forest transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              >
                expand_more
              </span>
            </summary>

            <div className="pt-md mt-md border-t border-plum/10 flex flex-col gap-md">
              {product.guide.regularVolumeMl && product.guide.largeVolumeMl && (
                <CupSizeComparison
                  regularMl={product.guide.regularVolumeMl}
                  largeMl={product.guide.largeVolumeMl}
                />
              )}

              <div className="flex flex-col gap-sm font-body text-body-md text-plum">
                {product.guide.tempNote && (
                  <p>
                    <strong>Suhu:</strong> {product.guide.tempNote}
                  </p>
                )}
                <p>
                  <strong>{product.sugars ? 'Gula:' : 'Info porsi:'}</strong>{' '}
                  {product.guide.sugarNote}
                </p>
                {product.guide.iceNote && (
                  <p>
                    <strong>Es:</strong> {product.guide.iceNote}
                  </p>
                )}
                {product.guide.spiceNote && (
                  <p>
                    <strong>Level Pedas:</strong> {product.guide.spiceNote}
                  </p>
                )}
                {productToppings.length > 0 && (
                  <div className="pt-xs border-t border-plum/10">
                    <strong className="block mb-xs">Info Topping:</strong>
                    <ul className="flex flex-col gap-xs text-label-sm font-label text-muted">
                      {productToppings.map((t) => (
                        <li key={t.id}>
                          {t.name} ({formatRupiah(t.price)}): {t.description}{' '}
                          {!t.isVegan && '· Non-vegan (mengandung susu sapi)'}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </details>

          <div className="bg-oat rounded-md p-lg flex flex-col gap-sm">
            <span className="font-label text-label-sm uppercase text-muted">
              Bahan &amp; Info Alergen
            </span>
            <p className="font-body text-body-md text-plum">
              {product.ingredients.join(', ')}.
            </p>
            <p className="font-label text-label-sm text-muted">
              Alergen:{' '}
              {product.allergens.length > 0
                ? product.allergens.join(', ')
                : 'Tidak ada alergen utama'}
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Info, Option Groups, Note, Stepper + CTA */}
        <div className="lg:col-span-7 flex flex-col gap-lg">
          <div className="flex flex-col gap-sm">
            <div className="flex items-center justify-between gap-md">
              <span className="font-label text-label-sm uppercase text-muted">
                {product.category}
              </span>
              <span className="font-label text-label-md font-bold text-plum tabular-nums">
                {formatRupiah(product.basePrice)}
              </span>
            </div>
            <h1 className="font-headline text-display-lg uppercase text-plum">{product.name}</h1>
            <p className="font-body text-body-lg text-muted text-pretty max-w-prose">
              {product.description}
            </p>
          </div>

          {/* Ukuran & Suhu */}
          {(product.sizes?.length || product.temps?.length) && (
            <div
              className={`grid grid-cols-1 ${
                product.sizes?.length && product.temps?.length ? 'sm:grid-cols-2' : ''
              } gap-lg`}
            >
              {product.sizes && product.sizes.length > 0 && (
                <div className="bg-oat rounded-md p-lg flex flex-col gap-md">
                  <div className="flex items-center justify-between gap-sm">
                    <h2 className="font-headline text-headline-md uppercase text-plum">Ukuran</h2>
                    <span className="font-label text-label-sm uppercase text-muted">Wajib</span>
                  </div>
                  <div className="flex flex-wrap gap-sm" role="radiogroup" aria-label="Ukuran">
                    {product.sizes.map((opt) => {
                      const active = sizeId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={opt.isSoldOut}
                          aria-pressed={active}
                          onClick={() => setSizeId(opt.id)}
                          className={`inline-flex items-center justify-center min-h-[44px] px-lg py-sm rounded-full font-label text-label-md transition-colors duration-150 ${
                            opt.isSoldOut
                              ? 'bg-cream/60 text-muted cursor-not-allowed'
                              : active
                              ? 'bg-forest text-on-forest'
                              : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                          }`}
                        >
                          {opt.label}
                          {opt.priceDelta > 0 ? ` +${formatRupiah(opt.priceDelta)}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {product.temps && product.temps.length > 0 && (
                <div className="bg-oat rounded-md p-lg flex flex-col gap-md">
                  <div className="flex items-center justify-between gap-sm">
                    <h2 className="font-headline text-headline-md uppercase text-plum">Suhu</h2>
                    <span className="font-label text-label-sm uppercase text-muted">Wajib</span>
                  </div>
                  <div className="flex flex-wrap gap-sm" role="radiogroup" aria-label="Suhu">
                    {product.temps.map((opt) => {
                      const active = tempId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setTempId(opt.id)}
                          className={`inline-flex items-center justify-center min-h-[44px] px-lg py-sm rounded-full font-label text-label-md transition-colors duration-150 ${
                            active
                              ? 'bg-forest text-on-forest'
                              : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Level Gula */}
          {product.sugars && product.sugars.length > 0 && (
            <div className="bg-oat rounded-md p-lg flex flex-col gap-md">
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-headline text-headline-md uppercase text-plum">Level Gula</h2>
                <span className="font-label text-label-sm uppercase text-muted">
                  Wajib · Pilih 1
                </span>
              </div>
              <div className="flex flex-wrap gap-sm" role="radiogroup" aria-label="Level Gula">
                {product.sugars.map((opt) => {
                  const active = sugarId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSugarId(opt.id)}
                      className={`inline-flex items-center justify-center min-h-[44px] px-lg py-sm rounded-full font-label text-label-md transition-colors duration-150 ${
                        active
                          ? 'bg-forest text-on-forest'
                          : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Level Es (hidden when Hot selected per PD-05) */}
          {product.ices && product.ices.length > 0 && !isHot && (
            <div className="bg-oat rounded-md p-lg flex flex-col gap-md">
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-headline text-headline-md uppercase text-plum">Level Es</h2>
                <span className="font-label text-label-sm uppercase text-muted">Khusus Iced</span>
              </div>
              <div className="flex flex-wrap gap-sm" role="radiogroup" aria-label="Level Es">
                {product.ices.map((opt) => {
                  const active = iceId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setIceId(opt.id)}
                      className={`inline-flex items-center justify-center min-h-[44px] px-lg py-sm rounded-full font-label text-label-md transition-colors duration-150 ${
                        active
                          ? 'bg-forest text-on-forest'
                          : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Level Pedas (for spicy food) */}
          {product.spiceLevels && product.spiceLevels.length > 0 && (
            <div className="bg-oat rounded-md p-lg flex flex-col gap-md">
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-headline text-headline-md uppercase text-plum">Level Pedas</h2>
                <span className="font-label text-label-sm uppercase text-muted">
                  Wajib · Pilih 1
                </span>
              </div>
              <div className="flex flex-wrap gap-sm" role="radiogroup" aria-label="Level Pedas">
                {product.spiceLevels.map((opt) => {
                  const active = spiceId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSpiceId(opt.id)}
                      className={`inline-flex items-center justify-center min-h-[44px] px-lg py-sm rounded-full font-label text-label-md transition-colors duration-150 ${
                        active
                          ? 'bg-forest text-on-forest'
                          : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                      }`}
                    >
                      {opt.label}
                      {opt.priceDelta > 0 ? ` +${formatRupiah(opt.priceDelta)}` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Topping (max 3) */}
          {productToppings.length > 0 && (
            <div className="bg-oat rounded-md p-lg flex flex-col gap-md">
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-headline text-headline-md uppercase text-plum">Topping</h2>
                <span className="font-label text-label-sm uppercase text-muted">
                  Opsional · Maks 3 ({activeToppings.length}/3)
                </span>
              </div>
              <div className="flex flex-wrap gap-sm" role="group" aria-label="Topping">
                {productToppings.map((t) => {
                  const active = selectedToppings.includes(t.id) && !t.isSoldOut;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={t.isSoldOut}
                      aria-pressed={active}
                      aria-label={t.isSoldOut ? `${t.name} habis` : `${t.name} +${formatRupiah(t.price)}`}
                      onClick={() => toggleTopping(t.id, t.isSoldOut)}
                      className={`inline-flex items-center justify-center gap-sm min-h-[44px] px-lg py-sm rounded-full font-label text-label-md transition-colors duration-150 ${
                        t.isSoldOut
                          ? 'bg-cream/60 text-muted border border-plum/10 cursor-not-allowed'
                          : active
                          ? 'bg-forest text-on-forest'
                          : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                      }`}
                    >
                      <span>
                        {t.name}
                        {!t.isSoldOut && ` +${formatRupiah(t.price)}`}
                      </span>
                      {t.isSoldOut && (
                        <span className="px-sm py-xs rounded-full bg-danger text-on-danger font-label text-label-sm uppercase">
                          Habis
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Note */}
          <div className="flex flex-col gap-sm">
            <div className="flex items-center justify-between">
              <label htmlFor="order-note" className="font-label text-label-sm uppercase text-plum">
                Catatan (Opsional)
              </label>
              <span className="font-label text-label-sm text-muted tabular-nums">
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
              className="w-full rounded-md bg-oat text-plum placeholder:text-muted font-body text-body-md p-md border border-plum/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest focus:border-forest"
            />
            <span className="font-label text-label-sm text-muted">
              Catatan tidak menambah harga dan mengikuti ketersediaan bahan di bar.
            </span>
          </div>

          {/* Quantity and add-to-cart controls. Desktop stays in flow; mobile gets a fixed checkout bar below. */}
          <div className="hidden sm:flex items-center gap-lg pt-sm">
            <div className="flex items-center gap-md bg-oat rounded-md px-md py-xs">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Kurangi jumlah"
                className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-cream text-plum border border-plum/15 hover:bg-latte/40"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  remove
                </span>
              </button>
              <span className="font-label text-label-md font-bold text-plum min-w-6 text-center tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(20, q + 1))}
                aria-label="Tambah jumlah"
                className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-forest text-on-forest hover:opacity-90"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  add
                </span>
              </button>
            </div>

            <button
              type="button"
              disabled={!settings.isOpen}
              onClick={handleSubmit}
              className={`flex-1 inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded font-label text-label-md uppercase tracking-wider transition-colors duration-150 tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
                settings.isOpen
                  ? 'bg-forest text-on-forest hover:opacity-90 active:scale-[0.98]'
                  : 'bg-oat text-muted cursor-not-allowed'
              }`}
            >
              {!settings.isOpen
                ? 'Outlet Tutup'
                : editingCartItem
                ? `Simpan Perubahan · ${formatRupiah(liveTotal)}`
                : `Masukin Keranjang · ${formatRupiah(liveTotal)}`}
            </button>
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2D8C8] bg-cream/95 p-md pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur-sm sm:hidden">
        <div className="mx-auto flex max-w-[1200px] items-center gap-sm">
          <div className="flex shrink-0 items-center rounded-full border border-[#E2D8C8] bg-white">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Kurangi jumlah"
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full text-plum hover:bg-oat active:bg-oat"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">remove</span>
            </button>
            <span className="min-w-5 text-center font-label text-label-sm font-bold text-plum tabular-nums">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(20, q + 1))}
              aria-label="Tambah jumlah"
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full text-plum hover:bg-oat active:bg-oat"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">add</span>
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-label text-label-sm font-semibold text-muted">Total</p>
            <p className="font-body text-body-lg font-bold text-plum tabular-nums">{formatRupiah(liveTotal)}</p>
          </div>
          <button
            type="button"
            disabled={!settings.isOpen}
            onClick={handleSubmit}
            className={`inline-flex min-h-[52px] shrink-0 items-center justify-center rounded-full px-lg font-label text-label-sm font-bold transition-colors duration-150 ${
              settings.isOpen
                ? 'bg-forest text-on-forest hover:bg-[#173F35] active:bg-[#173F35]'
                : 'bg-oat text-muted cursor-not-allowed'
            }`}
          >
            {!settings.isOpen ? 'Outlet tutup' : editingCartItem ? 'Simpan' : 'Tambah'}
          </button>
        </div>
      </div>
    </div>
  );
}
