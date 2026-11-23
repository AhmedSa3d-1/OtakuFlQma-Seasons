import type {
  AdminSettings,
  AnimeItem,
  AnimeOverride,
  BootstrapResponse,
  CommunityStats,
  SeasonDataResponse,
} from '../types/anime';
import { fetchSeasonFromAniListClient } from './anilistClient';
import {
  DEFAULT_SITE_CONFIG,
  mergeSeasonOverrides,
  parseSeasonOverrides,
  parseSeasonsRegistry,
  parseSiteConfig,
  resolveSeasonsFromRegistry,
  type SeasonOverridesJson,
  type SeasonsRegistryJson,
  type SiteConfigJson,
} from './githubConfig';
import { parseSeasonKey } from './season';

const SEASON_CLIENT_CACHE_PREFIX = 'otakuflqma_season_cache_v1_';
const CLIENT_DRAFT_OVERRIDES_PREFIX = 'otakuflqma_draft_overrides_v1_';

let cachedBackendMode: 'unknown' | 'server' | 'static' = 'unknown';
let cachedSiteConfig: SiteConfigJson = DEFAULT_SITE_CONFIG;
let cachedSeasonsRegistry: SeasonsRegistryJson | null = null;

export function getRuntimeMode(): 'unknown' | 'server' | 'static' {
  return cachedBackendMode;
}

export function getLoadedSiteConfig(): SiteConfigJson {
  return cachedSiteConfig;
}

export function getLoadedSeasonsRegistry(): SeasonsRegistryJson | null {
  return cachedSeasonsRegistry;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!res.ok) {
    const message =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `HTTP ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchSiteConfigJson(): Promise<SiteConfigJson> {
  try {
    const res = await fetch('./data/config.json', { cache: 'no-store' });
    if (res.ok && (res.headers.get('content-type') || '').includes('json')) {
      const parsed = parseSiteConfig(await res.json());
      cachedSiteConfig = parsed;
      return parsed;
    }
  } catch {
    // Fallback to defaults
  }
  return cachedSiteConfig;
}

export async function fetchSeasonsRegistryJson(
  seasonsFile = cachedSiteConfig.seasonsFile || './data/seasons.json'
): Promise<SeasonsRegistryJson | null> {
  try {
    const res = await fetch(seasonsFile, { cache: 'no-store' });
    if (res.ok && (res.headers.get('content-type') || '').includes('json')) {
      const parsed = parseSeasonsRegistry(await res.json());
      cachedSeasonsRegistry = parsed;
      return parsed;
    }
  } catch {
    // Fallback to config.availableSeasons
  }
  return cachedSeasonsRegistry;
}

function getSeasonPaths(seasonKey: string): { dataFile: string; overridesFile: string } {
  const entry = cachedSeasonsRegistry?.seasons.find((s) => s.key === seasonKey);
  return {
    dataFile: entry?.dataFile || `./data/seasons/${encodeURIComponent(seasonKey)}.json`,
    overridesFile: entry?.overridesFile || `./data/overrides/${encodeURIComponent(seasonKey)}.json`,
  };
}

export async function fetchSeasonOverridesJson(seasonKey: string): Promise<SeasonOverridesJson> {
  const normalized = parseSeasonKey(seasonKey);
  const key = `${normalized.season}_${normalized.year}`;
  const { overridesFile } = getSeasonPaths(key);
  try {
    const res = await fetch(overridesFile, {
      cache: 'no-store',
    });
    if (res.ok && (res.headers.get('content-type') || '').includes('json')) {
      return parseSeasonOverrides(await res.json(), key);
    }
  } catch {
    // No override file for this season yet
  }
  return parseSeasonOverrides(null, key);
}

export function loadDraftOverrides(seasonKey: string): SeasonOverridesJson | null {
  try {
    const raw = localStorage.getItem(`${CLIENT_DRAFT_OVERRIDES_PREFIX}${seasonKey}`);
    if (!raw) return null;
    return parseSeasonOverrides(JSON.parse(raw), seasonKey);
  } catch {
    return null;
  }
}

export function saveDraftOverrides(seasonKey: string, overrides: SeasonOverridesJson): void {
  try {
    localStorage.setItem(`${CLIENT_DRAFT_OVERRIDES_PREFIX}${seasonKey}`, JSON.stringify(overrides));
  } catch {
    // Ignore
  }
}

export function clearDraftOverrides(seasonKey: string): void {
  try {
    localStorage.removeItem(`${CLIENT_DRAFT_OVERRIDES_PREFIX}${seasonKey}`);
  } catch {
    // Ignore
  }
}

async function fetchStaticSeasonSnapshot(
  seasonKey: string
): Promise<{ items: AnimeItem[]; fetchedAt: string } | null> {
  const { dataFile } = getSeasonPaths(seasonKey);
  try {
    const res = await fetch(dataFile, {
      cache: 'no-store',
    });
    if (res.ok && (res.headers.get('content-type') || '').includes('json')) {
      const json = (await res.json()) as { items?: AnimeItem[]; fetchedAt?: string };
      if (Array.isArray(json.items)) {
        return {
          items: json.items,
          fetchedAt: json.fetchedAt || new Date().toISOString(),
        };
      }
    }
  } catch {
    // Ignore missing snapshot
  }
  return null;
}

function getClientSeasonCache(
  seasonKey: string
): { items: AnimeItem[]; fetchedAt: string } | null {
  try {
    const raw = localStorage.getItem(`${SEASON_CLIENT_CACHE_PREFIX}${seasonKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { items?: AnimeItem[]; fetchedAt?: string };
    if (Array.isArray(parsed.items) && parsed.fetchedAt) {
      return { items: parsed.items, fetchedAt: parsed.fetchedAt };
    }
  } catch {
    // Ignore
  }
  return null;
}

