import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Share2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { AnimeItem } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import type { StoryBackgroundTheme } from '../utils/canvasRenderer';
import type { SeasonOption } from '../utils/season';
import type { StoryLayoutMode } from '../utils/storyLayout';

interface WishlistAndStoryViewProps {
  seasonOption: SeasonOption;
  seasons: SeasonOption[];
  onSelectSeason: (seasonKey: string) => void;
  wishlistItems: AnimeItem[];
  onMoveItem: (index: number, direction: 'up' | 'down') => void;
  onRemoveItem: (animeId: number) => void;
  onClearAll: () => void;
  onExploreClick: () => void;
  customLogoUrl?: string | null;
  onRegisterVote?: () => void;
  hasVoted?: boolean;
}

const DEFAULT_SHARE_TEXT = `دي الأنميات اللي مستنيها الموسم الجديد! 🍿

إيه أكتر أنمي متحمس له؟ وإيه الأنميات اللي في قائمتك؟

اختار أنمياتك وشارك قائمتك معانا من OtakuFlQma.`;

const THEME_PRESETS: Array<{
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
    swatchClass: 'bg-gradient-to-br from-[#D4AF65] via-[#6E5624] to-[#14161D]',
  },
  {
    id: 'obsidian',
    label: 'أوبسيديان',
    swatchClass: 'bg-gradient-to-br from-[#343B4B] via-[#1B1F27] to-[#101318]',
  },
];

const LAYOUT_PRESETS: Array<{ id: StoryLayoutMode; label: string }> = [
  { id: 'auto', label: 'توزيع تلقائي' },
  { id: 'cards', label: 'بطاقات كبيرة' },
  { id: 'clean_grid', label: 'شبكة مكثفة' },
];

