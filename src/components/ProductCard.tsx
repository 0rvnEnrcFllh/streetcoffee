import React from 'react';
import { useApp } from '../context/AppContext';
import { formatRupiah, getCheapestAvailablePrice } from '../shared/pricing';
import type { Product } from '../shared/types';
import { ResilientImage } from './Doodles';

export function ProductCard({ product }: { product: Product }) {
  const { navigate, addOneTap, settings } = useApp();
  const soldOut = product.isSoldOut || product.stock <= 0;
  const displayPrice = getCheapestAvailablePrice(product);
  const primaryTag = product.tags[0];

  const openDetail = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(`/menu/${product.slug}`);
  };

  return (
    <article className="bg-oat text-on-oat rounded-md p-md flex flex-col justify-between gap-md h-full transition-transform duration-150 hover:-translate-y-0.5">
      <div className="flex flex-col gap-md">
        <a
          href={`/menu/${product.slug}`}
          onClick={openDetail}
          className="relative aspect-[4/5] w-full rounded-md overflow-hidden bg-cream block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
        >
          <ResilientImage
            src={product.image}
            alt={product.name}
            loading="lazy"
            className={`w-full h-full object-cover ${soldOut ? 'opacity-45 grayscale' : ''}`}
          />
          {soldOut ? (
            <div className="absolute top-0 left-0 bg-oat pr-sm pb-xs rounded-br-md">
              <span
                role="status"
                className="inline-flex items-center justify-center px-sm py-xs rounded-full bg-danger text-on-danger font-label text-label-sm uppercase"
              >
                Habis
              </span>
            </div>
          ) : primaryTag ? (
            <div className="absolute top-0 left-0 bg-oat pr-sm pb-xs rounded-br-md">
              <span
                className={`inline-block px-sm py-xs rounded-full font-label text-label-sm uppercase ${
                  primaryTag === 'Best Seller'
                    ? 'bg-forest text-on-forest'
                    : 'bg-plum text-on-plum'
                }`}
              >
                {primaryTag}
              </span>
            </div>
          ) : null}
        </a>

        <div className="px-xs flex flex-col gap-xs">
          <span className="font-label text-label-sm uppercase text-muted">{product.category}</span>
          <h3 className="font-body text-body-md font-bold leading-snug line-clamp-2">
            <a
              href={`/menu/${product.slug}`}
              onClick={openDetail}
              className={`hover:underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
                soldOut ? 'text-muted' : 'text-plum'
              }`}
            >
              {product.name}
            </a>
          </h3>
        </div>
      </div>

      <footer className="px-xs pt-xs flex items-center justify-between gap-xs">
        <span
          className={`font-label text-label-md font-bold tabular-nums ${
            soldOut ? 'text-muted' : 'text-plum'
          }`}
        >
          {formatRupiah(displayPrice)}
        </span>

        {soldOut ? (
          <button
            type="button"
            disabled
            aria-label={`${product.name} habis`}
            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-cream text-muted cursor-not-allowed shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              block
            </span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!settings.isOpen}
            onClick={() => addOneTap(product)}
            aria-label={`Tambah ${product.name} ke keranjang`}
            className={`inline-flex items-center justify-center w-[44px] h-[44px] rounded-full shrink-0 transition-transform duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
              settings.isOpen
                ? 'bg-forest text-on-forest hover:opacity-90 active:scale-95'
                : 'bg-cream text-muted cursor-not-allowed'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              add
            </span>
          </button>
        )}
      </footer>
    </article>
  );
}
