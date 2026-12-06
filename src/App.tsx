import React, { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { SmoothScroll } from './components/SmoothScroll';
import { ClosingWarningAlert } from './components/ClosingWarningAlert';
import { AppProvider, useApp } from './context/AppContext';
import { AdminPage } from './pages/AdminPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { LandingPage } from './pages/LandingPage';
import { MenuCatalogPage } from './pages/MenuCatalogPage';
import { OrderStatusPage } from './pages/OrderStatusPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { useClosingWarning } from './hooks/useClosingWarning';

function AppShell() {
  const { pathname, settings, toast, dismissToast, navigate } = useApp();
  const [shownToast, setShownToast] = useState(toast);
  const [toastClosing, setToastClosing] = useState(false);
  const { show, minutesUntilClose, dismiss } = useClosingWarning(settings);

  useEffect(() => {
    if (toast) {
      setShownToast(toast);
      setToastClosing(false);
      return;
    }
    if (!shownToast) return;
    setToastClosing(true);
    const timer = window.setTimeout(() => setShownToast(null), 180);
    return () => window.clearTimeout(timer);
  }, [toast, shownToast]);

  const renderPage = () => {
    if (pathname === '/' || pathname === '') {
      return <LandingPage />;
    }
    if (pathname === '/menu') {
      return <MenuCatalogPage />;
    }
    if (pathname.startsWith('/menu/')) {
      const slug = decodeURIComponent(pathname.slice('/menu/'.length));
      return <ProductDetailPage slug={slug} />;
    }
    if (pathname === '/cart') {
      return <CartPage />;
    }
    if (pathname === '/checkout') {
      return <CheckoutPage />;
    }
    if (pathname.startsWith('/order/')) {
      const token = decodeURIComponent(pathname.slice('/order/'.length));
      return <OrderStatusPage token={token} />;
    }
    if (pathname === '/admin') {
      return <AdminPage />;
    }
    return <LandingPage />;
  };

  return (
    <div className="min-h-screen w-full bg-cream text-plum flex flex-col">
      <SmoothScroll />
      <Header />
      <main className="flex-1 flex flex-col w-full">{renderPage()}</main>
      <Footer />

      {shownToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-xl right-xl z-40 max-w-[448px] bg-plum text-on-plum rounded-md px-lg py-md flex items-center gap-lg shadow-lg mb-[env(safe-area-inset-bottom)] ${
            toastClosing ? 'toast-exit' : 'toast-enter'
          }`}
        >
          <span className="font-body text-body-md text-cream">{shownToast.message}</span>
          {shownToast.actionLabel && shownToast.actionPath && (
            <button
              type="button"
              onClick={() => {
                dismissToast();
                navigate(shownToast.actionPath!);
              }}
              className="font-label text-label-sm uppercase text-sage shrink-0 min-h-[44px] px-xs font-bold"
            >
              {shownToast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Tutup notifikasi"
            className="text-cream/70 hover:text-cream min-h-[44px] px-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      )}

      {show && pathname !== '/admin' && (
        <ClosingWarningAlert minutesUntilClose={minutesUntilClose} onDismiss={dismiss} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
