import type { AnimeItem } from '../types/anime';
import { getDisplayTitle } from './animeFilter';
import { parseSeasonKey } from './season';

export interface SharedWishlistParams {
  seasonKey: string;
  picks: number[];
}

export function parseSharedWishlistFromUrl(search: string): SharedWishlistParams | null {
  try {
    const params = new URLSearchParams(search);
    const rawPicks = params.get('picks');
    if (!rawPicks) return null;

    const picks = Array.from(
      new Set(
        rawPicks
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isInteger(n) && n > 0)
      )
    ).slice(0, 100);

    if (picks.length === 0) return null;

    const rawSeason = params.get('season');
    const parsedSeason = rawSeason ? parseSeasonKey(rawSeason) : parseSeasonKey('WINTER_2027');
    return {
      seasonKey: `${parsedSeason.season}_${parsedSeason.year}`,
      picks,
    };
  } catch {
    return null;
  }
}

export function buildWishlistShareUrl(
  originAndPath: string,
  seasonKey: string,
  wishlistIds: number[]
): string {
  const cleanIds = wishlistIds.filter((n) => Number.isInteger(n) && n > 0).slice(0, 100);
  const url = new URL(originAndPath);
  url.searchParams.set('season', seasonKey);
  if (cleanIds.length > 0) {
    url.searchParams.set('picks', cleanIds.join(','));
  } else {
    url.searchParams.delete('picks');
  }
  return url.toString();
}

export function buildWishlistSummaryText(params: {
  seasonLabelAr: string;
  wishlistItems: AnimeItem[];
  wishlistCount: number;
  shareUrl: string;
  maxTitles?: number;
}): string {
  const { seasonLabelAr, wishlistItems, wishlistCount, shareUrl, maxTitles = 6 } = params;
  const titles = wishlistItems
    .slice(0, maxTitles)
    .map((item, idx) => `${idx + 1}. ${getDisplayTitle(item).primary}`);

  const remaining = Math.max(0, wishlistCount - titles.length);
  const header = `🍿 قائمتي لأنميات موسم ${seasonLabelAr} (${wishlistCount} أنمي) على OtakuFlQma:`;
  const listBlock = titles.length > 0 ? `\n${titles.join('\n')}` : '';
  const extraLine = remaining > 0 ? `\n...و ${remaining} أنميات أخرى!` : '';
  return `${header}${listBlock}${extraLine}\n\n🔗 شاهد قائمتي أو اختر أنمياتك:\n${shareUrl}`;
}

export function buildXIntentUrl(summaryText: string): string {
  const truncated =
    summaryText.length > 260 ? `${summaryText.slice(0, 257).trimEnd()}...` : summaryText;
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(truncated)}`;
}

export function buildWhatsAppIntentUrl(summaryText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
}
