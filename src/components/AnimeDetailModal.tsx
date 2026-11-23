import { Check, Plus, Star, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import type { AnimeItem } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import {
  CATEGORY_LABELS_AR,
  FORMAT_LABELS_AR,
  formatReleaseDateAr,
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
  const { primary, secondary } = getDisplayTitle(anime);
  const releaseInfo = formatReleaseDateAr(
    anime.startDate,
    anime.datePrecision,
    anime.broadcastOverride
  );
  const synopsis =
    anime.arabicSynopsis?.trim() || anime.description || 'لا تتوفر نبذة قصة رسمية بعد.';
  const formatLabel = (anime.format && FORMAT_LABELS_AR[anime.format]) || anime.format || 'أنمي';
  const categoryLabel = CATEGORY_LABELS_AR[anime.category];
  const weekdayLabel = WEEKDAY_LABELS_AR[anime.weekday];
  const genresText = anime.genres.map(translateGenre).join(' · ') || 'غير مصنف';
  const studiosText = anime.studios.join('، ') || 'استوديو غير معلن';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 dark:bg-black/80 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto md:overflow-hidden rounded-2xl border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] surface-elevated"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق تفاصيل الأنمي"
          className="absolute top-3 left-3 sm:top-4 sm:left-4 z-10 flex h-10 w-10 items-center justify-center rounded-lg border border-[#101318]/15 bg-white/90 text-[#101318] transition-colors hover:border-[#9A721E]/70 hover:text-[#9A721E] dark:border-white/15 dark:bg-[#101318]/85 dark:text-[#F5F5F5] dark:hover:border-[#D4AF65]/60 dark:hover:text-[#D4AF65]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Poster Column */}
          <div className="relative h-56 sm:h-64 md:h-auto md:min-h-[380px] md:col-span-5 bg-[#EFF1F5] dark:bg-[#101318]">
            {anime.coverImage ? (
              <img
                src={anime.coverImage}
                alt={primary}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1E222B] to-[#2B1522] p-6 text-center">
                <span className="font-display text-lg font-bold text-[#F5F5F5]">{primary}</span>
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-white/90 via-transparent to-transparent md:bg-gradient-to-l dark:from-[#181B22]/85"
            />
          </div>

          {/* Editorial Metadata Column */}
          <div className="flex flex-col justify-between p-5 sm:p-8 md:col-span-7 space-y-5 md:max-h-[82vh] md:overflow-y-auto">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#9A721E] dark:text-[#D4AF65]">
                {anime.pinned && (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      <span>عمل مميز</span>
                    </span>
                    <span aria-hidden="true" className="text-[#101318]/25 dark:text-white/25">
                      ·
                    </span>
                  </>
                )}
                <span>{categoryLabel}</span>
                <span aria-hidden="true" className="text-[#101318]/25 dark:text-white/25">
                  ·
                </span>
                <span>{formatLabel}</span>
                {anime.episodes && (
                  <>
                    <span aria-hidden="true" className="text-[#101318]/25 dark:text-white/25">
                      ·
                    </span>
                    <span className="font-mono-nums">{anime.episodes} حلقة</span>
                  </>
                )}
              </div>

              <div>
                <h3
                  id="anime-detail-title"
                  dir="auto"
                  className="font-display text-2xl font-bold leading-snug text-[#101318] dark:text-[#F5F5F5] text-balance"
                >
                  {primary}
                </h3>
                {secondary && secondary !== primary && (
                  <p className="mt-1 text-sm text-[#4B5563] dark:text-[#BEBBB5]" dir="ltr">
                    {secondary}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 border-y border-[#101318]/10 dark:border-white/10 py-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-[#4B5563] dark:text-[#BEBBB5]">الاستوديو: </span>
                  <span className="font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {studiosText}
                  </span>
                </div>
                <div>
                  <span className="text-[#4B5563] dark:text-[#BEBBB5]">موعد العرض: </span>
                  <span className="font-semibold text-[#101318] dark:text-[#F5F5F5]">
                    {releaseInfo.label}
                    {anime.weekday !== 'tba' && ` · ${weekdayLabel}`}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[#4B5563] dark:text-[#BEBBB5]">التصنيفات: </span>
                  <span className="text-[#101318] dark:text-[#F5F5F5]">{genresText}</span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#9A721E] dark:text-[#D4AF65]">
                  نبذة القصة
                </p>
                <p
                  dir={anime.arabicSynopsis?.trim() ? 'rtl' : 'auto'}
                  className="whitespace-pre-line text-sm leading-relaxed text-[#374151] dark:text-[#BEBBB5]"
                >
                  {synopsis}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onToggle(anime.id)}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-bold min-h-[46px] transition-all duration-150 active:scale-[0.98] ${
                  selected
                    ? 'border border-[#E60066]/60 bg-[#E60066]/10 text-[#C80058] hover:bg-[#E60066]/20 dark:bg-[#E60066]/15 dark:text-[#FF1A75] dark:hover:bg-[#E60066]/25'
                    : 'bg-[#E60066] text-white shadow-[0_10px_25px_-10px_rgba(230,0,102,0.7)] hover:bg-[#FF1A75]'
                }`}
              >
                {selected ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>تمت الإضافة لقائمتي</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    <span>أضف لقائمتي</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
