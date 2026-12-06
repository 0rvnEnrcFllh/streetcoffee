import React from 'react';
import { useApp } from '../context/AppContext';
import { formatRupiah } from '../shared/pricing';

export function Header() {
  const { pathname, navigate, cartSummary } = useApp();
  const isMenu = pathname.startsWith('/menu');
  const isCart = pathname === '/cart';

  return (
    <header className="sticky top-0 z-30 bg-cream border-b border-plum/10">
      <div className="max-w-[1200px] mx-auto px-lg md:px-xl py-sm md:py-md flex items-center justify-between gap-md md:gap-lg">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="inline-flex items-center min-h-[44px] font-headline text-headline-md uppercase tracking-tight text-plum whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
        >
          StreetCoffee
        </a>

        <nav aria-label="Navigasi utama" className="flex items-center gap-sm md:gap-md shrink-0">
          <a
            href="/menu"
            aria-current={isMenu ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              navigate('/menu');
            }}
            className={`inline-flex items-center justify-center min-h-[44px] px-md md:px-lg rounded font-label text-label-md uppercase whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
              isMenu ? 'bg-oat text-plum' : 'text-plum hover:bg-oat'
            }`}
          >
            Menu
          </a>

          <a
            href="/cart"
            aria-current={isCart ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              navigate('/cart');
            }}
            aria-label={`Lihat Keranjang, ${cartSummary.totalQty} item, ${formatRupiah(cartSummary.total)}`}
            className={`inline-flex items-center justify-center gap-sm min-h-[44px] px-md md:px-lg py-sm rounded-full font-label text-label-sm uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
              cartSummary.totalQty > 0
                ? 'bg-forest text-on-forest hover:opacity-90'
                : 'bg-oat text-plum hover:bg-latte/40'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              shopping_bag
            </span>
            <span className="hidden sm:inline">Keranjang</span>
            <span
              className={`inline-flex items-center justify-center min-w-6 h-6 px-xs rounded-full font-label text-label-sm tabular-nums ${
                cartSummary.totalQty > 0
                  ? 'bg-cream text-plum'
                  : 'bg-plum text-on-plum'
              }`}
            >
              {cartSummary.totalQty}
            </span>
            <span className="hidden sm:inline font-label text-label-sm tabular-nums">
              · {formatRupiah(cartSummary.total)}
            </span>
          </a>
        </nav>
      </div>
    </header>
  );
}
