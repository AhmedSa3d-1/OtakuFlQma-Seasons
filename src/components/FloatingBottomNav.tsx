import { CalendarDays, Crown, Home, Search, Tv } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppView } from './Navbar';

interface FloatingBottomNavProps {
  currentView: AppView;
  isSearchActive?: boolean;
  onNavigate: (view: AppView) => void;
  onOpenSearch: () => void;
}

type FloatingNavTabId = 'home' | 'explore' | 'rankings' | 'schedule' | 'search';

const FLOATING_TABS: Array<{
  id: FloatingNavTabId;
  label: string;
  ariaLabel: string;
  Icon: typeof Home;
}> = [
  { id: 'home', label: 'الرئيسية', ariaLabel: 'الصفحة الرئيسية', Icon: Home },
  { id: 'explore', label: 'الموسم', ariaLabel: 'أنميات الموسم', Icon: Tv },
  { id: 'rankings', label: 'التصويت', ariaLabel: 'تصويت الجمهور', Icon: Crown },
  { id: 'schedule', label: 'الجدول', ariaLabel: 'جدول البث الأسبوعي', Icon: CalendarDays },
  { id: 'search', label: 'البحث', ariaLabel: 'البحث في أنميات الموسم', Icon: Search },
];

export function FloatingBottomNav({
  currentView,
  isSearchActive = false,
  onNavigate,
  onOpenSearch,
}: FloatingBottomNavProps) {
  const activeTabId: FloatingNavTabId | null =
    currentView === 'home'
      ? 'home'
      : currentView === 'explore'
        ? isSearchActive
          ? 'search'
          : 'explore'
        : currentView === 'rankings'
          ? 'rankings'
          : currentView === 'schedule'
            ? 'schedule'
            : null;

  const handleTabPress = (tabId: FloatingNavTabId) => {
    if (tabId === 'search') {
      onOpenSearch();
      return;
    }
    onNavigate(tabId);
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
      data-testid="floating-bottom-nav-wrapper"
    >
      <nav
        aria-label="التنقل السريع للجوال واللوحي"
        data-testid="floating-bottom-nav"
        className="pointer-events-auto relative flex w-full max-w-md sm:max-w-lg items-center justify-between gap-1 rounded-[22px] border border-[#D4AF37]/25 bg-[#101318]/88 p-1.5 backdrop-blur-xl supports-[backdrop-filter]:bg-[#101318]/82 shadow-[0_16px_40px_-10px_rgba(0,0,0,0.85),0_0_26px_-12px_rgba(230,0,102,0.48)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-[1px] bg-gradient-to-l from-transparent via-[#D4AF37]/60 to-transparent"
        />

        {FLOATING_TABS.map(({ id, label, ariaLabel, Icon }) => {
          const isActive = activeTabId === id;
          const isVotingTab = id === 'rankings';

          return (
            <button
              key={id}
              type="button"
              onClick={() => handleTabPress(id)}
              aria-label={ariaLabel}
              aria-current={isActive ? 'page' : undefined}
              data-testid={`floating-nav-${id}`}
              className="group relative flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-1.5 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
            >
              {isActive && (
                <motion.span
                  layoutId="floating-nav-active-pill"
                  aria-hidden="true"
                  transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.8 }}
                  className="absolute inset-0 rounded-2xl border border-[#E60066]/45 bg-[#E60066]/18 shadow-[0_0_18px_-4px_rgba(230,0,102,0.55)]"
                />
              )}

              <span className="relative z-10 flex items-center justify-center">
                <Icon
                  aria-hidden="true"
                  className={`h-[19px] w-[19px] sm:h-5 sm:w-5 transition-transform duration-150 ${
                    isActive
                      ? isVotingTab
                        ? 'text-[#F2D27A] fill-[#D4AF37]/30 scale-110'
                        : 'text-[#E60066] scale-110'
                      : isVotingTab
                        ? 'text-[#D4AF37]/80 group-hover:text-[#F2D27A]'
                        : 'text-[#9297A2] group-hover:text-[#FFFFFF]'
                  }`}
                />
              </span>

              <span
                className={`relative z-10 text-[10px] sm:text-[11px] leading-none whitespace-nowrap transition-colors duration-150 ${
                  isActive
                    ? 'font-bold text-[#FFFFFF]'
                    : isVotingTab
                      ? 'font-semibold text-[#D4AF37]/90 group-hover:text-[#F2D27A]'
                      : 'font-medium text-[#9297A2] group-hover:text-[#D4D2CD]'
                }`}
              >
                {label}
              </span>

              {isActive && (
                <motion.span
                  layoutId="floating-nav-active-dot"
                  aria-hidden="true"
                  transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                  className={`relative z-10 h-[3px] w-4 rounded-full ${
                    isVotingTab
                      ? 'bg-gradient-to-l from-[#D4AF37] to-[#F2D27A]'
                      : 'bg-[#E60066]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
