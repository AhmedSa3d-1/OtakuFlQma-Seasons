import { Menu, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';

export type AppView = 'home' | 'explore' | 'wishlist' | 'rankings' | 'about' | 'admin';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  wishlistCount: number;
  customLogoUrl?: string | null;
  isPreviewMode?: boolean;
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
  wishlistCount,
  customLogoUrl,
  isPreviewMode,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  const logoSrc = customLogoUrl || OFFICIAL_LOGO_URL;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] glass-surface">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6 lg:px-8">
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
            className="h-11 w-auto max-w-[144px] object-contain"
          />
        </button>

        {/* Zone 2: Primary Navigation Links */}
        <nav
          className="hidden md:flex items-center gap-7 text-sm font-medium"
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
                    ? 'text-[#F5F5F5] font-semibold'
                    : 'text-[#BEBBB5] hover:text-[#F5F5F5]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    aria-hidden="true"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-l from-[#E60066] to-[#D4AF65]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('wishlist')}
            className="hidden md:inline-flex items-center gap-2 rounded-lg bg-[#E60066] px-4 py-2 text-sm font-semibold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_8px_20px_-8px_rgba(230,0,102,0.7)] transition-all duration-150 hover:bg-[#FF1A75] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#D4AF65]"
          >
            <span>إنشاء صورتي</span>
            <span className="font-mono-nums text-xs text-white/90">({wishlistCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-white/15 bg-[#1E222B] p-2 text-[#F5F5F5] min-h-[40px] min-w-[40px]"
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {isPreviewMode && (
        <div className="border-t border-[#D4AF65]/30 bg-[#D4AF65]/15 px-4 py-1.5 text-center text-xs font-medium text-[#D4AF65]">
          وضع المعاينة الإدارية نشط: تظهر الأعمال المخفية والتعديلات غير المنشورة للتحقق قبل النشر.
        </div>
      )}

      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#181B22] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`block w-full text-right rounded-lg px-3 py-2.5 text-sm font-medium min-h-[44px] ${
                  active
                    ? 'bg-[#E60066]/15 text-[#F5F5F5]'
                    : 'text-[#BEBBB5] hover:bg-white/5 hover:text-[#F5F5F5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleSelect('wishlist')}
            className="mt-2 block w-full rounded-lg bg-[#E60066] px-4 py-2.5 text-center text-sm font-semibold text-white min-h-[44px]"
          >
            إنشاء صورتي ({wishlistCount})
          </button>
        </div>
      )}
    </header>
  );
}
