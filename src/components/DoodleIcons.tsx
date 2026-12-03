import React from 'react';

export function CoffeeCupDoodle({ className = 'w-8 h-8', stroke = '#3A2A2E' }: { className?: string; stroke?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 9h11v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V9Z" />
      <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" />
      <path d="M8 5c0-1 .8-1.5.8-2.5M12 5c0-1 .8-1.5.8-2.5" />
    </svg>
  );
}

export function CoffeeBeansDoodle({ className = 'w-7 h-7', stroke = '#3A2A2E' }: { className?: string; stroke?: string }) {
  return (
    <svg className={className} viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <ellipse cx="10" cy="11" rx="4.5" ry="6.5" transform="rotate(-20 10 11)" />
      <path d="M8.5 5.5c1.5 3.5.5 7 3 10.5" />
      <ellipse cx="19" cy="17" rx="4" ry="5.5" transform="rotate(25 19 17)" />
      <path d="M21 12.5c-1.5 2.5-.5 5.5-2.5 8.5" />
    </svg>
  );
}

export function DonutDoodle({ className = 'w-9 h-9', stroke = '#96C7A9' }: { className?: string; stroke?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="18" cy="18" r="13" />
      <circle cx="18" cy="18" r="4.5" />
      <path d="M7 15c2.5 1.5 4.5-1 7 0s3.5 2 6 1 3.5-2 6.5-1" />
      <path d="M13 10l1.5 1M23 11l-1 1.5M12 24l1-1.5" />
    </svg>
  );
}

export function EmptyCupDoodle({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" stroke="#3A2A2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 24h28v16a14 14 0 0 1-14 14h0a14 14 0 0 1-14-14V24Z" />
      <path d="M44 27h5a5.5 5.5 0 0 1 0 11h-5" />
      <path d="M12 54h36" />
      <path d="M24 16c0-2.5 2-3.5 2-6M32 16c0-2.5 2-3.5 2-6M40 16c0-2.5 2-3.5 2-6" />
    </svg>
  );
}

export function QrisCodeSvg({ svgRef }: { svgRef?: React.RefObject<SVGSVGElement | null> }) {
  return (
    <svg ref={svgRef} width="240" height="240" viewBox="0 0 200 200" fill="none" aria-label="QR Code Pembayaran StreetCoffee">
      <rect width="200" height="200" fill="#F9F6EF" />
      <rect x="12" y="12" width="48" height="48" stroke="#3A2A2E" strokeWidth="8" />
      <rect x="26" y="26" width="20" height="20" fill="#3A2A2E" />
      <rect x="140" y="12" width="48" height="48" stroke="#3A2A2E" strokeWidth="8" />
      <rect x="154" y="26" width="20" height="20" fill="#3A2A2E" />
      <rect x="12" y="140" width="48" height="48" stroke="#3A2A2E" strokeWidth="8" />
      <rect x="26" y="154" width="20" height="20" fill="#3A2A2E" />
      <rect x="76" y="16" width="12" height="12" fill="#3A2A2E" />
      <rect x="100" y="16" width="24" height="12" fill="#3A2A2E" />
      <rect x="76" y="40" width="24" height="12" fill="#3A2A2E" />
      <rect x="112" y="40" width="12" height="24" fill="#3A2A2E" />
      <rect x="16" y="76" width="24" height="12" fill="#3A2A2E" />
      <rect x="52" y="76" width="12" height="36" fill="#3A2A2E" />
      <rect x="76" y="76" width="36" height="12" fill="#426B55" />
      <rect x="124" y="76" width="24" height="12" fill="#3A2A2E" />
      <rect x="160" y="76" width="28" height="12" fill="#3A2A2E" />
      <rect x="16" y="100" width="24" height="24" fill="#3A2A2E" />
      <rect x="76" y="100" width="24" height="24" fill="#3A2A2E" />
      <rect x="112" y="100" width="24" height="12" fill="#3A2A2E" />
      <rect x="148" y="100" width="12" height="24" fill="#3A2A2E" />
      <rect x="172" y="100" width="16" height="16" fill="#3A2A2E" />
      <rect x="76" y="136" width="12" height="24" fill="#3A2A2E" />
      <rect x="100" y="136" width="36" height="12" fill="#3A2A2E" />
      <rect x="148" y="136" width="24" height="24" fill="#3A2A2E" />
      <rect x="88" y="164" width="24" height="24" fill="#3A2A2E" />
      <rect x="124" y="164" width="12" height="24" fill="#3A2A2E" />
      <rect x="160" y="172" width="28" height="16" fill="#3A2A2E" />
    </svg>
  );
}
