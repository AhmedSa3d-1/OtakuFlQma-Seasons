import { Check, Plus, Star } from 'lucide-react';
import { useState } from 'react';
import type { AnimeItem } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import {
  CATEGORY_LABELS_AR,
  FORMAT_LABELS_AR,
  formatReleaseDateAr,
  translateGenre,
  WEEKDAY_LABELS_AR,
} from '../utils/season';

interface AnimeCardProps {
  anime: AnimeItem;
  selected: boolean;
  onToggle: (animeId: number) => void;
  onInspect?: (anime: AnimeItem) => void;
}

export function AnimeCard({ anime, selected, onToggle, onInspect }: AnimeCardProps) {
  const [imgError, setImgError] = useState(false);
  const { primary } = getDisplayTitle(anime);
  const releaseInfo = formatReleaseDateAr(
    anime.startDate,
    anime.datePrecision,
    anime.broadcastOverride
  );

  const studioLabel = anime.studios[0] || 'استوديو غير معلن';
  const formatLabel = (anime.format && FORMAT_LABELS_AR[anime.format]) || anime.format || 'أنمي';
  const categoryLabel = CATEGORY_LABELS_AR[anime.category];
  const genresText = anime.genres.slice(0, 2).map(translateGenre).join(' · ') || 'غير مصنف';
  const weekdayLabel = WEEKDAY_LABELS_AR[anime.weekday];

  return (
    <article
      data-testid={`anime-card-${anime.id}`}
      data-selected={selected ? 'true' : 'false'}
      className={`group relative aspect-[2/3] w-full overflow-hidden rounded-xl border bg-[#101318] transition-all duration-200 hover:-translate-y-1 surface-elevated ${
        selected
          ? 'border-[#E60066] ring-1 ring-[#E60066]/70 shadow-[0_14px_32px_-14px_rgba(230,0,102,0.55)]'
          : 'border-[#101318]/15 hover:border-[#101318]/35 dark:border-white/[0.1] dark:hover:border-white/30'
      } ${anime.hidden ? 'opacity-60' : ''}`}
    >
      {/* Full-Bleed Poster Trigger */}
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
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.05]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1E222B] to-[#2B1522] p-3 text-center">
            <span className="font-display text-xs sm:text-sm font-bold text-[#F5F5F5] line-clamp-3">
              {primary}
            </span>
          </div>
        )}

        {/* Measured Contrast Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090B0F] via-[#090B0F]/80 via-45% to-[#090B0F]/15"
        />
      </button>

      {/* Top Markers */}
      {anime.pinned && (
        <div className="pointer-events-none absolute top-2 right-2 flex items-center gap-1 rounded-md border border-[#D4AF65]/40 bg-[#101318]/85 px-1.5 py-0.5 text-[10px] sm:text-xs font-semibold text-[#D4AF65] backdrop-blur-sm">
          <Star className="h-3 w-3 fill-[#D4AF65]" />
          <span>مميز</span>
        </div>
      )}

      {selected && (
        <div
          aria-label="مختار في قائمتك"
          className="pointer-events-none absolute top-2 left-2 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-[#E60066] text-white shadow-[0_6px_16px_rgba(230,0,102,0.55)] ring-1 ring-white/25"
        >
          <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2.75]" />
        </div>
      )}

      {/* Overlaid Info & Action Button */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end p-2.5 sm:p-3.5 gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#D4AF65] truncate">
            <span>{categoryLabel}</span>
            <span aria-hidden="true" className="text-white/35">
              ·
            </span>
            <span>{formatLabel}</span>
            {anime.hidden && (
              <>
                <span aria-hidden="true" className="text-white/35">
                  ·
                </span>
                <span className="text-[#FF1A75]">مخفي</span>
              </>
            )}
          </div>

          <h3
            dir="auto"
            className="font-display text-xs sm:text-sm font-bold leading-snug text-[#F5F5F5] line-clamp-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] transition-colors duration-150 group-hover:text-white"
          >
            {primary}
          </h3>

          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-[#BEBBB5] truncate">
            <span className="truncate">{studioLabel}</span>
            <span aria-hidden="true" className="text-white/30 shrink-0">
              ·
            </span>
            <span
              className={`shrink-0 ${
                releaseInfo.isConfirmed ? 'text-[#F5F5F5]/95' : 'text-[#BEBBB5]'
              }`}
            >
              {releaseInfo.label}
            </span>
          </div>

          <p className="hidden sm:block text-[10px] text-[#BEBBB5]/85 truncate">
            {genresText}
            {anime.weekday !== 'tba' ? ` · ${weekdayLabel}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle(anime.id);
          }}
          aria-pressed={selected}
          className={`pointer-events-auto flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs sm:text-[13px] font-semibold min-h-[44px] transition-all duration-150 active:scale-[0.98] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#D4AF65] ${
            selected
              ? 'bg-[#E60066]/25 text-[#FF4D94] border border-[#E60066]/75 backdrop-blur-sm hover:bg-[#E60066]/35'
              : 'bg-[#E60066] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_8px_18px_-6px_rgba(230,0,102,0.7)] hover:bg-[#FF1A75]'
          }`}
        >
          {selected ? (
            <>
              <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>تمت الإضافة</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>أضف لقائمتي</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