function saveClientSeasonCache(seasonKey: string, items: AnimeItem[], fetchedAt: string): void {
  try {
    localStorage.setItem(
      `${SEASON_CLIENT_CACHE_PREFIX}${seasonKey}`,
      JSON.stringify({ items, fetchedAt })
    );
  } catch {
    // Ignore quota errors
  }
}

export async function fetchBootstrap(): Promise<BootstrapResponse> {
  const config = await fetchSiteConfigJson();
  const registry = await fetchSeasonsRegistryJson(config.seasonsFile);

  try {
    const serverData = await requestJson<BootstrapResponse>('/api/bootstrap');
    cachedBackendMode = 'server';
    return serverData;
  } catch {
    cachedBackendMode = 'static';
    const availableSeasons = resolveSeasonsFromRegistry(registry, config);
    const activeSeason = registry?.activeSeason || config.activeSeason;
    const nextSeason = registry?.nextSeason || config.nextSeason;
    const communitySummary = await fetchCommunityStats(activeSeason);
    return {
      settings: {
        activeSeason,
        nextSeason,
        customLogoUrl: config.logoUrl,
        updatedAt: new Date().toISOString(),
      },
      availableSeasons,
      communitySummary,
    };
  }
}

export async function fetchSeasonData(
  seasonKey: string,
  options?: { includeHidden?: boolean; token?: string | null }
): Promise<SeasonDataResponse> {
  const { season, year } = parseSeasonKey(seasonKey);
  const normalizedKey = `${season}_${year}`;

  if (cachedBackendMode !== 'static') {
    try {
      const qs = options?.includeHidden ? '?includeHidden=1' : '';
      const headers: Record<string, string> = {};
      if (options?.token) headers.Authorization = `Bearer ${options.token}`;
      const res = await requestJson<SeasonDataResponse>(
        `/api/season/${encodeURIComponent(normalizedKey)}${qs}`,
        { headers }
      );
      cachedBackendMode = 'server';
      return res;
    } catch {
      cachedBackendMode = 'static';
    }
  }

  // Static GitHub Pages Mode: prioritize external JSON in public/data/seasons/ first so GitHub edits take effect immediately
  const [githubOverrides, snapshot] = await Promise.all([
    fetchSeasonOverridesJson(normalizedKey),
    fetchStaticSeasonSnapshot(normalizedKey),
  ]);
  const draftOverrides = loadDraftOverrides(normalizedKey);
  const activeOverrides = draftOverrides ?? githubOverrides;

  const localCache = getClientSeasonCache(normalizedKey);
  let baseItems: AnimeItem[] | null = null;
  let fetchedAt = new Date().toISOString();
  let isLive = false;

  if (snapshot && snapshot.items.length > 0) {
    baseItems = snapshot.items;
    fetchedAt = snapshot.fetchedAt;
  } else if (localCache && Date.now() - new Date(localCache.fetchedAt).getTime() < 6 * 60 * 60 * 1000) {
    baseItems = localCache.items;
    fetchedAt = localCache.fetchedAt;
  } else {
    const live = await fetchSeasonFromAniListClient(normalizedKey);
    baseItems = live.items;
    fetchedAt = live.fetchedAt;
    isLive = true;
    saveClientSeasonCache(normalizedKey, live.items, live.fetchedAt);
  }

  const merged = mergeSeasonOverrides(baseItems, activeOverrides, Boolean(options?.includeHidden));
  return {
    seasonKey: normalizedKey,
    season,
    year,
    items: merged,
    fetchedAt,
    isLive,
    totalBeforeOverrides: baseItems.length,
  };
}

