import { useMemo, useState } from 'react';
import { CoffeeBeansDoodle, CoffeeCupDoodle, DonutDoodle } from '../components/DoodleIcons';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../context/StoreContext';
import { BARISTA_POUR_IMAGE_URL, HERO_IMAGE_URL } from '../shared/seed';
import { filterProducts } from '../shared/validation';
import type { CategoryName } from '../shared/types';

const CATEGORY_SHORTCUTS: Array<{
  cat: CategoryName;
  subtitle: string;
  icon: string;
}> = [
  { cat: 'Kopi', subtitle: 'Espresso & Susu', icon: 'local_cafe' },
  { cat: 'Non-Kopi', subtitle: 'Matcha & Cokelat', icon: 'emoji_food_beverage' },
  { cat: 'Makanan Berat', subtitle: 'Rice Bowl Hangat', icon: 'rice_bowl' },
  { cat: 'Camilan', subtitle: 'Pastry & Bites', icon: 'bakery_dining' },
];

export function HomePage() {
  const { products, settings, navigate, activeOrderToken } = useStore();
  const [selectedBudget, setSelectedBudget] = useState<number | null>(null);

  const featuredProducts = useMemo(() => {
    const filtered = filterProducts(products, {
      category: 'Semua',
      tags: [],
      budget: selectedBudget,
      query: '',
    });
    if (selectedBudget !== null) {
      return filtered.slice(0, 4);
    }
    const bestSellers = filtered.filter((p) => p.tags.includes('Best Seller'));
    const rest = filtered.filter((p) => !p.tags.includes('Best Seller'));
    return [...bestSellers, ...rest].slice(0, 4);
  }, [products, selectedBudget]);

  const activeBanners = settings.banners.filter((b) => b.active).slice(0, 3);

  return (
    <div className="flex flex-col gap-10 md:gap-12 pt-6 md:pt-8">
      {/* Closed Outlet Notice / Active Order Banner */}
      {(activeOrderToken || !settings.isOpen || activeBanners.length > 0) && (
        <div className="w-full max-w-[1200px] mx-auto px-4 md:px-6 flex flex-col gap-3">
          {!settings.isOpen && (
            <div
              role="status"
              className="rounded-[16px] bg-danger text-on-danger px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  schedule
                </span>
                <span className="font-body text-[15px] font-medium">
                  Outlet lagi tutup sementara. Menu tetap bisa dilihat, {settings.nextOpenText}.
                </span>
              </div>
              <span className="font-label text-[12px] uppercase">{settings.openHoursText}</span>
            </div>
          )}

          {activeOrderToken && (
            <div className="rounded-[16px] bg-forest text-on-forest px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  local_cafe
                </span>
                <span className="font-body text-[15px]">
                  Lo punya pesanan aktif. Pantau progres racikannya secara langsung.
                </span>
              </div>
              <a
                href={`/order/${activeOrderToken}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/order/${activeOrderToken}`);
                }}
                className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-[10px] bg-cream text-plum font-label text-[12px] uppercase tracking-wider font-bold hover:opacity-90"
              >
                Pantau Pesanan
              </a>
            </div>
          )}

          {activeBanners.map((banner) => (
            <div
              key={banner.id}
              className="rounded-[16px] bg-latte text-on-latte px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="font-headline text-[20px] uppercase text-plum">{banner.title}</p>
                <p className="font-body text-[14px] text-plum/85">{banner.subtitle}</p>
              </div>
              <a
                href={banner.ctaHref}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(banner.ctaHref);
                }}
                className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-[10px] bg-plum text-on-plum font-label text-[12px] uppercase"
              >
                {banner.ctaLabel}
              </a>
            </div>
          ))}
        </div>
      )}

      {/* 1. HERO */}
      <section className="w-full max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-oat text-on-oat">
                <span
                  role="status"
                  aria-label={settings.isOpen ? 'Outlet sedang buka' : 'Outlet sedang tutup'}
                  className={`inline-block w-2 h-2 rounded-full ${
                    settings.isOpen ? 'bg-forest' : 'bg-danger'
                  }`}
                />
                <span className="font-label text-[12px] uppercase text-plum">
                  {settings.isOpen ? 'Buka' : 'Tutup'} · 08:00–22:00 WIB
                </span>
              </div>
              <span className="font-label text-[12px] uppercase text-muted">
                Pickup &amp; Dine-in
              </span>
            </div>

            <div className="flex flex-col gap-3">
              <h1 className="font-headline text-[38px] leading-[42px] md:text-[64px] md:leading-[68px] tracking-[-0.5px] uppercase text-plum text-balance">
                NGOPI SESUAI MOOD, JAJAN SESUAI BUDGET.
              </h1>
              <p className="font-body text-[18px] leading-[27px] text-plum text-pretty max-w-prose">
                Pilih, racik sesuai selera, pantau sampai jadi.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/menu');
                }}
                className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider transition-colors duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
              >
                Gas Pesan
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative w-full rounded-[32px] overflow-hidden bg-oat">
              <SafeImage
                src={HERO_IMAGE_URL}
                alt="Teman-teman muda Indonesia menikmati es kopi bersama di StreetCoffee"
                className="w-full aspect-[4/3] object-cover block"
              />
              {/* Notched top-right corner with original thin-line coffee cup doodle */}
              <div className="absolute top-0 right-0 bg-cream pl-3 pb-2 rounded-bl-[24px] flex items-center">
                <div className="w-12 h-12 rounded-full bg-oat flex items-center justify-center" aria-hidden="true">
                  <CoffeeCupDoodle className="w-6 h-6" stroke="#3A2A2E" />
                </div>
              </div>
              {/* Notched bottom-left corner */}
              <div className="absolute bottom-0 left-0 bg-cream pt-2 pr-3 pb-1.5 pl-1.5 rounded-tr-[24px]">
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-plum text-on-plum font-label text-[12px] uppercase">
                  Tanpa Antre
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CATEGORY SHORTCUTS */}
      <section aria-labelledby="cat-heading" className="w-full bg-oat py-8">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6">
          <div className="flex items-center justify-between mb-4">
            <h2 id="cat-heading" className="font-headline text-[24px] leading-[28px] uppercase text-plum">
              Pilih Kategori
            </h2>
            <span className="font-label text-[12px] uppercase text-muted">4 Pilihan</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
            {CATEGORY_SHORTCUTS.map((item) => (
              <a
                key={item.cat}
                href={`/menu?cat=${encodeURIComponent(item.cat)}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/menu?cat=${encodeURIComponent(item.cat)}`);
                }}
                className="bg-cream text-on-cream rounded-[16px] p-4 flex flex-col justify-between gap-5 min-h-[112px] h-full transition-colors duration-150 hover:bg-latte/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
              >
                <span className="material-symbols-outlined text-[24px] text-forest" aria-hidden="true">
                  {item.icon}
                </span>
                <div>
                  <h3 className="font-headline text-[22px] md:text-[24px] leading-[28px] uppercase text-plum">
                    {item.cat}
                  </h3>
                  <p className="font-label text-[12px] text-muted">{item.subtitle}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 3. PALING DICARI */}
      <section id="paling-dicari" aria-labelledby="popular-heading" className="w-full max-w-[1200px] mx-auto px-4 md:px-6 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2 id="popular-heading" className="font-headline text-[28px] md:text-[40px] md:leading-[44px] uppercase text-plum">
              PALING DICARI
            </h2>
            <CoffeeBeansDoodle className="w-7 h-7" />
          </div>
          <div className="flex items-center gap-4">
            <span className="font-label text-[12px] uppercase text-muted tabular-nums">
              {featuredProducts.length} Menu
            </span>
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                navigate('/menu');
              }}
              className="font-label text-[12px] uppercase text-forest underline underline-offset-4 hover:opacity-80"
            >
              Lihat Semua
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 4. BUDGET PICKER */}
      <section aria-labelledby="budget-heading" className="w-full bg-oat py-8">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 flex flex-wrap items-center justify-between gap-4">
          <h2 id="budget-heading" className="font-headline text-[24px] leading-[28px] uppercase text-plum">
            Budget lo berapa?
          </h2>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter budget">
            {[
              { value: 20000, label: '≤ Rp20k' },
              { value: 35000, label: '≤ Rp35k' },
              { value: 50000, label: '≤ Rp50k' },
            ].map((b) => {
              const active = selectedBudget === b.value;
              return (
                <button
                  key={b.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedBudget((prev) => (prev === b.value ? null : b.value))}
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
                  <span>{b.label}</span>
                </button>
              );
            })}
            {selectedBudget !== null && (
              <a
                href={`/menu?budget=${selectedBudget}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/menu?budget=${selectedBudget}`);
                }}
                className="inline-flex items-center min-h-[44px] px-3 font-label text-[12px] uppercase text-forest underline underline-offset-4"
              >
                Buka Katalog
              </a>
            )}
          </div>
        </div>
      </section>

      {/* 5. DARK PLUM SECTION: RACIK SESUAI SELERA */}
      <section aria-labelledby="custom-heading" className="w-full max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="rounded-[32px] bg-plum text-on-plum p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="flex items-center justify-between gap-4">
              <h2 id="custom-heading" className="font-headline text-[32px] md:text-[40px] md:leading-[44px] uppercase text-sage">
                RACIK SESUAI SELERA
              </h2>
              <DonutDoodle className="w-9 h-9 shrink-0" />
            </div>

            <div className="flex flex-col divide-y divide-cream/15">
              <div className="py-4 first:pt-0 flex flex-col gap-1">
                <h3 className="font-headline text-[22px] md:text-[24px] uppercase text-cream">Ukuran</h3>
                <p className="font-body text-[16px] text-cream/85">
                  Regular 350ml atau Large 500ml sesuai porsi ngopi lo.
                </p>
              </div>
              <div className="py-4 flex flex-col gap-1">
                <h3 className="font-headline text-[22px] md:text-[24px] uppercase text-cream">Suhu</h3>
                <p className="font-body text-[16px] text-cream/85">
                  Hot buat yang butuh hangat, atau Iced biar makin seger.
                </p>
              </div>
              <div className="py-4 flex flex-col gap-1">
                <h3 className="font-headline text-[22px] md:text-[24px] uppercase text-cream">Level Gula &amp; Es</h3>
                <p className="font-body text-[16px] text-cream/85">
                  Gula 0%–100% dan es Less, Normal, atau Extra.
                </p>
              </div>
              <div className="py-4 last:pb-0 flex flex-col gap-1">
                <h3 className="font-headline text-[22px] md:text-[24px] uppercase text-cream">Topping</h3>
                <p className="font-body text-[16px] text-cream/85">
                  Tambah Boba Aren, Cheese Foam, atau Extra Shot (maks. 3).
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative rounded-[24px] overflow-hidden bg-cream/10">
              <SafeImage
                src={BARISTA_POUR_IMAGE_URL}
                alt="Barista menuang susu ke es kopi racikan StreetCoffee"
                className="w-full aspect-[3/4] object-cover block"
              />
              <div className="absolute bottom-0 right-0 bg-plum pt-2 pl-3 rounded-tl-[16px]">
                <span className="font-label text-[12px] uppercase text-sage">Custom 100%</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FOREST SECTION: PESAN DALAM 3 LANGKAH + LIVE ORDER STATUS PREVIEW */}
      <section aria-labelledby="steps-heading" className="w-full max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="rounded-[32px] bg-forest text-on-forest p-6 md:p-8 flex flex-col gap-6">
          <h2 id="steps-heading" className="font-headline text-[32px] md:text-[40px] md:leading-[44px] uppercase text-sage text-balance">
            PESAN DALAM 3 LANGKAH
          </h2>

          <ol className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-[24px] text-cream shrink-0 mt-1" aria-hidden="true">
                person_edit
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-headline text-[22px] md:text-[24px] uppercase text-cream">Isi Data</h3>
                <p className="font-body text-[16px] text-cream/90">
                  Tulis nama, nomor WhatsApp, dan pilih Pickup atau Dine-in.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-[24px] text-cream shrink-0 mt-1" aria-hidden="true">
                qr_code_2
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-headline text-[22px] md:text-[24px] uppercase text-cream">Pilih Pembayaran</h3>
                <p className="font-body text-[16px] text-cream/90">
                  Bayar cepat pakai QRIS atau langsung di kasir.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-[24px] text-cream shrink-0 mt-1" aria-hidden="true">
                verified
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-headline text-[22px] md:text-[24px] uppercase text-cream">Review &amp; Bayar</h3>
                <p className="font-body text-[16px] text-cream/90">
                  Cek ulang varian dan total, lalu langsung diproses bar.
                </p>
              </div>
            </li>
          </ol>

          <a
            href="/order/demo-sc-0142"
            onClick={(e) => {
              e.preventDefault();
              navigate('/order/demo-sc-0142');
            }}
            className="bg-cream text-plum rounded-[16px] p-4 flex flex-col gap-3 hover:bg-oat transition-colors"
          >
            <div className="flex items-center justify-between gap-2 border-b border-plum/10 pb-2">
              <span className="font-label text-[12px] uppercase text-muted tabular-nums">
                Live Status · #SC-0142
              </span>
              <span className="font-label text-[12px] uppercase text-forest font-bold">
                Pickup · Lihat Live →
              </span>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Pratinjau status pesanan">
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined material-symbols-filled text-[20px] text-forest" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-body text-[16px] font-bold text-plum">Pesanan masuk</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-forest" aria-hidden="true">
                  coffee_maker
                </span>
                <span className="font-body text-[16px] font-bold text-forest">Lagi diracik</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-muted" aria-hidden="true">
                  radio_button_unchecked
                </span>
                <span className="font-body text-[16px] text-muted">Siap diambil</span>
              </li>
            </ul>
          </a>
        </div>
      </section>

      {/* 7. LATTE CTA BAND */}
      <section aria-labelledby="cta-heading" className="w-full max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="rounded-[32px] bg-latte text-on-latte p-6 md:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <CoffeeCupDoodle className="w-9 h-9 shrink-0" />
            <h2 id="cta-heading" className="font-headline text-[28px] md:text-[40px] md:leading-[44px] uppercase text-plum text-balance">
              Udah laper? Gas pesan sekarang.
            </h2>
          </div>

          <a
            href="/menu"
            onClick={(e) => {
              e.preventDefault();
              navigate('/menu');
            }}
            className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase tracking-wider shrink-0 transition-colors duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
          >
            Lihat Menu
          </a>
        </div>
      </section>
    </div>
  );
}
