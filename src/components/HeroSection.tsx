import { ArrowLeft, Check, Plus } from 'lucide-react';
import type { AnimeItem, CommunityStats, SiteContentData } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import { CountdownTimer } from './CountdownTimer';

interface HeroSectionProps {
  seasonKey: string;
  seasonFullLabel: string;
  seasonLabelAr: string;
  totalSeasonAnime: number;
  wishlistCount: number;
  communityStats: CommunityStats;
  featuredAnime: AnimeItem[];
  wishlistIds: number[];
  siteContent?: SiteContentData;
  onStartSelecting: () => void;
  onViewRankings: () => void;
  onToggleWishlist: (animeId: number) => void;
}

export function HeroSection({
  seasonKey,
  seasonFullLabel,
  seasonLabelAr,
  totalSeasonAnime,
  wishlistCount,
  communityStats,
  featuredAnime,
  wishlistIds,
  siteContent,
  onStartSelecting,
  onViewRankings,
  onToggleWishlist,
}: HeroSectionProps) {
  const topCommunityPick = communityStats.topPicks[0];
  const heroTag = siteContent?.heroTag || 'الموسم القادم';
  const heroTitle = siteContent?.heroTitle || 'إيه الأنميات اللي مستنيها الموسم الجاي؟';
  const heroSubtitle =
    siteContent?.heroSubtitle ||
    'اكتشف أنميات الموسم الجديد، اختار الأعمال اللي ناوي تتابعها، وشارك قائمتك مع أصحابك!';
  const heroPrimaryCta = siteContent?.heroPrimaryCta || 'ابدأ اختيار أنمياتك';
  const heroSecondaryCta = siteContent?.heroSecondaryCta || 'شاهد ترتيب الجمهور';

  return (
    <section className="relative overflow-hidden border-b border-[#101318]/10 dark:border-white/[0.08] editorial-hero-glow transition-colors duration-200">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
          {/* Editorial Copy Column */}
          <div className="flex flex-col justify-center space-y-6 lg:col-span-6">
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-sm font-semibold text-[#9A721E] dark:text-[#D4AF65]">
                <span aria-hidden="true" className="h-[1px] w-7 bg-[#9A721E]/75 dark:bg-[#D4AF65]/80" />
                <p>
                  {heroTag}: <span dir="ltr">{seasonFullLabel}</span>
                </p>
              </div>
              <h1 className="font-display text-4xl font-extrabold leading-[1.15] text-[#101318] dark:text-[#F5F5F5] sm:text-5xl lg:text-[3.25rem] text-balance">
                {heroTitle}
              </h1>
            </div>

            <p className="max-w-xl text-base leading-relaxed text-[#4B5563] dark:text-[#BEBBB5] sm:text-lg">
              {heroSubtitle}
            </p>

            <CountdownTimer seasonKey={seasonKey} seasonLabelAr={seasonLabelAr} />

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onStartSelecting}
                className="inline-flex items-center gap-2.5 rounded-lg bg-[#E60066] px-6 py-3.5 text-base font-bold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_12px_28px_-10px_rgba(230,0,102,0.55)] transition-all duration-150 hover:bg-[#FF1A75] hover:-translate-y-0.5 active:scale-[0.98] min-h-[46px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#D4AF65]"
              >
                <span>{heroPrimaryCta}</span>
                <ArrowLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onViewRankings}
                className="inline-flex items-center gap-2 rounded-lg border border-[#101318]/15 bg-white/95 px-5 py-3.5 text-sm font-semibold text-[#101318] transition-all duration-150 hover:border-[#9A721E]/70 hover:text-[#9A721E] dark:border-white/15 dark:bg-[#181B22]/90 dark:text-[#F5F5F5] dark:hover:border-[#D4AF65]/60 dark:hover:text-[#D4AF65] active:scale-[0.98] min-h-[46px] whitespace-nowrap"
              >
                <span>{heroSecondaryCta}</span>
              </button>
            </div>
          </div>

          {/* Visual Showcase Panel */}
          <div className="relative min-h-[300px] lg:min-h-[400px] overflow-hidden rounded-2xl border border-[#101318]/15 dark:border-white/[0.12] bg-[#181B22] surface-elevated lg:col-span-6">
            <img
              src="./src/assets/images/hero_anime_showcase_1795393451746.jpg"
              alt="مشهد إعلان موسم الأنمي الجديد"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#101318] via-[#101318]/65 to-[#101318]/15"
            />
            <div className="relative z-10 flex h-full flex-col justify-end p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center justify-between text-xs text-[#D4AF65]">
                <span className="font-semibold">أبرز أعمال {seasonLabelAr}</span>
                <span className="text-[#BEBBB5]">اختيار سريع</span>
              </div>

              {featuredAnime.length > 0 ? (
                <div className="grid grid-cols-3 gap-3">
                  {featuredAnime.slice(0, 3).map((item) => {
                    const isPicked = wishlistIds.includes(item.id);
                    const { primary } = getDisplayTitle(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onToggleWishlist(item.id)}
                        className={`group relative overflow-hidden rounded-xl border text-right transition-all duration-200 hover:-translate-y-1 ${
                          isPicked
                            ? 'border-[#E60066] ring-1 ring-[#E60066] shadow-[0_12px_24px_-10px_rgba(230,0,102,0.55)]'
                            : 'border-white/15 hover:border-[#D4AF65]/60'
                        }`}
                      >
                        <div className="aspect-[3/4] w-full bg-[#1E222B]">
                          {item.coverImage && (
                            <img
                              src={item.coverImage}
                              alt={primary}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                            />
                          )}
                        </div>
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101318] via-[#101318]/85 to-transparent p-2.5 pt-8">
                          <p className="text-[11px] font-bold text-[#F5F5F5] line-clamp-1">
                            {primary}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#D4AF65]">
                            {isPicked ? (
                              <>
                                <Check className="h-3 w-3 text-[#FF1A75]" />
                                <span className="text-[#FF1A75]">مضاف</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                <span>أضف للقائمة</span>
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

        {/* Full-Width Architectural Horizon KPI Strip */}
        <div className="mt-10 overflow-hidden rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.09] dark:bg-[#181B22]/90 surface-elevated grid grid-cols-1 divide-y divide-[#101318]/10 dark:divide-white/[0.08] sm:grid-cols-3 sm:divide-y-0 sm:divide-x sm:divide-x-reverse transition-colors duration-200">
          <div className="px-6 py-5">
            <p className="text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]">
              أنميات {seasonLabelAr}
            </p>
            <p className="mt-1.5 font-mono-nums text-2xl font-bold text-[#101318] dark:text-[#F5F5F5] tabular-nums">
              {totalSeasonAnime}
            </p>
          </div>

          <div className="px-6 py-5">
            <p className="text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]">
              الأعمال التي اخترتها
            </p>
            <p className="mt-1.5 font-mono-nums text-2xl font-bold text-[#E60066] tabular-nums">
              {wishlistCount}
            </p>
          </div>

          <div className="px-6 py-5">
            <p className="text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]">
              {topCommunityPick ? 'الأكثر انتظارًا في المجتمع' : 'المشاركون في الاستفتاء'}
            </p>
            {topCommunityPick ? (
              <p className="mt-1.5 text-base font-bold text-[#9A721E] dark:text-[#D4AF65] truncate">
                {topCommunityPick.anime?.title || `#${topCommunityPick.animeId}`}{' '}
                <span className="font-mono-nums text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                  ({topCommunityPick.count} اختيار)
                </span>
              </p>
            ) : (
              <p className="mt-1.5 font-mono-nums text-2xl font-bold text-[#9A721E] dark:text-[#D4AF65] tabular-nums">
                {communityStats.totalParticipants}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
