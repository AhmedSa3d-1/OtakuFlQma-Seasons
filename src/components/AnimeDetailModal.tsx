import {
  Calendar,
  Check,
  ExternalLink,
  Film,
  Globe,
  Layers,
  Plus,
  Star,
  Tv,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnimeItem, CommunityPickRank } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import { enrichAnimeWithMal } from '../utils/api';
import { getPosterMood, usePosterExtractedColors } from '../utils/posterTheme';
import {
  CATEGORY_LABELS_AR,
  FORMAT_LABELS_AR,
  formatSeasonOption,
  getReleaseStatusMeta,
  translateGenre,
  WEEKDAY_LABELS_AR,
} from '../utils/season';

interface AnimeDetailModalProps {
  anime: AnimeItem;
  selected: boolean;
  communityPick?: CommunityPickRank | null;
  relatedAnime?: AnimeItem[];
  onToggle: (animeId: number) => void;
  onSelectAnime?: (anime: AnimeItem) => void;
  onAnimeEnriched?: (enriched: AnimeItem) => void;
  onClose: () => void;
}

const SOURCE_MATERIAL_AR: Record<string, string> = {
  MANGA: 'مانجا',
  LIGHT_NOVEL: 'رواية خفيفة',
  WEB_NOVEL: 'رواية ويب',
  VISUAL_NOVEL: 'رواية مرئية',
  VIDEO_GAME: 'لعبة فيديو',
  ORIGINAL: 'عمل أصلي',
  OTHER: 'مصدر آخر',
};

const PRODUCTION_STATUS_AR: Record<string, string> = {
  NOT_YET_RELEASED: 'لم يُعرض بعد',
  RELEASING: 'يُعرض حاليًا',
  FINISHED: 'مكتمل العرض',
  CANCELLED: 'ملغي',
  HIATUS: 'متوقف مؤقتًا',
};

function sanitizeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const MERGED_FIELD_LABELS_AR: Record<string, string> = {
  episodes: 'عدد الحلقات',
  studios: 'الاستوديو',
  genres: 'التصنيفات',
  startDate: 'تاريخ العرض',
  weekday: 'يوم العرض',
  description: 'النبذة',
  coverImage: 'صورة الغلاف',
  externalLinks: 'الروابط الرسمية',
};

