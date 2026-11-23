import { ArrowLeft, Check, Plus } from 'lucide-react';
import type { AnimeItem, CommunityStats } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';

interface HeroSectionProps {
  seasonFullLabel: string;
  seasonLabelAr: string;
  totalSeasonAnime: number;
  wishlistCount: number;
  communityStats: CommunityStats;
  featuredAnime: AnimeItem[];
  wishlistIds: number[];
  onStartSelecting: () => void;
  onViewRankings: () => void;
  onToggleWishlist: (animeId: number) => void;
}

export function HeroSection({
  seasonFullLabel,
  seasonLabelAr,
  totalSeasonAnime,
  wishlistCount,
  communityStats,
  featuredAnime,
  wishlistIds,
  onStartSelecting,
  onViewRankings,
  onToggleWishlist,
}: HeroSectionProps) {
  const topCommunityPick = communityStats.topPicks[0];

  return (
    <section className="border-b border-white/10 bg-[#101318]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Editorial Copy Column */}
          <div className="flex flex-col justify-center space-y-6 lg:col-span-7">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#D4AF65]">
                الموسم القادم: <span dir="ltr">{seasonFullLabel}</span>
              </p>
              <h1 className="font-display text-4xl font-extrabold leading-tight text-[#F5F5F5] sm:text-5xl text-balance">
                إيه الأنميات اللي مستنيها الموسم الجاي؟
              </h1>
            </div>

            <p className="max-w-2xl text-base leading-relaxed text-[#BEBBB5] sm:text-lg">
              اكتشف أنميات الموسم الجديد، اختار الأعمال اللي ناوي تتابعها، وشارك قائمتك مع أصحابك!
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={onStartSelecting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E60066] px-6 py-3 text-base font-bold text-white transition-colors duration-150 hover:bg-[#FF1A75] min-h-[44px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#D4AF65]"
              >
                <span>ابدأ اختيار أنمياتك</span>
                <ArrowLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onViewRankings}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#181B22] px-5 py-3 text-sm font-semibold text-[#F5F5F5] transition-colors duration-150 hover:border-[#D4AF65]/60 hover:text-[#D4AF65] min-h-[44px] whitespace-nowrap"
              >
                <span>شاهد ترتيب الجمهور</span>
              </button>
            </div>
          </div>

          {/* Visual Showcase Panel */}
          <div className="relative min-h-[280px] lg:min-h-[360px] overflow-hidden rounded-2xl border border-white/10 bg-[#181B22] lg:col-span-5">
            <img
              src="./src/assets/images/hero_anime_showcase_1795393451746.jpg"
              alt="مشهد إعلان موسم الأنمي الجديد"
              className="h-full w-full object-cover lg:absolute lg:inset-0"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#101318] via-[#101318]/65 to-transparent"
            />
            <div className="relative z-10 flex h-full flex-col justify-end p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#D4AF65]">
                <span className="font-semibold">أبرز أعمال {seasonLabelAr}</span>
                <span>اختيار سريع</span>
              </div>

              {featuredAnime.length > 0 ? (
                <div className="grid grid-cols-3 gap-2.5">
                  {featuredAnime.slice(0, 3).map((item) => {
                    const isPicked = wishlistIds.includes(item.id);
                    const { primary } = getDisplayTitle(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onToggleWishlist(item.id)}
                        className={`group relative overflow-hidden rounded-lg border text-right transition-all ${
                          isPicked
                            ? 'border-[#E60066] ring-1 ring-[#E60066]'
                            : 'border-white/15 hover:border-white/40'
                        }`}
                      >
                        <div className="aspect-[3/4] w-full bg-[#1E222B]">
                          {item.coverImage && (
                            <img
                              src={item.coverImage}
                              alt={primary}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover object-top"
                            />
                          )}
                        </div>
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent p-2">
                          <p className="text-[11px] font-bold text-[#F5F5F5] line-clamp-1">
                            {primary}
                          </p>
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#D4AF65]">
                            {isPicked ? (
                              <>
                                <Check className="h-3 w-3 text-[#FF1A75]" />
                                <span className="text-[#FF1A75]">مضاف</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                <span>أضف</span>
                              </>
                            )}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[#BEBBB5]">
                  اختر أعمالك المفضلة وأنشئ بطاقة الستوري الخاصة بك.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width Interactive Stats Row */}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-[#181B22] px-5 py-4">
            <p className="text-xs font-medium text-[#BEBBB5]">أنميات {seasonLabelAr}</p>
            <p className="mt-1 font-mono-nums text-2xl font-bold text-[#F5F5F5] tabular-nums">
              {totalSeasonAnime}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#181B22] px-5 py-4">
            <p className="text-xs font-medium text-[#BEBBB5]">الأعمال التي اخترتها</p>
            <p className="mt-1 font-mono-nums text-2xl font-bold text-[#E60066] tabular-nums">
              {wishlistCount}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#181B22] px-5 py-4">
            <p className="text-xs font-medium text-[#BEBBB5]">
              {topCommunityPick ? 'الأكثر انتظارًا في المجتمع' : 'المشاركون في الاستفتاء'}
            </p>
            {topCommunityPick ? (
              <p className="mt-1 text-base font-bold text-[#D4AF65] truncate">
                {topCommunityPick.anime?.title || `#${topCommunityPick.animeId}`}{' '}
                <span className="font-mono-nums text-xs text-[#BEBBB5]">
                  ({topCommunityPick.count} اختيار)
                </span>
              </p>
            ) : (
              <p className="mt-1 font-mono-nums text-2xl font-bold text-[#D4AF65] tabular-nums">
                {communityStats.totalParticipants}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
