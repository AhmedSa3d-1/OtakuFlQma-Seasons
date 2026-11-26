import { ChevronLeft, ChevronRight, Flower2, Leaf, Snowflake, Sun } from 'lucide-react';
import { useMemo } from 'react';
import type { SeasonName } from '../types/anime';
import { parseSeasonKey, SEASON_ORDER, type SeasonOption } from '../utils/season';

interface SeasonNavigatorProps {
  seasons: SeasonOption[];
  selectedSeasonKey: string;
  activeSeasonKey?: string;
  nextSeasonKey?: string;
  animeCount?: number;
  onSelectSeason: (seasonKey: string) => void;
}

const SEASON_META: Record<
  SeasonName,
  { labelAr: string; labelEn: string; Icon: typeof Snowflake }
> = {
  WINTER: { labelAr: 'شتاء', labelEn: 'Winter', Icon: Snowflake },
  SPRING: { labelAr: 'ربيع', labelEn: 'Spring', Icon: Flower2 },
  SUMMER: { labelAr: 'صيف', labelEn: 'Summer', Icon: Sun },
  FALL: { labelAr: 'خريف', labelEn: 'Fall', Icon: Leaf },
};

function compareSeasonKeys(aKey: string, bKey: string): number {
  const a = parseSeasonKey(aKey);
  const b = parseSeasonKey(bKey);
  if (a.year !== b.year) return a.year - b.year;
  return SEASON_ORDER.indexOf(a.season) - SEASON_ORDER.indexOf(b.season);
}

