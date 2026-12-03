import React from 'react';
import { useStore } from '../context/StoreContext';
import { formatRupiah } from '../shared/pricing';

interface LayoutProps {
  children: React.ReactNode;
  hideStickyCartBar?: boolean;
}

export function Layout({ children, hideStickyCartBar = false }: LayoutProps) {
  const { pathname, navigate, cart, totals, settings, toast, dismissToast, activeOrderToken } = useStore();

  const isMenuRoute = pathname.startsWith('/menu');
  const isCartRoute = pathname === '/cart';

  return (
    <div className="min-h-screen w-full bg-cream text-plum flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-cream border-b border-plum/10">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center min-h-[44px] font-headline text-[24px] leading-[28px] uppercase tracking-tight text-plum whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
          >
            StreetCoffee
          </a>

          <nav aria-label="Navigasi utama" className="flex items-center gap-2 md:gap-3">
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                navigate('/menu');
              }}
              aria-current={isMenuRoute ? 'page' : undefined}
              className={`inline-flex items-center justify-center min-h-[44px] px-3 md:px-4 rounded-[10px] font-label text-[14px] uppercase whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
                isMenuRoute ? 'bg-oat text-plum font-bold' : 'text-plum hover:bg-oat'
              }`}
            >
              Menu
            </a>

            {activeOrderToken && !pathname.startsWith('/order/') && (
              <a
                href={`/order/${activeOrderToken}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/order/${activeOrderToken}`);
                }}
                className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-3 rounded-[10px] font-label text-[12px] uppercase text-forest hover:bg-oat whitespace-nowrap shrink-0 transition-colors duration-150"
              >
                Status Order
              </a>
            )}

            <a
              href="/cart"
              onClick={(e) => {
                e.preventDefault();
                navigate('/cart');
              }}
              aria-current={isCartRoute ? 'page' : undefined}
              aria-label={`Lihat Keranjang, ${totals.totalQty} item, ${formatRupiah(totals.grandTotal)}`}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-full font-label text-[12px] uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
                isCartRoute
                  ? 'bg-plum text-on-plum'
                  : 'bg-forest text-on-forest hover:opacity-90'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                shopping_bag
              </span>
              <span>Keranjang</span>
              <span
                data-testid="header-cart-count"
                className="inline-flex items-center justify-center min-w-6 h-6 px-1 rounded-full bg-cream text-plum font-label text-[12px] font-bold tabular-nums"
              >
                {totals.totalQty}
              </span>
              <span
                data-testid="header-cart-total"
                className="hidden sm:inline font-label text-[12px] text-cream tabular-nums"
              >
                · {formatRupiah(totals.grandTotal)}
              </span>
            </a>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">{children}</main>

      {/* Mobile Sticky Cart Bar (when cart has items and not on cart/checkout/admin/detail) */}
      {!hideStickyCartBar && cart.length > 0 && !pathname.startsWith('/cart') && !pathname.startsWith('/checkout') && !pathname.startsWith('/admin') && !pathname.startsWith('/menu/') && (
        <div className="md:hidden sticky bottom-3 z-30 px-4 pb-1 pointer-events-none">
          <div className="pointer-events-auto max-w-[440px] mx-auto bg-plum text-on-plum rounded-[16px] px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="font-label text-[12px] uppercase text-sage tabular-nums">
                {totals.totalQty} Item di Keranjang
              </span>
              <span className="font-label text-[14px] font-bold text-cream tabular-nums">
                Estimasi {formatRupiah(totals.grandTotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-[10px] bg-forest text-on-forest font-label text-[12px] uppercase tracking-wider whitespace-nowrap shrink-0"
            >
              Lihat Keranjang
            </button>
          </div>
        </div>
      )}

      {/* Global Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 max-w-[calc(100vw-2rem)] bg-plum text-on-plum rounded-[16px] px-4 py-3 flex items-center gap-4 shadow-sm"
        >
          <span className="font-body text-[15px] text-cream">{toast.message}</span>
          {toast.actionLabel && toast.onAction ? (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                dismissToast();
              }}
              className="font-label text-[12px] uppercase text-sage font-bold shrink-0 min-h-[40px] px-2 hover:underline"
            >
              {toast.actionLabel}
            </button>
          ) : (
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Tutup notifikasi"
              className="font-label text-[12px] uppercase text-sage shrink-0 min-h-[40px] px-2"
            >
              Tutup
            </button>
          )}
        </div>
      )}

      {/* Plum Footer */}
      <footer className="mt-12 bg-plum text-on-plum py-10 md:py-12">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 flex flex-col gap-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 flex flex-col gap-2">
              <span className="font-headline text-[24px] leading-[28px] uppercase text-cream">
                StreetCoffee
              </span>
              <p className="font-body text-[16px] leading-[24px] text-cream/85 max-w-prose">
                Ngopi sesuai mood, jajan sesuai budget. Pickup &amp; dine-in only.
              </p>
            </div>

            <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-6 font-label text-[12px] leading-[18px] text-cream/85">
              <div>
                <span className="uppercase text-sage block mb-1">Alamat Outlet</span>
                <p>{settings.address}</p>
              </div>
              <div>
                <span className="uppercase text-sage block mb-1">Jam Buka</span>
                <p>{settings.openHoursText}</p>
              </div>
              <div>
                <span className="uppercase text-sage block mb-1">Kontak</span>
                <p>
                  {settings.email} · {settings.phone}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-cream/15 flex flex-wrap items-center justify-between gap-4">
            <span className="font-label text-[12px] text-cream/75">© 2026 StreetCoffee</span>
            <div className="flex items-center gap-3">
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/menu');
                }}
                className="inline-flex items-center min-h-[44px] px-2 font-label text-[12px] uppercase text-cream hover:text-sage transition-colors"
              >
                Katalog
              </a>
              <a
                href="/order/demo-sc-0142"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/order/demo-sc-0142');
                }}
                className="inline-flex items-center min-h-[44px] px-2 font-label text-[12px] uppercase text-cream hover:text-sage transition-colors"
              >
                Lacak Demo
              </a>
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/admin');
                }}
                className="inline-flex items-center min-h-[44px] px-2 font-label text-[12px] uppercase text-sage hover:text-cream transition-colors"
              >
                Portal Staff
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
