import {
  CalendarDays,
  Check,
  Clock,
  Copy,
  Crown,
  Download,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Share2,
  Tv,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnimeItem, WeekdayKey } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import { updateSeasonSchedules } from '../utils/api';
import type { StoryBackgroundTheme } from '../utils/canvasRenderer';
import {
  buildDayScheduleShareText,
  compareScheduleByAirDate,
  formatScheduleAiringClock,
  getScheduleDayShortLabel,
  type ScheduleGraphicFormat,
  type ScheduleGraphicLayout,
} from '../utils/scheduleImage';
import {
  CATEGORY_LABELS_AR,
  formatSeasonOption,
  getReleaseStatusMeta,
  parseSeasonKey,
  translateGenre,
  WEEKDAY_LABELS_AR,
  type SeasonOption,
} from '../utils/season';
import { SeasonNavigator } from './SeasonNavigator';

interface ScheduleViewProps {
  seasons: SeasonOption[];
  selectedSeasonKey: string;
  activeSeasonKey?: string;
  nextSeasonKey?: string;
  onSelectSeason: (seasonKey: string) => void;
  items: AnimeItem[];
  loading: boolean;
  error: string | null;
  wishlistIds: number[];
  onToggleWishlist: (animeId: number) => void;
  onInspectAnime: (anime: AnimeItem) => void;
  onRefreshSeason?: () => void;
  customLogoUrl?: string | null;
  adminToken?: string | null;
}

const ORDERED_WEEKDAYS: WeekdayKey[] = [
  'saturday',
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
];