export function WishlistAndStoryView({
  seasonOption,
  seasons,
  onSelectSeason,
  wishlistItems,
  onMoveItem,
  onRemoveItem,
  onClearAll,
  onExploreClick,
  customLogoUrl,
  onRegisterVote,
  hasVoted,
}: WishlistAndStoryViewProps) {
  const [layoutMode, setLayoutMode] = useState<StoryLayoutMode>('auto');
  const [backgroundTheme, setBackgroundTheme] = useState<StoryBackgroundTheme>('crimson');
  const [showTitles, setShowTitles] = useState(true);
  const [showCount, setShowCount] = useState(true);
  const [maxItemsCap, setMaxItemsCap] = useState<'all' | 9 | 12>('all');

  const [generating, setGenerating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [generatedBlob, setGeneratedBlob] = useState<Blob | null>(null);
  const [genError, setGenError] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<'link' | 'text' | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const itemsForStory = useMemo(() => {
    if (maxItemsCap === 'all') return wishlistItems;
    return wishlistItems.slice(0, maxItemsCap);
  }, [wishlistItems, maxItemsCap]);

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
    setShareNote(null);
  }, [itemsForStory, layoutMode, backgroundTheme, showTitles, showCount, seasonOption.key]);

  const handleGenerateStory = async () => {
    if (itemsForStory.length === 0) return;
    setGenerating(true);
    setGenError(null);
    setShareNote(null);
    try {
      const { renderStoryWishlistCanvas } = await import('../utils/canvasRenderer');
      const result = await renderStoryWishlistCanvas({
        items: itemsForStory,
        seasonLabelAr: seasonOption.labelAr,
        seasonLabelEn: seasonOption.labelEn,
        layoutMode,
        backgroundTheme,
        showTitles,
        showCount,
        customLogoUrl,
        socialHandle: '@OtakuFlQma',
        socialPlatforms: ['Facebook', 'Instagram', 'Threads'],
      });
      setGeneratedUrl(result.dataUrl);
      setGeneratedBlob(result.blob);
    } catch (err) {
      setGenError((err as Error).message || 'حدث خطأ أثناء إنشاء الصورة.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedUrl) return;
    const link = document.createElement('a');
    link.href = generatedUrl;
    link.download = `otakuflqma-${seasonOption.key.toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const activeShareText = DEFAULT_SHARE_TEXT;

  const handleNativeShare = async () => {
    if (!generatedBlob || typeof navigator.share !== 'function') return;
    const file = new File([generatedBlob], `otakuflqma-${seasonOption.key.toLowerCase()}.png`, {
      type: 'image/png',
    });
    try {
      await navigator.share({
        title: `أنمياتي المنتظرة – ${seasonOption.labelAr}`,
        text: activeShareText,
        files: [file],
      });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setShareNote('تعذرت المشاركة المباشرة على هذا المتصفح، يمكنك تحميل الصورة ومشاركتها يدويًا.');
      }
    }
  };

  const handleCopy = async (kind: 'link' | 'text') => {
    const content = kind === 'link' ? window.location.href.split('#')[0] : activeShareText;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedState(kind);
      setTimeout(() => setCopiedState(null), 2000);
    } catch {
      setShareNote('تعذر النسخ التلقائي للحافظة.');
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#101318]/10 dark:border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3 text-xs font-semibold text-[#9A721E] dark:text-[#D4AF65]">
            <span aria-hidden="true" className="h-[1px] w-6 bg-[#9A721E]/75 dark:bg-[#D4AF65]/80" />
            <span>استوديو القائمة والتصميم</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#101318] dark:text-[#F5F5F5] sm:text-3xl">
            قائمتي للموسم ({seasonOption.labelAr})
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-[#BEBBB5]">
            تُحفظ اختياراتك تلقائيًا لكل موسم وتُسجل بشكل مجهول تمامًا في إحصائيات مجتمع أوتاكو في القمة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="wishlist-season-select" className="sr-only">
            موسم القائمة
          </label>
          <select
            id="wishlist-season-select"
            value={seasonOption.key}
            onChange={(e) => onSelectSeason(e.target.value)}
            className="rounded-lg border border-[#101318]/15 bg-white px-3.5 py-2.5 text-sm font-medium text-[#101318] dark:border-white/15 dark:bg-[#181B22] dark:text-[#F5F5F5] min-h-[44px]"
          >
            {seasons.map((s) => (
              <option key={s.key} value={s.key}>
                {s.fullLabel}
              </option>
            ))}
          </select>

          {wishlistItems.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E60066]/40 bg-white px-4 py-2.5 text-sm font-medium text-[#C80058] transition-colors hover:bg-[#E60066]/10 dark:bg-[#181B22] dark:text-[#FF1A75] min-h-[44px]"
            >
              <Trash2 className="h-4 w-4" />
              <span>مسح القائمة بالكامل</span>
            </button>
          )}
        </div>
      </div>

      {wishlistItems.length === 0 ? (
        <div className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.09] dark:bg-[#181B22] surface-elevated px-6 py-16 text-center space-y-5">
          <p className="font-display text-xl font-bold text-[#101318] dark:text-[#F5F5F5]">
            لسه مفيش أنميات في قائمتك.. ابدأ اكتشاف أنميات الموسم!
          </p>
          <p className="mx-auto max-w-md text-sm text-[#4B5563] dark:text-[#BEBBB5]">
            اختر الأنميات التي تخطط لمتابعتها في {seasonOption.labelAr} لتظهر هنا وتتمكن من إنشاء صورة الستوري الخاصة بك.
          </p>
          <button
            type="button"
            onClick={onExploreClick}
            className="inline-flex items-center justify-center rounded-lg bg-[#E60066] px-6 py-3 text-sm font-bold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-[#FF1A75] min-h-[44px]"
          >
            استعرض أنميات {seasonOption.labelAr}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Reorderable List */}
          <div className="space-y-4 lg:col-span-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#101318] dark:text-[#F5F5F5]">
                الأعمال المختارة{' '}
                <span className="font-mono-nums text-[#9A721E] dark:text-[#D4AF65]">
                  ({wishlistItems.length})
                </span>
              </h3>
              <button
                type="button"
                onClick={onExploreClick}
                className="inline-flex min-h-[44px] sm:min-h-0 items-center text-xs font-semibold text-[#9A721E] dark:text-[#D4AF65] hover:underline"
              >
                + إضافة أنميات أخرى
              </button>
            </div>

            <div className="space-y-2.5" data-testid="wishlist-items-list">
              {wishlistItems.map((item, idx) => {
                const { primary, secondary } = getDisplayTitle(item);
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3.5 rounded-xl border border-[#101318]/10 bg-white p-3 transition-colors hover:border-[#101318]/25 dark:border-white/[0.09] dark:bg-[#1E222B] dark:hover:border-white/20"
                  >
                    <span className="font-mono-nums w-6 text-center text-sm font-bold text-[#9A721E] dark:text-[#D4AF65]">
                      {idx + 1}
                    </span>

                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EFF1F5] dark:bg-[#101318]">
                      {item.coverImage && (
                        <img
                          src={item.coverImage}
                          alt={primary}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-bold text-[#101318] dark:text-[#F5F5F5] truncate">
                        {primary}
                      </p>
                      {secondary && (
                        <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5] truncate" dir="ltr">
                          {secondary}
                        </p>
                      )}
                      <p className="mt-0.5 text-[11px] text-[#6B7280] dark:text-[#BEBBB5]/80 truncate">
                        {item.studios[0] || 'استوديو غير معلن'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onMoveItem(idx, 'up')}
                        disabled={idx === 0}
                        aria-label={`تحريك ${primary} لأعلى`}
                        className="inline-flex items-center justify-center rounded-lg border border-[#101318]/10 bg-[#F6F7F9] p-2 text-[#4B5563] transition-colors hover:text-[#101318] dark:border-white/10 dark:bg-[#181B22] dark:text-[#BEBBB5] dark:hover:text-[#F5F5F5] disabled:opacity-30 min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px]"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveItem(idx, 'down')}
                        disabled={idx === wishlistItems.length - 1}
                        aria-label={`تحريك ${primary} لأسفل`}
                        className="inline-flex items-center justify-center rounded-lg border border-[#101318]/10 bg-[#F6F7F9] p-2 text-[#4B5563] transition-colors hover:text-[#101318] dark:border-white/10 dark:bg-[#181B22] dark:text-[#BEBBB5] dark:hover:text-[#F5F5F5] disabled:opacity-30 min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px]"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`حذف ${primary} من القائمة`}
                        className="inline-flex items-center justify-center rounded-lg border border-[#101318]/10 bg-[#F6F7F9] p-2 text-[#4B5563] transition-colors hover:border-[#E60066]/50 hover:text-[#C80058] dark:border-white/10 dark:bg-[#181B22] dark:text-[#BEBBB5] dark:hover:text-[#FF1A75] min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Story Image Studio */}
          <div className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/[0.09] dark:bg-[#181B22] surface-elevated p-5 sm:p-6 space-y-6 lg:col-span-6">
            <div className="space-y-1">
              <h3 className="font-display text-xl font-bold text-[#101318] dark:text-[#F5F5F5]">
                شارك اختياراتك للموسم الجديد
              </h3>
              <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                تصميم مخصص بمقاس{' '}
                <span dir="ltr" className="font-mono-nums text-[#101318] dark:text-[#F5F5F5]">
                  1080 × 1920 (9:16)
                </span>{' '}
                مناسب لقصص إنستغرام وفيسبوك.
              </p>
            </div>

            {/* Tactile Theme Swatches */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]">
                خلفية التصميم
              </span>
              <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="خلفية التصميم">
                {THEME_PRESETS.map((preset) => {
                  const active = backgroundTheme === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setBackgroundTheme(preset.id)}
                      className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border p-2.5 text-right transition-all duration-150 ${
                        active
                          ? 'border-[#9A721E] bg-[#F6F7F9] text-[#101318] ring-1 ring-[#9A721E]/40 dark:border-[#D4AF65] dark:bg-[#101318] dark:text-[#F5F5F5] dark:ring-[#D4AF65]/50'
                          : 'border-[#101318]/10 bg-[#F6F7F9]/60 text-[#4B5563] hover:border-[#101318]/25 dark:border-white/10 dark:bg-[#101318]/60 dark:text-[#BEBBB5] dark:hover:border-white/25'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-7 w-7 shrink-0 rounded-lg border border-black/15 dark:border-white/15 ${preset.swatchClass}`}
                      />
                      <span className="text-xs font-semibold truncate">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Segmented Layout Mode */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]">
                توزيع البوسترات
              </span>
              <div
                className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#101318]/10 bg-[#F6F7F9] dark:border-white/10 dark:bg-[#101318] p-1"
                role="radiogroup"
                aria-label="توزيع البوسترات"
              >
                {LAYOUT_PRESETS.map((preset) => {
                  const active = layoutMode === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setLayoutMode(preset.id)}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors min-h-[44px] sm:min-h-[38px] ${
                        active
                          ? 'bg-[#E60066] text-white'
                          : 'text-[#4B5563] hover:text-[#101318] dark:text-[#BEBBB5] dark:hover:text-[#F5F5F5]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-sm text-[#101318] dark:text-[#F5F5F5]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showTitles}
                  onChange={(e) => setShowTitles(e.target.checked)}
                  className="h-4 w-4 accent-[#E60066]"
                />
                <span>إظهار أسماء الأنميات</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCount}
                  onChange={(e) => setShowCount(e.target.checked)}
                  className="h-4 w-4 accent-[#E60066]"
                />
                <span>إظهار عدد الأعمال</span>
              </label>
            </div>

            {wishlistItems.length > 12 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="story-max-items"
                  className="block text-xs font-medium text-[#9A721E] dark:text-[#D4AF65]"
                >
                  لديك {wishlistItems.length} عملًا — اختر عدد البوسترات الظاهرة في الصورة للحفاظ على الوضوح:
                </label>
                <select
                  id="story-max-items"
                  value={String(maxItemsCap)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setMaxItemsCap(v === 'all' ? 'all' : (Number(v) as 9 | 12));
                  }}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[42px]"
                >
                  <option value="all">جميع الاختيارات ({wishlistItems.length})</option>
                  <option value="12">أول 12 عملًا (توازن مثالي)</option>
                  <option value="9">أول 9 أعمال (بوسترات أكبر)</option>
                </select>
              </div>
            )}

            <div className="rounded-xl border border-[#9A721E]/30 bg-[#9A721E]/5 p-4 space-y-3">
              <div className="space-y-0.5">
                <h4 className="font-display text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                  تسجيل وتثبيت تصويتك للمجتمع
                </h4>
                <p className="text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">
                  سجل اختياراتك رسمياً في إحصائيات موسم {seasonOption.labelAr} (تصويت آمن وموثق مرة واحدة لكل موسم).
                </p>
              </div>

              <button
                type="button"
                onClick={onRegisterVote}
                disabled={hasVoted || wishlistItems.length === 0}
                className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-bold transition-all duration-150 min-h-[42px] ${
                  hasVoted
                    ? 'bg-emerald-600/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40 cursor-default'
                    : 'bg-[#9A721E] text-white hover:bg-[#B38524] shadow-md active:scale-[0.98]'
                }`}
              >
                {hasVoted ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>تم تثبيت وتوثيق تصويتك بنجاح ✓</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span>تثبيت وتسجيل التصويت رسمياً</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={handleGenerateStory}
              disabled={generating}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E60066] px-5 py-3 text-base font-bold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_12px_28px_-10px_rgba(230,0,102,0.55)] transition-all duration-150 hover:bg-[#FF1A75] active:scale-[0.98] disabled:opacity-60 min-h-[46px]"
            >
              <ImageIcon className="h-5 w-5" />
              <span>{generating ? 'جاري تصميم صورتك...' : 'إنشاء صورتي'}</span>
            </button>

            {genError && (
              <p className="rounded-lg border border-[#E60066]/40 bg-[#E60066]/10 px-4 py-2.5 text-xs text-[#C80058] dark:text-[#FF1A75]">
                {genError}
              </p>
            )}

            {generatedUrl && (
              <div
                className="space-y-5 border-t border-[#101318]/10 dark:border-white/[0.08] pt-5"
                data-testid="story-ready-panel"
              >
                <p className="text-center font-display text-sm font-bold text-[#9A721E] dark:text-[#D4AF65]">
                  قائمتك جاهزة! شارك اختياراتك وخلي أصحابك يعرفوا أنت مستني إيه الموسم ده.
                </p>

                <div className="rounded-2xl border border-[#101318]/10 dark:border-white/[0.08] studio-stage p-5">
                  <div className="mx-auto max-w-[300px] overflow-hidden rounded-xl border border-[#9A721E]/35 dark:border-[#D4AF65]/30 bg-[#101318] shadow-[0_24px_60px_-15px_rgba(16,19,24,0.35)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.9)]">
                    <img
                      src={generatedUrl}
                      alt="معاينة صورة قائمتك 1080x1920"
                      className="h-auto w-full block"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E60066] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75] min-h-[44px]"
                  >
                    <Download className="h-4 w-4" />
                    <span>تحميل الصورة</span>
                  </button>

                  {canNativeShareFiles && (
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#9A721E]/60 bg-[#F6F7F9] px-4 py-2.5 text-sm font-bold text-[#9A721E] hover:bg-[#9A721E]/10 dark:border-[#D4AF65]/60 dark:bg-[#101318] dark:text-[#D4AF65] dark:hover:bg-[#D4AF65]/10 min-h-[44px]"
                    >
                      <Share2 className="h-4 w-4" />
                      <span>مشاركة مباشرة</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopy('link')}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-4 py-2.5 text-sm font-medium text-[#101318] hover:border-[#101318]/35 dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] dark:hover:border-white/30 min-h-[44px]"
                  >
                    {copiedState === 'link' ? (
                      <Check className="h-4 w-4 text-[#9A721E] dark:text-[#D4AF65]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copiedState === 'link' ? 'تم نسخ الرابط' : 'نسخ رابط الموقع'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy('text')}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-4 py-2.5 text-sm font-medium text-[#101318] hover:border-[#101318]/35 dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] dark:hover:border-white/30 min-h-[44px]"
                  >
                    {copiedState === 'text' ? (
                      <Check className="h-4 w-4 text-[#9A721E] dark:text-[#D4AF65]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copiedState === 'text' ? 'تم نسخ النص' : 'نسخ نص النشر'}</span>
                  </button>
                </div>

                {shareNote && (
                  <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5] text-center">
                    {shareNote}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