export async function refreshSeasonData(
  seasonKey: string,
  options?: { includeHidden?: boolean; token?: string | null }
): Promise<SeasonDataResponse> {
  const { season, year } = parseSeasonKey(seasonKey);
  const normalizedKey = `${season}_${year}`;

  if (cachedBackendMode !== 'static') {
    try {
      const qs = options?.includeHidden ? '?includeHidden=1' : '';
      const headers: Record<string, string> = {};
      if (options?.token) headers.Authorization = `Bearer ${options.token}`;
      const res = await requestJson<SeasonDataResponse>(
        `/api/season/${encodeURIComponent(normalizedKey)}/refresh${qs}`,
        { method: 'POST', headers }
      );
      cachedBackendMode = 'server';
      return res;
    } catch {
      cachedBackendMode = 'static';
    }
  }

  const [live, githubOverrides, snapshot] = await Promise.all([
    fetchSeasonFromAniListClient(normalizedKey),
    fetchSeasonOverridesJson(normalizedKey),
    fetchStaticSeasonSnapshot(normalizedKey),
  ]);
  const snapshotMap = new Map<number, AnimeItem>();
  if (snapshot) {
    for (const snapItem of snapshot.items) {
      snapshotMap.set(snapItem.id, snapItem);
    }
  }
  const enrichedItems = live.items.map((item) => {
    const snap = snapshotMap.get(item.id);
    if (!snap) return item;
    return {
      ...item,
      arabicTitle: item.arabicTitle ?? snap.arabicTitle ?? null,
      arabicSynopsis: item.arabicSynopsis ?? snap.arabicSynopsis ?? null,
    };
  });
  saveClientSeasonCache(normalizedKey, enrichedItems, live.fetchedAt);
  const activeOverrides = loadDraftOverrides(normalizedKey) ?? githubOverrides;

  return {
    seasonKey: normalizedKey,
    season,
    year,
    items: mergeSeasonOverrides(enrichedItems, activeOverrides, Boolean(options?.includeHidden)),
    fetchedAt: live.fetchedAt,
    isLive: true,
    totalBeforeOverrides: enrichedItems.length,
  };
}

export async function fetchCommunityStats(seasonKey: string): Promise<CommunityStats> {
  const { season, year } = parseSeasonKey(seasonKey);
  const normalizedKey = `${season}_${year}`;
  const emptyStats: CommunityStats = {
    seasonKey: normalizedKey,
    totalParticipants: 0,
    totalSelections: 0,
    lastUpdatedAt: null,
    topPicks: [],
    allRankings: [],
  };

  if (cachedBackendMode !== 'static') {
    try {
      return await requestJson<CommunityStats>(
        `/api/community/stats/${encodeURIComponent(normalizedKey)}`
      );
    } catch {
      // Fallback below
    }
  }

  if (cachedSiteConfig.communityApiBase) {
    try {
      return await requestJson<CommunityStats>(
        `${cachedSiteConfig.communityApiBase}/api/community/stats/${encodeURIComponent(normalizedKey)}`
      );
    } catch {
      return emptyStats;
    }
  }

  if (cachedSiteConfig.staticCommunityStatsUrl) {
    try {
      return await requestJson<CommunityStats>(cachedSiteConfig.staticCommunityStatsUrl);
    } catch {
      return emptyStats;
    }
  }

  return emptyStats;
}

export async function syncCommunityPicks(params: {
  participantId: string;
  seasonKey: string;
  animeIds: number[];
}): Promise<CommunityStats> {
  const baseUrl =
    cachedBackendMode === 'server'
      ? ''
      : cachedSiteConfig.communityApiBase
        ? cachedSiteConfig.communityApiBase
        : null;

  if (baseUrl !== null) {
    try {
      return await requestJson<CommunityStats>(`${baseUrl}/api/community/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch {
      // Graceful fallback
    }
  }

  return fetchCommunityStats(params.seasonKey);
}

export function fetchAdminAuthStatus(token: string | null): Promise<{
  needsSetup: boolean;
  authenticated: boolean;
}> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return requestJson('/api/admin/auth-status', { headers });
}

export function claimAdminPasscode(passcode: string): Promise<{ token: string }> {
  return requestJson('/api/admin/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
}

export function loginAdminPasscode(passcode: string): Promise<{ token: string }> {
  return requestJson('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
}

export function saveAdminSettingsApi(
  token: string,
  payload: { activeSeason?: string; nextSeason?: string; customLogoUrl?: string | null }
): Promise<{ settings: AdminSettings }> {
  return requestJson('/api/admin/settings', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
}

export function saveAnimeOverrideApi(
  token: string,
  seasonKey: string,
  animeId: number,
  payload: {
    hidden?: boolean;
    pinned?: boolean;
    arabicTitle?: string | null;
    arabicSynopsis?: string | null;
    broadcastOverride?: string | null;
  }
): Promise<{ override: AnimeOverride }> {
  return requestJson(
    `/api/admin/override/${encodeURIComponent(seasonKey)}/${animeId}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    }
  );
}

export function resetAnimeOverrideApi(
  token: string,
  seasonKey: string,
  animeId: number
): Promise<{ ok: boolean }> {
  return requestJson(
    `/api/admin/override/${encodeURIComponent(seasonKey)}/${animeId}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
}
