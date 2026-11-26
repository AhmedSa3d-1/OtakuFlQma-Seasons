import { ArrowLeft, CalendarDays, Crown } from 'lucide-react';
import { memo, useMemo } from 'react';
import type { AnimeItem, CommunityStats } from '../types/anime';
import { AnimeCard } from './AnimeCard';

interface FeaturedAnimeSectionProps {
  seasonLabelAr: string;
  items: AnimeItem[];
  wishlistIds: number[];
  communityStats?: CommunityStats;
  loading?: boolean;
  onToggleWishlist: (animeId: number) => void;
  onInspectAnime: (anime: AnimeItem) => void;
  onExploreAll: () => void;
  onViewSchedule: () => void;
}

function FeaturedAnimeSectionComponent({
  seasonLabelAr,
  items,
  wishlistIds,
  communityStats,
  loading = false,
  onToggleWishlist,
  onInspectAnime,
  onExploreAll,
  onViewSchedule,
}: FeaturedAnimeSectionProps) {
  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const communityCountMap = useMemo(() => {
    const map = new Map<number, number>();
    if (communityStats?.allRankings) {
      for (const entry of communityStats.allRankings) {
        map.set(entry.animeId, entry.count);
      }
    }
    return map;
  }, [communityStats]);

  const curatedItems = useMemo(() => {
    const visible = items.filter((item) => !item.hidden);
    const pinned = visible.filter((item) => item.pinned);
    const rest = visible
      .filter((item) => !item.pinned)
      .sort((a, b) => b.popularity - a.popularity);
    return [...pinned, ...rest].slice(0, 8);
  }, [items]);

  if (!loading && curatedItems.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="featured-anime-heading"
      className="border-b border-[#101318]/10 bg-[#F5F6F8] dark:border-white/[0.08] dark:bg-[#101318] transition-colors duration-200"
    >
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-xs font-bold text-[#9A721E] dark:text-[#D4AF37]">
              <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>أبرز أعمال {seasonLabelAr}</span>
            </div>
            <h2
              id="featured-anime-heading"
              className="font-display text-2xl font-extrabold text-[#101318] dark:text-[#FFFFFF] sm:text-3xl text-balance"
            >
              اكتشف الأنميات المختارة للموسم
            </h2>
            <p className="max-w-2xl text-sm text-[#434956] dark:text-[#D4D2CD]">
              اضغط على أي عمل لعرض النبذة الكاملة ومواعيد البث الرسمية، أو أضفه مباشرة إلى قائمتك وتصويت الجمهور.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onViewSchedule}
              className="inline-flex items-center gap-2 rounded-lg border border-[#101318]/15 bg-white px-4 py-2.5 text-sm font-semibold text-[#101318] transition-colors hover:border-[#9A721E] hover:text-[#9A721E] dark:border-white/[0.1] dark:bg-[#1E222B] dark:text-[#FFFFFF] dark:hover:border-[#D4AF37] dark:hover:text-[#F2D27A] min-h-[44px] whitespace-nowrap"
            >
              <CalendarDays className="h-4 w-4 text-[#9A721E] dark:text-[#D4AF37]" aria-hidden="true" />
              <span>جدول البث</span>
            </button>

            <button
              type="button"
              onClick={onExploreAll}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E60066] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#FF1A75] min-h-[44px] whitespace-nowrap"
            >
              <span>عرض جميع الأنميات</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[5/8] sm:aspect-[2/3] w-full animate-pulse rounded-xl border border-[#101318]/10 bg-[#EBEEF3] dark:border-white/[0.08] dark:bg-[#1E222B]"
              />
            ))}
          </div>
        ) : (
          <div
            data-testid="featured-anime-grid"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4"
          >
            {curatedItems.map((anime, idx) => (
              <AnimeCard
                key={anime.id}
                anime={anime}
                selected={wishlistSet.has(anime.id)}
                communityCount={communityCountMap.get(anime.id)}
                priority={idx < 4}
                onToggle={onToggleWishlist}
                onInspect={onInspectAnime}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export const FeaturedAnimeSection = memo(FeaturedAnimeSectionComponent);