export function AnimeDetailModal({
  anime: propAnime,
  selected,
  communityPick,
  relatedAnime = [],
  onToggle,
  onSelectAnime,
  onAnimeEnriched,
  onClose,
}: AnimeDetailModalProps) {
  const [liveAnime, setLiveAnime] = useState<AnimeItem>(propAnime);
  const [malSyncing, setMalSyncing] = useState(false);
  const [posterError, setPosterError] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLiveAnime(propAnime);
    setPosterError(false);
    if (modalRef.current) {
      modalRef.current.scrollTop = 0;
    }
  }, [propAnime]);

  useEffect(() => {
    if (propAnime.isCustom || propAnime.crossSource?.lastSyncedAt) return;
    let cancelled = false;
    setMalSyncing(true);
    const seasonKey = `${propAnime.season}_${propAnime.seasonYear}`;
    enrichAnimeWithMal(seasonKey, propAnime.id)
      .then((enriched) => {
        if (cancelled || !enriched) return;
        setLiveAnime(enriched);
        onAnimeEnriched?.(enriched);
      })
      .finally(() => {
        if (!cancelled) setMalSyncing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [propAnime.id, propAnime.season, propAnime.seasonYear, propAnime.isCustom, propAnime.crossSource?.lastSyncedAt, onAnimeEnriched]);

  const anime = liveAnime;

  const moodProfile = useMemo(() => getPosterMood(anime), [anime]);
  const extractedColors = usePosterExtractedColors(anime.coverImage);

  useEffect(() => {
    const el = modalRef.current;
    if (!el) return;
    if (extractedColors) {
      el.style.setProperty('--poster-accent', extractedColors.accentHex);
      el.style.setProperty('--poster-glow', extractedColors.glowRgba);
      el.style.setProperty('--poster-tint', extractedColors.tintRgba);
      el.style.setProperty('--poster-badge-bg', extractedColors.badgeBgRgba);
      el.style.setProperty('--poster-badge-border', extractedColors.badgeBorderRgba);
    } else {
      el.style.removeProperty('--poster-accent');
      el.style.removeProperty('--poster-glow');
      el.style.removeProperty('--poster-tint');
      el.style.removeProperty('--poster-badge-bg');
      el.style.removeProperty('--poster-badge-border');
    }
  }, [extractedColors]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const hasArabicTitle = Boolean(anime.arabicTitle && anime.arabicTitle.trim().length > 0);
  const { primary } = getDisplayTitle(anime);
  const englishUpper = (anime.title.english || anime.title.romaji || '').toUpperCase();
  const romajiDistinct =
    anime.title.romaji &&
    anime.title.romaji !== anime.title.english &&
    anime.title.romaji !== primary
      ? anime.title.romaji
      : null;
  const nativeTitle = anime.title.native || null;

  const categoryLabel = CATEGORY_LABELS_AR[anime.category];
  const formatLabel = (anime.format && FORMAT_LABELS_AR[anime.format]) || anime.format || 'أنمي';
  const seasonLabelAr = useMemo(
    () => formatSeasonOption(anime.season, anime.seasonYear).labelAr,
    [anime.season, anime.seasonYear]
  );
  const releaseMeta = useMemo(
    () =>
      getReleaseStatusMeta(
        anime.startDate,
        anime.datePrecision,
        anime.broadcastOverride
      ),
    [anime.startDate, anime.datePrecision, anime.broadcastOverride]
  );
  const weekdayLabel = WEEKDAY_LABELS_AR[anime.weekday];
  const studiosText = anime.studios.join('، ') || 'غير معلن بعد';
  const episodesText = anime.episodes ? `${anime.episodes} حلقة` : 'غير معلن بعد';
  const synopsis =
    anime.arabicSynopsis?.trim() || anime.description || 'لا تتوفر نبذة قصة رسمية بعد.';
  const backdropUrl = anime.bannerImage || anime.coverImage;

  const rawProdStatus = anime.productionStatus || anime.status;
  const productionStatusLabel = rawProdStatus
    ? PRODUCTION_STATUS_AR[rawProdStatus] || rawProdStatus
    : null;
  const sourceMaterialLabel = anime.sourceMaterial
    ? SOURCE_MATERIAL_AR[anime.sourceMaterial] || anime.sourceMaterial
    : null;

  const safeOfficialUrl = sanitizeExternalUrl(anime.officialSiteUrl);
  const validExternalLinks = useMemo(() => {
    const baseLinks = [...(anime.externalLinks ?? [])];
    if (
      anime.crossSource?.malUrl &&
      !baseLinks.some((l) => l.url.toLowerCase().includes('myanimelist.net'))
    ) {
      baseLinks.unshift({ label: 'MyAnimeList', url: anime.crossSource.malUrl });
    }
    return baseLinks
      .map((item) => ({
        label: item.label.trim(),
        url: sanitizeExternalUrl(item.url),
      }))
      .filter((item): item is { label: string; url: string } => Boolean(item.label && item.url));
  }, [anime.externalLinks, anime.crossSource?.malUrl]);

  const safeScore =
    anime.crossSource?.unifiedScore ??
    (typeof anime.score === 'number' && anime.score > 0 ? anime.score : null);
  const cross = anime.crossSource;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="anime-detail-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 dark:bg-black/82 p-3 sm:p-5 backdrop-blur-sm"
    >
      <motion.div
        ref={modalRef}
        data-poster-mood={moodProfile.mood}
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 10 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="poster-card-root relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#101318]/15 bg-white dark:border-white/[0.1] dark:bg-[#181B22] surface-elevated"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق تفاصيل الأنمي"
          className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex h-10 w-10 items-center justify-center rounded-lg border border-white/25 bg-[#101318]/80 text-[#F5F5F5] backdrop-blur-md transition-colors hover:border-[#D4AF65] hover:text-[#D4AF65]"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Top Cinematic Poster Hero Banner */}
        <div className="relative overflow-hidden bg-[#101318] px-5 pt-7 pb-6 sm:px-8 sm:pt-9 sm:pb-8">
          {backdropUrl && !posterError && (
            <img
              src={backdropUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover object-center opacity-45 blur-xl"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 poster-aura-glow opacity-80"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101318] via-[#101318]/82 to-[#101318]/55"
          />

          <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-7">
            {/* Key-Art Poster Frame */}
            <div className="mx-auto sm:mx-0 aspect-[2/3] w-40 sm:w-48 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-[#222630] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)]">
              {anime.coverImage && !posterError ? (
                <img
                  src={anime.coverImage}
                  alt={primary}
                  referrerPolicy="no-referrer"
                  onError={() => setPosterError(true)}
                  className={`h-full w-full object-cover ${moodProfile.objectPositionClass}`}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#222630] to-[#2B1522] p-4 text-center">
                  <span className="font-display text-sm font-bold text-[#F5F5F5]">
                    {primary}
                  </span>
                </div>
              )}
            </div>

            {/* Hero Titles & Unboxed Metadata */}
            <div className="min-w-0 flex-1 space-y-3 text-center sm:text-right">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs font-semibold text-[#D4AF65]">
                <span className="inline-flex items-center gap-1.5 text-[#F5F5F5]">
                  {anime.pinned && (
                    <Star className="h-3.5 w-3.5 fill-[#D4AF65] text-[#D4AF65]" />
                  )}
                  <span>{categoryLabel}</span>
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className="text-[#A5A7AE]">{formatLabel}</span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span>{seasonLabelAr}</span>
                {safeScore !== null && (
                  <>
                    <span aria-hidden="true" className="text-white/30">
                      ·
                    </span>
                    <span className="font-mono-nums text-[#F5F5F5]">تقييم {safeScore}</span>
                  </>
                )}
              </div>

              <div className="space-y-2">
                <h3
                  id="anime-detail-title"
                  dir={hasArabicTitle ? 'rtl' : 'ltr'}
                  className={`${
                    hasArabicTitle
                      ? 'font-display font-extrabold text-2xl sm:text-3xl leading-[1.22]'
                      : 'font-condensed font-extrabold uppercase tracking-[0.02em] text-2xl sm:text-3xl leading-[1.1]'
                  } text-[#F5F5F5] text-balance`}
                >
                  {primary}
                </h3>

                {(hasArabicTitle && englishUpper) || romajiDistinct ? (
                  <>
                    <div aria-hidden="true" className="poster-gold-divider w-full" />
                    <p
                      dir="ltr"
                      className="font-condensed text-base sm:text-lg font-bold uppercase tracking-[0.04em] text-white/90 sm:text-right"
                    >
                      {hasArabicTitle ? englishUpper : romajiDistinct}
                    </p>
                  </>
                ) : null}

                {(romajiDistinct || nativeTitle) && (
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 pt-0.5 text-xs text-[#A5A7AE]">
                    {hasArabicTitle && romajiDistinct && (
                      <span dir="ltr">
                        <strong className="text-white/75 font-medium">Romaji:</strong>{' '}
                        {romajiDistinct}
                      </span>
                    )}
                    {nativeTitle && (
                      <span dir="auto">
                        <strong className="text-white/75 font-medium">الياباني:</strong>{' '}
                        {nativeTitle}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Structured Details Body */}
        <div className="p-5 sm:p-8 space-y-6">
          {/* Dual-Source Unified Intelligence Card (AniList + MyAnimeList) */}
          {(cross || malSyncing) && !anime.isCustom && (
            <div className="rounded-xl border border-[#D4AF65]/30 bg-[#F6F7F9] p-4 dark:border-[#D4AF65]/25 dark:bg-[#222630]/75 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#9A721E] dark:text-[#D4AF65]">
                  <Layers className="h-4 w-4 shrink-0" />
                  <span>الدمج الذكي للمصادر (AniList + MyAnimeList)</span>
                </div>
                {malSyncing ? (
                  <span className="text-[11px] font-medium text-[#4B5563] dark:text-[#A5A7AE] animate-pulse">
                    جارٍ مطابقة بيانات MyAnimeList...
                  </span>
                ) : cross?.malId ? (
                  <span className="font-mono-nums text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    مطابقة {cross.matchConfidence}%
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-lg border border-[#101318]/8 bg-white/80 p-2.5 dark:border-white/[0.06] dark:bg-[#181B22]">
                  <p className="text-[11px] text-[#4B5563] dark:text-[#A5A7AE]">التقييم الموحد</p>
                  <p className="mt-1 font-mono-nums text-sm font-bold text-[#C80058] dark:text-[#FF4D94]">
                    {safeScore !== null ? `${safeScore}%` : '—'}
                  </p>
                </div>

                <div className="rounded-lg border border-[#101318]/8 bg-white/80 p-2.5 dark:border-white/[0.06] dark:bg-[#181B22]">
                  <p className="text-[11px] text-[#4B5563] dark:text-[#A5A7AE]">AniList</p>
                  <p className="mt-1 font-mono-nums text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                    {cross?.anilistScore ? `${cross.anilistScore}/100` : '—'}
                  </p>
                </div>

                <div className="rounded-lg border border-[#101318]/8 bg-white/80 p-2.5 dark:border-white/[0.06] dark:bg-[#181B22]">
                  <p className="text-[11px] text-[#4B5563] dark:text-[#A5A7AE]">MyAnimeList</p>
                  <p className="mt-1 font-mono-nums text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                    {cross?.malScore ? `${cross.malScore.toFixed(2)}/10` : '—'}
                  </p>
                </div>

                <div className="rounded-lg border border-[#101318]/8 bg-white/80 p-2.5 dark:border-white/[0.06] dark:bg-[#181B22]">
                  <p className="text-[11px] text-[#4B5563] dark:text-[#A5A7AE]">ترتيب / جمهور MAL</p>
                  <p className="mt-1 font-mono-nums text-xs font-bold text-[#101318] dark:text-[#F5F5F5] truncate">
                    {cross?.malRank ? `#${cross.malRank}` : '—'}
                    {cross?.malMembers
                      ? ` · ${(cross.malMembers / 1000).toFixed(1)}k`
                      : ''}
                  </p>
                </div>
              </div>

              {cross?.mergedFields && cross.mergedFields.length > 0 && (
                <p className="text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">
                  تم استكمال تلقائيًا من MyAnimeList:{' '}
                  <span className="font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {cross.mergedFields
                      .map((f) => MERGED_FIELD_LABELS_AR[f] || f)
                      .join(' · ')}
                  </span>
                </p>
              )}
            </div>
          )}

          {/* Community Statistics Highlight (only when real selections exist) */}
          {communityPick && communityPick.count > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E60066]/35 bg-[#E60066]/[0.06] px-4 py-3.5 dark:bg-[#E60066]/[0.12]">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-[#E60066] shrink-0" />
                <p className="text-xs sm:text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                  ترتيب الأنمي في اختيارات مجتمع أوتاكو في القمة
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold tabular-nums">
                <span className="font-mono-nums text-[#9A721E] dark:text-[#D4AF65]">
                  المركز #{communityPick.rank}
                </span>
                <span className="font-mono-nums text-[#C80058] dark:text-[#FF4D94]">
                  {communityPick.count} اختيار ({communityPick.percentage}%)
                </span>
              </div>
            </div>
          )}

          {/* Structured Information Groups: Production + Broadcast */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Group 1: معلومات الإنتاج */}
            <div className="rounded-xl border border-[#101318]/10 bg-[#F6F7F9] p-4 dark:border-white/[0.08] dark:bg-[#222630]/65 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#9A721E] dark:text-[#D4AF65]">
                <Film className="h-4 w-4 shrink-0" />
                <span>معلومات الإنتاج</span>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="col-span-2">
                  <dt className="text-[#4B5563] dark:text-[#A5A7AE]">الاستوديو</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {studiosText}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#A5A7AE]">نوع العمل</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {formatLabel} · {categoryLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#A5A7AE]">الموسم والسنة</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {seasonLabelAr}
                  </dd>
                </div>
                {productionStatusLabel && (
                  <div>
                    <dt className="text-[#4B5563] dark:text-[#A5A7AE]">حالة الإنتاج</dt>
                    <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                      {productionStatusLabel}
                    </dd>
                  </div>
                )}
                {sourceMaterialLabel && (
                  <div>
                    <dt className="text-[#4B5563] dark:text-[#A5A7AE]">المصدر الأصلي</dt>
                    <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                      {sourceMaterialLabel}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Group 2: معلومات العرض */}
            <div className="rounded-xl border border-[#101318]/10 bg-[#F6F7F9] p-4 dark:border-white/[0.08] dark:bg-[#222630]/65 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#9A721E] dark:text-[#D4AF65]">
                <Calendar className="h-4 w-4 shrink-0" />
                <span>معلومات العرض</span>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-[#4B5563] dark:text-[#A5A7AE]">تاريخ بداية العرض</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {releaseMeta.dateText}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#A5A7AE]">حالة موعد العرض</dt>
                  <dd
                    className={`mt-0.5 font-bold ${
                      releaseMeta.statusKind === 'official'
                        ? 'text-emerald-700 dark:text-[#D4AF65]'
                        : releaseMeta.statusKind === 'estimated'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-[#4B5563] dark:text-[#A5A7AE]'
                    }`}
                  >
                    {releaseMeta.statusLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#A5A7AE]">يوم العرض</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {anime.weekday !== 'tba' ? weekdayLabel : 'غير محدد بعد'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#A5A7AE]">عدد الحلقات المعلن</dt>
                  <dd className="mt-0.5 inline-flex items-center gap-1 font-mono-nums font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    <Tv className="h-3.5 w-3.5 text-[#9A721E] dark:text-[#D4AF65]" />
                    <span>{episodesText}</span>
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Genres (Clean Typographic List) */}
          {anime.genres.length > 0 && (
            <div className="space-y-2 border-t border-[#101318]/10 pt-4 dark:border-white/[0.08]">
              <p className="text-xs font-bold text-[#9A721E] dark:text-[#D4AF65]">
                التصنيفات
              </p>
              <p className="text-sm font-medium text-[#101318] dark:text-[#F5F5F5]">
                {anime.genres.map(translateGenre).join(' · ')}
              </p>
            </div>
          )}

          {/* Full Unclipped Synopsis */}
          <div className="space-y-2.5 border-t border-[#101318]/10 dark:border-white/[0.08] pt-5">
            <h4 className="font-display text-sm font-bold text-[#9A721E] dark:text-[#D4AF65]">
              نبذة القصة
            </h4>
            <p
              dir={anime.arabicSynopsis?.trim() ? 'rtl' : 'auto'}
              className="whitespace-pre-line text-sm sm:text-[15px] leading-[1.85] text-[#374151] dark:text-[#D6D3CD]"
            >
              {synopsis}
            </p>
          </div>

          {/* Official & External Links (Only when present in DB) */}
          {(safeOfficialUrl || validExternalLinks.length > 0) && (
            <div className="space-y-2.5 border-t border-[#101318]/10 pt-5 dark:border-white/[0.08]">
              <div className="flex items-center gap-2 text-xs font-bold text-[#9A721E] dark:text-[#D4AF65]">
                <Globe className="h-4 w-4" />
                <span>الروابط الرسمية</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {safeOfficialUrl && (
                  <a
                    href={safeOfficialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3.5 py-2 text-xs font-semibold text-[#101318] transition-colors hover:border-[#E60066] hover:text-[#E60066] dark:border-white/12 dark:bg-[#222630] dark:text-[#F5F5F5] dark:hover:border-[#FF1A75] dark:hover:text-[#FF4D94]"
                  >
                    <span>الموقع الرسمي</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {validExternalLinks.map((link, idx) => (
                  <a
                    key={`${link.url}-${idx}`}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3.5 py-2 text-xs font-semibold text-[#101318] transition-colors hover:border-[#9A721E] hover:text-[#9A721E] dark:border-white/12 dark:bg-[#222630] dark:text-[#F5F5F5] dark:hover:border-[#D4AF65] dark:hover:text-[#D4AF65]"
                  >
                    <span>{link.label}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Related Anime in Season (Only when matching items exist) */}
          {relatedAnime.length > 0 && onSelectAnime && (
            <div className="space-y-3 border-t border-[#101318]/10 pt-5 dark:border-white/[0.08]">
              <h4 className="font-display text-sm font-bold text-[#9A721E] dark:text-[#D4AF65]">
                أعمال ذات صلة في نفس الموسم
              </h4>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {relatedAnime.slice(0, 3).map((rel) => {
                  const relTitle = getDisplayTitle(rel);
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onSelectAnime(rel)}
                      className="flex items-center gap-3 rounded-xl border border-[#101318]/10 bg-[#F6F7F9] p-2.5 text-right transition-colors hover:border-[#E60066]/45 dark:border-white/[0.08] dark:bg-[#222630]/75 dark:hover:border-[#FF1A75]/50"
                    >
                      <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-[#181B22]">
                        {rel.coverImage && (
                          <img
                            src={rel.coverImage}
                            alt={relTitle.primary}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-top"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-xs font-bold text-[#101318] dark:text-[#F5F5F5] line-clamp-2">
                          {relTitle.primary}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#4B5563] dark:text-[#A5A7AE] truncate">
                          {rel.studios[0] || formatSeasonOption(rel.season, rel.seasonYear).labelAr}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Prominent Action Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onToggle(anime.id)}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm sm:text-base font-bold min-h-[48px] transition-all duration-150 ease-out active:scale-[0.98] ${
                selected
                  ? 'border border-[#E60066] bg-[#E60066]/10 text-[#C80058] hover:bg-[#E60066]/20 dark:bg-[#E60066]/15 dark:text-[#FF4D94] dark:hover:bg-[#E60066]/25'
                  : 'bg-[#E60066] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_12px_28px_-10px_rgba(230,0,102,0.7)] hover:bg-[#FF1A75]'
              }`}
            >
              {selected ? (
                <>
                  <Check className="h-5 w-5 stroke-[2.5]" />
                  <span>تمت الإضافة لقائمتي</span>
                </>
              ) : (
                <>
                  <Plus className="h-5 w-5 stroke-[2.5]" />
                  <span>أضيف لقائمتي</span>
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
