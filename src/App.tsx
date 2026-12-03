/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { Layout } from './components/Layout';
import { StoreProvider, useStore } from './context/StoreContext';
import { AdminPage } from './pages/AdminPage';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { OrderStatusPage } from './pages/OrderStatusPage';
import { ProductDetailPage } from './pages/ProductDetailPage';

function AppRoutes() {
  const { pathname, navigate } = useStore();

  useEffect(() => {
    if (pathname === '/') {
      document.title = 'StreetCoffee — Ngopi Sesuai Mood, Jajan Sesuai Budget';
    } else if (pathname === '/menu') {
      document.title = 'Menu StreetCoffee — Kurasi Kopi & Makanan';
    } else if (pathname.startsWith('/menu/')) {
      document.title = 'Kustomisasi Menu — StreetCoffee';
    } else if (pathname === '/cart') {
      document.title = 'Keranjang — StreetCoffee';
    } else if (pathname === '/checkout') {
      document.title = 'Checkout — StreetCoffee';
    } else if (pathname.startsWith('/order/')) {
      document.title = 'Status Pesanan — StreetCoffee';
    } else if (pathname === '/admin') {
      document.title = 'Portal Staff — StreetCoffee';
    } else {
      document.title = 'Halaman Nggak Ketemu — StreetCoffee';
    }
  }, [pathname]);

  let content: React.ReactNode;
  let hideStickyCartBar = false;

  if (pathname === '/' || pathname === '') {
    content = <HomePage />;
  } else if (pathname === '/menu') {
    content = <CatalogPage />;
  } else if (pathname.startsWith('/menu/')) {
    const slug = decodeURIComponent(pathname.slice('/menu/'.length).replace(/\/+$/, ''));
    hideStickyCartBar = true;
    content = <ProductDetailPage slug={slug} />;
  } else if (pathname === '/cart') {
    hideStickyCartBar = true;
    content = <CartPage />;
  } else if (pathname === '/checkout') {
    hideStickyCartBar = true;
    content = <CheckoutPage />;
  } else if (pathname.startsWith('/order/')) {
    const token = decodeURIComponent(pathname.slice('/order/'.length).replace(/\/+$/, ''));
    hideStickyCartBar = true;
    content = <OrderStatusPage token={token} />;
  } else if (pathname === '/admin') {
    hideStickyCartBar = true;
    content = <AdminPage />;
  } else {
    content = (
      <div className="flex-1 max-w-[1200px] mx-auto px-4 md:px-6 py-16 flex flex-col items-center text-center gap-4">
        <h1 className="font-headline text-[40px] uppercase text-plum">Halaman Nggak Ketemu</h1>
        <p className="font-body text-[16px] text-muted">
          Halaman yang lo cari nggak ada. Balik ke menu StreetCoffee yuk.
        </p>
        <a
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            navigate('/menu');
          }}
          className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-[10px] bg-forest text-on-forest font-label text-[14px] uppercase"
        >
          Lihat Menu
        </a>
      </div>
    );
  }

  return <Layout hideStickyCartBar={hideStickyCartBar}>{content}</Layout>;
}

export default function App() {
  return (
    <StoreProvider>
      <AppRoutes />
    </StoreProvider>
  );
}
