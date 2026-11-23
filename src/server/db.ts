import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { AdminSettings, AnimeOverride } from '../types/anime';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'otakuflqma.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS admin_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    active_season TEXT NOT NULL DEFAULT 'WINTER_2027',
    next_season TEXT NOT NULL DEFAULT 'SPRING_2027',
    custom_logo_url TEXT,
    admin_passcode_hash TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS seasons_cache (
    season_key TEXT PRIMARY KEY,
    data_json TEXT NOT NULL,
    fetched_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS anime_overrides (
    season_key TEXT NOT NULL,
    anime_id INTEGER NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0,
    pinned INTEGER NOT NULL DEFAULT 0,
    arabic_title TEXT,
    arabic_synopsis TEXT,
    broadcast_override TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (season_key, anime_id)
  );

  CREATE TABLE IF NOT EXISTS community_participants (
    participant_id TEXT NOT NULL,
    season_key TEXT NOT NULL,
    last_synced_at TEXT NOT NULL,
    PRIMARY KEY (participant_id, season_key)
  );

  CREATE TABLE IF NOT EXISTS community_picks (
    participant_id TEXT NOT NULL,
    season_key TEXT NOT NULL,
    anime_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (participant_id, season_key, anime_id)
  );

  CREATE INDEX IF NOT EXISTS idx_community_picks_season
    ON community_picks (season_key, anime_id);
`);

const settingsCols = db.prepare('PRAGMA table_info(admin_settings)').all() as Array<{ name: string }>;
if (!settingsCols.some((c) => c.name === 'customized')) {
  db.exec('ALTER TABLE admin_settings ADD COLUMN customized INTEGER NOT NULL DEFAULT 0');
}

const existingSettings = db.prepare('SELECT id FROM admin_settings WHERE id = 1').get();
if (!existingSettings) {
  db.prepare(
    `INSERT INTO admin_settings (id, active_season, next_season, custom_logo_url, admin_passcode_hash, updated_at, customized)
     VALUES (1, 'WINTER_2027', 'SPRING_2027', NULL, NULL, ?, 0)`
  ).run(new Date().toISOString());
}

export function getAdminSettings(): AdminSettings & { customized?: boolean } {
  const row = db
    .prepare(
      'SELECT active_season, next_season, custom_logo_url, updated_at, customized FROM admin_settings WHERE id = 1'
    )
    .get() as {
    active_season: string;
    next_season: string;
    custom_logo_url: string | null;
    updated_at: string;
    customized: number;
  };
  return {
    activeSeason: row.active_season,
    nextSeason: row.next_season,
    customLogoUrl: row.custom_logo_url,
    updatedAt: row.updated_at,
    customized: Boolean(row.customized),
  };
}

export function updateAdminSettings(params: {
  activeSeason?: string;
  nextSeason?: string;
  customLogoUrl?: string | null;
}): AdminSettings {
  const current = getAdminSettings();
  const nextActive = params.activeSeason ?? current.activeSeason;
  const nextNext = params.nextSeason ?? current.nextSeason;
  const nextLogo =
    params.customLogoUrl === undefined ? current.customLogoUrl : params.customLogoUrl;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE admin_settings
     SET active_season = ?, next_season = ?, custom_logo_url = ?, updated_at = ?, customized = 1
     WHERE id = 1`
  ).run(nextActive, nextNext, nextLogo, now);

  return getAdminSettings();
}

export function getStoredPasscodeHash(): string | null {
  const row = db
    .prepare('SELECT admin_passcode_hash FROM admin_settings WHERE id = 1')
    .get() as { admin_passcode_hash: string | null } | undefined;
  return row?.admin_passcode_hash ?? null;
}

export function saveAdminPasscodeHash(hash: string): void {
  db.prepare('UPDATE admin_settings SET admin_passcode_hash = ?, updated_at = ? WHERE id = 1').run(
    hash,
    new Date().toISOString()
  );
}

export function getSeasonCache(seasonKey: string): { dataJson: string; fetchedAt: string } | null {
  const row = db
    .prepare('SELECT data_json, fetched_at FROM seasons_cache WHERE season_key = ?')
    .get(seasonKey) as { data_json: string; fetched_at: string } | undefined;
  if (!row) return null;
  return { dataJson: row.data_json, fetchedAt: row.fetched_at };
}

export function saveSeasonCache(seasonKey: string, dataJson: string, fetchedAt: string): void {
  db.prepare(
    `INSERT INTO seasons_cache (season_key, data_json, fetched_at)
     VALUES (?, ?, ?)
     ON CONFLICT(season_key) DO UPDATE SET data_json = excluded.data_json, fetched_at = excluded.fetched_at`
  ).run(seasonKey, dataJson, fetchedAt);
}

export function getOverridesForSeason(seasonKey: string): Map<number, AnimeOverride> {
  const rows = db
    .prepare(
      `SELECT season_key, anime_id, hidden, pinned, arabic_title, arabic_synopsis, broadcast_override, updated_at
       FROM anime_overrides
       WHERE season_key = ?`
    )
    .all(seasonKey) as Array<{
    season_key: string;
    anime_id: number;
    hidden: number;
    pinned: number;
    arabic_title: string | null;
    arabic_synopsis: string | null;
    broadcast_override: string | null;
    updated_at: string;
  }>;

  const map = new Map<number, AnimeOverride>();
  for (const r of rows) {
    map.set(r.anime_id, {
      seasonKey: r.season_key,
      animeId: r.anime_id,
      hidden: Boolean(r.hidden),
      pinned: Boolean(r.pinned),
      arabicTitle: r.arabic_title ?? undefined,
      arabicSynopsis: r.arabic_synopsis ?? undefined,
      broadcastOverride: r.broadcast_override ?? undefined,
      updatedAt: r.updated_at,
    });
  }
  return map;
}

