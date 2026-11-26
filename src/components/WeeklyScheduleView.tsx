import {
  Calendar,
  Check,
  Clock,
  Crown,
  Info,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AnimeItem, CommunityStats, WeekdayKey } from '../types/anime';
import { getDisplayTitle, normalizeSearchText } from '../utils/animeFilter';
import {
  CATEGORY_LABELS_AR,
  getReleaseStatusMeta,
  translateGenre,
  WEEKDAY_LABELS_AR,
  type SeasonOption,
} from '../utils/season';
import { SeasonNavigator } from './SeasonNavigator';

interface WeeklyScheduleViewProps {
  seasons: SeasonOption[];
  selectedSeasonKey: string;
  activeSeasonKey?: string;
  nextSeasonKey?: string;
  onSelectSeason: (seasonKey: string) => void;
  items: AnimeItem[];
  loading: boolean;
  error: string | null;
  wishlistIds: number[];
  onToggleWishlist: (animeId: number) => void;
  onInspectAnime?: (anime: AnimeItem) => void;
  communityStats?: CommunityStats;
}

const ORDERED_WEEKDAYS: WeekdayKey[] = [
  'saturday',
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'tba',
];

const JS_DAY_TO_WEEKDAY: Record<number, WeekdayKey> = {
  6: 'saturday',
  0: 'sunday',
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
};

