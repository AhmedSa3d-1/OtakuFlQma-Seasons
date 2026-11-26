import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { ThemeMode } from '../utils/storage';
import { sanitizeMediaUrl } from '../utils/urlSanitize';

export type AppView = 'home' | 'explore' | 'wishlist' | 'rankings' | 'about' | 'admin';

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
  { id: 'wishlist', label: 'قائمتي' },
  { id: 'rankings', label: 'ترتيب الأنميات' },
  { id: 'about', label: 'عن المشروع' },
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
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  const handleSearchTrigger = () => {
    setMobileOpen(false);
    if (onOpenSearch) {
      onOpenSearch();
    } else {
      onNavigate('explore');
    }
  };

  const logoSrc = sanitizeMediaUrl(customLogoUrl) || OFFICIAL_LOGO_URL;
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-40 border-b border-[#101318]/10 dark:border-white/[0.08] glass-surface transition-colors duration-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 lg:gap-8 px-4 py-3 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Official Logo */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center whitespace-nowrap shrink-0 rounded-md transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#FF1A75]"
          aria-label="OtakuFlQma الصفحة الرئيسية"
        >
          <img
            src={logoSrc}
            alt="أوتاكو في القمة - OtakuFlQma"
            className="h-10 sm:h-11 w-auto max-w-[144px] object-contain"
          />
        </button>

        {/* Zone 2: Primary Navigation Links */}
        <nav
          className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium"
          aria-label="التنقل الرئيسي"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#FF1A75] rounded ${
                  active
                    ? 'text-[#101318] dark:text-[#F5F5F5] font-semibold'
                    : 'text-[#4B5563] hover:text-[#101318] dark:text-[#A5A7AE] dark:hover:text-[#F5F5F5]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    aria-hidden="true"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-l from-[#E60066] to-[#9A721E] dark:to-[#D4AF65]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Quick Search + Theme Toggle + Primary Action */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleSearchTrigger}
            aria-label="البحث في أنميات الموسم"
            title="البحث في أنميات الموسم"
            className="inline-flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-[#101318]/12 bg-white text-[#101318] transition-colors duration-150 hover:border-[#E60066]/50 hover:text-[#E60066] dark:border-white/[0.1] dark:bg-[#222630] dark:text-[#F5F5F5] dark:hover:border-[#FF1A75]/55 dark:hover:text-[#FF4D94] focus-visible:outline-2 focus-visible:outline-[#FF1A75] shrink-0"
          >
            <Search className="h-[17px] w-[17px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="theme-toggle-btn"
            onClick={onToggleTheme}
            aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            title={isDark ? 'الوضع الفاتح (Light)' : 'الوضع الداكن (Dark)'}
            className="inline-flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-[#101318]/12 bg-white text-[#101318] transition-colors duration-150 hover:border-[#9A721E]/70 hover:text-[#9A721E] dark:border-white/[0.1] dark:bg-[#222630] dark:text-[#F5F5F5] dark:hover:border-[#D4AF65]/60 dark:hover:text-[#D4AF65] focus-visible:outline-2 focus-visible:outline-[#FF1A75] shrink-0"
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
            className="hidden md:inline-flex items-center gap-2 rounded-lg bg-[#E60066] px-4 py-2 text-sm font-semibold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_8px_20px_-8px_rgba(230,0,102,0.55)] transition-all duration-150 hover:bg-[#FF1A75] active:scale-[0.98] whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-[#D4AF65]"
          >
            <span>إنشاء صورتي</span>
            <span className="font-mono-nums text-xs text-white/90">({wishlistCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-[#101318]/12 bg-white p-2 text-[#101318] dark:border-white/[0.1] dark:bg-[#222630] dark:text-[#F5F5F5] min-h-[44px] min-w-[44px]"
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {isPreviewMode && (
        <div className="border-t border-[#9A721E]/30 bg-[#9A721E]/10 px-4 py-1.5 text-center text-xs font-medium text-[#9A721E] dark:border-[#D4AF65]/30 dark:bg-[#D4AF65]/15 dark:text-[#D4AF65]">
          وضع المعاينة الإدارية نشط: تظهر الأعمال المخفية والتعديلات غير المنشورة للتحقق قبل النشر.
        </div>
      )}

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden border-t border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] px-4 py-3.5 space-y-1.5"
          >
            {activeSeasonLabelAr && (
              <div className="flex items-center justify-between border-b border-[#101318]/10 pb-2.5 mb-1.5 text-xs text-[#4B5563] dark:border-white/[0.08] dark:text-[#A5A7AE]">
                <span>الموسم المعروض</span>
                <span className="font-semibold text-[#9A721E] dark:text-[#D4AF65]">
                  {activeSeasonLabelAr}
                </span>
              </div>
            )}

            {NAV_ITEMS.map((item) => {
              const active = currentView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`block w-full text-right rounded-lg px-3.5 py-2.5 text-sm font-medium min-h-[44px] transition-colors ${
                    active
                      ? 'bg-[#E60066]/12 text-[#C80058] font-semibold dark:bg-[#E60066]/18 dark:text-[#F5F5F5]'
                      : 'text-[#4B5563] hover:bg-[#101318]/5 hover:text-[#101318] dark:text-[#A5A7AE] dark:hover:bg-white/5 dark:hover:text-[#F5F5F5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleSelect('wishlist')}
              className="mt-2 block w-full rounded-lg bg-[#E60066] px-4 py-3 text-center text-sm font-semibold text-white min-h-[44px]"
            >
              إنشاء صورتي ({wishlistCount})
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
