import fs from 'node:fs';
import path from 'node:path';
import type { AnimeItem, SeasonName } from '../types/anime';
import { mergeSeasonOverrides, parseSeasonOverrides } from '../utils/githubConfig';
import {
  classifyAnimeCategory,
  deriveWeekday,
  getDatePrecision,
  parseSeasonKey,
} from '../utils/season';
import { getOverridesForSeason, getSeasonCache, saveSeasonCache } from './db';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

interface AniListMediaRaw {
  id: number;
  title: {
    romaji: string;
    english: string | null;
    native: string | null;
  };
  description: string | null;
  format: string | null;
  genres: string[];
  startDate: {
    year: number | null;
    month: number | null;
    day: number | null;
  };
  episodes: number | null;
  season: SeasonName;
  seasonYear: number;
  status: string | null;
  isAdult: boolean;
  popularity: number | null;
  studios: {
    nodes: Array<{ name: string }>;
  };
  coverImage: {
    extraLarge: string | null;
    large: string | null;
  };
  bannerImage: string | null;
  nextAiringEpisode: {
    airingAt: number;
    episode: number;
  } | null;
  relations: {
    edges: Array<{
      relationType: string;
      node: { id: number; type: string } | null;
    }>;
  };
}

const SEASON_QUERY = `
query ($page: Int!, $perPage: Int!, $season: MediaSeason!, $seasonYear: Int!) {
  Page(page: $page, perPage: $perPage) {
    pageInfo {
      hasNextPage
      currentPage
    }
    media(
      season: $season
      seasonYear: $seasonYear
      type: ANIME
      isAdult: false
      sort: [POPULARITY_DESC, ID]
    ) {
      id
      title {
        romaji
        english
        native
      }
      description(asHtml: false)
      format
      genres
      startDate {
        year
        month
        day
      }
      episodes
      season
      seasonYear
      status
      isAdult
      popularity
      studios(isMain: true) {
        nodes {
          name
        }
      }
      coverImage {
        extraLarge
        large
      }
      bannerImage
      nextAiringEpisode {
        airingAt
        episode
      }
      relations {
        edges {
          relationType
          node {
            id
            type
          }
        }
      }
    }
  }
}
`;

function cleanDescription(desc: string | null): string | null {
  if (!desc) return null;
  return desc
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeMedia(raw: AniListMediaRaw, season: SeasonName, year: number): AnimeItem {
  const relationTypes = (raw.relations?.edges ?? [])
    .filter((edge) => edge.node?.type === 'ANIME')
    .map((edge) => edge.relationType);

  const startDate = {
    year: raw.startDate?.year ?? null,
    month: raw.startDate?.month ?? null,
    day: raw.startDate?.day ?? null,
  };
  const datePrecision = getDatePrecision(startDate);
  const nextAiringAt = raw.nextAiringEpisode?.airingAt ?? null;
  const weekday = deriveWeekday(startDate, nextAiringAt);

  return {
    id: raw.id,
    title: {
      romaji: raw.title.romaji || raw.title.english || 'Untitled Anime',
      english: raw.title.english ?? null,
      native: raw.title.native ?? null,
    },
    arabicTitle: null,
    arabicSynopsis: null,
    description: cleanDescription(raw.description),
    format: raw.format ?? null,
    category: classifyAnimeCategory({
      format: raw.format ?? null,
      titleRomaji: raw.title.romaji || '',
      titleEnglish: raw.title.english ?? null,
      relationTypes,
    }),
    genres: Array.isArray(raw.genres) ? raw.genres : [],
    studios: (raw.studios?.nodes ?? []).map((n) => n.name).filter(Boolean),
    startDate,
    datePrecision,
    weekday,
    episodes: raw.episodes ?? null,
    episodesEstimated: raw.episodes === null,
    season: raw.season || season,
    seasonYear: raw.seasonYear || year,
    status: raw.status ?? null,
    coverImage: raw.coverImage?.extraLarge ?? raw.coverImage?.large ?? null,
    bannerImage: raw.bannerImage ?? null,
    popularity: raw.popularity ?? 0,
    nextAiringAt,
    hidden: false,
    pinned: false,
    broadcastOverride: null,
  };
}

async function fetchPageFromAniList(
  season: SeasonName,
  seasonYear: number,
  page: number
): Promise<{ media: AniListMediaRaw[]; hasNextPage: boolean }> {
  const res = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      query: SEASON_QUERY,
      variables: { page, perPage: 50, season, seasonYear },
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`AniList responded with status ${res.status}`);
  }

  const json = (await res.json()) as {
    data?: {
      Page?: {
        pageInfo?: { hasNextPage: boolean };
        media?: AniListMediaRaw[];
      };
    };
    errors?: Array<{ message: string }>;
  };

  if (json.errors?.length) {
    throw new Error(json.errors[0].message);
  }

  const pageData = json.data?.Page;
  return {
    media: pageData?.media ?? [],
    hasNextPage: Boolean(pageData?.pageInfo?.hasNextPage),
  };
}