export function upsertAnimeOverride(input: {
  seasonKey: string;
  animeId: number;
  hidden?: boolean;
  pinned?: boolean;
  arabicTitle?: string | null;
  arabicSynopsis?: string | null;
  broadcastOverride?: string | null;
}): AnimeOverride {
  const existing = getOverridesForSeason(input.seasonKey).get(input.animeId);
  const hidden = input.hidden !== undefined ? (input.hidden ? 1 : 0) : existing?.hidden ? 1 : 0;
  const pinned = input.pinned !== undefined ? (input.pinned ? 1 : 0) : existing?.pinned ? 1 : 0;
  const arabicTitle =
    input.arabicTitle !== undefined ? input.arabicTitle : (existing?.arabicTitle ?? null);
  const arabicSynopsis =
    input.arabicSynopsis !== undefined
      ? input.arabicSynopsis
      : (existing?.arabicSynopsis ?? null);
  const broadcastOverride =
    input.broadcastOverride !== undefined
      ? input.broadcastOverride
      : (existing?.broadcastOverride ?? null);
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO anime_overrides (season_key, anime_id, hidden, pinned, arabic_title, arabic_synopsis, broadcast_override, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(season_key, anime_id) DO UPDATE SET
       hidden = excluded.hidden,
       pinned = excluded.pinned,
       arabic_title = excluded.arabic_title,
       arabic_synopsis = excluded.arabic_synopsis,
       broadcast_override = excluded.broadcast_override,
       updated_at = excluded.updated_at`
  ).run(
    input.seasonKey,
    input.animeId,
    hidden,
    pinned,
    arabicTitle,
    arabicSynopsis,
    broadcastOverride,
    now
  );

  return {
    seasonKey: input.seasonKey,
    animeId: input.animeId,
    hidden: Boolean(hidden),
    pinned: Boolean(pinned),
    arabicTitle: arabicTitle ?? undefined,
    arabicSynopsis: arabicSynopsis ?? undefined,
    broadcastOverride: broadcastOverride ?? undefined,
    updatedAt: now,
  };
}

export function deleteAnimeOverride(seasonKey: string, animeId: number): void {
  db.prepare('DELETE FROM anime_overrides WHERE season_key = ? AND anime_id = ?').run(
    seasonKey,
    animeId
  );
}

export function syncParticipantPicks(
  participantId: string,
  seasonKey: string,
  animeIds: number[]
): void {
  const uniqueIds = Array.from(
    new Set(animeIds.filter((id) => Number.isInteger(id) && id > 0))
  ).slice(0, 100);
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM community_picks WHERE participant_id = ? AND season_key = ?').run(
      participantId,
      seasonKey
    );

    if (uniqueIds.length === 0) {
      db.prepare(
        'DELETE FROM community_participants WHERE participant_id = ? AND season_key = ?'
      ).run(participantId, seasonKey);
    } else {
      db.prepare(
        `INSERT INTO community_participants (participant_id, season_key, last_synced_at)
         VALUES (?, ?, ?)
         ON CONFLICT(participant_id, season_key) DO UPDATE SET last_synced_at = excluded.last_synced_at`
      ).run(participantId, seasonKey, now);

      const insertPick = db.prepare(
        `INSERT INTO community_picks (participant_id, season_key, anime_id, created_at)
         VALUES (?, ?, ?, ?)`
      );
      for (const animeId of uniqueIds) {
        insertPick.run(participantId, seasonKey, animeId, now);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function queryCommunityAggregates(seasonKey: string): {
  totalParticipants: number;
  totalSelections: number;
  lastUpdatedAt: string | null;
  counts: Array<{ animeId: number; count: number }>;
} {
  const participantsRow = db
    .prepare(
      `SELECT COUNT(DISTINCT participant_id) AS total_participants, MAX(last_synced_at) AS last_synced
       FROM community_participants
       WHERE season_key = ?`
    )
    .get(seasonKey) as { total_participants: number; last_synced: string | null };

  const selectionsRow = db
    .prepare(
      `SELECT COUNT(*) AS total_selections, MAX(created_at) AS last_pick
       FROM community_picks
       WHERE season_key = ?`
    )
    .get(seasonKey) as { total_selections: number; last_pick: string | null };

  const countsRows = db
    .prepare(
      `SELECT anime_id, COUNT(*) AS pick_count
       FROM community_picks
       WHERE season_key = ?
       GROUP BY anime_id
       ORDER BY pick_count DESC, anime_id ASC`
    )
    .all(seasonKey) as Array<{ anime_id: number; pick_count: number }>;

  return {
    totalParticipants: participantsRow.total_participants || 0,
    totalSelections: selectionsRow.total_selections || 0,
    lastUpdatedAt: selectionsRow.last_pick ?? participantsRow.last_synced ?? null,
    counts: countsRows.map((r) => ({ animeId: r.anime_id, count: r.pick_count })),
  };
}
