import { useStore } from '../context/StoreContext';
import { formatRupiah } from '../shared/pricing';
import { getCheapestProductPrice, isProductSoldOut } from '../shared/validation';
import type { Product } from '../shared/types';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { navigate, addToCart, showToast } = useStore();
  const soldOut = isProductSoldOut(product);
  const displayPrice = getCheapestProductPrice(product);
  const primaryTag = product.tags[0];

  const handleQuickAdd = () => {
    if (soldOut) return;
    const result = addToCart(product);
    if (!result.ok) {
      navigate(`/menu/${product.slug}`);
      return;
    }
    showToast({
      message: 'Masuk keranjang! Mau tambah camilan?',
      actionLabel: 'Ubah',
      onAction: () => navigate(`/menu/${product.slug}`),
    });
  };

  return (
    <article
      data-testid={`product-card-${product.slug}`}
      className="bg-oat text-on-oat rounded-[16px] p-3 flex flex-col justify-between gap-3 h-full transition-transform duration-150 hover:-translate-y-0.5"
    >
      <div className="flex flex-col gap-3">
        <a
          href={`/menu/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/menu/${product.slug}`);
          }}
          className="relative aspect-[4/5] w-full rounded-[12px] overflow-hidden bg-cream block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
        >
          <SafeImage
            src={product.image}
            alt={product.name}
            className={`w-full h-full object-cover ${soldOut ? 'opacity-45 grayscale' : ''}`}
          />
          {soldOut ? (
            <div className="absolute top-0 left-0 bg-oat pr-2 pb-1 rounded-br-[12px]">
              <span
                role="status"
                className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-danger text-on-danger font-label text-[12px] uppercase"
              >
                Habis
              </span>
            </div>
          ) : primaryTag ? (
            <div className="absolute top-0 left-0 bg-oat pr-2 pb-1 rounded-br-[12px]">
              <span
                className={`inline-block px-2.5 py-1 rounded-full font-label text-[12px] uppercase ${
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

        <div className="px-1 flex flex-col gap-1">
          <span className="font-label text-[12px] uppercase text-muted">{product.category}</span>
          <a
            href={`/menu/${product.slug}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/menu/${product.slug}`);
            }}
            className={`font-body text-[16px] font-bold leading-snug line-clamp-2 hover:underline ${
              soldOut ? 'text-muted' : 'text-plum'
            }`}
          >
            {product.name}
          </a>
        </div>
      </div>

      <footer className="px-1 pt-1 flex items-center justify-between gap-2">
        <span
          className={`font-label text-[14px] font-bold tabular-nums ${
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
            onClick={handleQuickAdd}
            aria-label={`Tambah ${product.name} ke keranjang`}
            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-full bg-forest text-on-forest transition-transform duration-150 hover:opacity-90 active:scale-95 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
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
