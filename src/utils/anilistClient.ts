import type { AnimeItem, SeasonName } from '../types/anime';
import {
  classifyAnimeCategory,
  deriveWeekday,
  getDatePrecision,
  parseSeasonKey,
} from './season';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';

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

export async function fetchSeasonFromAniListClient(seasonKey: string): Promise<{
  seasonKey: string;
  season: SeasonName;
  year: number;
  items: AnimeItem[];
  fetchedAt: string;
}> {
  const { season, year } = parseSeasonKey(seasonKey);
  const normalizedKey = `${season}_${year}`;
  const seenIds = new Set<number>();
  const items: AnimeItem[] = [];

  for (let page = 1; page <= 3; page++) {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: SEASON_QUERY,
        variables: { page, perPage: 50, season, seasonYear: year },
      }),
    });

    if (!res.ok) {
      throw new Error(`AniList HTTP ${res.status}`);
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
    const media = pageData?.media ?? [];
    for (const raw of media) {
      if (raw.isAdult) continue;
      if (raw.season !== season || raw.seasonYear !== year) continue;
      if (seenIds.has(raw.id)) continue;
      seenIds.add(raw.id);
      items.push(normalizeMedia(raw, season, year));
    }

    if (!pageData?.pageInfo?.hasNextPage) break;
  }

  return {
    seasonKey: normalizedKey,
    season,
    year,
    items,
    fetchedAt: new Date().toISOString(),
  };
}
