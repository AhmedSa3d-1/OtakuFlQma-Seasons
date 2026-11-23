import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import type { CommunityPickRank, CommunityStats } from './src/types/anime';
import { buildAvailableSeasons, parseSeasonKey } from './src/utils/season';
import { resolveSeasonsFromRegistry } from './src/utils/githubConfig';
import { getDisplayTitle } from './src/utils/animeFilter';
import {
  deleteAnimeOverride,
  getAdminSettings,
  queryCommunityAggregates,
  syncParticipantPicks,
  updateAdminSettings,
  upsertAnimeOverride,
} from './src/server/db';
import {
  getCachedAnimeLookup,
  getSeasonAnime,
  readPublicSeasonsRegistry,
  readPublicSiteConfig,
} from './src/server/anilist';
import {
  claimFirstRunAdminPasscode,
  extractBearerToken,
  issueAdminToken,
  needsAdminSetup,
  requireAdminAuth,
  verifyAdminPasscode,
  verifyAdminToken,
} from './src/server/auth';

const ALLOWED_IMAGE_HOSTS = new Set([
  's4.anilist.co',
  'img.anili.st',
  'anilist.co',
  'media.kitsu.io',
]);

async function buildCommunityStats(seasonKey: string): Promise<CommunityStats> {
  const { season, year } = parseSeasonKey(seasonKey);
  const normalizedKey = `${season}_${year}`;
  const agg = queryCommunityAggregates(normalizedKey);

  let lookup = getCachedAnimeLookup(normalizedKey);
  if (lookup.size === 0 && agg.counts.length > 0) {
    try {
      await getSeasonAnime(normalizedKey, { forceRefresh: false });
      lookup = getCachedAnimeLookup(normalizedKey);
    } catch {
      // Keep empty lookup if AniList unreachable
    }
  }

  const allRankings: CommunityPickRank[] = agg.counts.map((entry, idx) => {
    const item = lookup.get(entry.animeId);
    const percentage =
      agg.totalParticipants > 0
        ? Math.round((entry.count / agg.totalParticipants) * 1000) / 10
        : 0;

    return {
      rank: idx + 1,
      animeId: entry.animeId,
      count: entry.count,
      percentage,
      anime: item
        ? {
            id: item.id,
            title: getDisplayTitle(item).primary,
            englishTitle: item.title.english || item.title.romaji,
            coverImage: item.coverImage,
            format: item.format,
            studios: item.studios,
          }
        : null,
    };
  });

  return {
    seasonKey: normalizedKey,
    totalParticipants: agg.totalParticipants,
    totalSelections: agg.totalSelections,
    lastUpdatedAt: agg.lastUpdatedAt,
    topPicks: allRankings.slice(0, 10),
    allRankings,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/bootstrap', async (_req, res) => {
    try {
      const siteConfig = readPublicSiteConfig();
      const registry = readPublicSeasonsRegistry();
      const fromJson = resolveSeasonsFromRegistry(registry, siteConfig);
      const availableSeasons = fromJson.length > 0 ? fromJson : buildAvailableSeasons(2027, 3);

      const stored = getAdminSettings();
      const settings = stored.customized
        ? {
            activeSeason: stored.activeSeason,
            nextSeason: stored.nextSeason,
            customLogoUrl: stored.customLogoUrl ?? siteConfig.logoUrl,
            updatedAt: stored.updatedAt,
          }
        : {
            activeSeason: registry?.activeSeason || siteConfig.activeSeason,
            nextSeason: registry?.nextSeason || siteConfig.nextSeason,
            customLogoUrl: siteConfig.logoUrl,
            updatedAt: stored.updatedAt,
          };

      const communitySummary = await buildCommunityStats(settings.activeSeason);
      res.json({ settings, availableSeasons, communitySummary });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/season/:seasonKey', async (req, res) => {
    try {
      const includeHidden =
        req.query.includeHidden === '1' &&
        Boolean(extractBearerToken(req) && verifyAdminToken(extractBearerToken(req)!));

      const data = await getSeasonAnime(req.params.seasonKey, {
        forceRefresh: false,
        includeHidden,
      });
      res.json(data);
    } catch (err) {
      res.status(502).json({
        error: 'تعذر جلب بيانات الموسم من AniList حاليًا.',
        detail: (err as Error).message,
      });
    }
  });

  app.post('/api/season/:seasonKey/refresh', async (req, res) => {
    try {
      const includeHidden =
        req.query.includeHidden === '1' &&
        Boolean(extractBearerToken(req) && verifyAdminToken(extractBearerToken(req)!));

      const data = await getSeasonAnime(req.params.seasonKey, {
        forceRefresh: true,
        includeHidden,
      });
      res.json(data);
    } catch (err) {
      res.status(502).json({
        error: 'تعذر تحديث بيانات الموسم من AniList.',
        detail: (err as Error).message,
      });
    }
  });

  app.get('/api/community/stats/:seasonKey', async (req, res) => {
    try {
      const stats = await buildCommunityStats(req.params.seasonKey);
      res.json(stats);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/community/sync', async (req, res) => {
    try {
      const body = req.body as {
        participantId?: unknown;
        seasonKey?: unknown;
        animeIds?: unknown;
      };

      if (
        typeof body.participantId !== 'string' ||
        !/^[a-zA-Z0-9_-]{12,64}$/.test(body.participantId)
      ) {
        res.status(400).json({ error: 'معرف مشاركة غير صالح.' });
        return;
      }

      if (typeof body.seasonKey !== 'string') {
        res.status(400).json({ error: 'مفتاح الموسم غير صالح.' });
        return;
      }

      if (!Array.isArray(body.animeIds)) {
        res.status(400).json({ error: 'قائمة الأنميات غير صالحة.' });
        return;
      }

      const { season, year } = parseSeasonKey(body.seasonKey);
      const normalizedKey = `${season}_${year}`;
      const cleanIds = body.animeIds
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n > 0);

      syncParticipantPicks(body.participantId, normalizedKey, cleanIds);
      const stats = await buildCommunityStats(normalizedKey);
      res.json(stats);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/proxy-image', async (req, res) => {
    const rawUrl = req.query.url;
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
      res.status(400).send('Missing url');
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).send('Invalid url');
      return;
    }

    if (parsed.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())) {
      res.status(403).send('Host not allowed');
      return;
    }

    try {
      const imgRes = await fetch(parsed.toString(), {
        signal: AbortSignal.timeout(10000),
      });
      if (!imgRes.ok) {
        res.status(imgRes.status).send('Upstream error');
        return;
      }
      const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Unsupported content type');
        return;
      }
      const arrayBuf = await imgRes.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(502).send('Failed to fetch image');
    }
  });

  // Admin Auth & Management Endpoints
  app.get('/api/admin/auth-status', (req, res) => {
    const token = extractBearerToken(req);
    const authenticated = Boolean(token && verifyAdminToken(token));
    res.json({
      needsSetup: needsAdminSetup(),
      authenticated,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    if (!needsAdminSetup()) {
      res.status(409).json({ error: 'تم إعداد رمز الإدارة مسبقًا.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!claimFirstRunAdminPasscode(passcode)) {
      res.status(400).json({ error: 'يجب أن يتكون رمز الإدارة من 4 أحرف على الأقل.' });
      return;
    }
    res.json({ token: issueAdminToken() });
  });

  app.post('/api/admin/login', (req, res) => {
    if (needsAdminSetup()) {
      res.status(409).json({ error: 'يرجى تعيين رمز الإدارة أولًا.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!verifyAdminPasscode(passcode)) {
      res.status(401).json({ error: 'رمز الإدارة غير صحيح.' });
      return;
    }
    res.json({ token: issueAdminToken() });
  });

  app.put('/api/admin/settings', requireAdminAuth, (req, res) => {
    const body = req.body as {
      activeSeason?: unknown;
      nextSeason?: unknown;
      customLogoUrl?: unknown;
    };

    const activeParsed =
      typeof body.activeSeason === 'string' ? parseSeasonKey(body.activeSeason) : null;
    const nextParsed =
      typeof body.nextSeason === 'string' ? parseSeasonKey(body.nextSeason) : null;

    let logoUrl: string | null | undefined = undefined;
    if (body.customLogoUrl === null) {
      logoUrl = null;
    } else if (typeof body.customLogoUrl === 'string') {
      const trimmed = body.customLogoUrl.trim();
      if (
        trimmed === '' ||
        trimmed.startsWith('data:image/png;base64,') ||
        trimmed.startsWith('data:image/jpeg;base64,') ||
        trimmed.startsWith('data:image/webp;base64,') ||
        trimmed.startsWith('https://')
      ) {
        logoUrl = trimmed === '' ? null : trimmed;
      } else {
        res.status(400).json({ error: 'صيغة الشعار غير مدعومة.' });
        return;
      }
    }

    const updated = updateAdminSettings({
      activeSeason: activeParsed ? `${activeParsed.season}_${activeParsed.year}` : undefined,
      nextSeason: nextParsed ? `${nextParsed.season}_${nextParsed.year}` : undefined,
      customLogoUrl: logoUrl,
    });
    res.json({ settings: updated });
  });

  app.put('/api/admin/override/:seasonKey/:animeId', requireAdminAuth, (req, res) => {
    const { season, year } = parseSeasonKey(req.params.seasonKey);
    const normalizedKey = `${season}_${year}`;
    const animeId = Number(req.params.animeId);
    if (!Number.isInteger(animeId) || animeId <= 0) {
      res.status(400).json({ error: 'معرف الأنمي غير صالح.' });
      return;
    }

    const body = req.body as {
      hidden?: boolean;
      pinned?: boolean;
      arabicTitle?: string | null;
      arabicSynopsis?: string | null;
      broadcastOverride?: string | null;
    };

    const cleanText = (val: unknown, maxLen: number): string | null | undefined => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim().slice(0, maxLen);
      return trimmed.length > 0 ? trimmed : null;
    };

    const saved = upsertAnimeOverride({
      seasonKey: normalizedKey,
      animeId,
      hidden: typeof body.hidden === 'boolean' ? body.hidden : undefined,
      pinned: typeof body.pinned === 'boolean' ? body.pinned : undefined,
      arabicTitle: cleanText(body.arabicTitle, 200),
      arabicSynopsis: cleanText(body.arabicSynopsis, 1200),
      broadcastOverride: cleanText(body.broadcastOverride, 120),
    });

    res.json({ override: saved });
  });

  app.delete('/api/admin/override/:seasonKey/:animeId', requireAdminAuth, (req, res) => {
    const { season, year } = parseSeasonKey(req.params.seasonKey);
    const normalizedKey = `${season}_${year}`;
    const animeId = Number(req.params.animeId);
    if (!Number.isInteger(animeId) || animeId <= 0) {
      res.status(400).json({ error: 'معرف الأنمي غير صالح.' });
      return;
    }
    deleteAnimeOverride(normalizedKey, animeId);
    res.json({ ok: true });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OtakuFlQma server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