async function fetchAllSeasonMedia(seasonKey: string): Promise<AnimeItem[]> {
  const { season, year } = parseSeasonKey(seasonKey);
  const seenIds = new Set<number>();
  const items: AnimeItem[] = [];

  for (let page = 1; page <= 3; page++) {
    const { media, hasNextPage } = await fetchPageFromAniList(season, year, page);
    for (const raw of media) {
      if (raw.isAdult) continue;
      if (raw.season !== season || raw.seasonYear !== year) continue;
      if (seenIds.has(raw.id)) continue;
      seenIds.add(raw.id);
      items.push(normalizeMedia(raw, season, year));
    }
    if (!hasNextPage) break;
  }

  return items;
}

function readPublicOverridesJson(seasonKey: string) {
  try {
    const filePath = path.resolve(process.cwd(), 'public', 'data', 'overrides', `${seasonKey}.json`);
    if (!fs.existsSync(filePath)) return null;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parseSeasonOverrides(raw, seasonKey);
  } catch {
    return null;
  }
}

export function applyOverrides(items: AnimeItem[], seasonKey: string, includeHidden: boolean): AnimeItem[] {
  const jsonOverrides = readPublicOverridesJson(seasonKey);
  const baseMerged = jsonOverrides
    ? mergeSeasonOverrides(items, jsonOverrides, true)
    : items;

  const overrides = getOverridesForSeason(seasonKey);
  const merged = baseMerged.map((item) => {
    const ov = overrides.get(item.id);
    if (!ov) return item;
    return {
      ...item,
      hidden: ov.hidden,
      pinned: ov.pinned,
      arabicTitle: ov.arabicTitle ?? item.arabicTitle,
      arabicSynopsis: ov.arabicSynopsis ?? item.arabicSynopsis,
      broadcastOverride: ov.broadcastOverride ?? item.broadcastOverride,
    };
  });

  return includeHidden ? merged : merged.filter((item) => !item.hidden);
}

export async function getSeasonAnime(
  seasonKey: string,
  options: { forceRefresh?: boolean; includeHidden?: boolean } = {}
): Promise<{
  seasonKey: string;
  season: SeasonName;
  year: number;
  items: AnimeItem[];
  fetchedAt: string;
  isLive: boolean;
  totalBeforeOverrides: number;
}> {
  const { season, year } = parseSeasonKey(seasonKey);
  const normalizedKey = `${season}_${year}`;
  const cached = getSeasonCache(normalizedKey);
  const now = Date.now();
  const isCacheFresh =
    cached !== null && now - new Date(cached.fetchedAt).getTime() < CACHE_TTL_MS;

  if (!options.forceRefresh && isCacheFresh && cached) {
    const parsed = JSON.parse(cached.dataJson) as AnimeItem[];
    return {
      seasonKey: normalizedKey,
      season,
      year,
      items: applyOverrides(parsed, normalizedKey, Boolean(options.includeHidden)),
      fetchedAt: cached.fetchedAt,
      isLive: false,
      totalBeforeOverrides: parsed.length,
    };
  }

  try {
    const liveItems = await fetchAllSeasonMedia(normalizedKey);
    const fetchedAt = new Date().toISOString();
    saveSeasonCache(normalizedKey, JSON.stringify(liveItems), fetchedAt);
    return {
      seasonKey: normalizedKey,
      season,
      year,
      items: applyOverrides(liveItems, normalizedKey, Boolean(options.includeHidden)),
      fetchedAt,
      isLive: true,
      totalBeforeOverrides: liveItems.length,
    };
  } catch (err) {
    if (cached) {
      const parsed = JSON.parse(cached.dataJson) as AnimeItem[];
      return {
        seasonKey: normalizedKey,
        season,
        year,
        items: applyOverrides(parsed, normalizedKey, Boolean(options.includeHidden)),
        fetchedAt: cached.fetchedAt,
        isLive: false,
        totalBeforeOverrides: parsed.length,
      };
    }
    throw err;
  }
}

export function getCachedAnimeLookup(seasonKey: string): Map<number, AnimeItem> {
  const cached = getSeasonCache(seasonKey);
  const map = new Map<number, AnimeItem>();
  if (!cached) return map;
  const parsed = JSON.parse(cached.dataJson) as AnimeItem[];
  const merged = applyOverrides(parsed, seasonKey, false);
  for (const item of merged) {
    map.set(item.id, item);
  }
  return map;
}
