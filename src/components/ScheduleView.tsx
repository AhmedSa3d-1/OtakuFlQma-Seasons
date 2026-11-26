import { CalendarDays, Check, Clock, Crown, Plus, Tv } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AnimeItem, WeekdayKey } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import {
  CATEGORY_LABELS_AR,
  getReleaseStatusMeta,
  translateGenre,
  WEEKDAY_LABELS_AR,
  type SeasonOption,
} from '../utils/season';
import { SeasonNavigator } from './SeasonNavigator';

interface ScheduleViewProps {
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
  onInspectAnime: (anime: AnimeItem) => void;
  onRefreshSeason?: () => void;
}

const ORDERED_WEEKDAYS: WeekdayKey[] = [
  'saturday',
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
];

const JS_DAY_TO_WEEKDAY: WeekdayKey[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

function formatAiringClock(nextAiringAt: number | null): string | null {
  if (!nextAiringAt || nextAiringAt <= 0) return null;
  try {
    const d = new Date(nextAiringAt * 1000);
    return d.toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return null;
  }
}

function getChronologicalSortValue(item: AnimeItem): number {
  if (item.nextAiringAt && item.nextAiringAt > 0) {
    const d = new Date(item.nextAiringAt * 1000);
    return d.getHours() * 60 + d.getMinutes();
  }
  return 24 * 60 + 1;
}

export function ScheduleView({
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
  onRefreshSeason,
}: ScheduleViewProps) {
  const todayKey = useMemo<WeekdayKey>(() => {
    const idx = new Date().getDay();
    return JS_DAY_TO_WEEKDAY[idx] ?? 'saturday';
  }, []);

  const [selectedDay, setSelectedDay] = useState<WeekdayKey>(todayKey);
  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const visibleItems = useMemo(() => items.filter((i) => !i.hidden), [items]);

  const groupedByDay = useMemo(() => {
    const map: Record<WeekdayKey, AnimeItem[]> = {
      saturday: [],
      sunday: [],
      monday: [],
      tuesday: [],
      wednesday: [],
      thursday: [],
      friday: [],
      tba: [],
    };
    for (const item of visibleItems) {
      const key = item.weekday || 'tba';
      map[key].push(item);
    }
    for (const key of Object.keys(map) as WeekdayKey[]) {
      map[key].sort((a, b) => {
        const diff = getChronologicalSortValue(a) - getChronologicalSortValue(b);
        if (diff !== 0) return diff;
        return b.popularity - a.popularity;
      });
    }
    return map;
  }, [visibleItems]);

  const dayTabs: WeekdayKey[] = useMemo(() => {
    return groupedByDay.tba.length > 0 ? [...ORDERED_WEEKDAYS, 'tba'] : ORDERED_WEEKDAYS;
  }, [groupedByDay.tba.length]);

  const dayItems = groupedByDay[selectedDay] ?? [];

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#101318]/10 dark:border-white/[0.08] pb-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 text-xs font-bold text-[#9A721E] dark:text-[#D4AF37]">
            <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>المتابعة الأسبوعية المنظمة</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#101318] dark:text-[#FFFFFF] sm:text-3xl">
            جدول البث الأسبوعي للأنمي
          </h2>
          <p className="text-sm text-[#434956] dark:text-[#D4D2CD]">
            تابع مواعيد عرض الأنميات يومًا بيوم وفق الترتيب الزمني، مع إبراز يوم اليوم تلقائيًا.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#646B7A] dark:text-[#9297A2]">
          <CalendarDays className="h-4 w-4 text-[#9A721E] dark:text-[#D4AF37]" aria-hidden="true" />
          <span>اليوم:</span>
          <span className="font-bold text-[#9A721E] dark:text-[#F2D27A]">
            {WEEKDAY_LABELS_AR[todayKey]}
          </span>
        </div>
      </div>

      {/* Season Switcher */}
      <SeasonNavigator
        seasons={seasons}
        selectedSeasonKey={selectedSeasonKey}
        activeSeasonKey={activeSeasonKey}
        nextSeasonKey={nextSeasonKey}
        animeCount={visibleItems.length}
        onSelectSeason={onSelectSeason}
      />

      {/* Seven-Day Navigation Tabs */}
      <div
        role="tablist"
        aria-label="أيام الأسبوع"
        className="flex items-center gap-2 overflow-x-auto pb-2"
      >
        {dayTabs.map((day) => {
          const isActive = selectedDay === day;
          const isToday = day === todayKey;
          const count = groupedByDay[day].length;
          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedDay(day)}
              className={`relative flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-all duration-150 whitespace-nowrap ${
                isActive
                  ? 'border-[#E60066] bg-[#E60066] text-white shadow-[0_8px_22px_-8px_rgba(230,0,102,0.65)]'
                  : isToday
                    ? 'border-[#9A721E]/50 bg-white text-[#101318] hover:border-[#E60066] dark:border-[#D4AF37]/50 dark:bg-[#252A35] dark:text-[#FFFFFF] dark:hover:border-[#FF1A75]'
                    : 'border-[#101318]/10 bg-white text-[#434956] hover:border-[#101318]/25 hover:text-[#101318] dark:border-white/[0.08] dark:bg-[#1E222B] dark:text-[#D4D2CD] dark:hover:border-white/25 dark:hover:text-[#FFFFFF]'
              }`}
            >
              <span>{day === 'tba' ? 'غير محدد الموعد' : WEEKDAY_LABELS_AR[day]}</span>
              {isToday && (
                <span
                  className={`text-[10px] font-bold ${
                    isActive ? 'text-[#F2D27A]' : 'text-[#9A721E] dark:text-[#D4AF37]'
                  }`}
                >
                  (اليوم)
                </span>
              )}
              <span
                className={`font-mono-nums text-[11px] tabular-nums ${
                  isActive ? 'text-white/90' : 'text-[#646B7A] dark:text-[#9297A2]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Day Schedule Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-2xl border border-[#101318]/10 bg-[#EBEEF3] dark:border-white/[0.08] dark:bg-[#1E222B]"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#E60066]/40 bg-white dark:bg-[#1E222B] p-8 text-center space-y-4"
        >
          <p className="text-base font-bold text-[#101318] dark:text-[#FFFFFF]">{error}</p>
          {onRefreshSeason && (
            <button
              type="button"
              onClick={onRefreshSeason}
              className="min-h-[44px] rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75]"
            >
              إعادة المحاولة
            </button>
          )}
        </div>
      ) : dayItems.length === 0 ? (
        <div className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#1E222B] p-12 text-center space-y-2">
          <p className="font-display text-lg font-bold text-[#101318] dark:text-[#FFFFFF]">
            لا توجد أنميات مجدولة ليوم {WEEKDAY_LABELS_AR[selectedDay]} في هذا الموسم
          </p>
          <p className="text-xs text-[#646B7A] dark:text-[#9297A2]">
            اختر يومًا آخر من الشريط أعلاه لاستعراض بقية مواعيد البث الأسبوعية.
          </p>
        </div>
      ) : (
        <div data-testid="schedule-day-list" className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {dayItems.map((anime) => {
            const { primary } = getDisplayTitle(anime);
            const englishTitle = (anime.title.english || anime.title.romaji || '').trim();
            const isPicked = wishlistSet.has(anime.id);
            const releaseMeta = getReleaseStatusMeta(
              anime.startDate,
              anime.datePrecision,
              anime.broadcastOverride
            );
            const clockStr = formatAiringClock(anime.nextAiringAt);
            const genresText = anime.genres.slice(0, 3).map(translateGenre).join(' · ');

            return (
              <article
                key={anime.id}
                className={`group flex items-stretch gap-3.5 sm:gap-4 rounded-2xl border p-3.5 sm:p-4 transition-all duration-150 surface-elevated ${
                  isPicked
                    ? 'border-[#E60066]/70 bg-white dark:border-[#E60066]/70 dark:bg-[#252A35]'
                    : 'border-[#101318]/10 bg-white hover:border-[#101318]/25 dark:border-white/[0.08] dark:bg-[#252A35] dark:hover:border-white/20'
                }`}
              >
                {/* Poster Thumbnail */}
                <button
                  type="button"
                  onClick={() => onInspectAnime(anime)}
                  aria-label={`عرض تفاصيل ${primary}`}
                  className="relative aspect-[2/3] w-20 sm:w-24 shrink-0 overflow-hidden rounded-xl bg-[#101318]"
                >
                  {anime.coverImage ? (
                    <img
                      src={anime.coverImage}
                      alt={primary}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-2 text-center text-[10px] font-bold text-[#D4D2CD]">
                      {primary}
                    </div>
                  )}
                </button>

                {/* Info & Airing Time */}
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                  <div className="space-y-1.5">
                    {/* Time Indicator + Category */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono-nums font-bold text-[#E60066] dark:text-[#FF1A75]">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{clockStr || releaseMeta.dateText}</span>
                      </span>

                      <span className="text-[11px] font-semibold text-[#9A721E] dark:text-[#D4AF37]">
                        {CATEGORY_LABELS_AR[anime.category]}
                      </span>
                    </div>

                    {/* Titles */}
                    <button
                      type="button"
                      onClick={() => onInspectAnime(anime)}
                      className="block w-full text-right space-y-0.5 group/title"
                    >
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-[#101318] dark:text-[#FFFFFF] line-clamp-1 group-hover/title:text-[#E60066] dark:group-hover/title:text-[#FF1A75] transition-colors">
                        {primary}
                      </h3>
                      {englishTitle && englishTitle !== primary && (
                        <p
                          dir="ltr"
                          className="font-condensed text-xs font-bold uppercase tracking-[0.03em] text-[#646B7A] dark:text-[#9297A2] line-clamp-1 text-right"
                        >
                          {englishTitle}
                        </p>
                      )}
                    </button>

                    {/* Clean Unboxed Metadata */}
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#434956] dark:text-[#D4D2CD]">
                      {anime.studios[0] && <span>{anime.studios[0]}</span>}
                      {anime.studios[0] && genresText && (
                        <span aria-hidden="true" className="text-[#9297A2]/50">·</span>
                      )}
                      {genresText && <span className="text-[#646B7A] dark:text-[#9297A2]">{genresText}</span>}
                    </div>
                  </div>

                  {/* Bottom Bar: Episode info + Action */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#101318]/8 dark:border-white/[0.06]">
                    <div className="flex items-center gap-2 text-[11px] font-medium text-[#646B7A] dark:text-[#9297A2]">
                      {anime.episodes && (
                        <span className="inline-flex items-center gap-1 font-mono-nums text-[#101318] dark:text-[#D4D2CD]">
                          <Tv className="h-3.5 w-3.5 text-[#9A721E] dark:text-[#D4AF37]" aria-hidden="true" />
                          <span>{anime.episodes} حلقة</span>
                        </span>
                      )}
                      {!anime.episodes && <span>{releaseMeta.statusLabel}</span>}
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleWishlist(anime.id)}
                      aria-pressed={isPicked}
                      className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        isPicked
                          ? 'border border-[#E60066] bg-[#E60066]/10 text-[#E60066] dark:bg-[#E60066]/20 dark:text-[#FF1A75]'
                          : 'bg-[#E60066] text-white hover:bg-[#FF1A75]'
                      }`}
                    >
                      {isPicked ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>في قائمتي</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>أضف لقائمتي</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