export function WeeklyScheduleView({
  seasons,
  selectedSeasonKey,
  activeSeasonKey,
  nextSeasonKey,
  onSelectSeason,
  items,
  loading,
  error,
  wishlistIds,
  onToggleWishlist,
  onInspectAnime,
  communityStats,
}: WeeklyScheduleViewProps) {
  // Determine today's weekday key
  const todayWeekday: WeekdayKey = useMemo(() => {
    const jsDay = new Date().getDay();
    return JS_DAY_TO_WEEKDAY[jsDay] || 'saturday';
  }, []);

  const [activeDay, setActiveDay] = useState<WeekdayKey>(todayWeekday);
  const [query, setQuery] = useState('');

  // Group visible items by weekday
  const publicItems = useMemo(
    () => items.filter((item) => !item.hidden && (item as any).isDeleted !== true),
    [items]
  );

  const itemsByDay = useMemo(() => {
    const map = new Map<WeekdayKey, AnimeItem[]>();
    for (const d of ORDERED_WEEKDAYS) {
      map.set(d, []);
    }
    for (const item of publicItems) {
      const day = item.weekday && map.has(item.weekday) ? item.weekday : 'tba';
      map.get(day)!.push(item);
    }
    return map;
  }, [publicItems]);

  // Community rank lookup for crowns
  const communityRankMap = useMemo(() => {
    const map = new Map<number, number>();
    if (communityStats?.allRankings) {
      for (const entry of communityStats.allRankings) {
        map.set(entry.animeId, entry.rank);
      }
    }
    return map;
  }, [communityStats]);

  // Current day's items sorted chronologically
  const activeDayItems = useMemo(() => {
    const list = itemsByDay.get(activeDay) || [];
    const q = normalizeSearchText(query);

    const filtered = q
      ? list.filter((item) => {
          const { primary, secondary } = getDisplayTitle(item);
          const p = normalizeSearchText(primary);
          const s = normalizeSearchText(secondary);
          const studio = (item.studios || []).map(normalizeSearchText).join(' ');
          const genres = (item.genres || []).map((g) => `${normalizeSearchText(g)} ${normalizeSearchText(translateGenre(g))}`).join(' ');
          return p.includes(q) || s.includes(q) || studio.includes(q) || genres.includes(q);
        })
      : list;

    // Sort chronologically by start date or popularity
    return [...filtered].sort((a, b) => {
      // Prioritize confirmed dates
      const aDate = a.startDate.year && a.startDate.month && a.startDate.day
        ? a.startDate.year * 10000 + a.startDate.month * 100 + a.startDate.day
        : 99999999;
      const bDate = b.startDate.year && b.startDate.month && b.startDate.day
        ? b.startDate.year * 10000 + b.startDate.month * 100 + b.startDate.day
        : 99999999;
      if (aDate !== bDate) return aDate - bDate;
      return b.popularity - a.popularity;
    });
  }, [itemsByDay, activeDay, query]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header & Season Navigation */}
      <div className="flex flex-col gap-5 border-b border-[#101318]/10 dark:border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
            <Crown className="h-4 w-4 fill-[#D4AF37] text-[#F2D27A]" />
            <span>جدول العرض الأسبوعي للأنمي</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#101318] dark:text-[#FFFFFF] sm:text-4xl">
            مواعيد البث الأسبوعية
          </h1>
          <p className="max-w-2xl text-xs sm:text-sm text-[#4B5563] dark:text-[#D4D2CD]">
            تابع مواعيد عرض حلقات أنميات الموسم مرتبة حسب أيام الأسبوع، مع إبراز موعد اليوم وتوقيتات البث الرسمية.
          </p>
        </div>

        <SeasonNavigator
          seasons={seasons}
          selectedSeasonKey={selectedSeasonKey}
          activeSeasonKey={activeSeasonKey}
          nextSeasonKey={nextSeasonKey}
          onSelectSeason={onSelectSeason}
        />
      </div>

      {/* 7-Day Interactive Navigation Bar */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#4B5563] dark:text-[#D4D2CD]">
            <Calendar className="h-4 w-4 text-[#E60066]" />
            <span>اختر اليوم لاستعراض أعماله:</span>
          </div>

          {/* Quick Schedule Search */}
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B5563] dark:text-[#9297A2]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في جدول اليوم..."
              aria-label="ابحث في جدول اليوم"
              className="w-full rounded-xl border border-[#101318]/12 bg-white py-2 pr-9 pl-3 text-xs text-[#101318] placeholder-[#9297A2] dark:border-white/[0.1] dark:bg-[#1E222B] dark:text-[#FFFFFF] focus:border-[#E60066] focus:outline-none min-h-[44px]"
            />
          </div>
        </div>

        {/* Day Tabs with Horizontal Scroll on Mobile */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none snap-x -mx-4 px-4 sm:mx-0 sm:px-0">
          {ORDERED_WEEKDAYS.map((dayKey) => {
            const count = (itemsByDay.get(dayKey) || []).length;
            const isToday = dayKey === todayWeekday;
            const isActive = dayKey === activeDay;
            const label = WEEKDAY_LABELS_AR[dayKey] || dayKey;

            return (
              <button
                key={dayKey}
                type="button"
                onClick={() => setActiveDay(dayKey)}
                aria-pressed={isActive}
                className={`group relative flex min-w-[110px] sm:min-w-[124px] flex-col items-center justify-center rounded-xl p-3 text-center transition-all duration-150 min-h-[48px] shrink-0 focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                  isActive
                    ? 'bg-[#E60066] text-white shadow-[0_8px_20px_rgba(230,0,102,0.4)] scale-[1.02]'
                    : 'border border-[#101318]/10 bg-white text-[#101318] hover:border-[#E60066]/40 dark:border-white/[0.08] dark:bg-[#1E222B] dark:text-[#D4D2CD] dark:hover:border-white/25'
                }`}
              >
                {/* Today Pill Accent */}
                {isToday && (
                  <span
                    className={`absolute -top-2 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase shadow-sm ${
                      isActive
                        ? 'bg-[#D4AF37] text-[#101318]'
                        : 'bg-[#E60066] text-white'
                    }`}
                  >
                    اليوم
                  </span>
                )}

                <span className="font-display text-sm font-bold truncate">
                  {label}
                </span>

                <span
                  className={`font-mono-nums text-[11px] font-semibold mt-0.5 ${
                    isActive ? 'text-white/90' : 'text-[#4B5563] dark:text-[#9297A2]'
                  }`}
                >
                  {count} {count === 1 ? 'أنمي' : 'أنميات'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Schedule Items List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#101318]/10 dark:border-white/[0.08] pb-3 text-xs text-[#4B5563] dark:text-[#9297A2]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#101318] dark:text-[#FFFFFF]">
              عرض أعمال يوم {WEEKDAY_LABELS_AR[activeDay]}
            </span>
            <span>({activeDayItems.length} عمل)</span>
          </div>
          {activeDay === todayWeekday && (
            <span className="inline-flex items-center gap-1 font-semibold text-[#E60066]">
              <Clock className="h-3.5 w-3.5" />
              <span>جدول بث اليوم الحالي</span>
            </span>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl border border-white/5 bg-[#1E222B]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-[#E60066]/35 bg-[#E60066]/10 p-8 text-center text-sm font-bold text-[#101318] dark:text-white">
            {error}
          </div>
        ) : activeDayItems.length === 0 ? (
          <div className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#1E222B] p-12 text-center space-y-3">
            <Calendar className="mx-auto h-10 w-10 text-[#9297A2]" />
            <h3 className="font-display text-base font-bold text-[#101318] dark:text-[#FFFFFF]">
              لا توجد أعمال مجدولة ليوم {WEEKDAY_LABELS_AR[activeDay]}
            </h3>
            <p className="text-xs text-[#4B5563] dark:text-[#9297A2] max-w-md mx-auto">
              لم تعلن الاستوديوهات الرسمية عن مواعيد عرض محددة لهذا اليوم بعد، أو قم باختيار يوم آخر لتصفح جدول الأسبوع.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {activeDayItems.map((anime) => {
              const { primary, secondary } = getDisplayTitle(anime);
              const isSelected = wishlistIds.includes(anime.id);
              const rank = communityRankMap.get(anime.id);
              const isFirst = rank === 1;
              const releaseMeta = getReleaseStatusMeta(
                anime.startDate,
                anime.datePrecision,
                anime.broadcastOverride
              );
              const genresLine = anime.genres.slice(0, 3).map(translateGenre).join(' · ');

              return (
                <article
                  key={anime.id}
                  className={`group relative flex overflow-hidden rounded-2xl border p-3.5 sm:p-4 transition-all duration-200 hover:-translate-y-0.5 ${
                    isFirst
                      ? 'border-[#D4AF37]/50 bg-[#1E222B] shadow-[0_8px_24px_-6px_rgba(212,175,55,0.25)]'
                      : isSelected
                        ? 'border-[#E60066]/60 bg-[#1E222B] dark:bg-[#252A35]'
                        : 'border-[#101318]/10 bg-white hover:border-[#101318]/25 dark:border-white/[0.08] dark:bg-[#1E222B] dark:hover:border-white/20'
                  }`}
                >
                  {/* Poster Thumbnail */}
                  <div
                    onClick={() => onInspectAnime?.(anime)}
                    className="relative h-32 w-24 sm:h-36 sm:w-28 shrink-0 overflow-hidden rounded-xl bg-[#252A35] cursor-pointer"
                  >
                    {anime.coverImage ? (
                      <img
                        src={anime.coverImage}
                        alt={primary}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs font-bold text-[#9297A2]">
                        {primary}
                      </div>
                    )}

                    {/* Rank Crown if #1 */}
                    {isFirst && (
                      <span
                        className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-[#101318]/90 border border-[#D4AF37] text-[#D4AF37] shadow-sm"
                        title="المركز الأول في تصويت الجمهور"
                      >
                        <Crown className="h-3.5 w-3.5 fill-[#D4AF37]" />
                      </span>
                    )}

                    {/* Category Label */}
                    <span className="absolute bottom-1.5 inset-x-1.5 rounded bg-[#101318]/80 py-0.5 text-center text-[9px] font-bold text-white/90 backdrop-blur-xs truncate">
                      {CATEGORY_LABELS_AR[anime.category]}
                    </span>
                  </div>

                  {/* Anime Details Column */}
                  <div className="mr-3.5 sm:mr-4 flex flex-1 flex-col justify-between min-w-0">
                    <div className="space-y-1.5">
                      {/* Airing / Time Indicator */}
                      <div className="flex items-center gap-2 flex-wrap text-[11px]">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#D4AF37]">
                          <Clock className="h-3 w-3" />
                          <span>{releaseMeta.dateText}</span>
                        </span>
                        <span className="text-[#9297A2]">·</span>
                        <span className="text-[#9297A2] truncate">
                          {anime.studios[0] || 'استوديو غير معلن'}
                        </span>
                      </div>

                      {/* Title */}
                      <h3
                        onClick={() => onInspectAnime?.(anime)}
                        className="font-display text-sm sm:text-base font-bold text-[#101318] dark:text-[#FFFFFF] hover:text-[#E60066] dark:hover:text-[#FF1A75] transition-colors cursor-pointer line-clamp-1"
                      >
                        {primary}
                      </h3>

                      {secondary && secondary !== primary && (
                        <p className="font-condensed text-xs uppercase text-[#4B5563] dark:text-[#9297A2] truncate">
                          {secondary}
                        </p>
                      )}

                      {/* Metadata: Episodes + Genres */}
                      <div className="flex items-center gap-2 text-[11px] text-[#4B5563] dark:text-[#9297A2] pt-0.5">
                        {anime.episodes && (
                          <span className="font-mono-nums tabular-nums font-semibold text-[#101318] dark:text-[#D4D2CD]">
                            {anime.episodes} حلقة
                          </span>
                        )}
                        {anime.episodes && genresLine && <span>·</span>}
                        {genresLine && <span className="truncate">{genresLine}</span>}
                      </div>
                    </div>

                    {/* Bottom Actions */}
                    <div className="flex items-center justify-between gap-2 pt-2.5 mt-1 border-t border-[#101318]/6 dark:border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        {rank && rank <= 3 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              rank === 1
                                ? 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/35'
                                : 'bg-[#E60066]/15 text-[#FF1A75] border border-[#E60066]/35'
                            }`}
                          >
                            #{rank} في الاستفتاء
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {onInspectAnime && (
                          <button
                            type="button"
                            onClick={() => onInspectAnime(anime)}
                            aria-label={`تفاصيل ${primary}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#101318]/12 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-[#101318] hover:border-[#D4AF37] hover:text-[#D4AF37] dark:border-white/10 dark:bg-[#252A35] dark:text-[#D4D2CD] dark:hover:border-[#D4AF37] dark:hover:text-[#F2D27A] min-h-[44px] transition-colors"
                          >
                            <Info className="h-3.5 w-3.5" />
                            <span>التفاصيل</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onToggleWishlist(anime.id)}
                          aria-label={isSelected ? `إزالة ${primary} من قائمتي` : `إضافة ${primary} لقائمتي`}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all min-h-[44px] ${
                            isSelected
                              ? 'bg-[#E60066] text-white shadow-sm'
                              : 'border border-[#E60066] text-[#E60066] hover:bg-[#E60066] hover:text-white dark:border-[#FF1A75] dark:text-[#FF1A75] dark:hover:bg-[#E60066] dark:hover:text-white'
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>بقائمتي</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>أضف للقائمة</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
