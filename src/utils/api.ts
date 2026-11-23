import type {
  AdminSettings,
  AnimeOverride,
  BootstrapResponse,
  CommunityStats,
  SeasonDataResponse,
} from '../types/anime';
import { parseSeasonKey } from './season';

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

export function fetchBootstrap(): Promise<BootstrapResponse> {
  return requestJson<BootstrapResponse>('/api/bootstrap');
}

export function fetchSeasonData(
  seasonKey: string,
  options?: { includeHidden?: boolean; token?: string | null }
): Promise<SeasonDataResponse> {
  const { season, year } = parseSeasonKey(seasonKey);
  const normalizedKey = `${season}_${year}`;
  const qs = options?.includeHidden ? '?includeHidden=1' : '';
  const headers: Record<string, string> = {};
  if (options?.token) headers.Authorization = `Bearer ${options.token}`;
  return requestJson<SeasonDataResponse>(`/api/season/${encodeURIComponent(normalizedKey)}${qs}`, {
    headers,
  });
}

export function refreshSeasonData(
  seasonKey: string,
  options?: { includeHidden?: boolean; token?: string | null }
): Promise<SeasonDataResponse> {
  const { season, year } = parseSeasonKey(seasonKey);
  const normalizedKey = `${season}_${year}`;
  const qs = options?.includeHidden ? '?includeHidden=1' : '';
  const headers: Record<string, string> = {};
  if (options?.token) headers.Authorization = `Bearer ${options.token}`;
  return requestJson<SeasonDataResponse>(
    `/api/season/${encodeURIComponent(normalizedKey)}/refresh${qs}`,
    { method: 'POST', headers }
  );
}

export function fetchCommunityStats(seasonKey: string): Promise<CommunityStats> {
  const { season, year } = parseSeasonKey(seasonKey);
  const normalizedKey = `${season}_${year}`;
  return requestJson<CommunityStats>(
    `/api/community/stats/${encodeURIComponent(normalizedKey)}`
  );
}

export function syncCommunityPicks(params: {
  participantId: string;
  seasonKey: string;
  animeIds: number[];
}): Promise<CommunityStats> {
  return requestJson<CommunityStats>('/api/community/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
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
