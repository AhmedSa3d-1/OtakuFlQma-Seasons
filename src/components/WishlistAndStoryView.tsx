import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Share2,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { AnimeItem } from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import { getLoadedSiteConfig } from '../utils/api';
import {
  renderStoryWishlistCanvas,
  type StoryBackgroundTheme,
} from '../utils/canvasRenderer';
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
}

const DEFAULT_SHARE_TEXT = `دي الأنميات اللي مستنيها الموسم الجديد! 🍿

إيه أكتر أنمي متحمس له؟ وإيه الأنميات اللي في قائمتك؟

اختار أنمياتك وشارك قائمتك معانا من OtakuFlQma.`;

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

  // Invalidate previously exported image when wishlist or style changes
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
    const siteConfig = getLoadedSiteConfig();
    try {
      const result = await renderStoryWishlistCanvas({
        items: itemsForStory,
        seasonLabelAr: seasonOption.labelAr,
        seasonLabelEn: seasonOption.labelEn,
        layoutMode,
        backgroundTheme,
        showTitles,
        showCount,
        customLogoUrl,
        socialHandle: siteConfig.social.handle,
        socialPlatforms: siteConfig.social.platforms,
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

  const activeShareText = getLoadedSiteConfig().shareText || DEFAULT_SHARE_TEXT;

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
      <div className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-[#F5F5F5] sm:text-3xl">
            قائمتي للموسم ({seasonOption.labelAr})
          </h2>
          <p className="text-sm text-[#BEBBB5]">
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
            className="rounded-lg border border-white/15 bg-[#181B22] px-3.5 py-2.5 text-sm font-medium text-[#F5F5F5] min-h-[44px]"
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
              className="inline-flex items-center gap-2 rounded-lg border border-[#E60066]/40 bg-[#181B22] px-4 py-2.5 text-sm font-medium text-[#FF1A75] hover:bg-[#E60066]/10 min-h-[44px]"
            >
              <Trash2 className="h-4 w-4" />
              <span>مسح القائمة بالكامل</span>
            </button>
          )}
        </div>
      </div>

      {wishlistItems.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#181B22] px-6 py-16 text-center space-y-5">
          <p className="font-display text-xl font-bold text-[#F5F5F5]">
            لسه مفيش أنميات في قائمتك.. ابدأ اكتشاف أنميات الموسم!
          </p>
          <p className="mx-auto max-w-md text-sm text-[#BEBBB5]">
            اختر الأنميات التي تخطط لمتابعتها في {seasonOption.labelAr} لتظهر هنا وتتمكن من إنشاء صورة الستوري الخاصة بك.
          </p>
          <button
            type="button"
            onClick={onExploreClick}
            className="inline-flex items-center justify-center rounded-lg bg-[#E60066] px-6 py-3 text-sm font-bold text-white hover:bg-[#FF1A75] min-h-[44px]"
          >
            استعرض أنميات {seasonOption.labelAr}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left/Right 1: Reorderable List */}
          <div className="space-y-4 lg:col-span-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F5F5F5]">
                الأعمال المختارة{' '}
                <span className="font-mono-nums text-[#D4AF65]">({wishlistItems.length})</span>
              </h3>
              <button
                type="button"
                onClick={onExploreClick}
                className="text-xs font-semibold text-[#D4AF65] hover:underline"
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
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1E222B] p-3"
                  >
                    <span className="font-mono-nums w-6 text-center text-sm font-bold text-[#D4AF65]">
                      {idx + 1}
                    </span>

                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded-md bg-[#101318]">
                      {item.coverImage && (
                        <img
                          src={item.coverImage}
                          alt={primary}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-bold text-[#F5F5F5] truncate">
                        {primary}
                      </p>
                      {secondary && (
                        <p className="text-xs text-[#BEBBB5] truncate" dir="ltr">
                          {secondary}
                        </p>
                      )}
                      <p className="mt-0.5 text-[11px] text-[#BEBBB5]/80 truncate">
                        {item.studios[0] || 'استوديو غير معلن'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onMoveItem(idx, 'up')}
                        disabled={idx === 0}
                        aria-label={`تحريك ${primary} لأعلى`}
                        className="rounded-lg border border-white/10 bg-[#181B22] p-2 text-[#BEBBB5] hover:text-[#F5F5F5] disabled:opacity-30 min-h-[38px] min-w-[38px]"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveItem(idx, 'down')}
                        disabled={idx === wishlistItems.length - 1}
                        aria-label={`تحريك ${primary} لأسفل`}
                        className="rounded-lg border border-white/10 bg-[#181B22] p-2 text-[#BEBBB5] hover:text-[#F5F5F5] disabled:opacity-30 min-h-[38px] min-w-[38px]"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`حذف ${primary} من القائمة`}
                        className="rounded-lg border border-white/10 bg-[#181B22] p-2 text-[#BEBBB5] hover:border-[#E60066]/50 hover:text-[#FF1A75] min-h-[38px] min-w-[38px]"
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
          <div className="rounded-2xl border border-white/10 bg-[#181B22] p-5 sm:p-6 space-y-6 lg:col-span-6">
            <div className="space-y-1">
              <h3 className="font-display text-xl font-bold text-[#F5F5F5]">
                شارك اختياراتك للموسم الجديد
              </h3>
              <p className="text-xs text-[#BEBBB5]">
                تصميم مخصص بمقاس{' '}
                <span dir="ltr" className="font-mono-nums text-[#F5F5F5]">
                  1080 × 1920 (9:16)
                </span>{' '}
                مناسب لقصص إنستغرام وفيسبوك.
              </p>
            </div>

            {/* Customization Controls */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="story-bg-theme" className="block text-xs font-medium text-[#BEBBB5]">
                  خلفية التصميم
                </label>
                <select
                  id="story-bg-theme"
                  value={backgroundTheme}
                  onChange={(e) => setBackgroundTheme(e.target.value as StoryBackgroundTheme)}
                  className="w-full rounded-lg border border-white/15 bg-[#101318] px-3 py-2 text-sm text-[#F5F5F5] min-h-[42px]"
                >
                  <option value="crimson">وهج قرمزي داكن (OtakuFlQma)</option>
                  <option value="gold">إطار ذهبي فاخر</option>
                  <option value="obsidian">أوبسيديان كلاسيكي</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="story-layout-mode" className="block text-xs font-medium text-[#BEBBB5]">
                  توزيع البوسترات
                </label>
                <select
                  id="story-layout-mode"
                  value={layoutMode}
                  onChange={(e) => setLayoutMode(e.target.value as StoryLayoutMode)}
                  className="w-full rounded-lg border border-white/15 bg-[#101318] px-3 py-2 text-sm text-[#F5F5F5] min-h-[42px]"
                >
                  <option value="auto">توزيع ذكي تلقائي</option>
                  <option value="cards">بطاقات كبيرة متوازنة</option>
                  <option value="clean_grid">شبكة مكثفة</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-sm text-[#F5F5F5]">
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
                <label htmlFor="story-max-items" className="block text-xs font-medium text-[#D4AF65]">
                  لديك {wishlistItems.length} عملًا — اختر عدد البوسترات الظاهرة في الصورة للحفاظ على الوضوح:
                </label>
                <select
                  id="story-max-items"
                  value={String(maxItemsCap)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setMaxItemsCap(v === 'all' ? 'all' : (Number(v) as 9 | 12));
                  }}
                  className="w-full rounded-lg border border-white/15 bg-[#101318] px-3 py-2 text-sm text-[#F5F5F5] min-h-[42px]"
                >
                  <option value="all">جميع الاختيارات ({wishlistItems.length})</option>
                  <option value="12">أول 12 عملًا (توازن مثالي)</option>
                  <option value="9">أول 9 أعمال (بوسترات أكبر)</option>
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateStory}
              disabled={generating}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E60066] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#FF1A75] disabled:opacity-60 min-h-[46px]"
            >
              <ImageIcon className="h-5 w-5" />
              <span>{generating ? 'جاري تصميم صورتك...' : 'إنشاء صورتي'}</span>
            </button>

            {genError && (
              <p className="rounded-lg border border-[#E60066]/40 bg-[#E60066]/10 px-4 py-2.5 text-xs text-[#FF1A75]">
                {genError}
              </p>
            )}

            {generatedUrl && (
              <div className="space-y-5 border-t border-white/10 pt-5" data-testid="story-ready-panel">
                <div className="rounded-xl border border-[#D4AF65]/40 bg-[#101318] p-4 text-center">
                  <p className="font-display text-sm font-bold text-[#D4AF65]">
                    قائمتك جاهزة! شارك اختياراتك وخلي أصحابك يعرفوا أنت مستني إيه الموسم ده.
                  </p>
                </div>

                <div className="mx-auto max-w-[300px] overflow-hidden rounded-xl border border-white/15 bg-[#101318] shadow-xl">
                  <img
                    src={generatedUrl}
                    alt="معاينة صورة قائمتك 1080x1920"
                    className="h-auto w-full block"
                  />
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
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4AF65]/60 bg-[#101318] px-4 py-2.5 text-sm font-bold text-[#D4AF65] hover:bg-[#D4AF65]/10 min-h-[44px]"
                    >
                      <Share2 className="h-4 w-4" />
                      <span>مشاركة مباشرة</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopy('link')}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#101318] px-4 py-2.5 text-sm font-medium text-[#F5F5F5] hover:border-white/30 min-h-[44px]"
                  >
                    {copiedState === 'link' ? (
                      <Check className="h-4 w-4 text-[#D4AF65]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copiedState === 'link' ? 'تم نسخ الرابط' : 'نسخ رابط الموقع'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy('text')}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#101318] px-4 py-2.5 text-sm font-medium text-[#F5F5F5] hover:border-white/30 min-h-[44px]"
                  >
                    {copiedState === 'text' ? (
                      <Check className="h-4 w-4 text-[#D4AF65]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copiedState === 'text' ? 'تم نسخ النص' : 'نسخ نص النشر'}</span>
                  </button>
                </div>

                {shareNote && <p className="text-xs text-[#BEBBB5] text-center">{shareNote}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
