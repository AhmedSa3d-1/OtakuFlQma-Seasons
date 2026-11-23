import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOverridesJsonFromItems,
  mergeSeasonOverrides,
  parseSeasonOverrides,
  parseSeasonsRegistry,
  parseSiteConfig,
  resolveSeasonsFromRegistry,
} from './githubConfig';
import type { AnimeItem } from '../types/anime';

function makeItem(id: number, title: string): AnimeItem {
  return {
    id,
    title: { romaji: title, english: title, native: null },
    arabicTitle: null,
    arabicSynopsis: null,
    description: 'Original desc',
    format: 'TV',
    category: 'new',
    genres: ['Action'],
    studios: ['Studio A'],
    startDate: { year: 2027, month: 1, day: 10 },
    datePrecision: 'exact',
    weekday: 'sunday',
    episodes: 12,
    episodesEstimated: false,
    season: 'WINTER',
    seasonYear: 2027,
    status: 'NOT_YET_RELEASED',
    coverImage: null,
    bannerImage: null,
    popularity: 1000,
    nextAiringAt: null,
    hidden: false,
    pinned: false,
    broadcastOverride: null,
  };
}

test('parseSiteConfig validates season keys and falls back cleanly', () => {
  const parsed = parseSiteConfig({
    activeSeason: 'FALL_2027',
    nextSeason: 'WINTER_2028',
    brandNameAr: 'أوتاكو في القمة',
  });
  assert.equal(parsed.activeSeason, 'FALL_2027');
  assert.equal(parsed.nextSeason, 'WINTER_2028');
  assert.equal(parsed.brandNameAr, 'أوتاكو في القمة');
});

test('mergeSeasonOverrides applies hidden, pinned, Arabic text, and customAnime entries', () => {
  const base = [makeItem(10, 'Show A'), makeItem(20, 'Show B')];
  const overrides = parseSeasonOverrides(
    {
      seasonKey: 'WINTER_2027',
      hiddenIds: [20],
      pinnedIds: [10],
      items: {
        '10': {
          arabicTitle: 'عرض أ بالعربي',
          broadcastOverride: '10 يناير 2027',
        },
      },
      customAnime: [
        {
          id: 99001,
          arabicTitle: 'أنمي مخصص من JSON',
          englishTitle: 'Custom JSON Anime',
          studios: ['Custom Studio'],
        },
      ],
    },
    'WINTER_2027'
  );

  const publicList = mergeSeasonOverrides(base, overrides, false);
  assert.equal(publicList.length, 2);
  assert.equal(publicList[0].id, 99001);
  assert.equal(publicList[1].id, 10);
  assert.equal(publicList[1].pinned, true);
  assert.equal(publicList[1].arabicTitle, 'عرض أ بالعربي');

  const adminPreviewList = mergeSeasonOverrides(base, overrides, true);
  assert.equal(adminPreviewList.length, 3);
  assert.equal(adminPreviewList[2].hidden, true);
});

test('buildOverridesJsonFromItems round-trips admin changes cleanly', () => {
  const items = [
    { ...makeItem(1, 'A'), pinned: true, arabicTitle: 'أ' },
    { ...makeItem(2, 'B'), hidden: true },
  ];
  const exported = buildOverridesJsonFromItems('WINTER_2027', items);
  assert.deepEqual(exported.pinnedIds, [1]);
  assert.deepEqual(exported.hiddenIds, [2]);
  assert.equal(exported.items['1'].arabicTitle, 'أ');
});

test('parseSeasonsRegistry filters disabled entries and honors custom labels and file paths', () => {
  const registry = parseSeasonsRegistry({
    activeSeason: 'SPRING_2027',
    nextSeason: 'SUMMER_2027',
    seasons: [
      {
        key: 'WINTER_2027',
        labelAr: 'شتاء 2027',
        labelEn: 'Winter 2027',
        dataFile: './data/seasons/WINTER_2027.json',
        enabled: false,
      },
      {
        key: 'SPRING_2027',
        labelAr: 'موسم الربيع 2027',
        labelEn: 'Spring 2027',
        dataFile: './data/seasons/custom-spring.json',
        overridesFile: './data/overrides/custom-spring.json',
        enabled: true,
      },
    ],
  });

  assert.ok(registry);
  assert.equal(registry.activeSeason, 'SPRING_2027');
  assert.equal(registry.seasons[1].dataFile, './data/seasons/custom-spring.json');

  const resolved = resolveSeasonsFromRegistry(registry, parseSiteConfig({}));
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].key, 'SPRING_2027');
  assert.equal(resolved[0].labelAr, 'موسم الربيع 2027');
});

