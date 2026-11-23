import { ArrowLeft, Users } from 'lucide-react';
import type { CommunityStats } from '../types/anime';
import { getLoadedSiteConfig, getRuntimeMode } from '../utils/api';

interface CommunitySectionProps {
  seasonLabelAr: string;
  stats: CommunityStats;
  onViewAllRankings: () => void;
  onStartSelecting: () => void;
}

export function CommunitySection({
  seasonLabelAr,
  stats,
  onViewAllRankings,
  onStartSelecting,
}: CommunitySectionProps) {
  return (
    <section
      aria-labelledby="community-picks-heading"
      className="border-b border-white/10 bg-[#181B22]"
    >
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <h2
              id="community-picks-heading"
              className="font-display text-2xl font-bold text-[#F5F5F5] sm:text-3xl"
            >
              جمهور أوتاكو في القمة مستني إيه؟
            </h2>
            <p className="max-w-2xl text-sm text-[#BEBBB5]">
              إحصائيات حقيقية ومباشرة من اختيارات زوار الموقع لموسم {seasonLabelAr}. بمجرد إضافة أي أنمي لقائمتك، يُسجل اختيارك تلقائيًا وبشكل مجهول تمامًا دون تسجيل دخول.
            </p>
          </div>

          <button
            type="button"
            onClick={onViewAllRankings}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF65]/50 bg-[#101318] px-4 py-2.5 text-sm font-semibold text-[#D4AF65] hover:bg-[#D4AF65]/10 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <span>صفحة الترتيب الكامل</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-[#1E222B] p-4">
            <p className="text-xs text-[#BEBBB5]">المشاركون في الاستفتاء</p>
            <p className="mt-1 font-mono-nums text-2xl font-bold text-[#F5F5F5] tabular-nums">
              {stats.totalParticipants}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#1E222B] p-4">
            <p className="text-xs text-[#BEBBB5]">إجمالي الاختيارات المسجلة</p>
            <p className="mt-1 font-mono-nums text-2xl font-bold text-[#E60066] tabular-nums">
              {stats.totalSelections}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#1E222B] p-4">
            <p className="text-xs text-[#BEBBB5]">آخر تحديث للإحصائيات</p>
            <p className="mt-1 font-mono-nums text-sm font-semibold text-[#D4AF65]">
              {stats.lastUpdatedAt
                ? new Date(stats.lastUpdatedAt).toLocaleString('ar-EG', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'بانتظار أول مشاركة'}
            </p>
          </div>
        </div>

        {/* Top 10 List */}
        {stats.topPicks.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#101318] p-10 text-center space-y-4">
            <Users className="mx-auto h-8 w-8 text-[#D4AF65]" />
            <p className="font-display text-lg font-bold text-[#F5F5F5]">
              لم تُسجل اختيارات في قاعدة البيانات لهذا الموسم بعد
            </p>
            <p className="mx-auto max-w-md text-sm text-[#BEBBB5]">
              {getRuntimeMode() === 'static' &&
              !getLoadedSiteConfig().communityApiBase &&
              !getLoadedSiteConfig().staticCommunityStatsUrl
                ? 'تعمل النسخة الحالية بشكل ثابت على GitHub Pages بدون خادم تصويت متصل؛ لا نعرض أي أرقام وهمية، ويمكنك ربط communityApiBase أو staticCommunityStatsUrl في config.json لعرض إحصائيات الجمهور.'
                : 'اختر أول أنمي في قائمتك الآن ليظهر ترتيب مجتمع أوتاكو في القمة بأرقام حقيقية ومباشرة.'}
            </p>
            <button
              type="button"
              onClick={onStartSelecting}
              className="rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75] min-h-[44px]"
            >
              ابدأ باختيار أنمياتك
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2" data-testid="community-top10">
            {stats.topPicks.map((entry) => (
              <div
                key={entry.animeId}
                className={`flex items-center gap-3.5 rounded-xl border p-3.5 ${
                  entry.rank <= 3
                    ? 'border-[#D4AF65]/40 bg-[#1E222B]'
                    : 'border-white/10 bg-[#101318]'
                }`}
              >
                <span
                  className={`font-mono-nums w-9 text-center text-lg font-bold tabular-nums ${
                    entry.rank === 1
                      ? 'text-[#D4AF65]'
                      : entry.rank <= 3
                        ? 'text-[#FF1A75]'
                        : 'text-[#BEBBB5]'
                  }`}
                >
                  #{entry.rank}
                </span>

                <div className="h-16 w-12 shrink-0 overflow-hidden rounded-md bg-[#181B22]">
                  {entry.anime?.coverImage && (
                    <img
                      src={entry.anime.coverImage}
                      alt={entry.anime.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="font-display text-sm font-bold text-[#F5F5F5] truncate">
                    {entry.anime?.title || `عمل رقم ${entry.animeId}`}
                  </p>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#E60066]"
                      style={{ width: `${Math.min(100, entry.percentage)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#BEBBB5]">
                    <span className="font-mono-nums tabular-nums">{entry.count} اختيار</span>
                    <span className="font-mono-nums font-semibold text-[#D4AF65] tabular-nums">
                      {entry.percentage}% اهتمام
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
