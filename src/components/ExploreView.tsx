import { RefreshCw, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { AnimeCategory, AnimeItem, CommunityStats, WeekdayKey } from '../types/anime';
import {
  extractUniqueFormats,
  extractUniqueGenres,
  extractUniqueStudios,
  filterAndSortAnime,
  type AnimeSortBy,
  type ReleaseStatusFilter,
} from '../utils/animeFilter';
import {
  FORMAT_LABELS_AR,
  translateGenre,
  WEEKDAY_LABELS_AR,
  type SeasonOption,
} from '../utils/season';
import { AnimeCard } from './AnimeCard';
import { SeasonNavigator } from './SeasonNavigator';

const AnimeDetailModal = lazy(() =>
  import('./AnimeDetailModal').then((m) => ({ default: m.AnimeDetailModal }))
);

interface ExploreViewProps {
  seasons: SeasonOption[];
  selectedSeasonKey: string;
  activeSeasonKey?: string;
  nextSeasonKey?: string;
  onSelectSeason: (seasonKey: string) => void;
  items: AnimeItem[];
  loading: boolean;
  error: string | null;
  fetchedAt: string | null;
  onItemEnriched?: (enriched: AnimeItem) => void;
  wishlistIds: number[];
  onToggleWishlist: (animeId: number) => void;
  communityStats?: CommunityStats;
  focusSearchTrigger?: number;
  onRefreshSeason?: () => void;
  inspectedAnime?: AnimeItem | null;
  onInspectAnime?: (anime: AnimeItem | null) => void;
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
  activeSeasonKey,
  nextSeasonKey,
  onSelectSeason,
  items,
  loading,
  error,
  fetchedAt,
  onItemEnriched,
  wishlistIds,
  onToggleWishlist,
  communityStats,
  focusSearchTrigger,
  onRefreshSeason,
  inspectedAnime: controlledInspectedAnime,
  onInspectAnime,
}: ExploreViewProps) {
  const [category, setCategory] = useState<'all' | AnimeCategory>('all');
  const [genre, setGenre] = useState<string>('all');
  const [studio, setStudio] = useState<string>('all');
  const [format, setFormat] = useState<string>('all');
  const [releaseStatus, setReleaseStatus] = useState<ReleaseStatusFilter>('all');
  const [weekday, setWeekday] = useState<'all' | WeekdayKey>('all');
  const [sortBy, setSortBy] = useState<AnimeSortBy>('popularity');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [showAdvancedMobile, setShowAdvancedMobile] = useState(false);
  const [localInspectedAnime, setLocalInspectedAnime] = useState<AnimeItem | null>(null);

  const isControlledInspect = typeof onInspectAnime === 'function';
  const inspectedAnime = isControlledInspect
    ? controlledInspectedAnime ?? null
    : localInspectedAnime;
  const setInspectedAnime = (next: AnimeItem | null) => {
    if (onInspectAnime) {
      onInspectAnime(next);
    } else {
      setLocalInspectedAnime(next);
    }
  };

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusSearchTrigger && focusSearchTrigger > 0) {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [focusSearchTrigger]);

  const availableGenres = useMemo(() => extractUniqueGenres(items), [items]);
  const availableStudios = useMemo(() => extractUniqueStudios(items), [items]);
  const availableFormats = useMemo(() => extractUniqueFormats(items), [items]);

  const communityRankMap = useMemo(() => {
    const visibleIds = new Set(items.filter((i) => !i.hidden).map((i) => i.id));
    const map = new Map<number, CommunityStats['allRankings'][number]>();
    if (communityStats?.allRankings) {
      for (const entry of communityStats.allRankings) {
        if (visibleIds.has(entry.animeId)) {
          map.set(entry.animeId, entry);
        }
      }
    }
    return map;
  }, [communityStats, items]);

  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const filteredItems = useMemo(
    () =>
      filterAndSortAnime(items, {
        category,
        genre,
        weekday,
        studio,
        format,
        releaseStatus,
        search: deferredSearch,
        sortBy,
        includeHidden: false,
      }),
    [items, category, genre, weekday, studio, format, releaseStatus, deferredSearch, sortBy]
  );

  const relatedForInspected = useMemo(() => {
    if (!inspectedAnime) return [];
    const studioSet = new Set(inspectedAnime.studios);
    const genreSet = new Set(inspectedAnime.genres);
    return items
      .filter((candidate) => !candidate.hidden && candidate.id !== inspectedAnime.id)
      .map((candidate) => {
        const sharedStudio = candidate.studios.some((s) => studioSet.has(s)) ? 3 : 0;
        const sharedGenres = candidate.genres.filter((g) => genreSet.has(g)).length;
        return { item: candidate, score: sharedStudio + sharedGenres };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || b.item.popularity - a.item.popularity)
      .slice(0, 3)
      .map((entry) => entry.item);
  }, [inspectedAnime, items]);

  const hasActiveFilters =
    category !== 'all' ||
    genre !== 'all' ||
    studio !== 'all' ||
    format !== 'all' ||
    releaseStatus !== 'all' ||
    weekday !== 'all' ||
    sortBy !== 'popularity' ||
    search.trim() !== '';

  const resetFilters = () => {
    setCategory('all');
    setGenre('all');
    setStudio('all');
    setFormat('all');
    setReleaseStatus('all');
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

  const malLinkedCount = useMemo(
    () => items.filter((i) => Boolean(i.malId || i.crossSource?.malId)).length,
    [items]
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#101318]/10 dark:border-white/[0.08] pb-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3 text-xs font-semibold text-[#9A721E] dark:text-[#D4AF65]">
            <span aria-hidden="true" className="h-[1px] w-6 bg-[#9A721E]/75 dark:bg-[#D4AF65]/80" />
            <span>دليل المواسم التفاعلي</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#101318] dark:text-[#F5F5F5] sm:text-3xl">
            استكشف أنميات الموسم
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-[#A5A7AE]">
            دليل الموسم الرسمي المعتمد · عدد الأعمال:{' '}
            <span className="font-mono-nums font-semibold text-[#101318] dark:text-[#F5F5F5]">
              {items.filter((i) => !i.hidden).length}
            </span>
            {malLinkedCount > 0 ? (
              <>
                {' '}· ربط مؤكد:{' '}
                <span className="font-mono-nums font-semibold text-[#9A721E] dark:text-[#D4AF65]">
                  {malLinkedCount}/{items.length}
                </span>
              </>
            ) : null}{' '}
            · آخر تحديث:{' '}
            <span className="font-mono-nums text-[#101318] dark:text-[#F5F5F5]">
              {formattedUpdated}
            </span>
          </p>
        </div>
      </div>

      {/* Central Seasonal Navigation System */}
      <SeasonNavigator
        seasons={seasons}
        selectedSeasonKey={selectedSeasonKey}
        activeSeasonKey={activeSeasonKey}
        nextSeasonKey={nextSeasonKey}
        animeCount={items.filter((i) => !i.hidden).length}
        onSelectSeason={onSelectSeason}
      />

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] surface-elevated p-4 sm:p-5 space-y-4 transition-colors duration-200">
        {/* Search + Category Tabs Row */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
                  className={`rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all duration-150 min-h-[44px] sm:min-h-[40px] whitespace-nowrap ${
                    active
                      ? 'bg-[#E60066] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                      : 'bg-[#EFF1F5] text-[#4B5563] border border-[#101318]/10 hover:border-[#101318]/25 hover:text-[#101318] dark:bg-[#222630] dark:text-[#A5A7AE] dark:border-white/[0.06] dark:hover:border-white/20 dark:hover:text-[#F5F5F5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 w-full lg:w-80 xl:w-96">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B5563] dark:text-[#A5A7AE]" />
              <label htmlFor="anime-search" className="sr-only">
                ابحث بالاسم العربي أو الإنجليزي
              </label>
              <input
                ref={searchInputRef}
                id="anime-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث بالاسم أو الاستوديو..."
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] py-2.5 pr-10 pl-4 text-sm text-[#101318] placeholder-[#6B7280] dark:border-white/[0.1] dark:bg-[#101318] dark:text-[#F5F5F5] dark:placeholder-[#A5A7AE]/70 min-h-[44px] transition-colors focus:border-[#E60066] dark:focus:border-[#FF1A75] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAdvancedMobile((prev) => !prev)}
              aria-expanded={showAdvancedMobile}
              className="inline-flex md:hidden items-center justify-center gap-1.5 rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-xs font-semibold text-[#101318] dark:border-white/[0.1] dark:bg-[#222630] dark:text-[#F5F5F5] min-h-[44px] shrink-0"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>فلاتر</span>
            </button>
          </div>
        </div>

        {/* Multi-Dimensional Filter Dropdowns */}
        <div
          className={`${
            showAdvancedMobile ? 'grid' : 'hidden md:grid'
          } grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6`}
        >
          <div>
            <label htmlFor="genre-filter" className="sr-only">
              تصفية حسب التصنيف
            </label>
            <select
              id="genre-filter"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-xs sm:text-sm text-[#101318] dark:border-white/[0.1] dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px] sm:min-h-[42px] focus:border-[#D4AF65] focus:outline-none"
            >
              <option value="all">كل التصنيفات</option>
              {availableGenres.map((g) => (
                <option key={g} value={g}>
                  {translateGenre(g)} ({g})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="studio-filter" className="sr-only">
              تصفية حسب الاستوديو
            </label>
            <select
              id="studio-filter"
              value={studio}
              onChange={(e) => setStudio(e.target.value)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-xs sm:text-sm text-[#101318] dark:border-white/[0.1] dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px] sm:min-h-[42px] focus:border-[#D4AF65] focus:outline-none"
            >
              <option value="all">كل الاستوديوهات</option>
              {availableStudios.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="format-filter" className="sr-only">
              تصفية حسب نوع العمل
            </label>
            <select
              id="format-filter"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-xs sm:text-sm text-[#101318] dark:border-white/[0.1] dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px] sm:min-h-[42px] focus:border-[#D4AF65] focus:outline-none"
            >
              <option value="all">كل أنواع العرض</option>
              {availableFormats.map((f) => (
                <option key={f} value={f}>
                  {FORMAT_LABELS_AR[f] || f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="release-status-filter" className="sr-only">
              تصفية حسب حالة موعد العرض
            </label>
            <select
              id="release-status-filter"
              value={releaseStatus}
              onChange={(e) => setReleaseStatus(e.target.value as ReleaseStatusFilter)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-xs sm:text-sm text-[#101318] dark:border-white/[0.1] dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px] sm:min-h-[42px] focus:border-[#D4AF65] focus:outline-none"
            >
              <option value="all">كل حالات الموعد</option>
              <option value="official">موعد رسمي مؤكد</option>
              <option value="estimated">موعد تقديري</option>
              <option value="tba">غير معلن بعد</option>
            </select>
          </div>

          <div>
            <label htmlFor="weekday-filter" className="sr-only">
              تصفية حسب يوم العرض
            </label>
            <select
              id="weekday-filter"
              value={weekday}
              onChange={(e) => setWeekday(e.target.value as 'all' | WeekdayKey)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-xs sm:text-sm text-[#101318] dark:border-white/[0.1] dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px] sm:min-h-[42px] focus:border-[#D4AF65] focus:outline-none"
            >
              <option value="all">كل أيام العرض</option>
              {(Object.keys(WEEKDAY_LABELS_AR) as WeekdayKey[]).map((dayKey) => (
                <option key={dayKey} value={dayKey}>
                  {WEEKDAY_LABELS_AR[dayKey]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sort-filter" className="sr-only">
              ترتيب العرض
            </label>
            <select
              id="sort-filter"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as AnimeSortBy)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-xs sm:text-sm text-[#101318] dark:border-white/[0.1] dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px] sm:min-h-[42px] focus:border-[#D4AF65] focus:outline-none"
            >
              <option value="popularity">الأشهر أولًا</option>
              <option value="score">الأعلى تقييمًا (موحد)</option>
              <option value="releaseDate">تاريخ العرض</option>
              <option value="title">الترتيب الأبجدي</option>
            </select>
          </div>
        </div>

        {/* Summary & Reset Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5563] dark:text-[#A5A7AE]">
          <span className="tabular-nums">
            يعرض <strong className="text-[#101318] dark:text-[#F5F5F5]">{filteredItems.length}</strong>{' '}
            من أصل{' '}
            <strong className="text-[#101318] dark:text-[#F5F5F5]">{items.length}</strong> عمل ·
            اضغط على أي بوستر لعرض التفاصيل الكاملة
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 font-semibold text-[#E60066] dark:text-[#FF4D94] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>إعادة ضبط جميع الفلاتر</span>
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
              className="aspect-[5/8] sm:aspect-[2/3] w-full animate-pulse rounded-xl border border-[#101318]/10 bg-[#EFF1F5] dark:border-white/[0.08] dark:bg-[#181B22]"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          data-testid="explore-error"
          className="rounded-xl border border-[#E60066]/40 bg-white dark:bg-[#181B22] p-8 text-center space-y-4"
        >
          <p className="text-base font-semibold text-[#101318] dark:text-[#F5F5F5]">{error}</p>
          <button
            type="button"
            onClick={() => (onRefreshSeason ? onRefreshSeason() : window.location.reload())}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#FF1A75]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : items.length === 0 ? (
        <div
          data-testid="explore-empty-season"
          className="rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] p-10 text-center space-y-3"
        >
          <p className="text-base font-semibold text-[#101318] dark:text-[#F5F5F5]">
            لا توجد أنميات منشورة في هذا الموسم حاليًا.
          </p>
          <p className="text-xs text-[#4B5563] dark:text-[#A5A7AE]">
            سيتم عرض الأعمال فور إضافتها أو نشرها من لوحة الإدارة.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#101318] dark:text-[#F5F5F5]">
            لم يتم العثور على أنميات تطابق اختيارات البحث الحالية.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[44px] rounded-lg border border-[#9A721E]/60 px-4 py-2 text-sm font-semibold text-[#9A721E] hover:bg-[#9A721E]/10 dark:border-[#D4AF65]/60 dark:text-[#D4AF65] dark:hover:bg-[#D4AF65]/10"
          >
            عرض جميع أنميات الموسم
          </button>
        </div>
      ) : (
        <div
          data-testid="anime-poster-grid"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5"
        >
          {filteredItems.map((item, idx) => {
            const rankEntry = communityRankMap.get(item.id);
            return (
              <AnimeCard
                key={item.id}
                anime={item}
                selected={wishlistSet.has(item.id)}
                communityCount={rankEntry?.count}
                priority={idx < 8}
                onToggle={onToggleWishlist}
                onInspect={(target) => setInspectedAnime(target)}
              />
            );
          })}
        </div>
      )}

      {!isControlledInspect && (
        <AnimatePresence>
          {inspectedAnime && (
            <Suspense fallback={null}>
              <AnimeDetailModal
                anime={inspectedAnime}
                selected={wishlistSet.has(inspectedAnime.id)}
                communityPick={communityRankMap.get(inspectedAnime.id) ?? null}
                relatedAnime={relatedForInspected}
                onToggle={onToggleWishlist}
                onSelectAnime={(nextAnime) => setInspectedAnime(nextAnime)}
                onAnimeEnriched={(enriched) => {
                  setLocalInspectedAnime((curr) =>
                    curr && curr.id === enriched.id ? enriched : curr
                  );
                  onItemEnriched?.(enriched);
                }}
                onClose={() => setInspectedAnime(null)}
              />
            </Suspense>
          )}
        </AnimatePresence>
      )}
    </section>
  );
}
