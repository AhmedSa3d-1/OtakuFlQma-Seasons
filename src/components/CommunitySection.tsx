import { AlertCircle, ArrowLeft, Check, Plus, RefreshCw, Users } from 'lucide-react';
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
      className="border-b border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] transition-colors duration-200"
    >
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-3 text-xs font-semibold text-[#9A721E] dark:text-[#D4AF65]">
              <span aria-hidden="true" className="h-[1px] w-6 bg-[#9A721E]/75 dark:bg-[#D4AF65]/80" />
              <span>نبض المجتمع</span>
            </div>
            <h2
              id="community-picks-heading"
              className="font-display text-2xl font-bold text-[#101318] dark:text-[#F5F5F5] sm:text-3xl text-balance"
            >
              جمهور أوتاكو في القمة مستني إيه؟
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#4B5563] dark:text-[#A5A7AE]">
              إحصائيات حقيقية ومباشرة من اختيارات زوار الموقع لموسم {seasonLabelAr}. بمجرد إضافة أي أنمي لقائمتك، يُسجل اختيارك تلقائيًا وبشكل مجهول تمامًا دون تسجيل دخول.
            </p>
            {stats.votingOpen === false && (
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                التصويت لهذا الموسم مغلق حاليًا وتُعرض النتائج النهائية فقط.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onViewAllRankings}
            className="inline-flex items-center gap-2 rounded-lg border border-[#9A721E]/45 bg-[#F6F7F9] px-4 py-2.5 text-sm font-semibold text-[#9A721E] transition-colors duration-150 hover:border-[#9A721E] hover:bg-[#9A721E]/10 dark:border-[#D4AF65]/45 dark:bg-[#222630] dark:text-[#D4AF65] dark:hover:border-[#D4AF65] dark:hover:bg-[#D4AF65]/10 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <span>صفحة الترتيب الكامل</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        {/* Unified Horizon Summary Bar */}
        <div className="overflow-hidden rounded-2xl border border-[#101318]/10 bg-[#F6F7F9] dark:border-white/[0.08] dark:bg-[#101318]/90 surface-elevated grid grid-cols-1 divide-y divide-[#101318]/10 dark:divide-white/[0.08] sm:grid-cols-3 sm:divide-y-0 sm:divide-x sm:divide-x-reverse">
          <div className="px-6 py-4">
            <p className="text-xs text-[#4B5563] dark:text-[#A5A7AE]">المشاركون في الاستفتاء</p>
            <p className="mt-1 font-mono-nums text-2xl font-bold text-[#101318] dark:text-[#F5F5F5] tabular-nums">
              {loading ? '...' : error ? '—' : stats.totalParticipants}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-[#4B5563] dark:text-[#A5A7AE]">إجمالي الاختيارات المسجلة</p>
            <p className="mt-1 font-mono-nums text-2xl font-bold text-[#E60066] tabular-nums">
              {loading ? '...' : error ? '—' : stats.totalSelections}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-[#4B5563] dark:text-[#A5A7AE]">آخر تحديث للإحصائيات</p>
            <p className="mt-1 font-mono-nums text-sm font-semibold text-[#9A721E] dark:text-[#D4AF65]">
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
                className="h-24 animate-pulse rounded-xl border border-[#101318]/10 bg-[#F6F7F9] dark:border-white/[0.08] dark:bg-[#101318]"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            data-testid="community-error"
            className="rounded-2xl border border-[#E60066]/40 bg-[#F6F7F9] dark:bg-[#101318] p-8 text-center space-y-4 surface-elevated"
          >
            <AlertCircle className="mx-auto h-8 w-8 text-[#E60066]" />
            <p className="font-display text-base font-bold text-[#101318] dark:text-[#F5F5F5]">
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
          <div className="rounded-2xl border border-[#101318]/10 bg-[#F6F7F9] dark:border-white/[0.08] dark:bg-[#101318] p-10 text-center space-y-4 surface-elevated">
            <Users className="mx-auto h-8 w-8 text-[#9A721E] dark:text-[#D4AF65]" />
            <p className="font-display text-lg font-bold text-[#101318] dark:text-[#F5F5F5]">
              لم تُسجل اختيارات في قاعدة البيانات لهذا الموسم بعد
            </p>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-[#4B5563] dark:text-[#A5A7AE]">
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
              return (
                <div
                  key={entry.animeId}
                  data-anime-id={entry.animeId}
                  className={`flex items-center gap-3.5 rounded-xl border p-4 transition-all duration-150 ${
                    entry.rank === 1
                      ? 'border-[#9A721E]/55 bg-[#EFF1F5] dark:border-[#D4AF65]/50 dark:bg-[#222630] surface-elevated'
                      : entry.rank <= 3
                        ? 'border-[#E60066]/35 bg-[#EFF1F5] dark:bg-[#222630]'
                        : 'border-[#101318]/10 bg-[#F6F7F9] dark:border-white/[0.08] dark:bg-[#101318]'
                  }`}
                >
                  <span
                    className={`font-mono-nums w-8 text-center text-base sm:text-lg font-bold tabular-nums shrink-0 ${
                      entry.rank === 1
                        ? 'text-[#9A721E] dark:text-[#D4AF65]'
                        : entry.rank <= 3
                          ? 'text-[#C80058] dark:text-[#FF1A75]'
                          : 'text-[#4B5563] dark:text-[#A5A7AE]'
                    }`}
                  >
                    #{entry.rank}
                  </span>

                  <button
                    type="button"
                    disabled={!onInspectAnime}
                    onClick={() => onInspectAnime?.(matchedItem)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-right disabled:cursor-default group"
                  >
                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-[#E5E7EB] dark:bg-[#181B22]">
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
                      <p className="font-display text-sm font-bold text-[#101318] dark:text-[#F5F5F5] truncate group-hover:text-[#E60066] dark:group-hover:text-[#FF4D94] transition-colors">
                        {liveTitle}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101318]/10 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-l from-[#E60066] to-[#FF1A75]"
                          style={{ width: `${Math.min(100, entry.percentage)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#4B5563] dark:text-[#A5A7AE]">
                        <span className="font-mono-nums tabular-nums">{entry.count} اختيار</span>
                        <span className="font-mono-nums font-semibold text-[#9A721E] dark:text-[#D4AF65] tabular-nums">
                          {entry.percentage}% اهتمام
                        </span>
                      </div>
                    </div>
                  </button>

                  {onToggleWishlist && (
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(entry.animeId)}
                      aria-label={isPicked ? 'إزالة من قائمتي' : 'أضيف لقائمتي'}
                      title={isPicked ? 'تمت الإضافة لقائمتي' : 'أضيف لقائمتي'}
                      className={`flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        isPicked
                          ? 'border-[#E60066] bg-[#E60066] text-white'
                          : 'border-[#101318]/12 bg-white text-[#101318] hover:border-[#E60066] hover:text-[#E60066] dark:border-white/[0.1] dark:bg-[#181B22] dark:text-[#F5F5F5] dark:hover:border-[#FF1A75] dark:hover:text-[#FF4D94]'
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
