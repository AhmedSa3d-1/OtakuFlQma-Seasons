import { Check, Plus, Star } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnimeItem } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import { getPosterMood, usePosterExtractedColors } from '../utils/posterTheme';
import {
  CATEGORY_LABELS_AR,
  formatSeasonOption,
  getReleaseStatusMeta,
} from '../utils/season';

interface AnimeCardProps {
  anime: AnimeItem;
  selected: boolean;
  onToggle: (animeId: number) => void;
  onInspect?: (anime: AnimeItem) => void;
}

function getHeadlineSizeClass(text: string, isLatinOnly: boolean): string {
  const len = text.trim().length;
  if (isLatinOnly) {
    if (len <= 20) return 'text-base sm:text-lg leading-[1.12]';
    if (len <= 36) return 'text-[14px] sm:text-[15.5px] leading-[1.16]';
    return 'text-[12.5px] sm:text-[14px] leading-[1.2] line-clamp-2';
  }
  if (len <= 18) return 'text-[15px] sm:text-[17px] leading-[1.25]';
  if (len <= 34) return 'text-[13.5px] sm:text-[15px] leading-[1.28]';
  return 'text-[12px] sm:text-[13.5px] leading-[1.3] line-clamp-2';
}

export function AnimeCard({ anime, selected, onToggle, onInspect }: AnimeCardProps) {
  const [imgError, setImgError] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const moodProfile = useMemo(() => getPosterMood(anime), [anime]);
  const extractedColors = usePosterExtractedColors(anime.coverImage, isVisible);

  useEffect(() => {
    const el = cardRef.current;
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

  const hasArabicTitle = Boolean(anime.arabicTitle && anime.arabicTitle.trim().length > 0);
  const { primary, secondary } = getDisplayTitle(anime);
  const englishTitle = (anime.title.english || anime.title.romaji || '').trim();
  const condensedSubtitle = hasArabicTitle
    ? englishTitle.toUpperCase()
    : secondary && secondary !== primary
      ? secondary
      : '';

  const categoryLabel = CATEGORY_LABELS_AR[anime.category];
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

  const studioLabel = anime.studios[0] || 'استوديو غير معلن';
  const headlineSizeClass = getHeadlineSizeClass(primary, !hasArabicTitle);

  return (
    <article
      ref={cardRef}
      data-testid={`anime-card-${anime.id}`}
      data-selected={selected ? 'true' : 'false'}
      data-poster-mood={moodProfile.mood}
      className={`poster-card-root group relative aspect-[5/8] sm:aspect-[2/3] w-full overflow-hidden rounded-xl border bg-[#101318] transition-all duration-200 ease-out hover:-translate-y-1 surface-elevated ${
        selected
          ? 'border-[#E60066] ring-1 ring-[#E60066]/80 shadow-[0_16px_34px_-14px_rgba(230,0,102,0.7)]'
          : 'border-[#101318]/20 hover:border-white/35 dark:border-white/[0.12] dark:hover:border-white/35'
      } ${anime.hidden ? 'opacity-60' : ''}`}
    >
      {/* Full-Bleed Poster Artwork Trigger */}
      <button
        type="button"
        onClick={() => onInspect?.(anime)}
        aria-label={`عرض تفاصيل ${primary}`}
        className="absolute inset-0 block h-full w-full text-right focus-visible:outline-2 focus-visible:outline-[#D4AF65]"
      >
        {anime.coverImage && !imgError ? (
          <img
            src={anime.coverImage}
            alt={primary}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover ${moodProfile.objectPositionClass} transition-transform duration-500 ease-out group-hover:scale-[1.06]`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1E222B] via-[#171A23] to-[#2B1522] p-4 text-center">
            <span
              dir="auto"
              className="font-display text-sm sm:text-base font-bold text-[#F5F5F5] line-clamp-3"
            >
              {primary}
            </span>
          </div>
        )}

        {/* Mood-Adapted Atmospheric Glow + Multi-Stop Cinematic Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 poster-aura-glow opacity-75 transition-opacity duration-300 group-hover:opacity-100"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 poster-scrim"
        />
      </button>

      {/* Top Glassmorphic Category Badge (+ Optional Pinned Marker) */}
      <div className="pointer-events-none absolute top-2.5 right-2.5 left-11 flex items-center gap-1.5">
        <span className="poster-glass-badge inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] sm:text-[11px] font-bold text-[#F5F5F5] shadow-[0_4px_14px_rgba(0,0,0,0.4)] whitespace-nowrap">
          {anime.pinned && (
            <Star
              className="h-3 w-3 shrink-0 fill-[#D4AF65] text-[#D4AF65]"
              aria-label="عمل مميز"
            />
          )}
          <span>{categoryLabel}</span>
          {anime.hidden && (
            <span className="text-[#FF4D94]">· مخفي</span>
          )}
        </span>
      </div>

      {/* Selected Confirmation Mark */}
      {selected && (
        <div
          aria-label="مختار في قائمتك"
          className="pointer-events-none absolute top-2.5 left-2.5 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-[#E60066] text-white shadow-[0_6px_18px_rgba(230,0,102,0.65)] ring-1 ring-white/30"
        >
          <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2.75]" />
        </div>
      )}

      {/* Editorial Poster Composition Overlay */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end p-2.5 sm:p-3.5 gap-2">
        <div className="space-y-1.5">
          {/* Primary Title: Bold Arabic Headline (or Bold Condensed Cinema Title when Arabic unavailable) */}
          <h3
            dir={hasArabicTitle ? 'rtl' : 'ltr'}
            className={`${
              hasArabicTitle
                ? 'font-display font-extrabold text-right'
                : 'font-condensed font-extrabold uppercase tracking-[0.02em] text-left'
            } text-[#F5F5F5] drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)] transition-transform duration-200 group-hover:translate-y-[-1px] ${headlineSizeClass}`}
          >
            {primary}
          </h3>

          {/* Signature Thin Gold Editorial Divider + Condensed English Title */}
          {condensedSubtitle && (
            <>
              <div aria-hidden="true" className="poster-gold-divider w-full" />
              <p
                dir="ltr"
                className={`font-condensed text-[11px] sm:text-xs font-bold uppercase tracking-[0.04em] leading-[1.15] text-white/90 line-clamp-2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                  hasArabicTitle ? 'text-right' : 'text-left'
                }`}
              >
                {condensedSubtitle}
              </p>
            </>
          )}

          {/* Editorial Vertical Gold Timeline Metadata */}
          <div className="relative pr-3 pt-0.5 space-y-1 text-[10px] sm:text-[11px] leading-tight">
            <span
              aria-hidden="true"
              className="absolute top-1.5 bottom-1 right-[2.5px] w-px bg-gradient-to-b from-[#D4AF65] via-[#D4AF65]/50 to-transparent"
            />

            {/* Timeline Node 1: Release Date & Status */}
            <div className="relative flex items-center gap-1.5 min-w-0">
              <span
                aria-hidden="true"
                className="absolute -right-[11.5px] top-1/2 -translate-y-1/2 h-1.5 w-1.5 rotate-45 bg-[#D4AF65]"
              />
              <span className="truncate font-semibold text-[#F5F5F5]">
                {releaseMeta.dateText}
              </span>
              <span
                className={`shrink-0 text-[9.5px] sm:text-[10px] font-semibold ${
                  releaseMeta.statusKind === 'official'
                    ? 'text-[#D4AF65]'
                    : releaseMeta.statusKind === 'estimated'
                      ? 'text-amber-300/95'
                      : 'text-[#BEBBB5]'
                }`}
              >
                · {releaseMeta.statusLabel}
              </span>
            </div>

            {/* Timeline Node 2: Studio & Season Year */}
            <div className="relative flex items-center gap-1.5 min-w-0 text-[#BEBBB5]">
              <span
                aria-hidden="true"
                className="absolute -right-[11.5px] top-1/2 -translate-y-1/2 h-1.5 w-1.5 rotate-45 bg-[#D4AF65]/80"
              />
              <span className="truncate text-white/90">{studioLabel}</span>
              <span aria-hidden="true" className="text-white/35 shrink-0">
                ·
              </span>
              <span className="shrink-0 text-[#D4AF65]/95 font-medium">
                {seasonLabelAr}
              </span>
            </div>
          </div>
        </div>

        {/* Action Button: أضيف لقائمتي / تمت الإضافة */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle(anime.id);
          }}
          aria-pressed={selected}
          className={`pointer-events-auto flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs sm:text-[13px] font-bold min-h-[40px] sm:min-h-[44px] transition-all duration-150 ease-out active:scale-[0.97] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#D4AF65] ${
            selected
              ? 'border border-[#E60066] bg-[#101318]/85 text-[#FF4D94] backdrop-blur-md hover:bg-[#E60066]/20'
              : 'bg-[#E60066] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_10px_22px_-8px_rgba(230,0,102,0.75)] hover:bg-[#FF1A75]'
          }`}
        >
          {selected ? (
            <>
              <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 stroke-[2.5]" />
              <span>تمت الإضافة</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 stroke-[2.5]" />
              <span>أضيف لقائمتي</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
