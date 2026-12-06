import React from 'react';

interface ClosingWarningAlertProps {
  minutesUntilClose: number | null;
  onDismiss: () => void;
}

export function ClosingWarningAlert({ minutesUntilClose, onDismiss }: ClosingWarningAlertProps) {
  if (minutesUntilClose === null) return null;

  const getMessage = () => {
    if (minutesUntilClose <= 0) return 'Outlet sudah tutup.';
    if (minutesUntilClose <= 5) return `Outlet tutup dalam ${minutesUntilClose} menit. Pesanan terakhir diproses sekarang.`;
    if (minutesUntilClose <= 15) return `Outlet tutup dalam ${minutesUntilClose} menit. Buruan pesan sebelum kehabisan!`;
    return `Outlet tutup dalam ${minutesUntilClose} menit.`;
  };

  return (
    <div
      role="alert"
      className="fixed bottom-4 left-4 right-4 md:bottom-6 md:left-auto md:right-6 md:w-[360px] z-[100] animate-slide-up"
      style={{ animation: 'slideUp 0.3s ease-out' }}
    >
      <div className="bg-plum text-on-plum rounded-xl p-lg md:p-xl flex flex-col gap-sm shadow-lg border border-plum/20">
        <div className="flex items-start justify-between gap-md">
          <div className="flex-1">
            <p className="font-label text-label-md font-bold">
              ⏰ Peringatan Tutup Outlet
            </p>
            <p className="font-body text-body-sm mt-xs opacity-90">
              {getMessage()}
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="shrink-0 p-xs rounded-lg hover:bg-white/20 transition-colors"
            aria-label="Tutup peringatan"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        {minutesUntilClose > 0 && minutesUntilClose <= 15 && (
          <a
            href="/menu"
            className="inline-flex items-center justify-center gap-xs mt-xs px-md py-sm rounded bg-cream text-plum font-label text-label-sm font-bold uppercase tracking-wider"
          >
            Pesan Sekarang
          </a>
        )}
      </div>
    </div>
  );
}