const JS_DAY_TO_WEEKDAY: WeekdayKey[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const SCHEDULE_THEME_PRESETS: Array<{
  id: StoryBackgroundTheme;
  label: string;
  swatchClass: string;
}> = [
  {
    id: 'crimson',
    label: 'وهج قرمزي',
    swatchClass: 'bg-gradient-to-br from-[#E60066] via-[#6E0D36] to-[#14161D]',
  },
  {
    id: 'gold',
    label: 'إطار ذهبي',
    swatchClass: 'bg-gradient-to-br from-[#D4AF37] via-[#6E5624] to-[#14161D]',
  },
  {
    id: 'obsidian',
    label: 'أوبسيديان',
    swatchClass: 'bg-gradient-to-br from-[#343B4B] via-[#1E222B] to-[#101318]',
  },
];

export function ScheduleView({
  seasons,
  selectedSeasonKey,
  activeSeasonKey,
  nextSeasonKey,
  onSelectSeason,
  items,
  loading,
  error,
  wishlistIds,
  onToggleWishlist,
  onInspectAnime,
  onRefreshSeason,
  customLogoUrl,
  adminToken,
}: ScheduleViewProps) {
  const todayKey = useMemo<WeekdayKey>(() => {
    const idx = new Date().getDay();
    return JS_DAY_TO_WEEKDAY[idx] ?? 'saturday';
  }, []);

  const [selectedDay, setSelectedDay] = useState<WeekdayKey>(todayKey);
  const [graphicFormat, setGraphicFormat] = useState<ScheduleGraphicFormat>('post_1080x1350');
  const [graphicLayout, setGraphicLayout] = useState<ScheduleGraphicLayout>('list');
  const [backgroundTheme, setBackgroundTheme] = useState<StoryBackgroundTheme>('crimson');
  const [showTime, setShowTime] = useState(true);
  const [showCount, setShowCount] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [generatedBlob, setGeneratedBlob] = useState<Blob | null>(null);
  const [genError, setGenError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [updatingSchedules, setUpdatingSchedules] = useState(false);
  const [scheduleNotice, setScheduleNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [liveScheduleMap, setLiveScheduleMap] = useState<
    Record<
      string,
      Pick<
        AnimeItem,
        | 'startDate'
        | 'datePrecision'
        | 'weekday'
        | 'nextAiringAt'
        | 'episodes'
        | 'episodesEstimated'
        | 'productionStatus'
        | 'status'
      >
    >
  >({});
  const studioRef = useRef<HTMLDivElement>(null);

  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const selectedSeason = useMemo(() => {
    const found = seasons.find((s) => s.key === selectedSeasonKey);
    if (found) return found;
    const parsed = parseSeasonKey(selectedSeasonKey);
    return formatSeasonOption(parsed.season, parsed.year);
  }, [seasons, selectedSeasonKey]);

  const visibleItems = useMemo(
    () =>
      items
        .filter((i) => !i.hidden)
        .map((item) => {
          const live = liveScheduleMap[`${selectedSeasonKey}:${item.id}`];
          if (!live) return item;
          return {
            ...item,
            startDate: live.startDate,
            datePrecision: live.datePrecision,
            weekday: live.weekday !== 'tba' ? live.weekday : item.weekday,
            nextAiringAt: live.nextAiringAt ?? item.nextAiringAt,
            episodes: live.episodes ?? item.episodes,
            episodesEstimated:
              live.episodes !== null ? live.episodesEstimated : item.episodesEstimated,
            productionStatus: live.productionStatus ?? item.productionStatus,
            status: live.status ?? item.status,
          };
        }),
    [items, liveScheduleMap, selectedSeasonKey]
  );

  useEffect(() => {
    setScheduleNotice(null);
  }, [selectedSeasonKey]);

  const handleUpdateSchedules = async () => {
    if (updatingSchedules) return;
    setUpdatingSchedules(true);
    setScheduleNotice(null);
    try {
      const res = await updateSeasonSchedules(selectedSeasonKey, {
        includeHidden: false,
        token: adminToken,
      });

      const nextMapUpdates: typeof liveScheduleMap = {};
      for (const fetchedItem of res.items) {
        nextMapUpdates[`${selectedSeasonKey}:${fetchedItem.id}`] = {
          startDate: fetchedItem.startDate,
          datePrecision: fetchedItem.datePrecision,
          weekday: fetchedItem.weekday,
          nextAiringAt: fetchedItem.nextAiringAt,
          episodes: fetchedItem.episodes,
          episodesEstimated: fetchedItem.episodesEstimated,
          productionStatus: fetchedItem.productionStatus,
          status: fetchedItem.status,
        };
      }
      setLiveScheduleMap((prev) => ({ ...prev, ...nextMapUpdates }));

      if (res.persistedToCloud) {
        if (onRefreshSeason) onRefreshSeason();
        setScheduleNotice({
          type: 'success',
          message:
            res.updatedCount > 0
              ? `تم تحديث وحفظ مواعيد عرض ${res.updatedCount} أنمي في قاعدة البيانات (${res.unchangedCount} دون تغيير).`
              : `جميع مواعيد عرض ${selectedSeason.labelAr} محدثة بالفعل (${res.unchangedCount} عمل).`,
        });
      } else {
        setScheduleNotice({
          type: 'success',
          message: `تم تحديث مواعيد العرض المباشرة لـ ${res.totalFetched} أنمي في ${selectedSeason.labelAr}.`,
        });
      }
    } catch (err) {
      setScheduleNotice({
        type: 'error',
        message: (err as Error).message || 'تعذر تحديث مواعيد العرض حاليًا. يرجى المحاولة لاحقًا.',
      });
    } finally {
      setUpdatingSchedules(false);
    }
  };

  const groupedByDay = useMemo(() => {
    const map: Record<WeekdayKey, AnimeItem[]> = {
      saturday: [],
      sunday: [],
      monday: [],
      tuesday: [],
      wednesday: [],
      thursday: [],
      friday: [],
      tba: [],
    };
    for (const item of visibleItems) {
      const key = item.weekday || 'tba';
      map[key].push(item);
    }
    for (const key of Object.keys(map) as WeekdayKey[]) {
      map[key].sort(compareScheduleByAirDate);
    }
    return map;
  }, [visibleItems]);

  const dayTabs: WeekdayKey[] = useMemo(() => {
    return groupedByDay.tba.length > 0 ? [...ORDERED_WEEKDAYS, 'tba'] : ORDERED_WEEKDAYS;
  }, [groupedByDay.tba.length]);

  const dayItems = groupedByDay[selectedDay] ?? [];
  const dayShortLabel = getScheduleDayShortLabel(selectedDay);

  const canNativeShareFiles = useMemo(() => {
    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const testFile = new File([''], 'test.png', { type: 'image/png' });
      return navigator.canShare({ files: [testFile] });
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    setGeneratedUrl(null);
    setGeneratedBlob(null);
    setGenError(null);
    setShareNote(null);
    setCopiedCaption(false);
  }, [
    selectedDay,
    selectedSeasonKey,
    graphicFormat,
    graphicLayout,
    backgroundTheme,
    showTime,
    showCount,
    dayItems.length,
  ]);

  const handleGenerateDayGraphic = async () => {
    if (dayItems.length === 0) return;
    setGenerating(true);
    setGenError(null);
    setShareNote(null);
    try {
      const { renderDayScheduleCanvas } = await import('../utils/canvasRenderer');
      const result = await renderDayScheduleCanvas({
        dayKey: selectedDay,
        items: dayItems,
        seasonLabelAr: selectedSeason.labelAr,
        seasonLabelEn: selectedSeason.labelEn,
        format: graphicFormat,
        layoutMode: graphicLayout,
        backgroundTheme,
        showTime,
        showCount,
        customLogoUrl,
        socialHandle: '@OtakuFlQma',
        socialPlatforms: ['Facebook', 'Instagram', 'Threads'],
      });
      setGeneratedUrl(result.dataUrl);
      setGeneratedBlob(result.blob);
    } catch (err) {
      setGenError((err as Error).message || 'حدث خطأ أثناء إنشاء صورة اليوم.');
    } finally {
      setGenerating(false);
    }
  };

  const handleJumpAndGenerate = () => {
    studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (!generatedUrl && !generating && dayItems.length > 0) {
      void handleGenerateDayGraphic();
    }
  };

  const buildDownloadFileName = () => {
    const safeSeason = (selectedSeason.key || 'season').toLowerCase();
    return `otakuflqma-schedule-${safeSeason}-${selectedDay}-${graphicFormat}.png`;
  };

  const handleDownloadGraphic = () => {
    if (!generatedUrl) return;
    const link = document.createElement('a');
    link.href = generatedUrl;
    link.download = buildDownloadFileName();
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const shareCaptionText = useMemo(
    () =>
      buildDayScheduleShareText({
        dayKey: selectedDay,
        seasonLabelAr: selectedSeason.labelAr,
        items: dayItems,
        socialHandle: '@OtakuFlQma',
      }),
    [selectedDay, selectedSeason.labelAr, dayItems]
  );

  const handleNativeShare = async () => {
    if (!generatedBlob || typeof navigator.share !== 'function') return;
    const file = new File([generatedBlob], buildDownloadFileName(), { type: 'image/png' });
    try {
      await navigator.share({
        title: `جدول أنميات ${dayShortLabel} – ${selectedSeason.labelAr}`,
        text: shareCaptionText,
        files: [file],
      });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setShareNote('تعذرت المشاركة المباشرة على هذا المتصفح، يمكنك تحميل الصورة ومشاركتها يدويًا.');
      }
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(shareCaptionText);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      setShareNote('تعذر النسخ التلقائي للحافظة.');
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#101318]/10 dark:border-white/[0.08] pb-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 text-xs font-bold text-[#9A721E] dark:text-[#D4AF37]">
            <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>المتابعة الأسبوعية المنظمة</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#101318] dark:text-[#FFFFFF] sm:text-3xl">
            جدول البث الأسبوعي للأنمي
          </h2>
          <p className="text-sm text-[#434956] dark:text-[#D4D2CD]">
            تابع مواعيد عرض الأنميات يومًا بيوم مرتبة حسب تاريخ العرض، مع إبراز يوم اليوم تلقائيًا.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#646B7A] dark:text-[#9297A2]">
            <CalendarDays className="h-4 w-4 text-[#9A721E] dark:text-[#D4AF37]" aria-hidden="true" />
            <span>اليوم:</span>
            <span className="font-bold text-[#9A721E] dark:text-[#F2D27A]">
              {WEEKDAY_LABELS_AR[todayKey]}
            </span>
          </div>

          <button
            type="button"
            data-testid="schedule-update-airing-btn"
            onClick={() => void handleUpdateSchedules()}
            disabled={updatingSchedules || loading}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#9A721E]/45 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#9A721E] transition-colors hover:border-[#E60066] hover:text-[#E60066] disabled:opacity-60 dark:border-[#D4AF37]/40 dark:bg-[#1E222B] dark:text-[#F2D27A] dark:hover:border-[#FF1A75] dark:hover:text-[#FF1A75] whitespace-nowrap"
          >
            <RefreshCw
              className={`h-4 w-4 shrink-0 ${updatingSchedules ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{updatingSchedules ? 'جاري تحديث المواعيد...' : 'تحديث مواعيد العرض'}</span>
          </button>
        </div>
      </div>

      {scheduleNotice && (
        <div
          role={scheduleNotice.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold ${
            scheduleNotice.type === 'error'
              ? 'border-[#E60066]/40 bg-[#E60066]/10 text-[#E60066] dark:text-[#FF4D94]'
              : 'border-[#9A721E]/40 bg-[#9A721E]/10 text-[#7A5912] dark:border-[#D4AF37]/35 dark:bg-[#D4AF37]/10 dark:text-[#F2D27A]'
          }`}
        >
          {scheduleNotice.message}
        </div>
      )}

      {/* Season Switcher */}
      <SeasonNavigator
        seasons={seasons}
        selectedSeasonKey={selectedSeasonKey}
        activeSeasonKey={activeSeasonKey}
        nextSeasonKey={nextSeasonKey}
        animeCount={visibleItems.length}
        onSelectSeason={onSelectSeason}
      />

      {/* Seven-Day Navigation Tabs */}
      <div
        role="tablist"
        aria-label="أيام الأسبوع"
        className="flex items-center gap-2 overflow-x-auto pb-2"
      >
        {dayTabs.map((day) => {
          const isActive = selectedDay === day;
          const isToday = day === todayKey;
          const count = groupedByDay[day].length;
          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedDay(day)}
              className={`relative flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-all duration-150 whitespace-nowrap ${
                isActive
                  ? 'border-[#E60066] bg-[#E60066] text-white shadow-[0_8px_22px_-8px_rgba(230,0,102,0.65)]'
                  : isToday
                    ? 'border-[#9A721E]/50 bg-white text-[#101318] hover:border-[#E60066] dark:border-[#D4AF37]/50 dark:bg-[#252A35] dark:text-[#FFFFFF] dark:hover:border-[#FF1A75]'
                    : 'border-[#101318]/10 bg-white text-[#434956] hover:border-[#101318]/25 hover:text-[#101318] dark:border-white/[0.08] dark:bg-[#1E222B] dark:text-[#D4D2CD] dark:hover:border-white/25 dark:hover:text-[#FFFFFF]'
              }`}
            >
              <span>{day === 'tba' ? 'غير محدد الموعد' : WEEKDAY_LABELS_AR[day]}</span>
              {isToday && (
                <span
                  className={`text-[10px] font-bold ${
                    isActive ? 'text-[#F2D27A]' : 'text-[#9A721E] dark:text-[#D4AF37]'
                  }`}
                >
                  (اليوم)
                </span>
              )}
              <span
                className={`font-mono-nums text-[11px] tabular-nums ${
                  isActive ? 'text-white/90' : 'text-[#646B7A] dark:text-[#9297A2]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Day Schedule Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-2xl border border-[#101318]/10 bg-[#EBEEF3] dark:border-white/[0.08] dark:bg-[#1E222B]"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#E60066]/40 bg-white dark:bg-[#1E222B] p-8 text-center space-y-4"
        >
          <p className="text-base font-bold text-[#101318] dark:text-[#FFFFFF]">{error}</p>
          {onRefreshSeason && (
            <button
              type="button"
              onClick={onRefreshSeason}
              className="min-h-[44px] rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75]"
            >
              إعادة المحاولة
            </button>
          )}
        </div>
      ) : dayItems.length === 0 ? (
        <div className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#1E222B] p-12 text-center space-y-2">
          <p className="font-display text-lg font-bold text-[#101318] dark:text-[#FFFFFF]">
            لا توجد أنميات مجدولة ليوم {WEEKDAY_LABELS_AR[selectedDay]} في هذا الموسم
          </p>
          <p className="text-xs text-[#646B7A] dark:text-[#9297A2]">
            اختر يومًا آخر من الشريط أعلاه لاستعراض بقية مواعيد البث الأسبوعية.
          </p>
        </div>
      ) : (
        <>
          {/* Selected Day Summary + Quick Generate CTA */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#9A721E]/30 bg-white dark:border-[#D4AF37]/25 dark:bg-[#1E222B] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 text-sm">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E60066]/12 text-[#E60066] dark:text-[#FF1A75]">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display font-bold text-[#101318] dark:text-[#FFFFFF]">
                  {selectedDay === 'tba'
                    ? 'أنميات غير محددة الموعد'
                    : `عروض ${dayShortLabel}`}
                </p>
                <p className="text-[11px] text-[#646B7A] dark:text-[#9297A2]">
                  {dayItems.length} أنمي مجدول في {selectedSeason.labelAr}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="schedule-quick-generate-btn"
              onClick={handleJumpAndGenerate}
              disabled={generating}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#E60066] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-[0_8px_22px_-8px_rgba(230,0,102,0.55)] transition-colors hover:bg-[#FF1A75] disabled:opacity-60 whitespace-nowrap"
            >
              <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {generating ? 'جاري التصميم...' : `إنشاء صورة ${dayShortLabel}`}
              </span>
            </button>
          </div>

          <div data-testid="schedule-day-list" className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {dayItems.map((anime) => {
            const { primary } = getDisplayTitle(anime);
            const englishTitle = (anime.title.english || anime.title.romaji || '').trim();
            const isPicked = wishlistSet.has(anime.id);
            const releaseMeta = getReleaseStatusMeta(
              anime.startDate,
              anime.datePrecision,
              anime.broadcastOverride
            );
            const clockStr = formatScheduleAiringClock(anime.nextAiringAt);
            const genresText = anime.genres.slice(0, 3).map(translateGenre).join(' · ');

            return (
              <article
                key={anime.id}
                className={`group flex items-stretch gap-3.5 sm:gap-4 rounded-2xl border p-3.5 sm:p-4 transition-all duration-150 surface-elevated ${
                  isPicked
                    ? 'border-[#E60066]/70 bg-white dark:border-[#E60066]/70 dark:bg-[#252A35]'
                    : 'border-[#101318]/10 bg-white hover:border-[#101318]/25 dark:border-white/[0.08] dark:bg-[#252A35] dark:hover:border-white/20'
                }`}
              >
                {/* Poster Thumbnail */}
                <button
                  type="button"
                  onClick={() => onInspectAnime(anime)}
                  aria-label={`عرض تفاصيل ${primary}`}
                  className="relative aspect-[2/3] w-20 sm:w-24 shrink-0 overflow-hidden rounded-xl bg-[#101318]"
                >
                  {anime.coverImage ? (
                    <img
                      src={anime.coverImage}
                      alt={primary}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-2 text-center text-[10px] font-bold text-[#D4D2CD]">
                      {primary}
                    </div>
                  )}
                </button>

                {/* Info & Airing Time */}
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                  <div className="space-y-1.5">
                    {/* Time Indicator + Category */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono-nums font-bold text-[#E60066] dark:text-[#FF1A75]">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{clockStr || releaseMeta.dateText}</span>
                      </span>

                      <span className="text-[11px] font-semibold text-[#9A721E] dark:text-[#D4AF37]">
                        {CATEGORY_LABELS_AR[anime.category]}
                      </span>
                    </div>

                    {/* Titles */}
                    <button
                      type="button"
                      onClick={() => onInspectAnime(anime)}
                      className="block w-full text-right space-y-0.5 group/title"
                    >
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-[#101318] dark:text-[#FFFFFF] line-clamp-1 group-hover/title:text-[#E60066] dark:group-hover/title:text-[#FF1A75] transition-colors">
                        {primary}
                      </h3>
                      {englishTitle && englishTitle !== primary && (
                        <p
                          dir="ltr"
                          className="font-condensed text-xs font-bold uppercase tracking-[0.03em] text-[#646B7A] dark:text-[#9297A2] line-clamp-1 text-right"
                        >
                          {englishTitle}
                        </p>
                      )}
                    </button>

                    {/* Clean Unboxed Metadata */}
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#434956] dark:text-[#D4D2CD]">
                      {anime.studios[0] && <span>{anime.studios[0]}</span>}
                      {anime.studios[0] && genresText && (
                        <span aria-hidden="true" className="text-[#9297A2]/50">·</span>
                      )}
                      {genresText && <span className="text-[#646B7A] dark:text-[#9297A2]">{genresText}</span>}
                    </div>
                  </div>

                  {/* Bottom Bar: Episode info + Action */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#101318]/8 dark:border-white/[0.06]">
                    <div className="flex items-center gap-2 text-[11px] font-medium text-[#646B7A] dark:text-[#9297A2]">
                      {anime.episodes && (
                        <span className="inline-flex items-center gap-1 font-mono-nums text-[#101318] dark:text-[#D4D2CD]">
                          <Tv className="h-3.5 w-3.5 text-[#9A721E] dark:text-[#D4AF37]" aria-hidden="true" />
                          <span>{anime.episodes} حلقة</span>
                        </span>
                      )}
                      {!anime.episodes && <span>{releaseMeta.statusLabel}</span>}
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleWishlist(anime.id)}
                      aria-pressed={isPicked}
                      className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        isPicked
                          ? 'border border-[#E60066] bg-[#E60066]/10 text-[#E60066] dark:bg-[#E60066]/20 dark:text-[#FF1A75]'
                          : 'bg-[#E60066] text-white hover:bg-[#FF1A75]'
                      }`}
                    >
                      {isPicked ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>في قائمتي</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>أضف لقائمتي</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          </div>

          {/* Daily Schedule Image Studio */}
          <div
            ref={studioRef}
            data-testid="schedule-image-studio"
            className="scroll-mt-24 rounded-2xl border border-[#9A721E]/35 bg-white dark:border-[#D4AF37]/30 dark:bg-[#1E222B] surface-elevated p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col gap-3 border-b border-[#101318]/10 dark:border-white/[0.08] pb-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-[#9A721E] dark:text-[#D4AF37]">
                  <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>استوديو تصميم الجدول اليومي</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#101318] dark:text-[#FFFFFF]">
                  إنشاء صورة جدول {dayShortLabel}
                </h3>
                <p className="text-xs text-[#646B7A] dark:text-[#9297A2]">
                  صمّم بطاقة احترافية تضم جميع أنميات {dayShortLabel} ({dayItems.length} عمل) من موسم{' '}
                  {selectedSeason.labelAr} جاهزة للنشر على إنستغرام وفيسبوك.
                </p>
              </div>

              <button
                type="button"
                data-testid="schedule-generate-image-btn"
                onClick={() => void handleGenerateDayGraphic()}
                disabled={generating}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#E60066] px-5 py-2.5 text-sm font-bold text-white shadow-[0_12px_28px_-10px_rgba(230,0,102,0.55)] transition-all hover:bg-[#FF1A75] active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
              >
                <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {generating
                    ? 'جاري تصميم صورة اليوم...'
                    : generatedUrl
                      ? `إعادة تصميم ${dayShortLabel}`
                      : `توليد صورة ${dayShortLabel}`}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Format selector */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#646B7A] dark:text-[#D4D2CD]">
                  مقاس الصورة
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#101318]/10 bg-[#F5F6F8] p-1 dark:border-white/10 dark:bg-[#101318]">
                  <button
                    type="button"
                    onClick={() => setGraphicFormat('post_1080x1350')}
                    className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      graphicFormat === 'post_1080x1350'
                        ? 'bg-[#E60066] text-white'
                        : 'text-[#434956] hover:text-[#101318] dark:text-[#D4D2CD] dark:hover:text-white'
                    }`}
                  >
                    منشور 4:5
                  </button>
                  <button
                    type="button"
                    onClick={() => setGraphicFormat('story_1080x1920')}
                    className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      graphicFormat === 'story_1080x1920'
                        ? 'bg-[#E60066] text-white'
                        : 'text-[#434956] hover:text-[#101318] dark:text-[#D4D2CD] dark:hover:text-white'
                    }`}
                  >
                    ستوري 9:16
                  </button>
                </div>
              </div>

              {/* Layout mode selector */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#646B7A] dark:text-[#D4D2CD]">
                  توزيع الأنميات
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#101318]/10 bg-[#F5F6F8] p-1 dark:border-white/10 dark:bg-[#101318]">
                  <button
                    type="button"
                    onClick={() => setGraphicLayout('list')}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      graphicLayout === 'list'
                        ? 'bg-[#E60066] text-white'
                        : 'text-[#434956] hover:text-[#101318] dark:text-[#D4D2CD] dark:hover:text-white'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>قائمة بالمواعيد</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGraphicLayout('grid')}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      graphicLayout === 'grid'
                        ? 'bg-[#E60066] text-white'
                        : 'text-[#434956] hover:text-[#101318] dark:text-[#D4D2CD] dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>شبكة بوسترات</span>
                  </button>
                </div>
              </div>

              {/* Theme swatches */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#646B7A] dark:text-[#D4D2CD]">
                  خلفية التصميم
                </span>
                <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="خلفية التصميم">
                  {SCHEDULE_THEME_PRESETS.map((preset) => {
                    const active = backgroundTheme === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setBackgroundTheme(preset.id)}
                        className={`flex min-h-[42px] items-center gap-1.5 rounded-xl border px-2 py-1.5 text-right transition-all ${
                          active
                            ? 'border-[#9A721E] bg-[#F5F6F8] text-[#101318] ring-1 ring-[#9A721E]/40 dark:border-[#D4AF37] dark:bg-[#252A35] dark:text-white dark:ring-[#D4AF37]/50'
                            : 'border-[#101318]/10 bg-[#F5F6F8]/60 text-[#434956] hover:border-[#101318]/25 dark:border-white/10 dark:bg-[#101318]/60 dark:text-[#D4D2CD]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-5 w-5 shrink-0 rounded-md border border-black/15 dark:border-white/15 ${preset.swatchClass}`}
                        />
                        <span className="text-[11px] font-semibold truncate">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs sm:text-sm text-[#101318] dark:text-[#FFFFFF]">
              <label className="inline-flex min-h-[36px] items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showTime}
                  onChange={(e) => setShowTime(e.target.checked)}
                  className="h-4 w-4 accent-[#E60066]"
                />
                <span>إظهار وقت البث</span>
              </label>

              <label className="inline-flex min-h-[36px] items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCount}
                  onChange={(e) => setShowCount(e.target.checked)}
                  className="h-4 w-4 accent-[#E60066]"
                />
                <span>إظهار عدد الأنميات</span>
              </label>
            </div>

            {genError && (
              <p className="rounded-xl border border-[#E60066]/40 bg-[#E60066]/10 px-4 py-2.5 text-xs font-semibold text-[#E60066] dark:text-[#FF1A75]">
                {genError}
              </p>
            )}

            {generatedUrl && (
              <div
                data-testid="schedule-image-ready-panel"
                className="space-y-5 border-t border-[#101318]/10 dark:border-white/[0.08] pt-5"
              >
                <div className="rounded-2xl border border-[#101318]/10 dark:border-white/[0.08] studio-stage p-4 sm:p-6">
                  <div
                    className={`mx-auto overflow-hidden rounded-xl border border-[#9A721E]/35 dark:border-[#D4AF37]/30 bg-[#101318] shadow-[0_24px_60px_-15px_rgba(16,19,24,0.35)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.9)] ${
                      graphicFormat === 'story_1080x1920' ? 'max-w-[300px]' : 'max-w-[400px]'
                    }`}
                  >
                    <img
                      src={generatedUrl}
                      alt={`معاينة صورة جدول أنميات ${dayShortLabel}`}
                      className="block h-auto w-full"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    data-testid="schedule-download-image-btn"
                    onClick={handleDownloadGraphic}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-bold text-[#101318] transition-colors hover:bg-[#F2D27A]"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>تحميل صورة {dayShortLabel}</span>
                  </button>

                  {canNativeShareFiles && (
                    <button
                      type="button"
                      onClick={() => void handleNativeShare()}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#9A721E]/60 bg-[#F5F6F8] px-4 py-2.5 text-sm font-bold text-[#9A721E] hover:bg-[#9A721E]/10 dark:border-[#D4AF37]/60 dark:bg-[#252A35] dark:text-[#F2D27A] dark:hover:bg-[#D4AF37]/10"
                    >
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                      <span>مشاركة مباشرة</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopyCaption()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#101318]/15 bg-[#F5F6F8] px-4 py-2.5 text-sm font-semibold text-[#101318] hover:border-[#101318]/35 dark:border-white/15 dark:bg-[#252A35] dark:text-[#FFFFFF] dark:hover:border-white/30"
                  >
                    {copiedCaption ? (
                      <Check className="h-4 w-4 text-[#9A721E] dark:text-[#D4AF37]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{copiedCaption ? 'تم نسخ نص المنشور' : 'نسخ نص الجدول'}</span>
                  </button>
                </div>

                {shareNote && (
                  <p className="text-center text-xs text-[#646B7A] dark:text-[#9297A2]">
                    {shareNote}
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
