import React, { useState } from 'react';

export function CoffeeCupDoodle({
  width = 24,
  height = 24,
  stroke = '#2C211B',
  className = '',
}: {
  width?: number;
  height?: number;
  stroke?: string;
  className?: string;
}) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 9h11v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V9Z" />
      <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" />
      <path d="M8 5c0-1 .8-1.5.8-2.5M12 5c0-1 .8-1.5.8-2.5" />
    </svg>
  );
}

export function CoffeeBeansDoodle({ className = '' }: { className?: string }) {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      stroke="#2C211B"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <ellipse cx="10" cy="11" rx="4.5" ry="6.5" transform="rotate(-20 10 11)" />
      <path d="M8.5 5.5c1.5 3.5.5 7 3 10.5" />
      <ellipse cx="19" cy="17" rx="4" ry="5.5" transform="rotate(25 19 17)" />
      <path d="M21 12.5c-1.5 2.5-.5 5.5-2.5 8.5" />
    </svg>
  );
}

export function DonutDoodle({ className = '' }: { className?: string }) {
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      stroke="#96C7A9"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="18" cy="18" r="13" />
      <circle cx="18" cy="18" r="4.5" />
      <path d="M7 15c2.5 1.5 4.5-1 7 0s3.5 2 6 1 3.5-2 6.5-1" />
      <path d="M13 10l1.5 1M23 11l-1 1.5M12 24l1-1.5" />
    </svg>
  );
}

export function EmptyCartCupDoodle() {
  return (
    <svg
      width="56"
      height="56"
      viewBox="0 0 64 64"
      fill="none"
      stroke="#2C211B"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16 24h28v16a14 14 0 0 1-14 14h0a14 14 0 0 1-14-14V24Z" />
      <path d="M44 27h5a5.5 5.5 0 0 1 0 11h-5" />
      <path d="M12 54h36" />
      <path d="M24 16c0-2.5 2-3.5 2-6M32 16c0-2.5 2-3.5 2-6M40 16c0-2.5 2-3.5 2-6" />
    </svg>
  );
}

export function CupSizeComparison({
  regularMl = 350,
  largeMl = 500,
}: {
  regularMl?: number;
  largeMl?: number;
}) {
  return (
    <div className="bg-cream rounded-md p-md flex items-end justify-around gap-md">
      <div className="flex flex-col items-center gap-xs">
        <svg
          width="32"
          height="44"
          viewBox="0 0 32 44"
          fill="none"
          stroke="#2C211B"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M6 10h20l-2.5 28h-15L6 10Z" />
          <path d="M4 10h24" />
        </svg>
        <span className="font-label text-label-sm uppercase text-plum tabular-nums">
          Regular · {regularMl}ml
        </span>
      </div>
      <div className="flex flex-col items-center gap-xs">
        <svg
          width="40"
          height="56"
          viewBox="0 0 40 56"
          fill="none"
          stroke="#426B55"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M7 10h26l-3.5 40h-19L7 10Z" />
          <path d="M4 10h32" />
        </svg>
        <span className="font-label text-label-sm uppercase text-forest font-bold tabular-nums">
          Large · {largeMl}ml
        </span>
      </div>
    </div>
  );
}

export function QrisCodeSvg({ refId = 'SC-QR' }: { refId?: string }) {
  return (
    <svg
      width="240"
      height="240"
      viewBox="0 0 200 200"
      fill="none"
      role="img"
      aria-label={`QR Code Pembayaran StreetCoffee ${refId}`}
    >
      <rect width="200" height="200" fill="#F9F6EF" />
      <rect x="12" y="12" width="48" height="48" stroke="#2C211B" strokeWidth="8" />
      <rect x="26" y="26" width="20" height="20" fill="#2C211B" />
      <rect x="140" y="12" width="48" height="48" stroke="#2C211B" strokeWidth="8" />
      <rect x="154" y="26" width="20" height="20" fill="#2C211B" />
      <rect x="12" y="140" width="48" height="48" stroke="#2C211B" strokeWidth="8" />
      <rect x="26" y="154" width="20" height="20" fill="#2C211B" />
      <rect x="76" y="16" width="12" height="12" fill="#2C211B" />
      <rect x="100" y="16" width="24" height="12" fill="#2C211B" />
      <rect x="76" y="40" width="24" height="12" fill="#2C211B" />
      <rect x="112" y="40" width="12" height="24" fill="#2C211B" />
      <rect x="16" y="76" width="24" height="12" fill="#2C211B" />
      <rect x="52" y="76" width="12" height="36" fill="#2C211B" />
      <rect x="76" y="76" width="36" height="12" fill="#426B55" />
      <rect x="124" y="76" width="24" height="12" fill="#2C211B" />
      <rect x="160" y="76" width="28" height="12" fill="#2C211B" />
      <rect x="16" y="100" width="24" height="24" fill="#2C211B" />
      <rect x="76" y="100" width="24" height="24" fill="#2C211B" />
      <rect x="112" y="100" width="24" height="12" fill="#2C211B" />
      <rect x="148" y="100" width="12" height="24" fill="#2C211B" />
      <rect x="172" y="100" width="16" height="16" fill="#2C211B" />
      <rect x="76" y="136" width="12" height="24" fill="#2C211B" />
      <rect x="100" y="136" width="36" height="12" fill="#2C211B" />
      <rect x="148" y="136" width="24" height="24" fill="#2C211B" />
      <rect x="88" y="164" width="24" height="24" fill="#2C211B" />
      <rect x="124" y="164" width="12" height="24" fill="#2C211B" />
      <rect x="160" y="172" width="28" height="16" fill="#2C211B" />
    </svg>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  loading = 'eager',
  fetchPriority,
}: {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-oat flex flex-col items-center justify-center gap-xs p-md text-plum/60 ${className}`}
      >
        <CoffeeCupDoodle width={36} height={36} stroke="#2C211B" />
        <span className="font-label text-label-sm uppercase text-center line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
