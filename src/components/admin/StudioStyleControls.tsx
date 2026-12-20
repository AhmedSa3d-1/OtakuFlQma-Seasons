import { ChevronDown, Image as ImageIcon, Palette, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  DEFAULT_STUDIO_STYLE,
  SOCIAL_ASPECT_PRESETS,
  STUDIO_THEME_PALETTES,
  type SocialAspectPreset,
  type StudioFontPreset,
  type StudioLogoPosition,
  type StudioStyleConfig,
  type StudioThemeId,
} from '../../utils/socialStudioTypes';

interface StudioStyleControlsProps {
  aspect: SocialAspectPreset;
  onAspectChange: (aspect: SocialAspectPreset) => void;
  style: StudioStyleConfig;
  onStyleChange: (next: StudioStyleConfig) => void;
  socialHandle: string;
  onSocialHandleChange: (handle: string) => void;
  onError?: (message: string) => void;
}

const FONT_OPTIONS: Array<{ id: StudioFontPreset; label: string }> = [
  { id: 'changa', label: 'Changa' },
  { id: 'alexandria', label: 'Alexandria' },
  { id: 'ibm_arabic', label: 'IBM Arabic' },
];

const LOGO_POSITIONS: Array<{ id: StudioLogoPosition; label: string }> = [
  { id: 'top_right', label: 'أعلى اليمين' },
  { id: 'top_center', label: 'المنتصف' },
  { id: 'top_left', label: 'أعلى اليسار' },
];

