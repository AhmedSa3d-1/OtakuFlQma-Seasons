import {
  AlertCircle,
  Check,
  Crown,
  Download,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Tv,
} from 'lucide-react';
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { testConnection } from '../firebase';
import type { AnimeItem, CommunityStats } from '../types/anime';
import { normalizeSearchText } from '../utils/animeFilter';
import { fetchCommunityStats, fetchSeasonData } from '../utils/api';
import { reconcileCommunityStatsWithSeasonItems } from '../utils/communityFilter';
import { formatSeasonOption, parseSeasonKey, translateGenre, type SeasonOption } from '../utils/season';

interface RankingsViewProps {
  seasons: SeasonOption[];
  initialSeasonKey: string;
  customLogoUrl?: string | null;
  activeSeasonKey?: string;
  sharedSeasonItems?: AnimeItem[];
  sharedCommunityStats?: CommunityStats;
  sharedSeasonLoading?: boolean;
  sharedCommunityLoading?: boolean;
  sharedError?: string | null;
  onRefreshActiveSeason?: () => void;
  wishlistIds?: number[];
  onToggleWishlist?: (animeId: number) => void;
  onRegisterVote?: () => void;
  hasVoted?: boolean;
  onExploreAnime?: () => void;
}

export function RankingsView({
  seasons,
  initialSeasonKey,
  customLogoUrl,
  activeSeasonKey,
  sharedSeasonItems,
  sharedCommunityStats,
  sharedSeasonLoading = false,
  sharedCommunityLoading = false,
  sharedError = null,
  onRefreshActiveSeason,
  wishlistIds = [],
  onToggleWishlist,
  onRegisterVote,
  hasVoted = false,
  onExploreAnime,
}: RankingsViewProps) {
  const [seasonKey, setSeasonKey] = useState(initialSeasonKey);
  const [remoteStats, setRemoteStats] = useState<CommunityStats | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [graphicFormat, setGraphicFormat] = useState<'post_1080x1350' | 'story_1080x1920'>(
    'post_1080x1350'
  );
  const [graphicUrl, setGraphicUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const isUsingSharedActiveSeason =
    Boolean(activeSeasonKey) &&
    seasonKey === activeSeasonKey &&
    sharedSeasonItems !== undefined &&
    sharedCommunityStats !== undefined;

  const selectedSeason = useMemo(() => {
    const found = seasons.find((s) => s.key === seasonKey) ?? seasons[0];
    if (found) return found;
    const parsed = parseSeasonKey(seasonKey);
    return formatSeasonOption(parsed.season, parsed.year);
  }, [seasons, seasonKey]);

  const sharedReconciledStats = useMemo(() => {
    if (!isUsingSharedActiveSeason || !sharedCommunityStats || !sharedSeasonItems) {
      return null;
    }
    return reconcileCommunityStatsWithSeasonItems(sharedCommunityStats, sharedSeasonItems, {
      seasonReady: !sharedSeasonLoading,
    });
  }, [isUsingSharedActiveSeason, sharedCommunityStats, sharedSeasonItems, sharedSeasonLoading]);

  const loadRemoteSeasonAndStats = useCallback(
    async (key: string, showLoading = false, forceServer = false) => {
      if (showLoading) {
        setRemoteLoading(true);
      }
      try {
        const [statsRes, seasonRes] = await Promise.all([
          fetchCommunityStats(key, { forceServer }),
          fetchSeasonData(key, { forceServer }),
        ]);
        const reconciled = reconcileCommunityStatsWithSeasonItems(statsRes, seasonRes.items, {
          seasonReady: true,
        });
        setRemoteStats(reconciled);
        setRemoteError(null);
      } catch (err) {
        setRemoteStats(null);
        setRemoteError(
          (err as Error)?.message ||
            'تعذر الاتصال بقاعدة البيانات السحابية (Firestore) لتحميل ترتيب الجمهور.'
        );
      } finally {
        setRemoteLoading(false);
      }
    },
    []
  );

  const pollRemoteCommunityOnly = useCallback(async (key: string) => {
    try {
      const [statsRes, cachedSeasonRes] = await Promise.all([
        fetchCommunityStats(key, { forceServer: true }),
        fetchSeasonData(key),
      ]);
      const reconciled = reconcileCommunityStatsWithSeasonItems(statsRes, cachedSeasonRes.items, {
        seasonReady: true,
      });
      setRemoteStats(reconciled);
      setRemoteError(null);
    } catch {
      // Preserve last verified stats during transient background refresh failures
    }
  }, []);

  useEffect(() => {
    if (seasons.length === 0) {
      if (seasonKey !== '') setSeasonKey('');
      return;
    }
    if (!seasons.some((s) => s.key === seasonKey)) {
      setSeasonKey(seasons[0].key);
    }
  }, [seasons, seasonKey]);

  useEffect(() => {
    setGraphicUrl(null);
    if (!seasonKey || isUsingSharedActiveSeason) {
      return;
    }
    void loadRemoteSeasonAndStats(seasonKey, true, false);
  }, [seasonKey, isUsingSharedActiveSeason, loadRemoteSeasonAndStats]);

  // Visibility-gated 60s community-only refresh for non-active seasons when voting is open
  const remoteVotingOpen = remoteStats?.votingOpen !== false;
  useEffect(() => {
    if (isUsingSharedActiveSeason || !remoteVotingOpen) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void pollRemoteCommunityOnly(seasonKey);
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [isUsingSharedActiveSeason, remoteVotingOpen, seasonKey, pollRemoteCommunityOnly]);

  const stats = isUsingSharedActiveSeason ? sharedReconciledStats : remoteStats;
  const loading = isUsingSharedActiveSeason
    ? sharedCommunityLoading || sharedSeasonLoading
    : remoteLoading;
  const error = isUsingSharedActiveSeason ? sharedError : remoteError;

  const handleManualRefresh = () => {
    void testConnection(true);
    if (isUsingSharedActiveSeason && onRefreshActiveSeason) {
      onRefreshActiveSeason();
    } else {
      void loadRemoteSeasonAndStats(seasonKey, true, true);
    }
  };

  const handleGenerateCommunityGraphic = async () => {
    if (!stats || stats.topPicks.length === 0) return;
    setGenerating(true);
    try {
      const { renderCommunityRankingsCanvas } = await import('../utils/canvasRenderer');
      const res = await renderCommunityRankingsCanvas({
        stats,
        seasonLabelAr: selectedSeason.labelAr,
        seasonLabelEn: selectedSeason.labelEn,
        format: graphicFormat,
        customLogoUrl,
        socialHandle: '@OtakuFlQma',
        socialPlatforms: ['Facebook', 'Instagram', 'Threads'],
      });
      setGraphicUrl(res.dataUrl);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadGraphic = () => {
    if (!graphicUrl) return;
    const link = document.createElement('a');
    link.href = graphicUrl;
    link.download = `otakuflqma-community-${seasonKey.toLowerCase()}-${graphicFormat}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);
  const top3 = useMemo(() => stats?.allRankings.slice(0, 3) ?? [], [stats]);

  const filteredRankings = useMemo(() => {
    const list = stats?.allRankings ?? [];
    const q = normalizeSearchText(deferredQuery);
    if (!q) return list;
    return list.filter((entry) => {
      const title = normalizeSearchText(entry.anime?.title || '');
      const english = normalizeSearchText(entry.anime?.englishTitle || '');
      const studios = (entry.anime?.studios ?? []).map((s) => normalizeSearchText(s)).join(' ');
      const genres = (entry.anime?.genres ?? [])
        .map((g) => `${normalizeSearchText(g)} ${normalizeSearchText(translateGenre(g))}`)
        .join(' ');
      return (
        title.includes(q) || english.includes(q) || studios.includes(q) || genres.includes(q)
      );
    });
  }, [stats, deferredQuery]);

  const showQuickVoteBanner =
    isUsingSharedActiveSeason &&
    Boolean(onRegisterVote) &&
    stats?.votingOpen !== false;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#101318]/10 dark:border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 text-xs font-bold text-[#9A721E] dark:text-[#D4AF37]">
            <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>تصويت الجمهور وترتيب القمة</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#101318] dark:text-[#FFFFFF] sm:text-3xl">
            ترتيب الأنميات الأكثر انتظارًا
          </h2>
          <p className="text-sm text-[#434956] dark:text-[#D4D2CD]">
            تحديث تلقائي كل دقيقة عند نشاط الصفحة · آخر تحديث:{' '}
            <span className="font-mono-nums font-semibold text-[#101318] dark:text-[#FFFFFF]">
              {stats?.lastUpdatedAt
                ? new Date(stats.lastUpdatedAt).toLocaleString('ar-EG', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'بانتظار مشاركات'}
            </span>
          </p>
          {stats?.votingOpen === false && (
            <p className="text-xs font-semibold text-amber-700 dark:text-[#F2D27A]">
              التصويت لموسم {selectedSeason.labelAr} مغلق حاليًا وتُعرض النتائج النهائية.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="rankings-season-select" className="sr-only">
            تصفية حسب الموسم
          </label>
          <select
            id="rankings-season-select"
            value={seasonKey}
            onChange={(e) => setSeasonKey(e.target.value)}
            className="rounded-lg border border-[#101318]/15 bg-white px-3.5 py-2.5 text-sm font-medium text-[#101318] dark:border-white/[0.1] dark:bg-[#1E222B] dark:text-[#FFFFFF] min-h-[44px]"
          >
            {seasons.map((s) => (
              <option key={s.key} value={s.key}>
                {s.fullLabel}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-2 rounded-lg border border-[#101318]/15 bg-white px-4 py-2.5 text-sm font-medium text-[#101318] hover:border-[#9A721E]/70 dark:border-white/[0.1] dark:bg-[#1E222B] dark:text-[#FFFFFF] dark:hover:border-[#D4AF37]/60 min-h-[44px]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {/* Anonymous Vote Confirmation Strip for Active Season */}
      {showQuickVoteBanner && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#9A721E]/35 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#D4AF37]/35 dark:bg-[#1E222B] surface-elevated">
          <div className="space-y-0.5">
            <p className="font-display text-sm font-bold text-[#101318] dark:text-[#FFFFFF]">
              {hasVoted
                ? 'تم تثبيت صوتك في هذا الموسم بنجاح'
                : 'شارك بصوتك في ترتيب موسم ' + selectedSeason.labelAr}
            </p>
            <p className="text-xs text-[#646B7A] dark:text-[#9297A2]">
              {hasVoted
                ? 'تصويت مجهول وآمن (مرة واحدة لكل موسم دون تسجيل دخول).'
                : wishlistIds.length > 0
                  ? `لديك ${wishlistIds.length} أنمي في قائمتك جاهزة للتثبيت في إحصائيات الجمهور.`
                  : 'أضف أنمياتك المفضلة لقائمتك ثم ثبّت تصويتك ليُحتسب في الترتيب العام.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onExploreAnime && (
              <button
                type="button"
                onClick={onExploreAnime}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#9A721E]/40 bg-[#F5F6F8] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#101318] transition-colors hover:border-[#9A721E] hover:bg-[#9A721E]/10 dark:border-[#D4AF37]/40 dark:bg-[#252A35] dark:text-[#F2D27A] dark:hover:border-[#D4AF37] dark:hover:bg-[#D4AF37]/15 whitespace-nowrap"
              >
                <Tv className="h-4 w-4" />
                <span>قسم الأنميات</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRegisterVote}
              disabled={hasVoted || wishlistIds.length === 0}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                hasVoted
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-default'
                  : wishlistIds.length === 0
                    ? 'border border-[#101318]/10 bg-[#F5F6F8] text-[#646B7A] dark:border-white/10 dark:bg-[#252A35] dark:text-[#9297A2] cursor-not-allowed'
                    : 'bg-[#E60066] text-white hover:bg-[#FF1A75]'
              }`}
            >
              {hasVoted ? <Check className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
              <span>{hasVoted ? 'تم التصويت ✓' : 'سجل تصويتي الآن'}</span>
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-[#EBEEF3] dark:bg-[#1E222B]" />
      ) : error ? (
        <div
          role="alert"
          data-testid="rankings-error"
          className="rounded-2xl border border-[#E60066]/40 bg-white dark:bg-[#1E222B] p-10 text-center space-y-4 surface-elevated"
        >
          <AlertCircle className="mx-auto h-9 w-9 text-[#E60066]" />
          <p className="font-display text-base font-bold text-[#101318] dark:text-[#FFFFFF]">
            {error}
          </p>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : !stats || stats.allRankings.length === 0 ? (
        <div
          data-testid="rankings-empty"
          className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#1E222B] p-12 text-center space-y-2"
        >
          <p className="font-display text-lg font-bold text-[#101318] dark:text-[#FFFFFF]">
            لا توجد بيانات تصويت مسجلة لموسم {selectedSeason.labelAr} بعد
          </p>
          <p className="text-sm text-[#646B7A] dark:text-[#9297A2]">
            تُحتسب النتائج فور قيام أي زائر بتثبيت اختياراته دون أي بيانات وهمية.
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium with Golden Crown #1 */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {top3.map((entry) => {
              const isCrown = entry.rank === 1;
              return (
                <div
                  key={entry.animeId}
                  data-anime-id={entry.animeId}
                  className={`flex items-center gap-4 rounded-2xl border p-4 surface-elevated ${
                    isCrown
                      ? 'border-[#9A721E]/70 bg-[#FAF6EB] dark:border-[#D4AF37]/75 dark:bg-[#252A35]'
                      : 'border-[#E60066]/35 bg-white dark:border-[#E60066]/45 dark:bg-[#1E222B]'
                  }`}
                >
                  <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-lg bg-[#EBEEF3] dark:bg-[#101318]">
                    {entry.anime?.coverImage && (
                      <img
                        src={entry.anime.coverImage}
                        alt={entry.anime.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div
                      className={`flex items-center gap-1.5 text-xs font-bold ${
                        isCrown
                          ? 'text-[#9A721E] dark:text-[#F2D27A]'
                          : 'text-[#E60066] dark:text-[#FF1A75]'
                      }`}
                    >
                      {isCrown && <Crown className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />}
                      <span>
                        {isCrown ? 'المركز #1 · المتصدر' : `المركز #${entry.rank}`}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-[#101318] dark:text-[#FFFFFF] line-clamp-2">
                      {entry.anime?.title || `عمل رقم ${entry.animeId}`}
                    </h3>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101318]/10 dark:bg-white/10">
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ease-out ${
                          isCrown
                            ? 'bg-gradient-to-l from-[#D4AF37] to-[#F2D27A]'
                            : 'bg-gradient-to-l from-[#E60066] to-[#FF1A75]'
                        }`}
                        style={{ width: `${Math.min(100, entry.percentage)}%` }}
                      />
                    </div>
                    <p className="font-mono-nums text-xs text-[#434956] dark:text-[#D4D2CD] tabular-nums">
                      {entry.count} صوت · {entry.percentage}% من المشاركين
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Full Ranking List */}
          <div className="overflow-hidden rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#1E222B] surface-elevated">
            <div className="border-b border-[#101318]/10 dark:border-white/[0.08] px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-[#646B7A] dark:text-[#9297A2]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-[#101318] dark:text-[#FFFFFF]">
                  الترتيب الكامل ({stats.allRankings.length} عمل)
                </span>
                <span className="font-mono-nums tabular-nums">
                  {stats.totalParticipants} مشارك · {stats.totalSelections} صوت
                </span>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#646B7A] dark:text-[#9297A2]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث في الترتيب..."
                  aria-label="ابحث في ترتيب الأنميات"
                  className="w-full rounded-lg border border-[#101318]/12 bg-[#F5F6F8] py-2 pr-9 pl-3 text-xs text-[#101318] placeholder-[#646B7A] dark:border-white/[0.1] dark:bg-[#101318] dark:text-[#FFFFFF] dark:placeholder-[#9297A2] min-h-[44px] sm:min-h-[38px] focus:border-[#E60066] focus:outline-none"
                />
              </div>
            </div>

            <div className="divide-y divide-[#101318]/10 dark:divide-white/[0.08]">
              {filteredRankings.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-[#646B7A] dark:text-[#9297A2]">
                  لا توجد نتائج مطابقة للبحث في الترتيب.
                </p>
              ) : (
                filteredRankings.map((entry) => {
                  const isCrown = entry.rank === 1;
                  const isPicked = wishlistSet.has(entry.animeId);
                  return (
                    <div
                      key={entry.animeId}
                      data-anime-id={entry.animeId}
                      className="flex items-center gap-3.5 sm:gap-4 px-4 sm:px-5 py-3.5"
                    >
                      <div className="flex w-10 items-center justify-center gap-1 shrink-0">
                        {isCrown && (
                          <Crown className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                        )}
                        <span
                          className={`font-mono-nums text-base font-extrabold tabular-nums ${
                            isCrown
                              ? 'text-[#9A721E] dark:text-[#F2D27A]'
                              : entry.rank <= 3
                                ? 'text-[#E60066] dark:text-[#FF1A75]'
                                : 'text-[#646B7A] dark:text-[#9297A2]'
                          }`}
                        >
                          #{entry.rank}
                        </span>
                      </div>

                      <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-[#EBEEF3] dark:bg-[#101318]">
                        {entry.anime?.coverImage && (
                          <img
                            src={entry.anime.coverImage}
                            alt={entry.anime.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-top"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="font-display text-sm font-bold text-[#101318] dark:text-[#FFFFFF] truncate">
                          {entry.anime?.title || `عمل رقم ${entry.animeId}`}
                        </p>
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 flex-1 max-w-[200px] overflow-hidden rounded-full bg-[#101318]/10 dark:bg-white/10">
                            <div
                              className={`h-full rounded-full transition-[width] duration-500 ease-out ${
                                isCrown
                                  ? 'bg-gradient-to-l from-[#D4AF37] to-[#F2D27A]'
                                  : 'bg-gradient-to-l from-[#E60066] to-[#FF1A75]'
                              }`}
                              style={{ width: `${Math.min(100, entry.percentage)}%` }}
                            />
                          </div>
                          <span className="text-xs text-[#646B7A] dark:text-[#9297A2] truncate hidden sm:inline">
                            {entry.anime?.studios?.[0] || entry.anime?.format || 'أنمي موسمي'}
                          </span>
                        </div>
                      </div>

                      <div className="text-left shrink-0">
                        <p className="font-mono-nums text-sm font-bold text-[#101318] dark:text-[#FFFFFF] tabular-nums">
                          {entry.percentage}%
                        </p>
                        <p className="font-mono-nums text-xs text-[#646B7A] dark:text-[#9297A2] tabular-nums">
                          {entry.count} صوت
                        </p>
                      </div>

                      {isUsingSharedActiveSeason && onToggleWishlist && (
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(entry.animeId)}
                          aria-label={isPicked ? 'إزالة من قائمتي' : 'أضف لقائمتي'}
                          className={`flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            isPicked
                              ? 'border-[#E60066] bg-[#E60066] text-white'
                              : 'border-[#101318]/12 bg-[#F5F6F8] text-[#101318] hover:border-[#E60066] hover:text-[#E60066] dark:border-white/[0.1] dark:bg-[#252A35] dark:text-[#FFFFFF] dark:hover:border-[#FF1A75] dark:hover:text-[#FF1A75]'
                          }`}
                        >
                          {isPicked ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Community Social Export Studio */}
          <div className="rounded-2xl border border-[#9A721E]/35 bg-white dark:border-[#D4AF37]/30 dark:bg-[#1E222B] surface-elevated p-6 space-y-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1">
                <h3 className="font-display text-xl font-bold text-[#101318] dark:text-[#FFFFFF]">
                  اختيارات جمهور أوتاكو في القمة
                </h3>
                <p className="text-xs text-[#646B7A] dark:text-[#9297A2]">
                  أنشئ صورة إحصائية احترافية لأكثر 10 أنميات انتظارًا جاهزة للنشر على صفحة @OtakuFlQma.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="مقاس الصورة الإحصائية"
                  value={graphicFormat}
                  onChange={(e) =>
                    setGraphicFormat(e.target.value as 'post_1080x1350' | 'story_1080x1920')
                  }
                  className="rounded-lg border border-[#101318]/15 bg-[#F5F6F8] px-3 py-2 text-sm text-[#101318] dark:border-white/[0.1] dark:bg-[#101318] dark:text-[#FFFFFF] min-h-[44px]"
                >
                  <option value="post_1080x1350">منشور (1080 × 1350)</option>
                  <option value="story_1080x1920">ستوري (1080 × 1920)</option>
                </select>

                <button
                  type="button"
                  onClick={handleGenerateCommunityGraphic}
                  disabled={generating}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75] min-h-[44px]"
                >
                  <ImageIcon className="h-4 w-4" />
                  <span>{generating ? 'جاري التوليد...' : 'توليد صورة الإحصائيات'}</span>
                </button>
              </div>
            </div>

            {graphicUrl && (
              <div className="flex flex-col items-center gap-4 border-t border-[#101318]/10 dark:border-white/[0.08] pt-5">
                <img
                  src={graphicUrl}
                  alt="صورة اختيارات جمهور أوتاكو في القمة"
                  className="max-h-[480px] w-auto rounded-xl border border-[#101318]/15 dark:border-white/15"
                />
                <button
                  type="button"
                  onClick={handleDownloadGraphic}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-sm font-bold text-[#101318] hover:bg-[#F2D27A] min-h-[44px]"
                >
                  <Download className="h-4 w-4" />
                  <span>تحميل الصورة الإحصائية</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
