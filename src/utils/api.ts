import type {
  ActivityLogEntry,
  AdminNotificationItem,
  AdminOverviewAnalytics,
  AdminRole,
  AdminSessionUser,
  AdminSettings,
  AdminUserProfile,
  AnimeCategory,
  AnimeItem,
  AnimeOverride,
  BootstrapResponse,
  CommunityStats,
  ContentReviewStatus,
  DataQualityIssue,
  ExternalLinkItem,
  SeasonDataResponse,
  SeasonLifecycleStatus,
  SeasonMetaRecord,
  SeasonName,
  SiteConfigSettings,
  SiteContentData,
  WeekdayKey,
} from '../types/anime';
import { parseSeasonKey } from './season';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init });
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

function authHeaders(token: string, json = false): Record<string, string> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

// =========================================================================
// Public Endpoints
// =========================================================================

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

// =========================================================================
// Admin Auth
// =========================================================================

export function fetchAdminAuthStatus(token: string | null): Promise<{
  needsSetup: boolean;
  authenticated: boolean;
  user?: AdminSessionUser | null;
}> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return requestJson('/api/admin/auth-status', { headers });
}

export function claimAdminPasscode(
  passcode: string,
  username?: string,
  displayName?: string
): Promise<{ token: string; user: AdminSessionUser }> {
  return requestJson('/api/admin/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode, username, displayName }),
  });
}

export function loginAdminPasscode(
  passcode: string,
  username?: string
): Promise<{ token: string; user: AdminSessionUser }> {
  return requestJson('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, passcode }),
  });
}

// =========================================================================
// Overview, Global Search, Quality & Notifications
// =========================================================================

export function fetchAdminOverview(
  token: string,
  timeframe: '7d' | '30d' | '90d' | 'all' = '30d'
): Promise<AdminOverviewAnalytics> {
  return requestJson(`/api/admin/overview?timeframe=${timeframe}`, {
    headers: authHeaders(token),
  });
}

export interface GlobalSearchResponse {
  anime: Array<{
    id: number;
    seasonKey: string;
    title: string;
    subtitle: string;
    coverImage: string | null;
    reviewStatus: ContentReviewStatus;
  }>;
  seasons: SeasonMetaRecord[];
  pages: Array<{ id: string; title: string; snippet: string }>;
  genres: Array<{ key: string; labelAr: string }>;
  logs: ActivityLogEntry[];
}

export function fetchGlobalAdminSearch(
  token: string,
  query: string
): Promise<GlobalSearchResponse> {
  return requestJson(`/api/admin/search?q=${encodeURIComponent(query)}`, {
    headers: authHeaders(token),
  });
}

export function fetchQualityIssues(
  token: string
): Promise<{ issues: DataQualityIssue[]; total: number }> {
  return requestJson('/api/admin/quality-issues', {
    headers: authHeaders(token),
  });
}

export function fetchAdminNotifications(
  token: string
): Promise<{ items: AdminNotificationItem[]; unreadCount: number }> {
  return requestJson('/api/admin/notifications', {
    headers: authHeaders(token),
  });
}

export function updateNotificationsState(
  token: string,
  keys: string[],
  state: 'read' | 'archived'
): Promise<{ items: AdminNotificationItem[]; unreadCount: number }> {
  return requestJson('/api/admin/notifications/state', {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ keys, state }),
  });
}

// =========================================================================
// Full Anime CRUD & Bulk
// =========================================================================

export interface AnimeUpsertPayload {
  titleRomaji?: string | null;
  titleEnglish?: string | null;
  titleNative?: string | null;
  arabicTitle?: string | null;
  arabicSynopsis?: string | null;
  description?: string | null;
  coverImage?: string | null;
  bannerImage?: string | null;
  format?: string | null;
  category?: AnimeCategory;
  genres?: string[];
  studios?: string[];
  startYear?: number | null;
  startMonth?: number | null;
  startDay?: number | null;
  weekday?: WeekdayKey;
  episodes?: number | null;
  episodesEstimated?: boolean;
  sourceMaterial?: string | null;
  productionStatus?: string | null;
  score?: number | null;
  officialSiteUrl?: string | null;
  externalLinks?: ExternalLinkItem[];
  broadcastOverride?: string | null;
  hidden?: boolean;
  pinned?: boolean;
  reviewStatus?: ContentReviewStatus;
  targetSeasonKey?: string;
  clonedFromId?: number;
}