export function SeasonNavigator({
  seasons,
  selectedSeasonKey,
  activeSeasonKey,
  nextSeasonKey,
  animeCount,
  onSelectSeason,
}: SeasonNavigatorProps) {
  const parsedSelected = useMemo(() => parseSeasonKey(selectedSeasonKey), [selectedSeasonKey]);

  const years = useMemo(() => {
    const set = new Set<number>();
    for (const s of seasons) {
      set.add(s.year);
    }
    if (!set.has(parsedSelected.year)) {
      set.add(parsedSelected.year);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [seasons, parsedSelected.year]);

  const currentIdx = useMemo(
    () => seasons.findIndex((s) => s.key === selectedSeasonKey),
    [seasons, selectedSeasonKey]
  );

  const prevSeason = currentIdx > 0 ? seasons[currentIdx - 1] : null;
  const nextSeason =
    currentIdx >= 0 && currentIdx < seasons.length - 1 ? seasons[currentIdx + 1] : null;

  const handleYearSelect = (year: number) => {
    const matchingSameSeason = seasons.find(
      (s) => s.year === year && s.season === parsedSelected.season
    );
    const fallbackFirstInYear = seasons.find((s) => s.year === year);
    const target = matchingSameSeason ?? fallbackFirstInYear;
    if (target) {
      onSelectSeason(target.key);
    }
  };

  if (seasons.length === 0) {
    return (
      <div
        data-testid="season-navigator"
        className="rounded-2xl border border-[#101318]/10 bg-white p-6 text-center text-sm font-semibold text-[#646B7A] dark:border-white/[0.08] dark:bg-[#1E222B] dark:text-[#9297A2]"
      >
        لا توجد مواسم منشورة متاحة للعرض حاليًا.
      </div>
    );
  }

  return (
    <div
      data-testid="season-navigator"
      className="rounded-2xl border border-[#101318]/10 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#1E222B] surface-elevated space-y-4 transition-colors duration-200"
    >
      {/* Top Row: Year Switcher & Prev/Next Season Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#101318]/10 pb-3.5 dark:border-white/[0.08]">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="text-xs font-semibold text-[#646B7A] dark:text-[#9297A2] shrink-0">
            السنة:
          </span>
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#EBEEF3] p-1 dark:bg-[#101318]">
            {years.map((year) => {
              const active = year === parsedSelected.year;
              return (
                <button
                  key={year}
                  type="button"
                  onClick={() => handleYearSelect(year)}
                  className={`rounded-md px-3 py-1.5 font-mono-nums text-xs font-bold tabular-nums transition-colors min-h-[44px] sm:min-h-[34px] whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#252A35] text-white shadow-sm dark:bg-[#E60066]'
                      : 'text-[#434956] hover:text-[#101318] dark:text-[#9297A2] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {year}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!prevSeason}
            onClick={() => prevSeason && onSelectSeason(prevSeason.key)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/12 bg-[#F5F6F8] px-3 py-1.5 text-xs font-semibold text-[#101318] transition-colors hover:border-[#9A721E]/60 hover:text-[#9A721E] disabled:opacity-35 dark:border-white/10 dark:bg-[#252A35] dark:text-[#FFFFFF] dark:hover:border-[#D4AF37]/60 dark:hover:text-[#F2D27A] min-h-[44px] sm:min-h-[36px] whitespace-nowrap"
          >
            <ChevronRight className="h-3.5 w-3.5" />
            <span>السابق</span>
          </button>

          <button
            type="button"
            disabled={!nextSeason}
            onClick={() => nextSeason && onSelectSeason(nextSeason.key)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/12 bg-[#F5F6F8] px-3 py-1.5 text-xs font-semibold text-[#101318] transition-colors hover:border-[#9A721E]/60 hover:text-[#9A721E] disabled:opacity-35 dark:border-white/10 dark:bg-[#252A35] dark:text-[#FFFFFF] dark:hover:border-[#D4AF37]/60 dark:hover:text-[#F2D27A] min-h-[44px] sm:min-h-[36px] whitespace-nowrap"
          >
            <span>التالي</span>
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Four Seasons Grid */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {SEASON_ORDER.map((seasonName) => {
          const seasonKey = `${seasonName}_${parsedSelected.year}`;
          const meta = SEASON_META[seasonName];
          const Icon = meta.Icon;
          const isSelected = seasonKey === selectedSeasonKey;
          const isAvailable = seasons.some((s) => s.key === seasonKey);

          let statusText: string | null = null;
          let statusTone = 'text-[#646B7A] dark:text-[#9297A2]';
          if (activeSeasonKey && seasonKey === activeSeasonKey) {
            statusText = 'الموسم الحالي';
            statusTone = 'text-[#E60066] dark:text-[#FF1A75]';
          } else if (nextSeasonKey && seasonKey === nextSeasonKey) {
            statusText = 'الموسم القادم';
            statusTone = 'text-[#9A721E] dark:text-[#D4AF37]';
          } else if (activeSeasonKey) {
            const cmp = compareSeasonKeys(seasonKey, activeSeasonKey);
            statusText = cmp < 0 ? 'موسم سابق' : 'قادم';
          }

          return (
            <button
              key={seasonKey}
              type="button"
              disabled={!isAvailable}
              onClick={() => onSelectSeason(seasonKey)}
              aria-pressed={isSelected}
              className={`group flex flex-col justify-between gap-2 rounded-xl border p-3.5 text-right transition-all duration-150 min-h-[76px] disabled:opacity-40 ${
                isSelected
                  ? 'border-[#E60066] bg-[#E60066]/[0.06] ring-1 ring-[#E60066]/45 dark:border-[#E60066] dark:bg-[#252A35]'
                  : 'border-[#101318]/10 bg-[#F5F6F8]/85 hover:border-[#101318]/25 dark:border-white/[0.08] dark:bg-[#101318]/75 dark:hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isSelected
                        ? 'text-[#E60066] dark:text-[#FF1A75]'
                        : 'text-[#9A721E] dark:text-[#D4AF37]'
                    }`}
                  />
                  <span className="font-display text-sm font-bold text-[#101318] dark:text-[#FFFFFF] truncate">
                    {meta.labelAr} {parsedSelected.year}
                  </span>
                </div>

                <span
                  dir="ltr"
                  className="font-condensed text-xs font-bold uppercase tracking-wider text-[#646B7A] dark:text-[#9297A2] shrink-0"
                >
                  {meta.labelEn}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className={`font-semibold truncate ${statusTone}`}>
                  {statusText || 'موسم متاح'}
                </span>
                {isSelected && typeof animeCount === 'number' && (
                  <span className="font-mono-nums font-bold text-[#101318] dark:text-[#FFFFFF] tabular-nums shrink-0">
                    {animeCount} عمل
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
