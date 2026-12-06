import React, { useMemo, useState } from 'react';
import {
  CoffeeBeansDoodle,
  CoffeeCupDoodle,
  DonutDoodle,
  ResilientImage,
} from '../components/Doodles';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import { filterProducts, getCheapestAvailablePrice } from '../shared/pricing';
import { CUSTOM_SECTION_IMAGE, HERO_IMAGE } from '../shared/seed';

export function LandingPage() {
  const { products, settings, navigate, activeOrderToken } = useApp();
  const [selectedBudget, setSelectedBudget] = useState<number | null>(null);
  const [dismissedBanner, setDismissedBanner] = useState(false);

  const activeBanner = settings.banners.find((b) => b.active);

  const featuredProducts = useMemo(() => {
    // Match the 4 featured items on the landing screen, or filter by selected budget
    if (selectedBudget) {
      return filterProducts(products, {
        category: 'Semua',
        tags: [],
        budget: selectedBudget,
        query: '',
      }).slice(0, 8);
    }
    const preferredSlugs = [
      'kopi-susu-street',
      'matcha-oat-latte',
      'nasi-ayam-sambal-matah',
      'pain-au-chocolat',
    ];
    const picked = preferredSlugs
      .map((slug) => products.find((p) => p.slug === slug))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    if (picked.length >= 4) return picked;
    return products.slice(0, 4);
  }, [products, selectedBudget]);

  const categories = [
    {
      name: 'Kopi',
      subtitle: 'Espresso & Susu',
      icon: 'local_cafe',
    },
    {
      name: 'Non-Kopi',
      subtitle: 'Matcha & Cokelat',
      icon: 'emoji_food_beverage',
    },
    {
      name: 'Makanan Berat',
      subtitle: 'Rice Bowl Hangat',
      icon: 'rice_bowl',
    },
    {
      name: 'Camilan',
      subtitle: 'Pastry & Bites',
      icon: 'bakery_dining',
    },
  ];

  const toggleBudget = (limit: number) => {
    setSelectedBudget((prev) => (prev === limit ? null : limit));
  };

  return (
    <div className="flex flex-col gap-section">
      {/* Slim optional promo or active order / closed banner */}
      {!settings.isOpen && (
        <div className="bg-danger text-on-danger py-sm px-lg">
          <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-sm">
            <p className="font-body text-body-md font-medium">{settings.closedMessage}</p>
            <span className="font-label text-label-sm uppercase">{settings.openHours}</span>
          </div>
        </div>
      )}

      {activeOrderToken && (
        <div className="bg-forest text-on-forest py-sm px-lg">
          <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-sm">
            <span className="font-body text-body-md">
              Lo punya pesanan aktif. Cek progres racikannya kapan aja.
            </span>
            <a
              href={`/order/${activeOrderToken}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/order/${activeOrderToken}`);
              }}
              className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-cream text-plum font-label text-label-sm uppercase font-bold"
            >
              <span>Pantau Pesanan</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </a>
          </div>
        </div>
      )}

      {activeBanner && !dismissedBanner && !activeOrderToken && settings.isOpen && (
        <div className="bg-oat text-plum py-xs px-lg border-b border-plum/10">
          <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-md min-h-[36px]">
            <p className="font-label text-label-sm text-plum truncate">{activeBanner.text}</p>
            <button
              type="button"
              onClick={() => setDismissedBanner(true)}
              aria-label="Tutup banner promo"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-cream text-muted shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>
      )}

      {/* 2. HERO */}
      <section className="w-full max-w-[1200px] mx-auto px-lg md:px-xl pt-lg md:pt-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-center">
          <div className="lg:col-span-6 flex flex-col gap-lg">
            <div className="flex flex-wrap items-center gap-md">
              <div className="inline-flex items-center gap-sm px-md py-xs rounded-full bg-oat text-on-oat">
                <span
                  role="status"
                  aria-label={settings.isOpen ? 'Outlet sedang buka' : 'Outlet sedang tutup'}
                  className={`inline-block w-[8px] h-[8px] rounded-full ${
                    settings.isOpen ? 'bg-forest' : 'bg-danger'
                  }`}
                />
                <span className="font-label text-label-sm uppercase text-plum">
                  {settings.isOpen ? 'Buka · 08:00–22:00 WIB' : 'Tutup Sementara'}
                </span>
              </div>
              <span className="font-label text-label-sm uppercase text-muted">
                Pickup &amp; Dine-in
              </span>
            </div>

            <div className="flex flex-col gap-md">
              <h1 className="font-headline text-display-lg uppercase text-plum text-balance">
                NGOPI SESUAI MOOD, JAJAN SESUAI BUDGET.
              </h1>
              <p className="font-body text-body-lg text-plum text-pretty max-w-prose">
                Pilih, racik sesuai selera, pantau sampai jadi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-md pt-xs">
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/menu');
                }}
                className="inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-forest text-on-forest font-label text-label-md uppercase tracking-wider transition-colors duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
              >
                Gas Pesan
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative w-full rounded-xl overflow-hidden bg-oat">
              <ResilientImage
                src={HERO_IMAGE}
                alt="Teman-teman muda menikmati es kopi bersama di StreetCoffee"
                className="w-full aspect-[4/3] object-cover block"
              />
              <div className="absolute top-0 right-0 bg-cream pl-md pb-sm rounded-bl-lg flex items-center gap-xs">
                <div
                  className="w-12 h-12 rounded-full bg-oat flex items-center justify-center"
                  aria-hidden="true"
                >
                  <CoffeeCupDoodle width={24} height={24} stroke="#3A2A2E" />
                </div>
              </div>
              <div className="absolute bottom-0 left-0 bg-cream pt-sm pr-md rounded-tr-lg">
                <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-plum text-on-plum font-label text-label-sm uppercase">
                  Tanpa Antre
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CATEGORY SHORTCUTS */}
      <section aria-labelledby="cat-heading" className="w-full bg-oat py-2xl">
        <div className="max-w-[1200px] mx-auto px-lg md:px-xl">
          <div className="flex items-center justify-between mb-lg">
            <h2 id="cat-heading" className="font-headline text-headline-md uppercase text-plum">
              Pilih Kategori
            </h2>
            <span className="font-label text-label-sm uppercase text-muted">4 Pilihan</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-md md:gap-lg items-stretch">
            {categories.map((cat) => (
              <a
                key={cat.name}
                href={`/menu?category=${encodeURIComponent(cat.name)}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/menu?category=${encodeURIComponent(cat.name)}`);
                }}
                className="bg-cream text-on-cream rounded-md p-lg flex flex-col justify-between gap-lg min-h-[112px] h-full transition-colors duration-150 hover:bg-latte/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
              >
                <span className="material-symbols-outlined text-[24px] text-forest" aria-hidden="true">
                  {cat.icon}
                </span>
                <div>
                  <h3 className="font-headline text-headline-md uppercase text-plum">{cat.name}</h3>
                  <p className="font-label text-label-sm text-muted">{cat.subtitle}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 4. PALING DICARI */}
      <section
        id="paling-dicari"
        aria-labelledby="popular-heading"
        className="w-full max-w-[1200px] mx-auto px-lg md:px-xl flex flex-col gap-xl"
      >
        <div className="flex items-center justify-between gap-md">
          <div className="flex items-center gap-sm">
            <h2 id="popular-heading" className="font-headline text-headline-lg uppercase text-plum">
              PALING DICARI
            </h2>
            <CoffeeBeansDoodle />
          </div>
          <div className="flex items-center gap-md">
            <span className="font-label text-label-sm uppercase text-muted tabular-nums">
              {featuredProducts.length} Menu
            </span>
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                navigate('/menu');
              }}
              className="font-label text-label-sm uppercase text-forest underline underline-offset-4"
            >
              Semua Menu
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 gap-md md:gap-lg items-stretch">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 5. BUDGET PICKER */}
      <section aria-labelledby="budget-heading" className="w-full bg-oat py-2xl">
        <div className="max-w-[1200px] mx-auto px-lg md:px-xl flex flex-wrap items-center justify-between gap-lg">
          <div className="flex flex-col gap-xs">
            <h2 id="budget-heading" className="font-headline text-headline-md uppercase text-plum">
              Budget lo berapa?
            </h2>
            {selectedBudget && (
              <span className="font-label text-label-sm text-forest">
                Menampilkan menu ≤ Rp{(selectedBudget / 1000).toFixed(0)}k di atas ·{' '}
                <button
                  type="button"
                  onClick={() => navigate(`/menu?budget=${selectedBudget}`)}
                  className="underline underline-offset-4 font-bold"
                >
                  Buka semua di katalog
                </button>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-sm" role="group" aria-label="Filter budget">
            {[20000, 35000, 50000].map((limit) => {
              const active = selectedBudget === limit;
              const matchCount = products.filter(
                (p) => getCheapestAvailablePrice(p) <= limit
              ).length;
              return (
                <button
                  key={limit}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleBudget(limit)}
                  className={`inline-flex items-center justify-center gap-xs min-h-[44px] px-lg py-sm rounded-full font-label text-label-md transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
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
                  <span>≤ Rp{limit / 1000}k</span>
                  <span className="text-label-sm opacity-75">({matchCount})</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. DARK PLUM SECTION: RACIK SESUAI SELERA */}
      <section aria-labelledby="custom-heading" className="w-full max-w-[1200px] mx-auto px-lg md:px-xl">
        <div className="rounded-xl bg-plum text-on-plum p-xl md:p-2xl grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-center">
          <div className="lg:col-span-7 flex flex-col gap-xl">
            <div className="flex items-center justify-between gap-md">
              <h2 id="custom-heading" className="font-headline text-headline-lg uppercase text-sage">
                RACIK SESUAI SELERA
              </h2>
              <DonutDoodle className="shrink-0" />
            </div>

            <div className="flex flex-col divide-y divide-cream/15">
              <div className="py-lg first:pt-0 flex flex-col gap-xs">
                <h3 className="font-headline text-headline-md uppercase text-cream">Ukuran</h3>
                <p className="font-body text-body-md text-cream/85">
                  Regular 350ml atau Large 500ml sesuai porsi ngopi lo.
                </p>
              </div>
              <div className="py-lg flex flex-col gap-xs">
                <h3 className="font-headline text-headline-md uppercase text-cream">Suhu</h3>
                <p className="font-body text-body-md text-cream/85">
                  Hot buat yang butuh hangat, atau Iced biar makin seger.
                </p>
              </div>
              <div className="py-lg flex flex-col gap-xs">
                <h3 className="font-headline text-headline-md uppercase text-cream">
                  Level Gula &amp; Es
                </h3>
                <p className="font-body text-body-md text-cream/85">
                  Gula 0%–100% dan es Less, Normal, atau Extra.
                </p>
              </div>
              <div className="py-lg last:pb-0 flex flex-col gap-xs">
                <h3 className="font-headline text-headline-md uppercase text-cream">Topping</h3>
                <p className="font-body text-body-md text-cream/85">
                  Tambah Boba, Cheese Foam, atau Espresso Shot (maks. 3).
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <a
              href="/menu/kopi-susu-street"
              onClick={(e) => {
                e.preventDefault();
                navigate('/menu/kopi-susu-street');
              }}
              className="relative rounded-lg overflow-hidden bg-cream/10 block group"
            >
              <ResilientImage
                src={CUSTOM_SECTION_IMAGE}
                alt="Barista menuang susu ke es kopi racikan StreetCoffee"
                loading="lazy"
                className="w-full aspect-[3/4] object-cover block transition-transform duration-200 group-hover:scale-[1.02]"
              />
              <div className="absolute bottom-0 right-0 bg-plum pt-sm pl-md rounded-tl-md">
                <span className="font-label text-label-sm uppercase text-sage">Custom 100%</span>
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* 7. FOREST SECTION: PESAN DALAM 3 LANGKAH + LIVE ORDER STATUS PREVIEW */}
      <section aria-labelledby="steps-heading" className="w-full max-w-[1200px] mx-auto px-lg md:px-xl">
        <div className="rounded-xl bg-forest text-on-forest p-xl md:p-2xl flex flex-col gap-xl">
          <h2
            id="steps-heading"
            className="font-headline text-headline-lg uppercase text-sage text-balance"
          >
            PESAN DALAM 3 LANGKAH
          </h2>

          <ol className="grid grid-cols-1 md:grid-cols-3 gap-xl">
            <li className="flex items-start gap-md">
              <span
                className="material-symbols-outlined text-[24px] text-cream shrink-0 mt-xs"
                aria-hidden="true"
              >
                person_edit
              </span>
              <div className="flex flex-col gap-xs">
                <h3 className="font-headline text-headline-md uppercase text-cream">Isi Data</h3>
                <p className="font-body text-body-md text-cream/90">
                  Tulis nama, nomor WhatsApp, dan pilih Pickup atau Dine-in.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-md">
              <span
                className="material-symbols-outlined text-[24px] text-cream shrink-0 mt-xs"
                aria-hidden="true"
              >
                qr_code_2
              </span>
              <div className="flex flex-col gap-xs">
                <h3 className="font-headline text-headline-md uppercase text-cream">
                  Pilih Pembayaran
                </h3>
                <p className="font-body text-body-md text-cream/90">
                  Bayar cepat pakai QRIS atau langsung di kasir.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-md">
              <span
                className="material-symbols-outlined text-[24px] text-cream shrink-0 mt-xs"
                aria-hidden="true"
              >
                verified
              </span>
              <div className="flex flex-col gap-xs">
                <h3 className="font-headline text-headline-md uppercase text-cream">
                  Review &amp; Bayar
                </h3>
                <p className="font-body text-body-md text-cream/90">
                  Cek ulang varian dan total, lalu langsung diproses bar.
                </p>
              </div>
            </li>
          </ol>

          <a
            href={`/order/${activeOrderToken || 'SC-0142'}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/order/${activeOrderToken || 'SC-0142'}`);
            }}
            className="bg-cream text-plum rounded-md p-lg flex flex-col gap-md hover:bg-oat transition-colors duration-150"
          >
            <div className="flex items-center justify-between gap-sm border-b border-plum/10 pb-sm">
              <span className="font-label text-label-sm uppercase text-muted">
                Live Status · #SC-0142
              </span>
              <span className="font-label text-label-sm uppercase text-forest font-bold">
                Pickup · Lihat Demo →
              </span>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-md md:gap-lg" aria-label="Pratinjau status pesanan">
              <li className="flex items-center gap-sm">
                <span
                  className="material-symbols-outlined material-symbols-filled text-[20px] text-forest"
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <span className="font-body text-body-md font-bold text-plum">Pesanan masuk</span>
              </li>
              <li className="flex items-center gap-sm">
                <span
                  className="material-symbols-outlined text-[20px] text-forest"
                  aria-hidden="true"
                >
                  coffee_maker
                </span>
                <span className="font-body text-body-md font-bold text-forest">Lagi diracik</span>
              </li>
              <li className="flex items-center gap-sm">
                <span
                  className="material-symbols-outlined text-[20px] text-muted"
                  aria-hidden="true"
                >
                  radio_button_unchecked
                </span>
                <span className="font-body text-body-md text-muted">Siap diambil</span>
              </li>
            </ul>
          </a>
        </div>
      </section>

      {/* 8. LATTE CTA BAND */}
      <section aria-labelledby="cta-heading" className="w-full max-w-[1200px] mx-auto px-lg md:px-xl pb-section">
        <div className="rounded-xl bg-latte text-on-latte p-xl md:p-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-xl">
          <div className="flex items-center gap-lg">
            <CoffeeCupDoodle width={36} height={36} stroke="#3A2A2E" className="shrink-0" />
            <h2
              id="cta-heading"
              className="font-headline text-headline-lg uppercase text-plum text-balance"
            >
              Udah laper? Gas pesan sekarang.
            </h2>
          </div>

          <a
            href="/menu"
            onClick={(e) => {
              e.preventDefault();
              navigate('/menu');
            }}
            className="inline-flex items-center justify-center min-h-[48px] px-xl py-md rounded bg-forest text-on-forest font-label text-label-md uppercase tracking-wider shrink-0 transition-colors duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
          >
            Lihat Menu
          </a>
        </div>
      </section>
    </div>
  );
}
