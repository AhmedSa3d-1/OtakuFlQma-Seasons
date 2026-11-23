import type { AnimeCategory, AnimeItem } from '../types/anime';
import { parseSeasonKey } from './season';

export interface SiteConfigJson {
  brandName: string;
  brandNameAr: string;
  logoUrl: string | null;
  activeSeason: string;
  nextSeason: string;
  availableSeasons: string[];
  shareText: string;
  social: {
    handle: string;
    platforms: string[];
  };
  communityApiBase: string;
  staticCommunityStatsUrl: string;
}

export interface CustomAnimeEntry {
  id: number;
  arabicTitle: string;
  englishTitle?: string;
  romajiTitle?: string;
  format?: string;
  category?: AnimeCategory;
  genres?: string[];
  studios?: string[];
  startDateText?: string;
  synopsis?: string;
  coverImage?: string | null;
  pinned?: boolean;
  hidden?: boolean;
}

export interface AnimeItemOverrideEntry {
  arabicTitle?: string;
  arabicSynopsis?: string;
  broadcastOverride?: string;
  coverImage?: string;
}

export interface SeasonOverridesJson {
  seasonKey: string;
  hiddenIds: number[];
  pinnedIds: number[];
  items: Record<string, AnimeItemOverrideEntry>;
  customAnime: CustomAnimeEntry[];
}

export const DEFAULT_SITE_CONFIG: SiteConfigJson = {
  brandName: 'OtakuFlQma',
  brandNameAr: 'أوتاكو في القمة',
  logoUrl: './assets/aistudio/file_000000009c288246bfcd7daae0e8cb8e_372f86d9.png',
  activeSeason: 'WINTER_2027',
  nextSeason: 'SPRING_2027',
  availableSeasons: [
    'WINTER_2027',
    'SPRING_2027',
    'SUMMER_2027',
    'FALL_2027',
    'WINTER_2028',
    'SPRING_2028',
    'SUMMER_2028',
    'FALL_2028',
  ],
  shareText:
    'دي الأنميات اللي مستنيها الموسم الجديد! 🍿\n\nإيه أكتر أنمي متحمس له؟ وإيه الأنميات اللي في قائمتك؟\n\nاختار أنمياتك وشارك قائمتك معانا من OtakuFlQma.',
  social: {
    handle: '@OtakuFlQma',
    platforms: ['Facebook', 'Instagram', 'Threads'],
  },
  communityApiBase: '',
  staticCommunityStatsUrl: '',
};

export function parseSiteConfig(raw: unknown): SiteConfigJson {
  if (!raw || typeof raw !== 'object') return DEFAULT_SITE_CONFIG;
  const obj = raw as Record<string, unknown>;
  const activeParsed =
    typeof obj.activeSeason === 'string'
      ? parseSeasonKey(obj.activeSeason)
      : parseSeasonKey(DEFAULT_SITE_CONFIG.activeSeason);
  const nextParsed =
    typeof obj.nextSeason === 'string'
      ? parseSeasonKey(obj.nextSeason)
      : parseSeasonKey(DEFAULT_SITE_CONFIG.nextSeason);

  return {
    brandName:
      typeof obj.brandName === 'string' && obj.brandName.trim()
        ? obj.brandName.trim()
        : DEFAULT_SITE_CONFIG.brandName,
    brandNameAr:
      typeof obj.brandNameAr === 'string' && obj.brandNameAr.trim()
        ? obj.brandNameAr.trim()
        : DEFAULT_SITE_CONFIG.brandNameAr,
    logoUrl:
      typeof obj.logoUrl === 'string'
        ? obj.logoUrl.trim() || null
        : obj.logoUrl === null
          ? null
          : DEFAULT_SITE_CONFIG.logoUrl,
    activeSeason: `${activeParsed.season}_${activeParsed.year}`,
    nextSeason: `${nextParsed.season}_${nextParsed.year}`,
    availableSeasons: Array.isArray(obj.availableSeasons)
      ? obj.availableSeasons
          .filter((s): s is string => typeof s === 'string')
          .map((s) => {
            const p = parseSeasonKey(s);
            return `${p.season}_${p.year}`;
          })
      : DEFAULT_SITE_CONFIG.availableSeasons,
    shareText:
      typeof obj.shareText === 'string' && obj.shareText.trim()
        ? obj.shareText
        : DEFAULT_SITE_CONFIG.shareText,
    social: {
      handle:
        obj.social &&
        typeof obj.social === 'object' &&
        typeof (obj.social as Record<string, unknown>).handle === 'string'
          ? String((obj.social as Record<string, unknown>).handle)
          : DEFAULT_SITE_CONFIG.social.handle,
      platforms:
        obj.social &&
        typeof obj.social === 'object' &&
        Array.isArray((obj.social as Record<string, unknown>).platforms)
          ? ((obj.social as Record<string, unknown>).platforms as unknown[]).filter(
              (p): p is string => typeof p === 'string'
            )
          : DEFAULT_SITE_CONFIG.social.platforms,
    },
    communityApiBase:
      typeof obj.communityApiBase === 'string' ? obj.communityApiBase.trim().replace(/\/$/, '') : '',
    staticCommunityStatsUrl:
      typeof obj.staticCommunityStatsUrl === 'string' ? obj.staticCommunityStatsUrl.trim() : '',
  };
}

