import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Info,
  Plus,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { AnimeItem, CommunityStats, SiteContentData } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import { getReleaseStatusMeta, translateGenre, WEEKDAY_LABELS_AR } from '../utils/season';
import { CountdownTimer } from './CountdownTimer';

interface HeroSectionProps {
  seasonKey: string;
  seasonFullLabel: string;
  seasonLabelAr: string;
  totalSeasonAnime: number;
  airingAnimeCount: number;
  upcomingAnimeCount: number;
  wishlistCount: number;
  communityStats: CommunityStats;
  featuredAnime: AnimeItem[];
  wishlistIds: number[];
  siteContent?: SiteContentData;
  seasonLoading?: boolean;
  seasonError?: string | null;
  onStartSelecting: () => void;
  onViewSchedule: () => void;
  onViewRankings: () => void;
  onToggleWishlist: (animeId: number) => void;
  onInspectAnime?: (anime: AnimeItem) => void;
}

import fallbackHeroImg from '../assets/images/hero_anime_showcase_1795393451746.jpg';

const FALLBACK_HERO_BACKDROP = fallbackHeroImg;

export function HeroSection({
  seasonKey,
  seasonFullLabel,
  seasonLabelAr,
  totalSeasonAnime,
  airingAnimeCount,
  upcomingAnimeCount,
  communityStats,
  featuredAnime,
  wishlistIds,
  siteContent,
  seasonLoading = false,
  seasonError = null,
  onStartSelecting,
  onViewSchedule,
  onViewRankings,
  onToggleWishlist,
  onInspectAnime,
}: HeroSectionProps) {
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  const spotlightList = featuredAnime.slice(0, 4);
  const safeIndex = spotlightList.length > 0 ? spotlightIndex % spotlightList.length : 0;
  const activeSpotlight = spotlightList[safeIndex] ?? null;

  useEffect(() => {
    setSpotlightIndex(0);
  }, [seasonKey]);

  useEffect(() => {
    if (spotlightList.length <= 1) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % spotlightList.length);
    }, 7500);
    return () => window.clearInterval(timer);
  }, [spotlightList.length]);

  const topCommunityPick = communityStats.topPicks[0];
  const heroTag = siteContent?.heroTag || 'الموسم الحالي';
  const heroTitle = siteContent?.heroTitle || 'من القمة نتابع عالم الأنمي';
  const heroSubtitle =
    siteContent?.heroSubtitle ||
    'دليلك العربي الشامل لأنميات الموسم: استكشف الأعمال، تابع جدول البث الأسبوعي، وصوّت لأنمياتك المنتظرة مع مجتمع أوتاكو في القمة.';
  const heroPrimaryCta = siteContent?.heroPrimaryCta || 'استكشف أنميات الموسم';

  const spotlightTitle = activeSpotlight ? getDisplayTitle(activeSpotlight) : null;
  const spotlightEnglish = activeSpotlight
    ? (activeSpotlight.title.english || activeSpotlight.title.romaji || '').trim()
    : '';
  const spotlightArtwork =
    activeSpotlight?.bannerImage || activeSpotlight?.coverImage || FALLBACK_HERO_BACKDROP;
  const spotlightGenresText = activeSpotlight?.genres
    .slice(0, 3)
    .map(translateGenre)
    .join(' · ');
  const spotlightRelease = activeSpotlight
    ? getReleaseStatusMeta(
        activeSpotlight.startDate,
        activeSpotlight.datePrecision,
        activeSpotlight.broadcastOverride
      )
    : null;
  const isSpotlightPicked = activeSpotlight ? wishlistIds.includes(activeSpotlight.id) : false;

  return (
    <section className="relative overflow-hidden border-b border-[#101318]/10 dark:border-white/[0.08] editorial-hero-glow transition-colors duration-200">
      {/* Subtle Ambient Backdrop Texture */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.06] dark:opacity-[0.16]">
        <AnimatePresence initial={false} mode="wait">
          <motion.img
            key={spotlightArtwork}
            src={spotlightArtwork}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="h-full w-full object-cover object-center blur-2xl scale-105"
          />
        </AnimatePresence>
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
          {/* Editorial Copy Column */}
          <div className="flex flex-col justify-center space-y-5 lg:col-span-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#9A721E] dark:text-[#D4AF37]">
                <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  OTAKUFLQMA · {heroTag}: <span dir="ltr">{seasonFullLabel}</span>
                </p>
              </div>
              <h1 className="font-display text-3xl font-extrabold leading-[1.15] text-[#101318] dark:text-[#FFFFFF] sm:text-5xl lg:text-[3.15rem] text-balance">
                {heroTitle}
              </h1>
            </div>

            <p className="max-w-xl text-sm leading-relaxed text-[#434956] dark:text-[#D4D2CD] sm:text-base">
              {heroSubtitle}
            </p>

            <CountdownTimer seasonKey={seasonKey} seasonLabelAr={seasonLabelAr} />

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onStartSelecting}
                className="inline-flex items-center gap-2.5 rounded-lg bg-[#E60066] px-6 py-3.5 text-sm sm:text-base font-bold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_12px_28px_-10px_rgba(230,0,102,0.58)] transition-all duration-150 hover:bg-[#FF1A75] hover:-translate-y-0.5 active:scale-[0.98] min-h-[46px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
              >
                <span>{heroPrimaryCta}</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onViewSchedule}
                className="inline-flex items-center gap-2 rounded-lg border border-[#101318]/15 bg-white/95 px-5 py-3.5 text-sm font-semibold text-[#101318] transition-all duration-150 hover:border-[#E60066] hover:text-[#E60066] dark:border-white/[0.12] dark:bg-[#1E222B] dark:text-[#FFFFFF] dark:hover:border-[#FF1A75] dark:hover:text-[#FF1A75] active:scale-[0.98] min-h-[46px] whitespace-nowrap"
              >
                <CalendarDays className="h-4 w-4 text-[#9A721E] dark:text-[#D4AF37]" aria-hidden="true" />
                <span>جدول البث الأسبوعي</span>
              </button>
            </div>
          </div>

          {/* Cinematic Featured Spotlight Panel */}
          <div className="relative flex min-h-[380px] sm:min-h-[430px] flex-col justify-between overflow-hidden rounded-2xl border border-[#101318]/15 dark:border-white/[0.08] bg-[#1E222B] surface-elevated lg:col-span-6">
            <AnimatePresence initial={false} mode="wait">
              <motion.img
                key={activeSpotlight ? `hero-spot-${activeSpotlight.id}` : 'hero-fallback'}
                src={spotlightArtwork}
                alt={spotlightTitle ? spotlightTitle.primary : 'مشهد إعلان موسم الأنمي الجديد'}
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                initial={{ opacity: 0.35 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0.35 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0 h-full w-full object-cover object-top"
              />
            </AnimatePresence>

            {/* Cinematic Scrim */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#101318] via-[#101318]/72 to-[#101318]/25"
            />

            {/* Top Spotlight Header Controls */}
            <div className="relative z-10 flex items-center justify-between gap-3 p-4 sm:p-5">
              <div className="inline-flex items-center gap-2 rounded-lg bg-[#101318]/75 px-3 py-1.5 text-xs font-bold text-[#F2D27A] backdrop-blur-md">
                <Crown className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                <span>واجهة {seasonLabelAr}</span>
              </div>

              {spotlightList.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="العمل المميز السابق"
                    onClick={() =>
                      setSpotlightIndex(
                        (prev) => (prev - 1 + spotlightList.length) % spotlightList.length
                      )
                    }
                    className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/15 bg-[#101318]/80 text-[#FFFFFF] backdrop-blur-md transition-colors hover:border-[#D4AF37] hover:text-[#F2D27A]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="العمل المميز التالي"
                    onClick={() =>
                      setSpotlightIndex((prev) => (prev + 1) % spotlightList.length)
                    }
                    className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/15 bg-[#101318]/80 text-[#FFFFFF] backdrop-blur-md transition-colors hover:border-[#D4AF37] hover:text-[#F2D27A]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Spotlight Info + Switcher Thumbnails */}
            <div className="relative z-10 flex flex-col justify-end p-4 sm:p-6 space-y-4">
              {activeSpotlight && spotlightTitle ? (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#FFFFFF] line-clamp-1">
                      {spotlightTitle.primary}
                    </h2>
                    {spotlightEnglish && spotlightEnglish !== spotlightTitle.primary && (
                      <p
                        dir="ltr"
                        className="font-condensed text-xs sm:text-sm font-bold uppercase tracking-[0.04em] text-[#D4D2CD] line-clamp-1 text-right"
                      >
                        {spotlightEnglish}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[#D4D2CD]">
                      {activeSpotlight.weekday !== 'tba' && (
                        <>
                          <span className="font-bold text-[#F2D27A]">
                            {WEEKDAY_LABELS_AR[activeSpotlight.weekday]}
                          </span>
                          <span aria-hidden="true" className="text-white/35">·</span>
                        </>
                      )}
                      {spotlightRelease && (
                        <span>{spotlightRelease.dateText}</span>
                      )}
                      {spotlightGenresText && (
                        <>
                          <span aria-hidden="true" className="text-white/35">·</span>
                          <span>{spotlightGenresText}</span>
                        </>
                      )}
                      {activeSpotlight.episodes && (
                        <>
                          <span aria-hidden="true" className="text-white/35">·</span>
                          <span className="font-mono-nums">{activeSpotlight.episodes} حلقة</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(activeSpotlight.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold min-h-[44px] sm:min-h-[40px] transition-all duration-150 whitespace-nowrap ${
                        isSpotlightPicked
                          ? 'border border-[#E60066] bg-[#101318]/90 text-[#FF1A75]'
                          : 'bg-[#E60066] text-white hover:bg-[#FF1A75]'
                      }`}
                    >
                      {isSpotlightPicked ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>مضاف لقائمتي</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>أضف لقائمتي</span>
                        </>
                      )}
                    </button>

                    {onInspectAnime && (
                      <button
                        type="button"
                        onClick={() => onInspectAnime(activeSpotlight)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#101318]/80 px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] backdrop-blur-md transition-colors hover:border-[#D4AF37] hover:text-[#F2D27A] min-h-[44px] sm:min-h-[40px] whitespace-nowrap"
                      >
                        <Info className="h-3.5 w-3.5" />
                        <span>التفاصيل الكاملة</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#9297A2]">
                  اختر أعمالك المفضلة وأنشئ بطاقة الستوري الخاصة بك.
                </p>
              )}

              {/* Quick Switcher Thumbnails */}
              {spotlightList.length > 0 && (
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {spotlightList.map((item, idx) => {
                    const isPicked = wishlistIds.includes(item.id);
                    const isFocused = idx === safeIndex;
                    const { primary } = getDisplayTitle(item);
                    return (
                      <div
                        key={item.id}
                        className={`group relative overflow-hidden rounded-xl border transition-all duration-200 ${
                          isFocused
                            ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/70'
                            : isPicked
                              ? 'border-[#E60066]/80'
                              : 'border-white/15 hover:border-white/35'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSpotlightIndex(idx)}
                          aria-label={`معاينة ${primary}`}
                          className="block w-full text-right"
                        >
                          <div className="aspect-[16/10] sm:aspect-[3/2] w-full bg-[#252A35]">
                            {item.coverImage ? (
                              <img
                                src={item.coverImage}
                                alt={primary}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center p-2 text-[10px] font-bold text-[#9297A2] line-clamp-2">
                                {primary}
                              </div>
                            )}
                          </div>
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101318] via-[#101318]/85 to-transparent p-1.5 pt-4">
                            <p className="text-[10px] font-bold text-[#FFFFFF] line-clamp-1">
                              {primary}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWishlist(item.id);
                          }}
                          aria-label={isPicked ? `إزالة ${primary} من القائمة` : `إضافة ${primary} للقائمة`}
                          className="absolute top-0 left-0 flex h-11 w-11 items-start justify-start p-1 focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                        >
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-md text-white transition-colors ${
                              isPicked
                                ? 'bg-[#E60066] shadow-sm'
                                : 'bg-[#101318]/80 border border-white/20 hover:bg-[#E60066]'
                            }`}
                          >
                            {isPicked ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Seasonal Statistics Strip */}
        <div
          data-testid="seasonal-statistics-strip"
          className="mt-8 overflow-hidden rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#1E222B] surface-elevated grid grid-cols-2 divide-y divide-[#101318]/10 dark:divide-white/[0.08] lg:grid-cols-4 lg:divide-y-0 lg:divide-x lg:divide-x-reverse transition-colors duration-200"
        >
          <div className="px-5 py-4 sm:px-6 sm:py-5">
            <p className="text-xs font-medium text-[#646B7A] dark:text-[#9297A2]">
              إجمالي أنميات {seasonLabelAr}
            </p>
            <p className="mt-1.5 font-mono-nums text-2xl font-extrabold text-[#101318] dark:text-[#FFFFFF] tabular-nums">
              {seasonLoading ? '...' : seasonError ? '—' : totalSeasonAnime}
            </p>
          </div>

          <div className="px-5 py-4 sm:px-6 sm:py-5 border-r border-[#101318]/10 dark:border-white/[0.08] lg:border-r-0">
            <p className="text-xs font-medium text-[#646B7A] dark:text-[#9297A2]">
              يُعرض حاليًا
            </p>
            <p className="mt-1.5 font-mono-nums text-2xl font-extrabold text-[#E60066] dark:text-[#FF1A75] tabular-nums">
              {seasonLoading ? '...' : seasonError ? '—' : airingAnimeCount}
            </p>
          </div>

          <div className="px-5 py-4 sm:px-6 sm:py-5">
            <p className="text-xs font-medium text-[#646B7A] dark:text-[#9297A2]">
              قادم قريبًا
            </p>
            <p className="mt-1.5 font-mono-nums text-2xl font-extrabold text-[#101318] dark:text-[#D4D2CD] tabular-nums">
              {seasonLoading ? '...' : seasonError ? '—' : upcomingAnimeCount}
            </p>
          </div>

          <button
            type="button"
            onClick={onViewRankings}
            className="px-5 py-4 sm:px-6 sm:py-5 text-right border-r border-[#101318]/10 dark:border-white/[0.08] lg:border-r-0 transition-colors hover:bg-[#101318]/[0.02] dark:hover:bg-white/[0.02]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#646B7A] dark:text-[#9297A2]">
                أصوات الجمهور
              </p>
              <Crown className="h-3.5 w-3.5 text-[#9A721E] dark:text-[#D4AF37]" aria-hidden="true" />
            </div>
            {seasonLoading ? (
              <p className="mt-1.5 text-sm font-semibold text-[#646B7A] dark:text-[#9297A2]">
                جارٍ التحميل...
              </p>
            ) : seasonError ? (
              <p className="mt-1.5 text-sm font-semibold text-[#E60066]">—</p>
            ) : (
              <div className="mt-1.5 space-y-0.5">
                <p className="font-mono-nums text-2xl font-extrabold text-[#9A721E] dark:text-[#D4AF37] tabular-nums">
                  {communityStats.totalSelections}
                </p>
                {topCommunityPick && (
                  <p className="text-[11px] font-semibold text-[#434956] dark:text-[#D4D2CD] truncate">
                    المتصدر: {topCommunityPick.anime?.title || `#${topCommunityPick.animeId}`}
                  </p>
                )}
              </div>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
