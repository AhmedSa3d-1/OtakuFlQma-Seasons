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
}

export function AnimeCard({ anime, selected, onToggle }: AnimeCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const { primary, secondary } = getDisplayTitle(anime);
  const releaseInfo = formatReleaseDateAr(
    anime.startDate,
    anime.datePrecision,
    anime.broadcastOverride
  );

  const synopsis = anime.arabicSynopsis?.trim() || anime.description || 'لا تتوفر نبذة قصة رسمية بعد.';
  const studioLabel = anime.studios[0] || 'استوديو غير معلن';
  const formatLabel = (anime.format && FORMAT_LABELS_AR[anime.format]) || anime.format || 'أنمي';
  const categoryLabel = CATEGORY_LABELS_AR[anime.category];
  const genresText = anime.genres.slice(0, 3).map(translateGenre).join(' · ') || 'غير مصنف';
  const weekdayLabel = WEEKDAY_LABELS_AR[anime.weekday];

  return (
    <article
      data-testid={`anime-card-${anime.id}`}
      data-selected={selected ? 'true' : 'false'}
      className={`group flex flex-col overflow-hidden rounded-xl border transition-all duration-150 ${
        selected
          ? 'border-[#E60066] bg-[#1E222B] ring-1 ring-[#E60066]/60'
          : 'border-white/10 bg-[#1E222B] hover:border-white/25'
      } ${anime.hidden ? 'opacity-60' : ''}`}
    >
      {/* Poster Container */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#101318]">
        {anime.coverImage && !imgError ? (
          <img
            src={anime.coverImage}
            alt={primary}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1E222B] to-[#2B1522] p-4 text-center">
            <span className="font-display text-sm font-bold text-[#F5F5F5]">{primary}</span>
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#1E222B] via-[#1E222B]/40 to-transparent"
        />

        {anime.pinned && (
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-md bg-[#101318]/85 px-2 py-1 text-xs font-semibold text-[#D4AF65] border border-[#D4AF65]/40">
            <Star className="h-3.5 w-3.5 fill-[#D4AF65]" />
            <span>مميز</span>
          </div>
        )}

        {selected && (
          <div
            aria-label="مختار في قائمتك"
            className="absolute top-2.5 left-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-[#E60066] text-white shadow-md"
          >
            <Check className="h-4 w-4 stroke-[2.75]" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col justify-between p-4 gap-3">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs text-[#D4AF65] font-medium truncate">
            <span>{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{formatLabel}</span>
            {anime.hidden && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#FF1A75]">مخفي</span>
              </>
            )}
          </div>

          <div>
            <h3 className="font-display text-base font-bold leading-snug text-[#F5F5F5] line-clamp-2">
              {primary}
            </h3>
            {secondary && secondary !== primary && (
              <p className="mt-0.5 text-xs text-[#BEBBB5] truncate" dir="ltr">
                {secondary}
              </p>
            )}
          </div>

          <div className="space-y-1 text-xs text-[#BEBBB5]">
            <p className="truncate">
              <span className="text-[#F5F5F5]/80">التصنيف:</span> {genresText}
            </p>
            <p className="truncate">
              <span className="text-[#F5F5F5]/80">الاستوديو:</span> {studioLabel}
            </p>
            <p className="truncate">
              <span className="text-[#F5F5F5]/80">العرض:</span>{' '}
              <span className={releaseInfo.isConfirmed ? 'text-[#F5F5F5]' : 'text-[#BEBBB5]'}>
                {releaseInfo.label}
              </span>
              {anime.weekday !== 'tba' && ` · ${weekdayLabel}`}
            </p>
          </div>

          <div>
            <p
              className={`text-xs leading-relaxed text-[#BEBBB5]/90 ${
                expanded ? '' : 'line-clamp-2'
              }`}
            >
              {synopsis}
            </p>
            {synopsis.length > 90 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="mt-1 text-xs font-medium text-[#D4AF65] hover:underline"
              >
                {expanded ? 'عرض أقل' : 'اقرأ القصة'}
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggle(anime.id)}
          aria-pressed={selected}
          className={`mt-1 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold min-h-[44px] transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#D4AF65] ${
            selected
              ? 'bg-[#E60066]/15 text-[#FF1A75] border border-[#E60066]/60 hover:bg-[#E60066]/25'
              : 'bg-[#E60066] text-white hover:bg-[#FF1A75]'
          }`}
        >
          {selected ? (
            <>
              <Check className="h-4 w-4 shrink-0" />
              <span>تمت الإضافة</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 shrink-0" />
              <span>أضف لقائمتي</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
