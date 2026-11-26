import { BookmarkCheck, Crown, Moon, Search, Sun } from 'lucide-react';
import { motion } from 'motion/react';
import type { ThemeMode } from '../utils/storage';
import { sanitizeMediaUrl } from '../utils/urlSanitize';

export type AppView = 'home' | 'explore' | 'schedule' | 'wishlist' | 'rankings' | 'about' | 'admin';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenSearch?: () => void;
  wishlistCount: number;
  activeSeasonLabelAr?: string;
  customLogoUrl?: string | null;
  isPreviewMode?: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'explore', label: 'أنميات الموسم' },
  { id: 'schedule', label: 'جدول البث' },
  { id: 'rankings', label: 'تصويت الجمهور' },
  { id: 'about', label: 'عن المنصة' },
];

const OFFICIAL_LOGO_URL =
  './assets/aistudio/file_000000009c288246bfcd7daae0e8cb8e_372f86d9.png';

export function Navbar({
  currentView,
  onNavigate,
  onOpenSearch,
  wishlistCount,
  activeSeasonLabelAr,
  customLogoUrl,
  isPreviewMode,
  theme,
  onToggleTheme,
}: NavbarProps) {
  const handleSelect = (view: AppView) => {
    onNavigate(view);
  };

  const handleSearchTrigger = () => {
    if (onOpenSearch) {
      onOpenSearch();
    } else {
      onNavigate('explore');
    }
  };

  const logoSrc = sanitizeMediaUrl(customLogoUrl) || OFFICIAL_LOGO_URL;
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-40 border-b border-[#9A721E]/25 bg-white/70 backdrop-blur-[16px] supports-[backdrop-filter]:bg-white/65 dark:border-[#D4AF37]/25 dark:bg-[#101318]/72 dark:supports-[backdrop-filter]:bg-[#101318]/68 shadow-[0_8px_32px_-16px_rgba(16,19,24,0.18)] dark:shadow-[0_12px_36px_-16px_rgba(0,0,0,0.75)] transition-colors duration-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 lg:gap-8 px-4 py-2.5 sm:py-3 sm:px-6 lg:px-8">
        {/* Zone 1: Original Brand Logo with Golden Crown Identity */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="group relative flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-lg py-0.5 transition-opacity duration-150 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
          aria-label="OtakuFlQma أوتاكو في القمة — الصفحة الرئيسية"
        >
          <img
            src={logoSrc}
            alt="أوتاكو في القمة - OtakuFlQma"
            className="h-9 sm:h-11 w-auto max-w-[136px] sm:max-w-[144px] object-contain"
          />
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#9A721E]/35 bg-[#D4AF37]/12 text-[#9A721E] shadow-[0_0_14px_-4px_rgba(212,175,55,0.5)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:border-[#D4AF37]/70 dark:border-[#D4AF37]/40 dark:bg-[#D4AF37]/15 dark:text-[#F2D27A] shrink-0"
          >
            <Crown className="h-4 w-4 fill-[#D4AF37]/25" />
          </span>
        </button>

        {/* Zone 2: Desktop Single-Line Navigation Links (Mobile & Tablet use FloatingBottomNav) */}
        <nav
          className="hidden lg:flex items-center gap-2 text-sm font-medium"
          aria-label="التنقل الرئيسي"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`group relative rounded-lg px-3.5 py-2 whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                  active
                    ? 'bg-[#E60066]/[0.08] text-[#E60066] font-bold dark:bg-[#E60066]/[0.15] dark:text-[#FF1A75]'
                    : 'text-[#434956] hover:bg-[#E60066]/[0.06] hover:text-[#E60066] dark:text-[#D4D2CD] dark:hover:bg-[#E60066]/[0.1] dark:hover:text-[#FF1A75]'
                }`}
              >
                <span>{item.label}</span>
                {active ? (
                  <motion.span
                    layoutId="nav-active-underline"
                    aria-hidden="true"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-x-2 -bottom-0.5 h-[2.5px] rounded-full bg-gradient-to-l from-[#E60066] via-[#FF1A75] to-[#D4AF37] shadow-[0_0_12px_rgba(230,0,102,0.75)]"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-3 -bottom-0.5 h-[2px] origin-center scale-x-0 rounded-full bg-gradient-to-l from-[#E60066] to-[#FF1A75] opacity-0 transition-all duration-200 group-hover:scale-x-100 group-hover:opacity-100"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Quick Actions (Search on Desktop, Theme Toggle, Wishlist CTA) */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {activeSeasonLabelAr && (
            <span className="hidden sm:inline-block lg:hidden text-xs font-semibold text-[#9A721E] dark:text-[#D4AF37] whitespace-nowrap">
              {activeSeasonLabelAr}
            </span>
          )}

          <button
            type="button"
            onClick={handleSearchTrigger}
            aria-label="البحث في أنميات الموسم"
            title="البحث في أنميات الموسم"
            className="hidden lg:inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#101318]/12 bg-white/80 text-[#101318] transition-colors duration-150 hover:border-[#E60066]/70 hover:bg-[#E60066]/10 hover:text-[#E60066] dark:border-white/[0.1] dark:bg-[#1E222B]/80 dark:text-[#FFFFFF] dark:hover:border-[#FF1A75]/75 dark:hover:bg-[#E60066]/15 dark:hover:text-[#FF1A75] focus-visible:outline-2 focus-visible:outline-[#D4AF37] shrink-0"
          >
            <Search className="h-[17px] w-[17px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="theme-toggle-btn"
            onClick={onToggleTheme}
            aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            title={isDark ? 'الوضع الفاتح (Light)' : 'الوضع الداكن (Dark)'}
            className="inline-flex h-11 w-11 lg:h-10 lg:w-10 items-center justify-center rounded-lg border border-[#101318]/12 bg-white/80 text-[#101318] transition-colors duration-150 hover:border-[#9A721E]/70 hover:text-[#9A721E] dark:border-white/[0.1] dark:bg-[#1E222B]/80 dark:text-[#FFFFFF] dark:hover:border-[#D4AF37]/70 dark:hover:text-[#F2D27A] focus-visible:outline-2 focus-visible:outline-[#D4AF37] shrink-0"
          >
            {isDark ? (
              <Sun className="h-[17px] w-[17px]" aria-hidden="true" />
            ) : (
              <Moon className="h-[17px] w-[17px]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSelect('wishlist')}
            aria-label={`قائمتي (${wishlistCount})`}
            className={`inline-flex items-center gap-1.5 sm:gap-2 rounded-lg px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 min-h-[44px] lg:min-h-[40px] focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
              currentView === 'wishlist'
                ? 'bg-[#FF1A75] text-white shadow-[0_8px_22px_-6px_rgba(230,0,102,0.75)] ring-1 ring-[#F2D27A]/60'
                : 'bg-[#E60066] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_8px_20px_-8px_rgba(230,0,102,0.55)] hover:bg-[#FF1A75]'
            }`}
          >
            <BookmarkCheck className="h-4 w-4 sm:hidden" aria-hidden="true" />
            <span>قائمتي</span>
            <span className="font-mono-nums text-xs text-white/95 tabular-nums">({wishlistCount})</span>
          </button>
        </div>
      </div>

      {isPreviewMode && (
        <div className="border-t border-[#9A721E]/30 bg-[#9A721E]/10 px-4 py-1.5 text-center text-xs font-medium text-[#9A721E] dark:border-[#D4AF37]/30 dark:bg-[#D4AF37]/15 dark:text-[#F2D27A]">
          وضع المعاينة الإدارية نشط: تظهر الأعمال المخفية والتعديلات غير المنشورة للتحقق قبل النشر.
        </div>
      )}

      <div aria-hidden="true" className="gold-hairline opacity-80" />
    </header>
  );
}
