import { useState } from 'react';
import { CoffeeCupDoodle } from './DoodleIcons';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function SafeImage({ src, alt, className = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-oat text-plum/60 p-4 text-center ${className}`}
      >
        <CoffeeCupDoodle className="w-10 h-10 mb-2" stroke="#6B5A5E" />
        <span className="font-label text-[12px] uppercase text-muted line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