async function compressBackgroundImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
      img.onload = () => {
        const maxDim = 1080;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(64, Math.round((img.width || maxDim) * scale));
        const h = Math.max(64, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.76);
        if (compressed.length > 245000) {
          resolve(canvas.toDataURL('image/jpeg', 0.56));
        } else {
          resolve(compressed);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function StudioStyleControls({
  aspect,
  onAspectChange,
  style,
  onStyleChange,
  socialHandle,
  onSocialHandleChange,
  onError,
}: StudioStyleControlsProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectTheme = (themeId: StudioThemeId) => {
    const palette = STUDIO_THEME_PALETTES[themeId] ?? STUDIO_THEME_PALETTES.crimson;
    onStyleChange({
      ...style,
      theme: themeId,
      accentHex: palette.accentHex,
      customBgStart: palette.bgStart,
      customBgEnd: palette.bgEnd,
    });
  };

  const handleUploadBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressBackgroundImageFile(file);
      onStyleChange({
        ...style,
        customBgImageUrl: dataUrl,
      });
    } catch (err) {
      onError?.((err as Error).message || 'تعذر تحميل صورة الخلفية.');
    }
  };

  return (
    <div className="space-y-3.5 border-b border-[#101318]/10 pb-4 dark:border-white/10">
      {/* Aspect Ratio Selector */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#101318] dark:text-white">
          مقاس التصميم
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(SOCIAL_ASPECT_PRESETS) as SocialAspectPreset[]).map((pKey) => {
            const spec = SOCIAL_ASPECT_PRESETS[pKey];
            const active = aspect === pKey;
            return (
              <button
                key={pKey}
                type="button"
                onClick={() => onAspectChange(pKey)}
                className={`min-h-[44px] rounded-lg border px-2 py-2 text-center transition-colors ${
                  active
                    ? 'border-[#E60066] bg-[#E60066]/10 text-[#C80058] dark:text-[#FF8AB5]'
                    : 'border-[#101318]/12 text-[#4B5563] hover:border-[#101318]/30 dark:border-white/12 dark:text-[#BEBBB5]'
                }`}
              >
                <span className="block text-xs font-bold whitespace-nowrap">{spec.shortLabel}</span>
                <span className="block font-mono-nums text-[10px] opacity-80">{spec.ratioLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rich 9-Theme Swatch Matrix */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-xs font-bold text-[#101318] dark:text-white flex items-center gap-1.5">
            <Palette className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>الثيم اللوني</span>
          </label>
          <span className="text-[11px] font-semibold text-[#646B7A] dark:text-[#BEBBB5]">
            {STUDIO_THEME_PALETTES[style.theme]?.label}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(STUDIO_THEME_PALETTES) as StudioThemeId[]).map((themeId) => {
            const pal = STUDIO_THEME_PALETTES[themeId];
            const active = style.theme === themeId;
            return (
              <button
                key={themeId}
                type="button"
                onClick={() => selectTheme(themeId)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#9A721E] dark:text-[#F2D27A]'
                    : 'border-[#101318]/12 text-[#4B5563] hover:border-[#101318]/25 dark:border-white/12 dark:text-[#BEBBB5]'
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-sm border border-white/25"
                  style={{
                    background: `linear-gradient(135deg, ${pal.accentHex}, ${pal.bgEnd})`,
                  }}
                />
                <span className="truncate">{pal.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Handle & Advanced Styling Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#101318] dark:text-white">
            معرف الحساب (Watermark)
          </label>
          <input
            type="text"
            dir="ltr"
            value={socialHandle}
            onChange={(e) => onSocialHandleChange(e.target.value)}
            className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs font-semibold text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white"
          />
        </div>

        <button
          type="button"
          onClick={() => setAdvancedOpen((prev) => !prev)}
          aria-expanded={advancedOpen}
          className={`inline-flex min-h-[38px] items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
            advancedOpen
              ? 'border-[#E60066] bg-[#E60066]/10 text-[#C80058] dark:text-[#FF8AB5]'
              : 'border-[#101318]/15 bg-[#F6F7F9] text-[#101318] hover:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white'
          }`}
        >
          <span>تخصيص الألوان والخط والخلفية</span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* Expandable Deep Customization Drawer */}
      {advancedOpen && (
        <div className="space-y-3.5 rounded-xl border border-[#101318]/12 bg-[#F6F7F9] p-3.5 dark:border-white/12 dark:bg-[#101318]">
          {/* Custom Colors */}
          <div className="grid grid-cols-3 gap-2">
            <label className="block text-[11px] font-bold text-[#101318] dark:text-white">
              <span className="mb-1 block">لون التمييز</span>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#101318]/12 bg-white px-2 py-1 dark:border-white/12 dark:bg-[#181B22]">
                <input
                  type="color"
                  value={style.accentHex}
                  onChange={(e) =>
                    onStyleChange({ ...style, theme: 'custom', accentHex: e.target.value })
                  }
                  className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono-nums text-[10px] uppercase">{style.accentHex}</span>
              </div>
            </label>

            <label className="block text-[11px] font-bold text-[#101318] dark:text-white">
              <span className="mb-1 block">بداية الخلفية</span>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#101318]/12 bg-white px-2 py-1 dark:border-white/12 dark:bg-[#181B22]">
                <input
                  type="color"
                  value={style.customBgStart}
                  onChange={(e) =>
                    onStyleChange({ ...style, theme: 'custom', customBgStart: e.target.value })
                  }
                  className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono-nums text-[10px] uppercase">{style.customBgStart}</span>
              </div>
            </label>

            <label className="block text-[11px] font-bold text-[#101318] dark:text-white">
              <span className="mb-1 block">نهاية الخلفية</span>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#101318]/12 bg-white px-2 py-1 dark:border-white/12 dark:bg-[#181B22]">
                <input
                  type="color"
                  value={style.customBgEnd}
                  onChange={(e) =>
                    onStyleChange({ ...style, theme: 'custom', customBgEnd: e.target.value })
                  }
                  className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono-nums text-[10px] uppercase">{style.customBgEnd}</span>
              </div>
            </label>
          </div>

          {/* Gradient Angle + Card Radius */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                <span>زاوية التدرج</span>
                <span className="font-mono-nums text-[#E60066]">{style.gradientAngle}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={5}
                value={style.gradientAngle}
                onChange={(e) =>
                  onStyleChange({ ...style, gradientAngle: Number(e.target.value) })
                }
                className="w-full accent-[#E60066]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                <span>انحناء البطاقات</span>
                <span className="font-mono-nums text-[#D4AF37]">{style.cardRadius}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                step={2}
                value={style.cardRadius}
                onChange={(e) =>
                  onStyleChange({ ...style, cardRadius: Number(e.target.value) })
                }
                className="w-full accent-[#D4AF37]"
              />
            </div>
          </div>

          {/* Background Image URL / Upload + Dimming */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-[#E60066]" />
                <span>صورة خلفية مخصصة (اختياري)</span>
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadBg}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#101318]/15 bg-white px-2 py-1 text-[11px] font-bold text-[#101318] hover:border-[#E60066] dark:border-white/15 dark:bg-[#181B22] dark:text-white"
                >
                  <Upload className="h-3 w-3" />
                  <span>رفع صورة</span>
                </button>
                {style.customBgImageUrl && (
                  <button
                    type="button"
                    onClick={() => onStyleChange({ ...style, customBgImageUrl: null })}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 px-2 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>إزالة</span>
                  </button>
                )}
              </div>
            </div>

            <input
              type="url"
              dir="ltr"
              value={style.customBgImageUrl?.startsWith('data:') ? '' : style.customBgImageUrl || ''}
              onChange={(e) =>
                onStyleChange({
                  ...style,
                  customBgImageUrl: e.target.value.trim() || null,
                })
              }
              placeholder={
                style.customBgImageUrl?.startsWith('data:')
                  ? 'تم رفع صورة محلية مضغوطة ✓'
                  : 'https://example.com/background.jpg'
              }
              className="w-full rounded-lg border border-[#101318]/15 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#181B22]"
            />

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                <span>تعتيم الخلفية فوق الصورة</span>
                <span className="font-mono-nums">{Math.round(style.overlayOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.9}
                step={0.05}
                value={style.overlayOpacity}
                onChange={(e) =>
                  onStyleChange({ ...style, overlayOpacity: Number(e.target.value) })
                }
                className="w-full accent-[#E60066]"
              />
            </div>
          </div>

          {/* Font Preset + Logo Position */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="mb-1 block text-[11px] font-bold">نمط الخط العربي</span>
              <div className="grid grid-cols-3 gap-1">
                {FONT_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onStyleChange({ ...style, fontPreset: f.id })}
                    className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold whitespace-nowrap ${
                      style.fontPreset === f.id
                        ? 'border-[#E60066] bg-[#E60066]/12 text-[#C80058] dark:text-[#FF8AB5]'
                        : 'border-[#101318]/12 bg-white dark:border-white/12 dark:bg-[#181B22]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1 block text-[11px] font-bold">موضع الشعار</span>
              <div className="grid grid-cols-3 gap-1">
                {LOGO_POSITIONS.map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    disabled={!style.showLogo}
                    onClick={() => onStyleChange({ ...style, logoPosition: pos.id })}
                    className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold whitespace-nowrap disabled:opacity-45 ${
                      style.logoPosition === pos.id
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#9A721E] dark:text-[#F2D27A]'
                        : 'border-[#101318]/12 bg-white dark:border-white/12 dark:bg-[#181B22]'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Toggles + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-semibold">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={style.showLogo}
                  onChange={(e) => onStyleChange({ ...style, showLogo: e.target.checked })}
                />
                <span>إظهار الشعار</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={style.showFooter}
                  onChange={(e) => onStyleChange({ ...style, showFooter: e.target.checked })}
                />
                <span>الشريط السفلي</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() => onStyleChange({ ...DEFAULT_STUDIO_STYLE })}
              className="inline-flex items-center gap-1 rounded-md border border-[#101318]/15 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4B5563] hover:text-[#101318] dark:border-white/15 dark:bg-[#181B22] dark:text-[#BEBBB5] dark:hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>استعادة الافتراضي</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
