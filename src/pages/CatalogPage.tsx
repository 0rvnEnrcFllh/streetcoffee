import { useEffect, useMemo, useState } from 'react';
import { CoffeeCupDoodle } from '../components/DoodleIcons';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { filterProducts } from '../shared/validation';
import type { CategoryName, TagName } from '../shared/types';

const CATEGORIES: Array<CategoryName | 'Semua'> = [
  'Semua',
  'Kopi',
  'Non-Kopi',
  'Makanan Berat',
  'Camilan',
];

const TAGS: TagName[] = ['Best Seller', 'Pedas', 'Vegan'];

const BUDGETS: Array<{ value: number; label: string }> = [
  { value: 20000, label: '≤ Rp20k' },
  { value: 35000, label: '≤ Rp35k' },
  { value: 50000, label: '≤ Rp50k' },
];

export function CatalogPage() {
  const { products, settings, search } = useStore();

  const initialParams = useMemo(() => {
    const sp = new URLSearchParams(search);
    const catParam = sp.get('cat') as CategoryName | 'Semua' | null;
    const category = catParam && CATEGORIES.includes(catParam) ? catParam : 'Semua';
    const tagsParam = sp.get('tags') || '';
    const tags = tagsParam
      .split(',')
      .map((s) => s.trim())
      .filter((t): t is TagName => TAGS.includes(t as TagName));
    const budgetRaw = sp.get('budget');
    const budget = budgetRaw && Number.isFinite(Number(budgetRaw)) ? Number(budgetRaw) : null;
    const q = sp.get('q') || '';
    return { category, tags, budget, q };
  }, [search]);

  const [category, setCategory] = useState<CategoryName | 'Semua'>(initialParams.category);
  const [tags, setTags] = useState<TagName[]>(initialParams.tags);
  const [budget, setBudget] = useState<number | null>(initialParams.budget);
  const [searchInput, setSearchInput] = useState<string>(initialParams.q);
  const [debouncedQuery, setDebouncedQuery] = useState<string>(initialParams.q);

  // Sync if URL query changed externally (e.g. clicking category shortcut from home)
  useEffect(() => {
    setCategory(initialParams.category);
    setTags(initialParams.tags);
    setBudget(initialParams.budget);
    setSearchInput(initialParams.q);
    setDebouncedQuery(initialParams.q);
  }, [initialParams]);

  // 250ms debounce for search (PRD CT-07)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Persist filters into URL without triggering scroll jump
  useEffect(() => {
    const sp = new URLSearchParams();
    if (category !== 'Semua') sp.set('cat', category);
    if (tags.length > 0) sp.set('tags', tags.join(','));
    if (budget !== null) sp.set('budget', String(budget));
    if (debouncedQuery.trim()) sp.set('q', debouncedQuery.trim());
    const qs = sp.toString();
    const target = qs ? `/menu?${qs}` : '/menu';
    if (window.location.pathname === '/menu' && window.location.pathname + window.location.search !== target) {
      window.history.replaceState({}, '', target);
    }
  }, [category, tags, budget, debouncedQuery]);

  const filteredProducts = useMemo(
    () =>
      filterProducts(products, {
        category,
        tags,
        budget,
        query: debouncedQuery,
      }),
    [products, category, tags, budget, debouncedQuery],
  );

  const toggleTag = (tag: TagName) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const resetFilters = () => {
    setCategory('Semua');
    setTags([]);
    setBudget(null);
    setSearchInput('');
    setDebouncedQuery('');
  };

  const hasActiveFilters =
    category !== 'Semua' || tags.length > 0 || budget !== null || debouncedQuery.trim().length > 0;

  return (
    <div className="flex flex-col gap-6 md:gap-8 pt-6 md:pt-8">
      {/* Page Header + Search */}
      <section className="w-full max-w-[1200px] mx-auto px-4 md:px-6 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-oat text-on-oat">
              <span
                role="status"
                aria-label={settings.isOpen ? 'Outlet sedang buka' : 'Outlet sedang tutup'}
                className={`inline-block w-2 h-2 rounded-full ${
                  settings.isOpen ? 'bg-forest' : 'bg-danger'
                }`}
              />
              <span className="font-label text-[12px] uppercase text-plum">
                {settings.isOpen ? 'Buka' : 'Tutup'} · 08:00–22:00 WIB
              </span>
            </div>
            <span className="font-label text-[12px] uppercase text-muted">
              Pickup &amp; Dine-in
            </span>
          </div>

          <div className="flex items-center gap-3">
            <h1 className="font-headline text-[36px] leading-[40px] md:text-[64px] md:leading-[68px] uppercase text-plum">
              SEMUA MENU
            </h1>
            <CoffeeCupDoodle className="w-8 h-8" />
          </div>
        </div>

        <div className="relative w-full md:w-[360px] flex items-center">
          <span
            className="material-symbols-outlined text-[20px] text-muted absolute left-4 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="menu-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Lagi pengen apa?"
            aria-label="Cari menu"
            className="w-full min-h-[48px] pl-11 pr-4 py-2 rounded-full bg-oat text-plum placeholder:text-muted font-body text-[16px] border border-plum/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest focus:border-forest"
          />
        </div>
      </section>

      {/* Filter Bar */}
      <section aria-label="Filter menu" className="w-full bg-oat py-4">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group" aria-label="Kategori menu">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(cat)}
                    className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full font-label text-[14px] whitespace-nowrap shrink-0 transition-colors duration-150 ${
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

            <div className="flex items-center gap-4">
              <span data-testid="catalog-result-count" className="font-label text-[12px] uppercase text-muted tabular-nums">
                {filteredProducts.length} Menu tersedia
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center min-h-[44px] px-2 font-label text-[12px] uppercase text-forest underline underline-offset-4"
                >
                  Reset filter
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-plum/10">
            <span className="font-label text-[12px] uppercase text-muted mr-1">Filter:</span>
            {TAGS.map((tag) => {
              const active = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTag(tag)}
                  className={`inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-full font-label text-[12px] uppercase whitespace-nowrap shrink-0 transition-colors duration-150 ${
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

            {BUDGETS.map((b) => {
              const active = budget === b.value;
              return (
                <button
                  key={b.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setBudget((prev) => (prev === b.value ? null : b.value))}
                  className={`inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-full font-label text-[12px] whitespace-nowrap shrink-0 transition-colors duration-150 ${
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
                  <span>{b.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Product Grid */}
      <section aria-label="Daftar menu" className="w-full max-w-[1200px] mx-auto px-4 md:px-6 flex flex-col gap-6">
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 items-stretch">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-[24px] bg-oat p-10 text-center flex flex-col items-center gap-4">
            <p className="font-body text-[16px] text-plum">
              Belum ketemu nih. Coba kata lain atau reset filter.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2 rounded-[10px] bg-forest text-on-forest font-label text-[12px] uppercase tracking-wider"
            >
              Reset filter
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
