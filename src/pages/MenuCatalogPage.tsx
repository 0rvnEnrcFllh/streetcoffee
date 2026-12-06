import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Flip } from '../lib/flip';
import { CoffeeCupDoodle } from '../components/Doodles';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import { prefersReducedMotion } from '../lib/smoothScroll';
import { filterProducts } from '../shared/pricing';

const CATEGORIES = ['Semua', 'Kopi', 'Non-Kopi', 'Makanan Berat', 'Camilan'] as const;
const TAGS = ['Best Seller', 'Pedas', 'Vegan'] as const;
const BUDGETS = [20000, 35000, 50000] as const;

export function MenuCatalogPage() {
  const { products, settings, search, navigate } = useApp();

  const initialParams = useMemo(() => new URLSearchParams(search), [search]);
  const [category, setCategory] = useState<string>(
    () => initialParams.get('category') || 'Semua'
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(() => {
    const raw = initialParams.get('tags') || '';
    return raw ? raw.split(',').filter(Boolean) : [];
  });
  const [budget, setBudget] = useState<number | null>(() => {
    const raw = Number(initialParams.get('budget'));
    return raw > 0 ? raw : null;
  });
  const [queryInput, setQueryInput] = useState<string>(() => initialParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState<string>(
    () => initialParams.get('q') || ''
  );

  const gridRef = useRef<HTMLDivElement>(null);
  const flipState = useRef<ReturnType<typeof Flip.getState> | null>(null);

  const captureFlip = () => {
    if (prefersReducedMotion() || !gridRef.current) return;
    flipState.current = Flip.getState(
      gridRef.current.querySelectorAll('[data-flip-id]')
    );
  };

  // Sync state when URL changes externally (e.g., category shortcut)
  useEffect(() => {
    const params = new URLSearchParams(search);
    setCategory(params.get('category') || 'Semua');
    const tagsRaw = params.get('tags') || '';
    setSelectedTags(tagsRaw ? tagsRaw.split(',').filter(Boolean) : []);
    const bRaw = Number(params.get('budget'));
    setBudget(bRaw > 0 ? bRaw : null);
    const qRaw = params.get('q') || '';
    setQueryInput(qRaw);
    setDebouncedQuery(qRaw);
  }, [search]);

  // Debounce search ±250ms (CT-07)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryInput);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  // Keep filters synced in URL
  const syncUrl = (next: {
    category: string;
    tags: string[];
    budget: number | null;
    q: string;
  }) => {
    const params = new URLSearchParams();
    if (next.category && next.category !== 'Semua') params.set('category', next.category);
    if (next.tags.length > 0) params.set('tags', next.tags.join(','));
    if (next.budget) params.set('budget', String(next.budget));
    if (next.q.trim()) params.set('q', next.q.trim());
    const qs = params.toString();
    navigate(qs ? `/menu?${qs}` : '/menu', { replace: true, scroll: false });
  };

  useEffect(() => {
    syncUrl({ category, tags: selectedTags, budget, q: debouncedQuery });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery]);

  const filtered = useMemo(
    () =>
      filterProducts(products, {
        category,
        tags: selectedTags,
        budget,
        query: debouncedQuery,
      }),
    [products, category, selectedTags, budget, debouncedQuery]
  );

  useLayoutEffect(() => {
    const state = flipState.current;
    flipState.current = null;
    if (!state || !gridRef.current) return;
    Flip.from(state, { duration: 0.3, ease: 'power2.out' } as Flip.FromToVars);
  }, [filtered]);

  const handleCategory = (cat: string) => {
    captureFlip();
    setCategory(cat);
    syncUrl({ category: cat, tags: selectedTags, budget, q: debouncedQuery });
  };

  const handleToggleTag = (tag: string) => {
    captureFlip();
    const next = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag];
    setSelectedTags(next);
    syncUrl({ category, tags: next, budget, q: debouncedQuery });
  };

  const handleToggleBudget = (limit: number) => {
    captureFlip();
    const next = budget === limit ? null : limit;
    setBudget(next);
    syncUrl({ category, tags: selectedTags, budget: next, q: debouncedQuery });
  };

  const resetAll = () => {
    captureFlip();
    setCategory('Semua');
    setSelectedTags([]);
    setBudget(null);
    setQueryInput('');
    setDebouncedQuery('');
    navigate('/menu', { replace: true, scroll: false });
  };

  const hasActiveFilters =
    category !== 'Semua' ||
    selectedTags.length > 0 ||
    budget !== null ||
    debouncedQuery.trim() !== '';

  return (
    <div className="flex flex-col gap-2xl pt-xl md:pt-2xl pb-section">
      {!settings.isOpen && (
        <div className="max-w-[1200px] w-full mx-auto px-lg md:px-xl">
          <div className="rounded-md bg-danger text-on-danger p-md flex flex-wrap items-center justify-between gap-sm">
            <p className="font-body text-body-md">{settings.closedMessage}</p>
            <span className="font-label text-label-sm uppercase">{settings.openHours}</span>
          </div>
        </div>
      )}

      {/* PAGE HEADER + SEARCH */}
      <section className="w-full max-w-[1200px] mx-auto px-lg md:px-xl flex flex-col md:flex-row md:items-end justify-between gap-lg md:gap-2xl">
        <div className="flex flex-col gap-md">
          <div className="flex flex-wrap items-center gap-md">
            <div className="inline-flex items-center gap-sm px-md py-xs rounded-full bg-oat text-on-oat">
              <span
                role="status"
                aria-label={settings.isOpen ? 'Outlet sedang buka' : 'Outlet sedang tutup'}
                className={`inline-block w-[8px] h-[8px] rounded-full ${
                  settings.isOpen ? 'bg-forest' : 'bg-danger'
                }`}
              />
              <span className="font-label text-label-sm uppercase text-plum">
                {settings.isOpen ? 'Buka · 08:00–22:00 WIB' : 'Tutup Sementara'}
              </span>
            </div>
            <span className="font-label text-label-sm uppercase text-muted">
              Pickup &amp; Dine-in
            </span>
          </div>

          <div className="flex items-center gap-md">
            <h1 className="font-headline text-display-lg uppercase text-plum">SEMUA MENU</h1>
            <CoffeeCupDoodle width={32} height={32} stroke="#3A2A2E" />
          </div>
        </div>

        <div className="relative w-full md:w-[360px] flex items-center">
          <span
            className="material-symbols-outlined text-[20px] text-muted absolute left-lg pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="menu-search"
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Lagi pengen apa?"
            aria-label="Cari menu"
            className="w-full min-h-[48px] pl-12 pr-xl py-sm rounded-full bg-oat text-plum placeholder:text-muted font-body text-body-md border border-plum/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest focus:border-forest"
          />
        </div>
      </section>

      {/* FILTER BAR */}
      <section aria-label="Filter menu" className="w-full bg-oat py-lg">
        <div className="max-w-[1200px] mx-auto px-lg md:px-xl flex flex-col gap-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md">
            <div
              className="flex items-center gap-sm overflow-x-auto pb-xs lg:pb-0"
              role="group"
              aria-label="Kategori menu"
            >
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleCategory(cat)}
                    className={`inline-flex items-center gap-xs min-h-[44px] px-lg py-sm rounded-full font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
                      active
                        ? 'bg-forest text-on-forest'
                        : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                    }`}
                  >
                    {active && (
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        check
                      </span>
                    )}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-md shrink-0">
              <span
                role="status"
                aria-live="polite"
                className="font-label text-label-sm uppercase text-muted tabular-nums"
              >
                {filtered.length} Menu tersedia
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center min-h-[44px] px-sm font-label text-label-sm uppercase text-forest underline underline-offset-4"
                >
                  Reset filter
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-sm pt-sm border-t border-plum/10">
            <span className="font-label text-label-sm uppercase text-muted mr-xs">Filter:</span>
            {TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleTag(tag)}
                  className={`inline-flex items-center gap-xs min-h-[44px] px-md py-xs rounded-full font-label text-label-sm uppercase whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    active
                      ? 'bg-forest text-on-forest'
                      : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                  }`}
                >
                  {active && (
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      check
                    </span>
                  )}
                  <span>{tag}</span>
                </button>
              );
            })}
            {BUDGETS.map((limit) => {
              const active = budget === limit;
              return (
                <button
                  key={limit}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleBudget(limit)}
                  className={`inline-flex items-center gap-xs min-h-[44px] px-md py-xs rounded-full font-label text-label-sm whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    active
                      ? 'bg-forest text-on-forest'
                      : 'bg-cream text-on-cream border border-plum/15 hover:bg-latte/40'
                  }`}
                >
                  {active && (
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      check
                    </span>
                  )}
                  <span>≤ Rp{limit / 1000}k</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* PRODUCT GRID */}
      <section aria-label="Daftar menu" className="w-full max-w-[1200px] mx-auto px-lg md:px-xl flex flex-col gap-xl">
        {filtered.length > 0 ? (
          <div
            ref={gridRef}
            className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-md md:gap-lg items-stretch"
          >
            {filtered.map((product) => (
              <div key={product.id} data-flip-id={product.id} className="h-full">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-oat p-2xl text-center flex flex-col items-center gap-md">
            <CoffeeCupDoodle width={40} height={40} stroke="#3A2A2E" />
            <p className="font-body text-body-md text-plum">
              Belum ketemu nih. Coba kata lain atau reset filter.
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center justify-center min-h-[44px] px-xl py-sm rounded bg-forest text-on-forest font-label text-label-sm uppercase"
            >
              Reset filter
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