export function createAdminAnime(
  token: string,
  seasonKey: string,
  payload: AnimeUpsertPayload
): Promise<{ anime: AnimeItem }> {
  return requestJson(`/api/admin/anime/${encodeURIComponent(seasonKey)}`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
}

export function updateAdminAnime(
  token: string,
  seasonKey: string,
  animeId: number,
  payload: AnimeUpsertPayload
): Promise<{ anime: AnimeItem; seasonKey: string }> {
  return requestJson(`/api/admin/anime/${encodeURIComponent(seasonKey)}/${animeId}`, {
    method: 'PUT',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
}

export function deleteAdminAnime(
  token: string,
  seasonKey: string,
  animeId: number
): Promise<{ ok: boolean }> {
  return requestJson(`/api/admin/anime/${encodeURIComponent(seasonKey)}/${animeId}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}

export function bulkAnimeAction(
  token: string,
  seasonKey: string,
  animeIds: number[],
  action:
    | 'publish'
    | 'in_review'
    | 'needs_update'
    | 'archive'
    | 'pin'
    | 'unpin'
    | 'hide'
    | 'show'
    | 'move'
    | 'delete',
  targetSeasonKey?: string
): Promise<{ ok: boolean; count: number }> {
  return requestJson(`/api/admin/anime/${encodeURIComponent(seasonKey)}/bulk`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ animeIds, action, targetSeasonKey }),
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
      headers: authHeaders(token, true),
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
      headers: authHeaders(token),
    }
  );
}

// =========================================================================
// Seasons, Community, Content, Settings, Users, Logs, Backup
// =========================================================================

export interface AdminSeasonEnriched extends SeasonMetaRecord {
  animeCount: number;
  participantsCount: number;
  votesCount: number;
}

export function fetchAdminSeasons(
  token: string
): Promise<{ seasons: AdminSeasonEnriched[] }> {
  return requestJson('/api/admin/seasons', { headers: authHeaders(token) });
}

export function createAdminSeason(
  token: string,
  payload: {
    seasonName: SeasonName;
    year: number;
    labelAr?: string;
    labelEn?: string;
    status?: SeasonLifecycleStatus;
    votingOpen?: boolean;
    votingStartAt?: string | null;
    votingEndAt?: string | null;
    setAsActive?: boolean;
  }
): Promise<{ season: SeasonMetaRecord }> {
  return requestJson('/api/admin/seasons', {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
}

export function updateAdminSeason(
  token: string,
  seasonKey: string,
  payload: {
    labelAr?: string;
    labelEn?: string;
    status?: SeasonLifecycleStatus;
    votingOpen?: boolean;
    votingStartAt?: string | null;
    votingEndAt?: string | null;
    isArchived?: boolean;
    setAsActive?: boolean;
  }
): Promise<{ season: SeasonMetaRecord }> {
  return requestJson(`/api/admin/seasons/${encodeURIComponent(seasonKey)}`, {
    method: 'PUT',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
}

export function fetchAdminCommunitySummary(
  token: string,
  seasonKey?: string
): Promise<{
  stats: CommunityStats;
  seasons: Array<{
    seasonKey: string;
    labelAr: string;
    votingOpen: boolean;
    votingStartAt: string | null;
    votingEndAt: string | null;
    participantsCount: number;
    votesCount: number;
  }>;
}> {
  const qs = seasonKey ? `?seasonKey=${encodeURIComponent(seasonKey)}` : '';
  return requestJson(`/api/admin/community/summary${qs}`, {
    headers: authHeaders(token),
  });
}

export function resetCommunityVotingApi(
  token: string,
  seasonKey: string
): Promise<{ ok: boolean; deletedPicks: number; deletedParticipants: number }> {
  return requestJson(`/api/admin/community/${encodeURIComponent(seasonKey)}/reset`, {
    method: 'POST',
    headers: authHeaders(token),
  });
}

export function fetchAdminContent(
  token: string
): Promise<{ content: SiteContentData }> {
  return requestJson('/api/admin/content', { headers: authHeaders(token) });
}

export function saveAdminContent(
  token: string,
  payload: Partial<SiteContentData>
): Promise<{ content: SiteContentData }> {
  return requestJson('/api/admin/content', {
    method: 'PUT',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
}

export function fetchAdminSettingsApi(
  token: string
): Promise<{ settings: AdminSettings; siteConfig: SiteConfigSettings }> {
  return requestJson('/api/admin/settings', { headers: authHeaders(token) });
}

export function saveAdminSettingsApi(
  token: string,
  payload: {
    activeSeason?: string;
    nextSeason?: string;
    customLogoUrl?: string | null;
    siteConfig?: Partial<SiteConfigSettings>;
  }
): Promise<{ settings: AdminSettings; siteConfig?: SiteConfigSettings }> {
  return requestJson('/api/admin/settings', {
    method: 'PUT',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
}

export function fetchAdminUsers(
  token: string
): Promise<{ users: AdminUserProfile[] }> {
  return requestJson('/api/admin/users', { headers: authHeaders(token) });
}

export function createAdminUserApi(
  token: string,
  payload: { username: string; displayName: string; role: AdminRole; passcode: string }
): Promise<{ user: AdminUserProfile }> {
  return requestJson('/api/admin/users', {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
}

export function updateAdminUserApi(
  token: string,
  id: number,
  payload: {
    displayName?: string;
    role?: AdminRole;
    isActive?: boolean;
    passcode?: string;
  }
): Promise<{ user: AdminUserProfile }> {
  return requestJson(`/api/admin/users/${id}`, {
    method: 'PUT',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  });
}

export function deleteAdminUserApi(token: string, id: number): Promise<{ ok: boolean }> {
  return requestJson(`/api/admin/users/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}

export function fetchActivityLogs(
  token: string,
  options?: { actionType?: string; search?: string; limit?: number; offset?: number }
): Promise<{ items: ActivityLogEntry[]; total: number }> {
  const qs = new URLSearchParams();
  if (options?.actionType) qs.set('actionType', options.actionType);
  if (options?.search) qs.set('search', options.search);
  if (options?.limit) qs.set('limit', String(options.limit));
  if (options?.offset) qs.set('offset', String(options.offset));
  return requestJson(`/api/admin/logs?${qs.toString()}`, {
    headers: authHeaders(token),
  });
}

export function fetchDatabaseStats(
  token: string
): Promise<{ dbFileSizeBytes: number; tables: Array<{ name: string; rows: number }> }> {
  return requestJson('/api/admin/database/stats', {
    headers: authHeaders(token),
  });
}

export function exportFullDatabaseApi(token: string): Promise<Record<string, unknown>> {
  return requestJson('/api/admin/database/export', {
    headers: authHeaders(token),
  });
}

export function previewImportDatabaseApi(
  token: string,
  seasonKey: string,
  items: unknown[]
): Promise<{
  seasonKey: string;
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  previewRows: Array<{
    index: number;
    title: string;
    status: 'new' | 'duplicate' | 'invalid';
    reason?: string;
  }>;
}> {
  return requestJson('/api/admin/database/import-preview', {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ seasonKey, items }),
  });
}

export function applyImportDatabaseApi(
  token: string,
  seasonKey: string,
  items: unknown[],
  skipDuplicates = false
): Promise<{ ok: boolean; importedCount: number; skippedCount: number }> {
  return requestJson('/api/admin/database/import-apply', {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ seasonKey, items, skipDuplicates }),
  });
}

export function restoreDatabaseBackupApi(
  token: string,
  snapshot: Record<string, unknown>
): Promise<{ ok: boolean; restoredRecords: number; restoredSeasons: number }> {
  return requestJson('/api/admin/database/restore', {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(snapshot),
  });
}
