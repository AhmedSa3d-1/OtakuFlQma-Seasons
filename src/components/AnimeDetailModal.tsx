import { Calendar, Check, Film, Plus, Star, Tv, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnimeItem } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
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
  onToggle: (animeId: number) => void;
  onClose: () => void;
}

export function AnimeDetailModal({
  anime,
  selected,
  onToggle,
  onClose,
}: AnimeDetailModalProps) {
  const [posterError, setPosterError] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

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
        className="poster-card-root relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] surface-elevated"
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
            <div className="mx-auto sm:mx-0 aspect-[2/3] w-40 sm:w-48 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-[#181B22] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)]">
              {anime.coverImage && !posterError ? (
                <img
                  src={anime.coverImage}
                  alt={primary}
                  referrerPolicy="no-referrer"
                  onError={() => setPosterError(true)}
                  className={`h-full w-full object-cover ${moodProfile.objectPositionClass}`}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1E222B] to-[#2B1522] p-4 text-center">
                  <span className="font-display text-sm font-bold text-[#F5F5F5]">
                    {primary}
                  </span>
                </div>
              )}
            </div>

            {/* Hero Titles & Badges */}
            <div className="min-w-0 flex-1 space-y-3 text-center sm:text-right">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="poster-glass-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold text-[#F5F5F5]">
                  {anime.pinned && (
                    <Star className="h-3.5 w-3.5 fill-[#D4AF65] text-[#D4AF65]" />
                  )}
                  <span>{categoryLabel}</span>
                </span>
                <span className="rounded-md border border-white/15 bg-white/[0.07] px-2.5 py-1 text-xs font-medium text-[#BEBBB5]">
                  {formatLabel}
                </span>
                <span className="rounded-md border border-[#D4AF65]/35 bg-[#D4AF65]/10 px-2.5 py-1 text-xs font-semibold text-[#D4AF65]">
                  {seasonLabelAr}
                </span>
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

                {/* Alternative Titles (Romaji & Japanese Native) */}
                {(romajiDistinct || nativeTitle) && (
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 pt-0.5 text-xs text-[#BEBBB5]">
                    {hasArabicTitle && romajiDistinct && (
                      <span dir="ltr">
                        <strong className="text-white/75 font-medium">Romaji:</strong> {romajiDistinct}
                      </span>
                    )}
                    {nativeTitle && (
                      <span dir="auto">
                        <strong className="text-white/75 font-medium">الياباني:</strong> {nativeTitle}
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
          {/* Structured Information Groups: Production + Broadcast */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Group 1: معلومات الإنتاج */}
            <div className="rounded-xl border border-[#101318]/10 bg-[#F6F7F9] p-4 dark:border-white/[0.08] dark:bg-[#101318]/75 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#9A721E] dark:text-[#D4AF65]">
                <Film className="h-4 w-4 shrink-0" />
                <span>معلومات الإنتاج</span>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="col-span-2">
                  <dt className="text-[#4B5563] dark:text-[#BEBBB5]">الاستوديو</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {studiosText}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#BEBBB5]">نوع العمل</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {formatLabel} · {categoryLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#BEBBB5]">الموسم والسنة</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {seasonLabelAr}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Group 2: معلومات العرض */}
            <div className="rounded-xl border border-[#101318]/10 bg-[#F6F7F9] p-4 dark:border-white/[0.08] dark:bg-[#101318]/75 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#9A721E] dark:text-[#D4AF65]">
                <Calendar className="h-4 w-4 shrink-0" />
                <span>معلومات العرض</span>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-[#4B5563] dark:text-[#BEBBB5]">تاريخ بداية العرض</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {releaseMeta.dateText}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#BEBBB5]">حالة موعد العرض</dt>
                  <dd
                    className={`mt-0.5 font-bold ${
                      releaseMeta.statusKind === 'official'
                        ? 'text-emerald-700 dark:text-[#D4AF65]'
                        : releaseMeta.statusKind === 'estimated'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-[#4B5563] dark:text-[#BEBBB5]'
                    }`}
                  >
                    {releaseMeta.statusLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#BEBBB5]">يوم العرض</dt>
                  <dd className="mt-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {anime.weekday !== 'tba' ? weekdayLabel : 'غير محدد بعد'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B5563] dark:text-[#BEBBB5]">عدد الحلقات المعلن</dt>
                  <dd className="mt-0.5 inline-flex items-center gap-1 font-mono-nums font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    <Tv className="h-3.5 w-3.5 text-[#9A721E] dark:text-[#D4AF65]" />
                    <span>{episodesText}</span>
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* All Genres as Cohesive Glass Tags */}
          {anime.genres.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#9A721E] dark:text-[#D4AF65]">
                التصنيفات
              </p>
              <div className="flex flex-wrap gap-2">
                {anime.genres.map((g) => (
                  <span
                    key={g}
                    className="inline-flex items-center rounded-lg border border-[#101318]/12 bg-[#EFF1F5] px-3 py-1 text-xs font-semibold text-[#101318] dark:border-white/15 dark:bg-white/[0.06] dark:text-[#F5F5F5]"
                  >
                    {translateGenre(g)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Full Unclipped Synopsis */}
          <div className="space-y-2.5 border-t border-[#101318]/10 dark:border-white/10 pt-5">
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