export function parseSeasonOverrides(raw: unknown, seasonKey: string): SeasonOverridesJson {
  const empty: SeasonOverridesJson = {
    seasonKey,
    hiddenIds: [],
    pinnedIds: [],
    items: {},
    customAnime: [],
  };
  if (!raw || typeof raw !== 'object') return empty;
  const obj = raw as Record<string, unknown>;

  const hiddenIds = Array.isArray(obj.hiddenIds)
    ? obj.hiddenIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)
    : [];
  const pinnedIds = Array.isArray(obj.pinnedIds)
    ? obj.pinnedIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)
    : [];

  const items: Record<string, AnimeItemOverrideEntry> = {};
  if (obj.items && typeof obj.items === 'object' && !Array.isArray(obj.items)) {
    for (const [k, v] of Object.entries(obj.items as Record<string, unknown>)) {
      if (v && typeof v === 'object') {
        const entry = v as Record<string, unknown>;
        items[k] = {
          arabicTitle: typeof entry.arabicTitle === 'string' ? entry.arabicTitle : undefined,
          arabicSynopsis:
            typeof entry.arabicSynopsis === 'string' ? entry.arabicSynopsis : undefined,
          broadcastOverride:
            typeof entry.broadcastOverride === 'string' ? entry.broadcastOverride : undefined,
          coverImage: typeof entry.coverImage === 'string' ? entry.coverImage : undefined,
        };
      }
    }
  }

  const customAnime: CustomAnimeEntry[] = Array.isArray(obj.customAnime)
    ? obj.customAnime.filter(
        (c): c is CustomAnimeEntry =>
          Boolean(c) &&
          typeof c === 'object' &&
          Number.isInteger((c as CustomAnimeEntry).id) &&
          typeof (c as CustomAnimeEntry).arabicTitle === 'string'
      )
    : [];

  return {
    seasonKey: typeof obj.seasonKey === 'string' ? obj.seasonKey : seasonKey,
    hiddenIds,
    pinnedIds,
    items,
    customAnime,
  };
}

export function mergeSeasonOverrides(
  baseItems: AnimeItem[],
  overrides: SeasonOverridesJson,
  includeHidden: boolean
): AnimeItem[] {
  const hiddenSet = new Set(overrides.hiddenIds);
  const pinnedSet = new Set(overrides.pinnedIds);
  const { season, year } = parseSeasonKey(overrides.seasonKey);

  const mergedBase = baseItems.map((item) => {
    const ov = overrides.items[String(item.id)];
    const hidden = item.hidden || hiddenSet.has(item.id);
    const pinned = item.pinned || pinnedSet.has(item.id);
    return {
      ...item,
      hidden,
      pinned,
      arabicTitle: ov?.arabicTitle?.trim() || item.arabicTitle,
      arabicSynopsis: ov?.arabicSynopsis?.trim() || item.arabicSynopsis,
      broadcastOverride: ov?.broadcastOverride?.trim() || item.broadcastOverride,
      coverImage: ov?.coverImage?.trim() || item.coverImage,
    };
  });

  const existingIds = new Set(mergedBase.map((i) => i.id));
  const customMapped: AnimeItem[] = overrides.customAnime
    .filter((c) => !existingIds.has(c.id))
    .map((c) => ({
      id: c.id,
      title: {
        romaji: c.romajiTitle || c.englishTitle || c.arabicTitle,
        english: c.englishTitle || null,
        native: null,
      },
      arabicTitle: c.arabicTitle,
      arabicSynopsis: c.synopsis || null,
      description: c.synopsis || null,
      format: c.format || 'TV',
      category: c.category || 'new',
      genres: Array.isArray(c.genres) ? c.genres : [],
      studios: Array.isArray(c.studios) ? c.studios : [],
      startDate: { year, month: null, day: null },
      datePrecision: c.startDateText ? 'exact' : 'tba',
      weekday: 'tba',
      episodes: null,
      episodesEstimated: true,
      season,
      seasonYear: year,
      status: 'NOT_YET_RELEASED',
      coverImage: c.coverImage ?? null,
      bannerImage: null,
      popularity: 100000,
      nextAiringAt: null,
      hidden: Boolean(c.hidden) || hiddenSet.has(c.id),
      pinned: Boolean(c.pinned) || pinnedSet.has(c.id),
      broadcastOverride: c.startDateText || null,
    }));

  const combined = [...customMapped, ...mergedBase];
  return includeHidden ? combined : combined.filter((item) => !item.hidden);
}

export function buildOverridesJsonFromItems(
  seasonKey: string,
  items: AnimeItem[],
  existingCustomAnime: CustomAnimeEntry[] = []
): SeasonOverridesJson {
  const hiddenIds: number[] = [];
  const pinnedIds: number[] = [];
  const itemOverrides: Record<string, AnimeItemOverrideEntry> = {};

  for (const item of items) {
    if (item.hidden) hiddenIds.push(item.id);
    if (item.pinned) pinnedIds.push(item.id);
    const entry: AnimeItemOverrideEntry = {};
    if (item.arabicTitle && item.arabicTitle.trim()) {
      entry.arabicTitle = item.arabicTitle.trim();
    }
    if (item.arabicSynopsis && item.arabicSynopsis.trim()) {
      entry.arabicSynopsis = item.arabicSynopsis.trim();
    }
    if (item.broadcastOverride && item.broadcastOverride.trim()) {
      entry.broadcastOverride = item.broadcastOverride.trim();
    }
    if (Object.keys(entry).length > 0) {
      itemOverrides[String(item.id)] = entry;
    }
  }

  return {
    seasonKey,
    hiddenIds,
    pinnedIds,
    items: itemOverrides,
    customAnime: existingCustomAnime,
  };
}
