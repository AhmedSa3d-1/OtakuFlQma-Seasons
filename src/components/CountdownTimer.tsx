import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';
import {
  formatSeasonReleaseDateAr,
  getCountdownParts,
  getSeasonReleaseDate,
  type CountdownParts,
} from '../utils/season';

interface CountdownTimerProps {
  seasonKey: string;
  seasonLabelAr: string;
}

export function CountdownTimer({ seasonKey, seasonLabelAr }: CountdownTimerProps) {
  const targetDate = useMemo(() => getSeasonReleaseDate(seasonKey), [seasonKey]);
  const releaseDateLabel = useMemo(() => formatSeasonReleaseDateAr(seasonKey), [seasonKey]);

  const [parts, setParts] = useState<CountdownParts>(() => getCountdownParts(targetDate));

  useEffect(() => {
    setParts(getCountdownParts(targetDate));
    const intervalId = window.setInterval(() => {
      setParts(getCountdownParts(targetDate));
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [targetDate]);

  const timeUnits = [
    { key: 'days', label: 'يوم', value: String(parts.days).padStart(2, '0'), accent: false },
    { key: 'hours', label: 'ساعة', value: String(parts.hours).padStart(2, '0'), accent: false },
    { key: 'minutes', label: 'دقيقة', value: String(parts.minutes).padStart(2, '0'), accent: false },
    { key: 'seconds', label: 'ثانية', value: String(parts.seconds).padStart(2, '0'), accent: true },
  ];

  return (
    <div
      data-testid="hero-countdown-timer"
      className="max-w-xl rounded-2xl border border-[#101318]/12 bg-white/90 p-4 backdrop-blur-sm dark:border-white/[0.08] dark:bg-[#1E222B]/95 surface-elevated transition-colors duration-200"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#101318]/10 pb-3 dark:border-white/[0.08]">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#E60066]" aria-hidden="true" />
          <span className="text-xs font-bold text-[#101318] dark:text-[#FFFFFF] sm:text-sm">
            العد التنازلي لبداية {seasonLabelAr}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9A721E] dark:text-[#D4AF37]">
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{releaseDateLabel}</span>
        </div>
      </div>

      {parts.isLive ? (
        <div className="flex items-center justify-between gap-3 pt-3">
          <p className="text-sm font-bold text-[#101318] dark:text-[#FFFFFF]">
            بدأ عرض موسم {seasonLabelAr} بالفعل!
          </p>
          <span className="text-xs font-bold text-[#E60066] dark:text-[#FF1A75]">موسم جارٍ</span>
        </div>
      ) : (
        <div
          className="grid grid-cols-4 gap-2.5 pt-3 sm:gap-3"
          role="timer"
          aria-live="off"
          aria-label={`الوقت المتبقي لبداية ${seasonLabelAr}`}
        >
          {timeUnits.map((unit) => (
            <div
              key={unit.key}
              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-colors ${
                unit.accent
                  ? 'border-[#E60066]/40 bg-[#E60066]/[0.08] dark:border-[#E60066]/45 dark:bg-[#E60066]/[0.14]'
                  : 'border-[#101318]/10 bg-[#F5F6F8] dark:border-white/[0.08] dark:bg-[#252A35]'
              }`}
            >
              <span
                dir="ltr"
                className={`font-mono-nums text-xl font-extrabold leading-none tabular-nums sm:text-2xl ${
                  unit.accent
                    ? 'text-[#E60066] dark:text-[#FF1A75]'
                    : 'text-[#101318] dark:text-[#FFFFFF]'
                }`}
              >
                {unit.value}
              </span>
              <span className="mt-1.5 text-[11px] font-semibold text-[#646B7A] dark:text-[#9297A2]">
                {unit.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
