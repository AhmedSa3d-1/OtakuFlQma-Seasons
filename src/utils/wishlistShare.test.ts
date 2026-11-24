import assert from 'node:assert/strict';
import test from 'node:test';
import type { AnimeItem } from '../types/anime';
import {
  buildWhatsAppIntentUrl,
  buildWishlistShareUrl,
  buildWishlistSummaryText,
  buildXIntentUrl,
  parseSharedWishlistFromUrl,
} from './wishlistShare';

const SAMPLE_ITEM: AnimeItem = {
  id: 101,
  title: { romaji: 'Sousou no Frieren 2', english: 'Frieren Season 2', native: null },
  arabicTitle: 'فريرين: ما وراء نهاية الرحلة - الموسم 2',
  arabicSynopsis: null,
  description: null,
  format: 'TV',
  category: 'new_season',
  genres: ['Fantasy'],
  studios: ['Madhouse'],
  startDate: { year: 2027, month: 1, day: 10 },
  datePrecision: 'exact',
  weekday: 'friday',
  episodes: 12,
  episodesEstimated: false,
  season: 'WINTER',
  seasonYear: 2027,
  status: 'NOT_YET_RELEASED',
  coverImage: null,
  bannerImage: null,
  popularity: 10000,
  nextAiringAt: null,
  hidden: false,
  pinned: false,
  broadcastOverride: null,
};

test('buildWishlistShareUrl & parseSharedWishlistFromUrl round-trip season and picks', () => {
  const url = buildWishlistShareUrl('https://otakuflqma.app/', 'WINTER_2027', [101, 202, 101]);
  const parsedUrl = new URL(url);
  assert.equal(parsedUrl.searchParams.get('season'), 'WINTER_2027');
  assert.equal(parsedUrl.searchParams.get('picks'), '101,202,101');

  const decoded = parseSharedWishlistFromUrl(parsedUrl.search);
  assert.deepEqual(decoded, { seasonKey: 'WINTER_2027', picks: [101, 202] });
  assert.equal(parseSharedWishlistFromUrl('?season=WINTER_2027'), null);
});

test('buildWishlistSummaryText, X intent, and WhatsApp intent encode cleanly', () => {
  const shareUrl = 'https://otakuflqma.app/?season=WINTER_2027&picks=101';
  const summary = buildWishlistSummaryText({
    seasonLabelAr: 'شتاء 2027',
    wishlistItems: [SAMPLE_ITEM],
    wishlistCount: 1,
    shareUrl,
  });

  assert.match(summary, /شتاء 2027/);
  assert.match(summary, /فريرين/);
  assert.ok(summary.includes(shareUrl));

  const xUrl = buildXIntentUrl(summary);
  const waUrl = buildWhatsAppIntentUrl(summary);
  assert.ok(xUrl.startsWith('https://twitter.com/intent/tweet?text='));
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
});
