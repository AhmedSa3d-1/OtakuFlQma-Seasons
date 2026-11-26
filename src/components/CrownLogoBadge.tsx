import { Crown } from 'lucide-react';
import { sanitizeMediaUrl } from '../utils/urlSanitize';

const OFFICIAL_LOGO_URL =
  './assets/aistudio/file_000000009c288246bfcd7daae0e8cb8e_372f86d9.png';

interface CrownLogoBadgeProps {
  customLogoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  className?: string;
}

export function CrownLogoBadge({
  customLogoUrl,
  size = 'md',
  showSubtitle = true,
  className = '',
}: CrownLogoBadgeProps) {
  const logoSrc = sanitizeMediaUrl(customLogoUrl) || OFFICIAL_LOGO_URL;

  const heights = {
    sm: 'h-8 sm:h-9',
    md: 'h-9 sm:h-11',
    lg: 'h-12 sm:h-14',
  };

  const crownSizes = {
    sm: 'h-3.5 w-3.5',
    md: 'h-4 w-4',
    lg: 'h-5 w-5',
  };

  return (
    <div className={`inline-flex items-center gap-2.5 sm:gap-3 ${className}`}>
      <div className="relative flex items-center">
        {/* Subtle Brand Golden Crown Accent */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 -right-1.5 z-10 flex items-center justify-center rounded-full bg-[#101318] p-0.5 border border-[#D4AF37]/50 shadow-[0_0_10px_rgba(212,175,55,0.4)]"
          title="OtakuFlQma Golden Crown"
        >
          <Crown className={`${crownSizes[size]} fill-[#D4AF37] text-[#F2D27A]`} />
        </span>

        {/* Official Brand Logo */}
        <img
          src={logoSrc}
          alt="OtakuFlQma – أوتاكو في القمة"
          className={`${heights[size]} w-auto max-w-[150px] sm:max-w-[180px] object-contain drop-shadow-sm`}
        />
      </div>

      {showSubtitle && (
        <div className="hidden sm:flex flex-col text-right leading-none">
          <span className="font-display text-[13px] font-extrabold tracking-tight text-[#101318] dark:text-[#FFFFFF]">
            أوتاكو في القمة
          </span>
          <span className="font-condensed text-[10px] font-bold tracking-[0.08em] text-[#E60066] uppercase mt-0.5">
            OtakuFlQma Seasons
          </span>
        </div>
      )}
    </div>
  );
}
