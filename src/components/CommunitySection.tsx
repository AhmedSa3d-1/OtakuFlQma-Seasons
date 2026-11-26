import { AlertCircle, ArrowLeft, Check, Crown, Plus, RefreshCw, Users } from 'lucide-react';
import { memo, useMemo } from 'react';
import type { AnimeItem, CommunityStats } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import { isPublicAnimeItem } from '../utils/communityFilter';

interface CommunitySectionProps {
  seasonLabelAr: string;
  stats: CommunityStats;
  seasonItems?: AnimeItem[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  wishlistIds?: number[];
  onToggleWishlist?: (animeId: number) => void;
  onInspectAnime?: (anime: AnimeItem) => void;
  onViewAllRankings: () => void;
  onStartSelecting: () => void;
}

function CommunitySectionComponent({
  seasonLabelAr,
  stats,
  seasonItems = [],
  loading = false,
  error = null,
  onRetry,
  wishlistIds = [],
  onToggleWishlist,
  onInspectAnime,
  onViewAllRankings,
  onStartSelecting,
}: CommunitySectionProps) {
  const itemById = useMemo(() => {
    const map = new Map<number, AnimeItem>();
    for (const item of seasonItems) {
      if (isPublicAnimeItem(item)) {
        map.set(item.id, item);
      }
    }
    return map;
  }, [seasonItems]);

  // Strictly match against currently published Firestore seasonItems and never render hidden/missing IDs
  const verifiedTopPicks = useMemo(() => {
    if (loading || error) return [];
    return stats.topPicks.filter((entry) => itemById.has(entry.animeId));
  }, [loading, error, stats.topPicks, itemById]);

  return (
    <section
      aria-labelledby="community-picks-heading"
      className="border-b border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#1E222B] transition-colors duration-200"
    >
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-xs font-bold text-[#9A721E] dark:text-[#D4AF37]">
              <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>نبض وتصويت المجتمع</span>
            </div>
            <h2
              id="community-picks-heading"
              className="font-display text-2xl font-extrabold text-[#101318] dark:text-[#FFFFFF] sm:text-3xl text-balance"
            >
              ترتيب اختيارات جمهور أوتاكو في القمة
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#434956] dark:text-[#D4D2CD]">
              إحصائيات حقيقية ومباشرة من اختيارات زوار المنصة لموسم {seasonLabelAr}. أضف أنمياتك لقائمتك وثبّت صوتك بشكل مجهول دون تسجيل دخول.
            </p>
            {stats.votingOpen === false && (
              <p className="text-xs font-semibold text-amber-700 dark:text-[#F2D27A]">
                التصويت لهذا الموسم مغلق حاليًا وتُعرض النتائج النهائية فقط.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onViewAllRankings}
            className="inline-flex items-center gap-2 rounded-lg border border-[#9A721E]/45 bg-[#F5F6F8] px-4 py-2.5 text-sm font-semibold text-[#9A721E] transition-colors duration-150 hover:border-[#9A721E] hover:bg-[#9A721E]/10 dark:border-[#D4AF37]/45 dark:bg-[#252A35] dark:text-[#F2D27A] dark:hover:border-[#D4AF37] dark:hover:bg-[#D4AF37]/10 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <span>صفحة الترتيب الكامل</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        {/* Unified Summary Bar */}
        <div className="overflow-hidden rounded-2xl border border-[#101318]/10 bg-[#F5F6F8] dark:border-white/[0.08] dark:bg-[#101318]/90 surface-elevated grid grid-cols-1 divide-y divide-[#101318]/10 dark:divide-white/[0.08] sm:grid-cols-3 sm:divide-y-0 sm:divide-x sm:divide-x-reverse">
          <div className="px-6 py-4">
            <p className="text-xs text-[#646B7A] dark:text-[#9297A2]">المشاركون في التصويت</p>
            <p className="mt-1 font-mono-nums text-2xl font-extrabold text-[#101318] dark:text-[#FFFFFF] tabular-nums">
              {loading ? '...' : error ? '—' : stats.totalParticipants}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-[#646B7A] dark:text-[#9297A2]">إجمالي الأصوات المسجلة</p>
            <p className="mt-1 font-mono-nums text-2xl font-extrabold text-[#E60066] dark:text-[#FF1A75] tabular-nums">
              {loading ? '...' : error ? '—' : stats.totalSelections}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-[#646B7A] dark:text-[#9297A2]">آخر تحديث للإحصائيات</p>
            <p className="mt-1 font-mono-nums text-sm font-semibold text-[#9A721E] dark:text-[#D4AF37]">
              {loading
                ? 'جارٍ التحميل...'
                : error
                  ? 'غير متاح'
                  : stats.lastUpdatedAt
                    ? new Date(stats.lastUpdatedAt).toLocaleString('ar-EG', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : 'بانتظار أول مشاركة'}
            </p>
          </div>
        </div>

        {/* Loading / Error / Empty / Top 10 List */}
        {loading ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2" data-testid="community-loading">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-xl border border-[#101318]/10 bg-[#F5F6F8] dark:border-white/[0.08] dark:bg-[#252A35]"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            data-testid="community-error"
            className="rounded-2xl border border-[#E60066]/40 bg-[#F5F6F8] dark:bg-[#252A35] p-8 text-center space-y-4 surface-elevated"
          >
            <AlertCircle className="mx-auto h-8 w-8 text-[#E60066]" />
            <p className="font-display text-base font-bold text-[#101318] dark:text-[#FFFFFF]">
              {error}
            </p>
            <button
              type="button"
              onClick={() => (onRetry ? onRetry() : window.location.reload())}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        ) : verifiedTopPicks.length === 0 ? (
          <div className="rounded-2xl border border-[#101318]/10 bg-[#F5F6F8] dark:border-white/[0.08] dark:bg-[#252A35] p-10 text-center space-y-4 surface-elevated">
            <Users className="mx-auto h-8 w-8 text-[#9A721E] dark:text-[#D4AF37]" />
            <p className="font-display text-lg font-bold text-[#101318] dark:text-[#FFFFFF]">
              لم تُسجل اختيارات في قاعدة البيانات لهذا الموسم بعد
            </p>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-[#434956] dark:text-[#D4D2CD]">
              اختر أول أنمي في قائمتك الآن ليظهر ترتيب مجتمع أوتاكو في القمة بأرقام حقيقية ومباشرة.
            </p>
            <button
              type="button"
              onClick={onStartSelecting}
              className="rounded-lg bg-[#E60066] px-6 py-2.5 text-sm font-bold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)] transition-all duration-150 hover:bg-[#FF1A75] active:scale-[0.98] min-h-[44px]"
            >
              ابدأ باختيار أنمياتك
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2" data-testid="community-top10">
            {verifiedTopPicks.map((entry) => {
              const matchedItem = itemById.get(entry.animeId)!;
              const liveTitle = getDisplayTitle(matchedItem).primary;
              const liveCover = matchedItem.coverImage ?? entry.anime?.coverImage ?? null;
              const isPicked = wishlistIds.includes(entry.animeId);
              const isCrownRank = entry.rank === 1;
              const isPodiumRank = entry.rank <= 3;

              return (
                <div
                  key={entry.animeId}
                  data-anime-id={entry.animeId}
                  className={`flex items-center gap-3.5 rounded-xl border p-4 transition-all duration-150 ${
                    isCrownRank
                      ? 'border-[#9A721E]/60 bg-[#FAF6EB] dark:border-[#D4AF37]/65 dark:bg-[#252A35] surface-elevated'
                      : isPodiumRank
                        ? 'border-[#E60066]/40 bg-[#F5F6F8] dark:bg-[#252A35]'
                        : 'border-[#101318]/10 bg-[#F5F6F8] dark:border-white/[0.08] dark:bg-[#101318]/75'
                  }`}
                >
                  <div className="flex w-9 flex-col items-center justify-center shrink-0">
                    {isCrownRank && (
                      <Crown
                        className="h-4 w-4 text-[#9A721E] dark:text-[#D4AF37] mb-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`font-mono-nums text-center text-base sm:text-lg font-extrabold tabular-nums ${
                        isCrownRank
                          ? 'text-[#9A721E] dark:text-[#F2D27A]'
                          : isPodiumRank
                            ? 'text-[#E60066] dark:text-[#FF1A75]'
                            : 'text-[#646B7A] dark:text-[#9297A2]'
                      }`}
                    >
                      #{entry.rank}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!onInspectAnime}
                    onClick={() => onInspectAnime?.(matchedItem)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-right disabled:cursor-default group"
                  >
                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-[#E5E7EB] dark:bg-[#1E222B]">
                      {liveCover && (
                        <img
                          src={liveCover}
                          alt={liveTitle}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="font-display text-sm font-bold text-[#101318] dark:text-[#FFFFFF] truncate group-hover:text-[#E60066] dark:group-hover:text-[#FF1A75] transition-colors">
                        {liveTitle}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101318]/10 dark:bg-white/10">
                        <div
                          className={`h-full rounded-full transition-[width] duration-500 ease-out ${
                            isCrownRank
                              ? 'bg-gradient-to-l from-[#D4AF37] to-[#F2D27A]'
                              : 'bg-gradient-to-l from-[#E60066] to-[#FF1A75]'
                          }`}
                          style={{ width: `${Math.min(100, entry.percentage)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#646B7A] dark:text-[#9297A2]">
                        <span className="font-mono-nums tabular-nums">{entry.count} صوت</span>
                        <span
                          className={`font-mono-nums font-semibold tabular-nums ${
                            isCrownRank
                              ? 'text-[#9A721E] dark:text-[#F2D27A]'
                              : 'text-[#E60066] dark:text-[#FF1A75]'
                          }`}
                        >
                          {entry.percentage}% اهتمام
                        </span>
                      </div>
                    </div>
                  </button>

                  {onToggleWishlist && (
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(entry.animeId)}
                      aria-label={isPicked ? 'إزالة من قائمتي' : 'أضف لقائمتي'}
                      title={isPicked ? 'تمت الإضافة لقائمتي' : 'أضف لقائمتي'}
                      className={`flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        isPicked
                          ? 'border-[#E60066] bg-[#E60066] text-white'
                          : 'border-[#101318]/12 bg-white text-[#101318] hover:border-[#E60066] hover:text-[#E60066] dark:border-white/[0.1] dark:bg-[#1E222B] dark:text-[#FFFFFF] dark:hover:border-[#FF1A75] dark:hover:text-[#FF1A75]'
                      }`}
                    >
                      {isPicked ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export const CommunitySection = memo(CommunitySectionComponent);
