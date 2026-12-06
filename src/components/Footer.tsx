import React from 'react';
import { useApp } from '../context/AppContext';

export function Footer() {
  const { settings, navigate } = useApp();

  return (
    <footer className="mt-auto bg-plum text-on-plum py-2xl">
      <div className="max-w-[1200px] mx-auto px-lg md:px-xl flex flex-col gap-xl">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-xl">
          <div className="md:col-span-5 flex flex-col gap-xs">
            <span className="font-headline text-headline-md uppercase text-cream">
              {settings.name}
            </span>
            <p className="font-body text-body-md text-cream/80 max-w-prose">
              Ngopi sesuai mood, jajan sesuai budget. Pickup &amp; dine-in only.
            </p>
          </div>

          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-lg font-label text-label-sm text-cream/85">
            <div>
              <span className="uppercase text-sage block mb-xs">Alamat Outlet</span>
              <p>{settings.address}</p>
            </div>
            <div>
              <span className="uppercase text-sage block mb-xs">Jam Buka</span>
              <p>{settings.openHours}</p>
            </div>
            <div>
              <span className="uppercase text-sage block mb-xs">Kontak</span>
              <p>
                {settings.email} · {settings.phone}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-md border-t border-cream/15 flex flex-wrap items-center justify-between gap-md">
          <span className="font-label text-label-sm text-cream/70">© 2026 StreetCoffee</span>
          <div className="flex items-center gap-sm">
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                navigate('/menu');
              }}
              className="inline-flex items-center min-h-[44px] px-sm font-label text-label-sm uppercase text-cream hover:text-sage transition-colors duration-150"
            >
              Katalog
            </a>
            <a
              href="/order/SC-0142"
              onClick={(e) => {
                e.preventDefault();
                navigate('/order/SC-0142');
              }}
              className="inline-flex items-center min-h-[44px] px-sm font-label text-label-sm uppercase text-cream hover:text-sage transition-colors duration-150"
            >
              Cek Status
            </a>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                navigate('/admin');
              }}
              className="inline-flex items-center min-h-[44px] px-sm font-label text-label-sm uppercase text-cream/80 hover:text-sage transition-colors duration-150"
            >
              Admin
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
