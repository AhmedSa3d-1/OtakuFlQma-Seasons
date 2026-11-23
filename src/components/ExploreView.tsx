import { RefreshCw, Search } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useMemo, useState } from 'react';
import type { AnimeCategory, AnimeItem, WeekdayKey } from '../types/anime';
import { extractUniqueGenres, filterAndSortAnime, type AnimeSortBy } from '../utils/animeFilter';
import { translateGenre, WEEKDAY_LABELS_AR, type SeasonOption } from '../utils/season';
import { AnimeCard } from './AnimeCard';
import { AnimeDetailModal } from './AnimeDetailModal';

interface ExploreViewProps {
  seasons: SeasonOption[];
  selectedSeasonKey: string;
  onSelectSeason: (seasonKey: string) => void;
  items: AnimeItem[];
  loading: boolean;
  error: string | null;
  fetchedAt: string | null;
  isRefreshing: boolean;
  onRefreshSeason: () => void;
  wishlistIds: number[];
  onToggleWishlist: (animeId: number) => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | AnimeCategory; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'new', label: 'أنميات جديدة' },
  { id: 'new_season', label: 'مواسم جديدة' },
  { id: 'sequel', label: 'تكملات' },
  { id: 'movie', label: 'أفلام' },
];

export function ExploreView({
  seasons,
  selectedSeasonKey,
  onSelectSeason,
  items,
  loading,
  error,
  fetchedAt,
  isRefreshing,
  onRefreshSeason,
  wishlistIds,
  onToggleWishlist,
}: ExploreViewProps) {
  const [category, setCategory] = useState<'all' | AnimeCategory>('all');
  const [genre, setGenre] = useState<string>('all');
  const [weekday, setWeekday] = useState<'all' | WeekdayKey>('all');
  const [sortBy, setSortBy] = useState<AnimeSortBy>('popularity');
  const [search, setSearch] = useState('');
  const [inspectedAnime, setInspectedAnime] = useState<AnimeItem | null>(null);

  const availableGenres = useMemo(() => extractUniqueGenres(items), [items]);
  const filteredItems = useMemo(
    () =>
      filterAndSortAnime(items, {
        category,
        genre,
        weekday,
        search,
        sortBy,
        includeHidden: false,
      }),
    [items, category, genre, weekday, search, sortBy]
  );

  const resetFilters = () => {
    setCategory('all');
    setGenre('all');
    setWeekday('all');
    setSortBy('popularity');
    setSearch('');
  };

  const formattedUpdated = fetchedAt
    ? new Date(fetchedAt).toLocaleString('ar-EG', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—';

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-7">
      {/* Header & Season Selector */}
      <div className="flex flex-col gap-4 border-b border-[#101318]/10 dark:border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3 text-xs font-semibold text-[#9A721E] dark:text-[#D4AF65]">
            <span aria-hidden="true" className="h-[1px] w-6 bg-[#9A721E]/75 dark:bg-[#D4AF65]/80" />
            <span>دليل الموسم التفاعلي</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#101318] dark:text-[#F5F5F5] sm:text-3xl">
            استكشف أنميات الموسم
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-[#BEBBB5]">
            بيانات مباشرة من AniList · آخر تحديث:{' '}
            <span className="font-mono-nums text-[#101318] dark:text-[#F5F5F5]">
              {formattedUpdated}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="explore-season-select" className="sr-only">
            اختر الموسم
          </label>
          <select
            id="explore-season-select"
            value={selectedSeasonKey}
            onChange={(e) => onSelectSeason(e.target.value)}
            className="rounded-lg border border-[#101318]/15 bg-white px-3.5 py-2.5 text-sm font-medium text-[#101318] dark:border-white/15 dark:bg-[#181B22] dark:text-[#F5F5F5] min-h-[44px] transition-colors focus:border-[#9A721E] dark:focus:border-[#D4AF65] focus:outline-none"
          >
            {seasons.map((s) => (
              <option key={s.key} value={s.key}>
                {s.fullLabel}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onRefreshSeason}
            disabled={isRefreshing || loading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#101318]/15 bg-white px-4 py-2.5 text-sm font-medium text-[#101318] transition-colors hover:border-[#9A721E]/70 hover:text-[#9A721E] dark:border-white/15 dark:bg-[#181B22] dark:text-[#F5F5F5] dark:hover:border-[#D4AF65]/60 dark:hover:text-[#D4AF65] disabled:opacity-50 min-h-[44px] whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'جاري التحديث...' : 'تحديث بيانات الموسم'}</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.09] dark:bg-[#181B22]/90 surface-elevated p-4 sm:p-5 space-y-4 transition-colors duration-200">
        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="تصنيف الأعمال">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.id)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-150 min-h-[40px] whitespace-nowrap ${
                  active
                    ? 'bg-[#E60066] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                    : 'bg-[#EFF1F5] text-[#4B5563] border border-[#101318]/10 hover:border-[#101318]/25 hover:text-[#101318] dark:bg-[#101318]/80 dark:text-[#BEBBB5] dark:border-white/[0.06] dark:hover:border-white/20 dark:hover:text-[#F5F5F5]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search + Dropdowns */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B5563] dark:text-[#BEBBB5]" />
            <label htmlFor="anime-search" className="sr-only">
              ابحث بالاسم العربي أو الإنجليزي
            </label>
            <input
              id="anime-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم العربي أو الإنجليزي أو الاستوديو..."
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] py-2.5 pr-10 pl-4 text-sm text-[#101318] placeholder-[#6B7280] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] dark:placeholder-[#BEBBB5]/65 min-h-[44px] transition-colors focus:border-[#9A721E] dark:focus:border-[#D4AF65]/70 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="genre-filter" className="sr-only">
              تصفية حسب التصنيف
            </label>
            <select
              id="genre-filter"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px] focus:border-[#9A721E] dark:focus:border-[#D4AF65]/70 focus:outline-none"
            >
              <option value="all">كل التصنيفات</option>
              {availableGenres.map((g) => (
                <option key={g} value={g}>
                  {translateGenre(g)} ({g})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="weekday-filter" className="sr-only">
              تصفية حسب يوم العرض
            </label>
            <select
              id="weekday-filter"
              value={weekday}
              onChange={(e) => setWeekday(e.target.value as 'all' | WeekdayKey)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px] focus:border-[#9A721E] dark:focus:border-[#D4AF65]/70 focus:outline-none"
            >
              <option value="all">كل أيام العرض</option>
              {(Object.keys(WEEKDAY_LABELS_AR) as WeekdayKey[]).map((dayKey) => (
                <option key={dayKey} value={dayKey}>
                  {WEEKDAY_LABELS_AR[dayKey]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="sort-filter" className="sr-only">
              ترتيب العرض
            </label>
            <select
              id="sort-filter"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as AnimeSortBy)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px] focus:border-[#9A721E] dark:focus:border-[#D4AF65]/70 focus:outline-none"
            >
              <option value="popularity">الأشهر أولًا</option>
              <option value="releaseDate">تاريخ العرض</option>
              <option value="title">الترتيب الأبجدي</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#4B5563] dark:text-[#BEBBB5]">
          <span className="tabular-nums">
            يعرض <strong className="text-[#101318] dark:text-[#F5F5F5]">{filteredItems.length}</strong>{' '}
            من أصل{' '}
            <strong className="text-[#101318] dark:text-[#F5F5F5]">{items.length}</strong> عمل ·
            اضغط على أي بوستر لعرض التفاصيل الكاملة
          </span>
          {(category !== 'all' ||
            genre !== 'all' ||
            weekday !== 'all' ||
            sortBy !== 'popularity' ||
            search.trim() !== '') && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-semibold text-[#9A721E] dark:text-[#D4AF65] hover:underline"
            >
              إعادة ضبط التصفية
            </button>
          )}
        </div>
      </div>

      {/* States: Loading / Error / Empty / Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[5/8] sm:aspect-[2/3] w-full animate-pulse rounded-xl border border-[#101318]/10 bg-[#EFF1F5] dark:border-white/10 dark:bg-[#181B22]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-[#E60066]/40 bg-white dark:bg-[#181B22] p-8 text-center space-y-4">
          <p className="text-base font-semibold text-[#101318] dark:text-[#F5F5F5]">{error}</p>
          <button
            type="button"
            onClick={onRefreshSeason}
            className="rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#FF1A75]"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-[#101318]/10 bg-white dark:border-white/10 dark:bg-[#181B22] p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#101318] dark:text-[#F5F5F5]">
            لم يتم العثور على أنميات تطابق اختيارات البحث الحالية.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#9A721E]/60 px-4 py-2 text-sm font-semibold text-[#9A721E] hover:bg-[#9A721E]/10 dark:border-[#D4AF65]/60 dark:text-[#D4AF65] dark:hover:bg-[#D4AF65]/10"
          >
            عرض جميع أنميات الموسم
          </button>
        </div>
      ) : (
        <div
          data-testid="anime-poster-grid"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5"
        >
          {filteredItems.map((item) => (
            <AnimeCard
              key={item.id}
              anime={item}
              selected={wishlistIds.includes(item.id)}
              onToggle={onToggleWishlist}
              onInspect={setInspectedAnime}
            />
          ))}
        </div>
      )}

      <AnimatePresence>
        {inspectedAnime && (
          <AnimeDetailModal
            anime={inspectedAnime}
            selected={wishlistIds.includes(inspectedAnime.id)}
            onToggle={onToggleWishlist}
            onClose={() => setInspectedAnime(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
