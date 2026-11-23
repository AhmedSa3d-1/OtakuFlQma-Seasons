import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeCsvCell } from '../components/admin/adminTypes';
import {
  hashPasscode,
  issueAdminToken,
  requireRole,
  verifyAdminTokenSession,
  verifyPasscodeHash,
} from './auth';
import { isValidHttpLink, sanitizeHttpUrl, sanitizeLinkUrl } from './cmsAnalytics';
import {
  createAdminUser,
  db,
  deleteAdminUserById,
  getAnimeRecordsForSeason,
  isSeasonVotingOpenNow,
  markAnimeDeleted,
  upsertAnimeRecord,
} from './db';

test('escapeCsvCell neutralizes spreadsheet formula prefixes and escapes quotes', () => {
  assert.equal(escapeCsvCell('=HYPERLINK("http://evil")'), '"\'=HYPERLINK(""http://evil"")"');
  assert.equal(escapeCsvCell('+1234'), '"\'+1234"');
  assert.equal(escapeCsvCell('-cmd'), '"\'-cmd"');
  assert.equal(escapeCsvCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
  assert.equal(escapeCsvCell('Frieren "Season 2"'), '"Frieren ""Season 2"""');
});

test('sanitizeHttpUrl & sanitizeLinkUrl block dangerous schemes and validate HTTP/HTTPS', () => {
  assert.equal(sanitizeLinkUrl('https://anilist.co/anime/123'), 'https://anilist.co/anime/123');
  assert.equal(sanitizeHttpUrl('http://example.com'), 'http://example.com/');
  assert.equal(sanitizeLinkUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeLinkUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(isValidHttpLink('https://otakuflqma.example.com'), true);
  assert.equal(isValidHttpLink('javascript:void(0)'), false);
});

test('passcode hashing and HMAC token verification enforce RBAC properly', () => {
  const hash = hashPasscode('secret-pass-99');
  assert.equal(verifyPasscodeHash('secret-pass-99', hash), true);
  assert.equal(verifyPasscodeHash('wrong-pass', hash), false);

  const token = issueAdminToken({
    userId: 0,
    username: 'tester_viewer',
    displayName: 'Test Viewer',
    role: 'viewer',
  });
  const session = verifyAdminTokenSession(token);
  assert.equal(session?.role, 'viewer');

  const middleware = requireRole(['super_admin', 'admin', 'editor']);
  let statusCode = 200;
  let nextCalled = false;
  const mockRes = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  };
  middleware(
    { headers: { authorization: `Bearer ${token}` } } as never,
    mockRes as never,
    () => {
      nextCalled = true;
    }
  );
  assert.equal(statusCode, 403);
  assert.equal(nextCalled, false);

  const editorToken = issueAdminToken({
    userId: 0,
    username: 'tester_editor',
    displayName: 'Test Editor',
    role: 'editor',
  });
  statusCode = 200;
  nextCalled = false;
  middleware(
    { headers: { authorization: `Bearer ${editorToken}` } } as never,
    mockRes as never,
    () => {
      nextCalled = true;
    }
  );
  assert.equal(statusCode, 200);
  assert.equal(nextCalled, true);
});

test('isSeasonVotingOpenNow checks season voting window cleanly', () => {
  const res = isSeasonVotingOpenNow('WINTER_2027');
  assert.equal(typeof res.open, 'boolean');
});

test('SQLite DB CRUD for custom anime records and RBAC users cleans up cleanly', () => {
  const testAnimeId = 999_888_777;
  try {
    upsertAnimeRecord({
      seasonKey: 'WINTER_2027',
      animeId: testAnimeId,
      isCustom: true,
      titleRomaji: 'Unit Test Anime',
      arabicTitle: 'أنمي اختبار الوحدة',
      reviewStatus: 'in_review',
      sourceMaterial: 'ORIGINAL',
      productionStatus: 'NOT_YET_RELEASED',
    });

    const rows = getAnimeRecordsForSeason('WINTER_2027');
    const found = rows.get(testAnimeId);
    assert.ok(found);
    assert.equal(found.arabic_title, 'أنمي اختبار الوحدة');
    assert.equal(found.review_status, 'in_review');

    markAnimeDeleted('WINTER_2027', testAnimeId);
    const afterMark = getAnimeRecordsForSeason('WINTER_2027').get(testAnimeId);
    assert.equal(afterMark?.is_deleted, 1);
  } finally {
    db.prepare('DELETE FROM anime_records WHERE anime_id = ?').run(testAnimeId);
  }

  const createdUser = createAdminUser({
    username: 'unit_test_editor',
    displayName: 'محرر اختبار',
    role: 'editor',
    passcodeHash: hashPasscode('unit-pass-123'),
  });
  try {
    assert.equal(createdUser.role, 'editor');
  } finally {
    deleteAdminUserById(createdUser.id);
  }
});
