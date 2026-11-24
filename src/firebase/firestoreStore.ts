import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  ActivityLogEntry,
  AdminOverviewAnalytics,
  AdminRole,
  AdminSettings,
  AnimeCategory,
  AnimeItem,
  CommunityPickRank,
  CommunityStats,
  ContentReviewStatus,
  DatePrecision,
  ExternalLinkItem,
  SeasonDataResponse,
  SeasonLifecycleStatus,
  SeasonMetaRecord,
  SeasonName,
  SiteConfigSettings,
  SiteContentData,
  WeekdayKey,
} from '../types/anime';
import { getDisplayTitle } from '../utils/animeFilter';
import {
  buildAvailableSeasons,
  deriveWeekday,
  formatSeasonOption,
  parseSeasonKey,
} from '../utils/season';
import {
  sanitizeExternalLinkUrl,
  sanitizeLinkOrRelativeUrl,
  sanitizeMediaUrl,
} from '../utils/urlSanitize';
import { OperationType, handleFirestoreError } from './errors';
import { auth, db } from './index';

const BOOTSTRAPPED_ADMIN_EMAIL = 'mr.moataz.tawfik@gmail.com';

export interface FirestoreAnimeDoc {
  seasonKey: string;
  animeId: number;
  titleRomaji: string | null;
  titleEnglish: string | null;
  titleNative: string | null;
  arabicTitle: string | null;
  arabicSynopsis: string | null;
  description: string | null;
  coverImage: string | null;
  bannerImage: string | null;
  format: string | null;
  category: AnimeCategory | null;
  genres: string[];
  studios: string[];
  startYear: number | null;
  startMonth: number | null;
  startDay: number | null;
  datePrecision: DatePrecision | null;
  weekday: WeekdayKey | null;
  episodes: number | null;
  episodesEstimated: boolean;
  sourceMaterial: string | null;
  productionStatus: string | null;
  popularity: number | null;
  score: number | null;
  officialSiteUrl: string | null;
  externalLinks: ExternalLinkItem[];
  broadcastOverride: string | null;
  hidden: boolean;
  pinned: boolean;
  reviewStatus: ContentReviewStatus;
  dataSource: 'anilist' | 'manual' | 'imported';
  lastVerifiedAt: string | null;
  isCustom: boolean;
  isDeleted: boolean;
  clearedFields: string[];
  updatedAt?: unknown;
}

const DEFAULT_SITE_CONTENT: SiteContentData = {
  heroTag: 'أوتاكو في القمة',
  heroTitle: 'دليلك التحريري لأنميات المواسم القادمة',
  heroSubtitle: 'استكشف مواعيد العرض، أنشئ قائمة انتظارك الخاصة، وشارك اختياراتك مع المجتمع.',
  heroPrimaryCta: 'استكشف الموسم',
  heroSecondaryCta: 'تصويت المجتمع',
  aboutBadge: 'عن المنصة',
  aboutTitle: 'تجربة عربية أنيقة لمتابعة مواسم الأنمي',
  aboutDescription: 'منصة مخصصة لمحبي الأنمي لتنظيم قوائمهم الموسمية ومشاركتها بسهولة.',
  aboutPillars: [],
  privacyTitle: 'سياسة الخصوصية',
  privacyBody: 'تحترم المنصة خصوصية الزوار وتحفظ التفضيلات بشكل آمن.',
  termsTitle: 'شروط الاستخدام',
  termsBody: 'تُعرض بيانات الأنمي ومواعيد البث لأغراض المعلومات والتنظيم الشخصي.',
  faqTitle: 'الأسئلة الشائعة',
  faqItems: [],
  announcementEnabled: false,
  announcementText: '',
  announcementType: 'info',
  announcementLink: '',
  footerBrandTitle: 'OtakuFlQma – أوتاكو في القمة',
  footerTagline: 'دليل مواسم الأنمي العربي',
  footerCopyright: 'OtakuFlQma',
  socialLinks: [],
  updatedAt: new Date().toISOString(),
};

const DEFAULT_SITE_CONFIG: SiteConfigSettings = {
  siteName: 'OtakuFlQma',
  siteDescription: 'دليلك العربي لمتابعة أنميات الموسم',
  faviconUrl: null,
  defaultTheme: 'dark',
  defaultLanguage: 'ar',
  showEstimatedDates: true,
  communityVotingDefaultOpen: true,
  privacyAnonymousNotice: 'يتم حفظ اختياراتك محليًا أو عبر حسابك السحابي عند تسجيل الدخول.',
  seoTitle: 'OtakuFlQma – أنمياتي المنتظرة',
  seoDescription: 'استكشف أنميات الموسم، رتّب قائمتك، وشارك في تصويت المجتمع.',
  notifyUpcomingDays: 7,
  notifyIncompleteArabic: true,
  updatedAt: new Date().toISOString(),
};

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.trim()) return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function clampStr(val: string | null | undefined, max: number): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function clampStrReq(val: string | null | undefined, max: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback.slice(0, max);
  const trimmed = val.trim();
  return (trimmed || fallback).slice(0, max);
}

let firebaseAdminSessionActive = false;

export function setFirebaseAdminSession(active: boolean): void {
  firebaseAdminSessionActive = active;
}

export function isFirebaseAdminSignedIn(): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  return firebaseAdminSessionActive;
}

export function isFirebaseVerifiedUser(): boolean {
  return Boolean(auth.currentUser && auth.currentUser.emailVerified);
}

function normalizeSeasonKeyStrict(raw: string): string {
  const parsed = parseSeasonKey(raw);
  return `${parsed.season}_${parsed.year}`;
}

export function allocateCloudAnimeId(): number {
  return 900_000_000 + Math.floor((Date.now() % 89_000_000) + Math.random() * 1000);
}

export async function logActivityToFirestore(entry: {
  actionType: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  actorRole?: AdminRole | string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const logId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `activity_logs/${logId}`;
  try {
    await setDoc(doc(db, 'activity_logs', logId), {
      actorUid: user.uid,
      actorUsername: clampStrReq(user.displayName || user.email || 'admin', 80, 'admin'),
      actorRole: clampStrReq(String(entry.actorRole || 'admin'), 30, 'admin'),
      actionType: clampStrReq(entry.actionType, 40, 'update'),
      entityType: clampStrReq(entry.entityType, 40, 'system'),
      entityId: clampStr(entry.entityId ?? null, 80),
      summary: clampStrReq(entry.summary, 300, 'تحديث'),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
}

export async function ensureFirestoreSeasonMeta(seasonKey: string): Promise<void> {
  const normalizedKey = normalizeSeasonKeyStrict(seasonKey);
  const path = `seasons_meta/${normalizedKey}`;
  try {
    const ref = doc(db, 'seasons_meta', normalizedKey);
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    const { season, year } = parseSeasonKey(normalizedKey);
    const formatted = formatSeasonOption(season, year);
    await setDoc(ref, {
      seasonKey: normalizedKey,
      seasonName: season,
      year,
      labelAr: formatted.labelAr.slice(0, 60),
      labelEn: formatted.labelEn.slice(0, 60),
      status: 'upcoming',
      votingOpen: true,
      votingStartAt: null,
      votingEndAt: null,
      isArchived: false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    throw err;
  }
}

function buildStrictSettingsPayload(input: Partial<AdminSettings>, base?: AdminSettings) {
  const rawLogo =
    input.customLogoUrl !== undefined ? input.customLogoUrl : (base?.customLogoUrl ?? null);
  return {
    activeSeason: normalizeSeasonKeyStrict(input.activeSeason || base?.activeSeason || 'WINTER_2027'),
    nextSeason: normalizeSeasonKeyStrict(input.nextSeason || base?.nextSeason || 'SPRING_2027'),
    customLogoUrl: sanitizeMediaUrl(rawLogo, 500_000),
    updatedAt: serverTimestamp(),
  };
}

function buildStrictContentPayload(input: Partial<SiteContentData>, base?: SiteContentData) {
  const merged = { ...DEFAULT_SITE_CONTENT, ...base, ...input };
  const pillars = Array.isArray(merged.aboutPillars)
    ? merged.aboutPillars.slice(0, 12).map((p) => ({
        index: clampStrReq(p?.index, 12, '01'),
        title: clampStrReq(p?.title, 120, ''),
        description: clampStrReq(p?.description, 500, ''),
      }))
    : [];
  const faqs = Array.isArray(merged.faqItems)
    ? merged.faqItems.slice(0, 30).map((f) => ({
        q: clampStrReq(f?.q, 250, ''),
        a: clampStrReq(f?.a, 1500, ''),
      }))
    : [];
  const socials = Array.isArray(merged.socialLinks)
    ? merged.socialLinks
        .slice(0, 15)
        .map((s) => {
          const safeUrl = sanitizeExternalLinkUrl(s?.url, 400);
          if (!safeUrl) return null;
          return {
            platform: clampStrReq(s?.platform, 40, 'link'),
            label: clampStrReq(s?.label, 60, ''),
            url: safeUrl,
          };
        })
        .filter((x): x is { platform: string; label: string; url: string } => Boolean(x))
    : [];

  return {
    heroTag: clampStrReq(merged.heroTag, 120),
    heroTitle: clampStrReq(merged.heroTitle, 200),
    heroSubtitle: clampStrReq(merged.heroSubtitle, 600),
    heroPrimaryCta: clampStrReq(merged.heroPrimaryCta, 80),
    heroSecondaryCta: clampStrReq(merged.heroSecondaryCta, 80),
    aboutBadge: clampStrReq(merged.aboutBadge, 80),
    aboutTitle: clampStrReq(merged.aboutTitle, 200),
    aboutDescription: clampStrReq(merged.aboutDescription, 1500),
    aboutPillars: pillars,
    privacyTitle: clampStrReq(merged.privacyTitle, 160),
    privacyBody: clampStrReq(merged.privacyBody, 8000),
    termsTitle: clampStrReq(merged.termsTitle, 160),
    termsBody: clampStrReq(merged.termsBody, 8000),
    faqTitle: clampStrReq(merged.faqTitle, 160),
    faqItems: faqs,
    announcementEnabled: Boolean(merged.announcementEnabled),
    announcementText: clampStrReq(merged.announcementText, 300),
    announcementType: (['info', 'warning', 'promo'].includes(merged.announcementType)
      ? merged.announcementType
      : 'info') as 'info' | 'warning' | 'promo',
    announcementLink: sanitizeLinkOrRelativeUrl(merged.announcementLink, 500) ?? '',
    footerBrandTitle: clampStrReq(merged.footerBrandTitle, 120),
    footerTagline: clampStrReq(merged.footerTagline, 300),
    footerCopyright: clampStrReq(merged.footerCopyright, 200),
    socialLinks: socials,
    updatedAt: serverTimestamp(),
  };
}

function buildStrictConfigPayload(input: Partial<SiteConfigSettings>, base?: SiteConfigSettings) {
  const merged = { ...DEFAULT_SITE_CONFIG, ...base, ...input };
  const days = Math.min(90, Math.max(1, Math.round(Number(merged.notifyUpcomingDays) || 7)));
  const defaultTheme: 'dark' | 'light' = merged.defaultTheme === 'light' ? 'light' : 'dark';
  const defaultLanguage: 'ar' | 'en' = merged.defaultLanguage === 'en' ? 'en' : 'ar';
  return {
    siteName: clampStrReq(merged.siteName, 120, 'OtakuFlQma'),
    siteDescription: clampStrReq(merged.siteDescription, 400),
    faviconUrl: sanitizeMediaUrl(merged.faviconUrl ?? null, 500_000),
    defaultTheme,
    defaultLanguage,
    showEstimatedDates: Boolean(merged.showEstimatedDates),
    communityVotingDefaultOpen: Boolean(merged.communityVotingDefaultOpen),
    privacyAnonymousNotice: clampStrReq(merged.privacyAnonymousNotice, 300),
    seoTitle: clampStrReq(merged.seoTitle, 160),
    seoDescription: clampStrReq(merged.seoDescription, 400),
    notifyUpcomingDays: days,
    notifyIncompleteArabic: Boolean(merged.notifyIncompleteArabic),
    updatedAt: serverTimestamp(),
  };
}

function buildStrictAnimePayload(
  seasonKey: string,
  animeId: number,
  input: Partial<FirestoreAnimeDoc>
): Record<string, unknown> {
  const normalizedKey = normalizeSeasonKeyStrict(seasonKey);
  const isDeleted = Boolean(input.isDeleted);
  const hidden = isDeleted ? true : Boolean(input.hidden);
  const genres = Array.isArray(input.genres)
    ? input.genres.map((g) => String(g).trim().slice(0, 60)).filter(Boolean).slice(0, 25)
    : [];
  const studios = Array.isArray(input.studios)
    ? input.studios.map((s) => String(s).trim().slice(0, 80)).filter(Boolean).slice(0, 20)
    : [];
  const externalLinks = Array.isArray(input.externalLinks)
    ? input.externalLinks
        .filter((l) => l && typeof l.label === 'string' && typeof l.url === 'string')
        .slice(0, 15)
        .map((l) => {
          const safeUrl = sanitizeExternalLinkUrl(l.url, 500);
          if (!safeUrl) return null;
          return {
            label: l.label.trim().slice(0, 50),
            url: safeUrl,
          };
        })
        .filter((x): x is ExternalLinkItem => Boolean(x))
    : [];
  const clearedFields = Array.isArray(input.clearedFields)
    ? input.clearedFields.map((f) => String(f).trim().slice(0, 40)).filter(Boolean).slice(0, 20)
    : [];

  const validCategories: AnimeCategory[] = ['new', 'new_season', 'sequel', 'movie'];
  const validPrecision: DatePrecision[] = ['exact', 'month', 'year', 'tba'];
  const validWeekdays: WeekdayKey[] = [
    'saturday',
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'tba',
  ];
  const validReview: ContentReviewStatus[] = [
    'draft',
    'in_review',
    'published',
    'needs_update',
    'archived',
  ];

  const category =
    input.category && validCategories.includes(input.category) ? input.category : 'new';
  const datePrecision =
    input.datePrecision && validPrecision.includes(input.datePrecision) ? input.datePrecision : 'tba';
  const weekday =
    input.weekday && validWeekdays.includes(input.weekday) ? input.weekday : 'tba';
  const reviewStatus =
    input.reviewStatus && validReview.includes(input.reviewStatus)
      ? input.reviewStatus
      : 'published';

  const toNullableInt = (val: unknown): number | null => {
    if (val === null || val === undefined || val === '') return null;
    const n = Math.round(Number(val));
    return Number.isFinite(n) ? n : null;
  };

  const scoreVal =
    input.score !== null && input.score !== undefined && Number.isFinite(Number(input.score))
      ? Math.min(100, Math.max(0, Number(input.score)))
      : null;

  const titleRomaji = clampStr(input.titleRomaji, 250);
  const titleEnglish = clampStr(input.titleEnglish, 250);
  const titleNative = clampStr(input.titleNative, 250);
  const arabicTitle = clampStr(input.arabicTitle, 250);
  const arabicSynopsis = clampStr(input.arabicSynopsis, 2500);
  const description = clampStr(input.description, 2500);
  const coverImage = sanitizeMediaUrl(input.coverImage, 1000);
  const bannerImage = sanitizeMediaUrl(input.bannerImage, 1000);
  const episodes = toNullableInt(input.episodes);
  const officialSiteUrl = sanitizeExternalLinkUrl(input.officialSiteUrl, 500);
  const broadcastOverride = clampStr(input.broadcastOverride, 120);

  const nonNullClearedRemovals = new Set<string>();
  if (titleEnglish !== null) nonNullClearedRemovals.add('titleEnglish');
  if (titleNative !== null) nonNullClearedRemovals.add('titleNative');
  if (arabicTitle !== null) nonNullClearedRemovals.add('arabicTitle');
  if (arabicSynopsis !== null) nonNullClearedRemovals.add('arabicSynopsis');
  if (description !== null) nonNullClearedRemovals.add('description');
  if (coverImage !== null) nonNullClearedRemovals.add('coverImage');
  if (bannerImage !== null) nonNullClearedRemovals.add('bannerImage');
  if (episodes !== null) nonNullClearedRemovals.add('episodes');
  if (scoreVal !== null) nonNullClearedRemovals.add('score');
  if (officialSiteUrl !== null) nonNullClearedRemovals.add('officialSiteUrl');
  if (broadcastOverride !== null) nonNullClearedRemovals.add('broadcastOverride');

  const finalClearedFields = Array.from(
    new Set(clearedFields.filter((f) => !nonNullClearedRemovals.has(f)))
  ).slice(0, 20);

  return {
    seasonKey: normalizedKey,
    animeId: Math.round(animeId),
    titleRomaji,
    titleEnglish,
    titleNative,
    arabicTitle,
    arabicSynopsis,
    description,
    coverImage,
    bannerImage,
    format: clampStr(input.format, 40) ?? 'TV',
    category,
    genres,
    studios,
    startYear: toNullableInt(input.startYear),
    startMonth: toNullableInt(input.startMonth),
    startDay: toNullableInt(input.startDay),
    datePrecision,
    weekday,
    episodes,
    episodesEstimated: Boolean(input.episodesEstimated ?? input.episodes == null),
    sourceMaterial: clampStr(input.sourceMaterial, 40),
    productionStatus: clampStr(input.productionStatus, 40),
    popularity: toNullableInt(input.popularity),
    score: scoreVal,
    officialSiteUrl,
    externalLinks,
    broadcastOverride,
    hidden,
    pinned: Boolean(input.pinned),
    reviewStatus,
    dataSource:
      input.dataSource === 'manual' || input.dataSource === 'imported'
        ? input.dataSource
        : 'anilist',
    lastVerifiedAt: clampStr(input.lastVerifiedAt, 40),
    isCustom: Boolean(input.isCustom),
    isDeleted,
    clearedFields: finalClearedFields,
    updatedAt: serverTimestamp(),
  };
}

// ===========================================================================
// Public Reads & Overlays
// ===========================================================================

export async function fetchFirestoreBootstrapOverlay(): Promise<{
  settings: AdminSettings | null;
  siteContent: SiteContentData | null;
  siteConfig: SiteConfigSettings | null;
  seasonsMeta: SeasonMetaRecord[];
}> {
  let settings: AdminSettings | null = null;
  let siteContent: SiteContentData | null = null;
  let siteConfig: SiteConfigSettings | null = null;
  const seasonsMeta: SeasonMetaRecord[] = [];

  try {
    const [settingsSnap, contentSnap, configSnap, seasonsSnap] = await Promise.all([
      getDoc(doc(db, 'site_settings', 'global')),
      getDoc(doc(db, 'site_content', 'global')),
      getDoc(doc(db, 'site_config', 'global')),
      getDocs(query(collection(db, 'seasons_meta'), where('isArchived', '==', false))),
    ]);

    if (settingsSnap.exists()) {
      const d = settingsSnap.data();
      settings = {
        activeSeason: String(d.activeSeason || 'WINTER_2027'),
        nextSeason: String(d.nextSeason || 'SPRING_2027'),
        customLogoUrl: (d.customLogoUrl as string | null) ?? null,
        updatedAt: toIsoString(d.updatedAt),
      };
    }

    if (contentSnap.exists()) {
      const d = contentSnap.data();
      siteContent = {
        ...(DEFAULT_SITE_CONTENT),
        ...(d as Partial<SiteContentData>),
        updatedAt: toIsoString(d.updatedAt),
      };
    }

    if (configSnap.exists()) {
      const d = configSnap.data();
      siteConfig = {
        ...(DEFAULT_SITE_CONFIG),
        ...(d as Partial<SiteConfigSettings>),
        updatedAt: toIsoString(d.updatedAt),
      };
    }

    seasonsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      seasonsMeta.push({
        seasonKey: String(d.seasonKey || docSnap.id),
        seasonName: (d.seasonName as SeasonName) || 'WINTER',
        year: Number(d.year) || 2027,
        labelAr: String(d.labelAr || ''),
        labelEn: String(d.labelEn || ''),
        status: (d.status as SeasonLifecycleStatus) || 'upcoming',
        votingOpen: Boolean(d.votingOpen),
        votingStartAt: (d.votingStartAt as string | null) ?? null,
        votingEndAt: (d.votingEndAt as string | null) ?? null,
        isArchived: Boolean(d.isArchived),
        updatedAt: toIsoString(d.updatedAt),
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.GET, 'site_settings/global');
    }
  }

  return { settings, siteContent, siteConfig, seasonsMeta };
}

export async function fetchFirestoreSeasonRecords(
  seasonKey: string,
  includeHidden = false
): Promise<Map<number, FirestoreAnimeDoc>> {
  const normalizedKey = normalizeSeasonKeyStrict(seasonKey);
  const path = `seasons_meta/${normalizedKey}/anime`;
  const map = new Map<number, FirestoreAnimeDoc>();

  try {
    const colRef = collection(db, 'seasons_meta', normalizedKey, 'anime');
    const q = includeHidden ? query(colRef) : query(colRef, where('hidden', '==', false));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data() as FirestoreAnimeDoc;
      const id = Number(d.animeId || docSnap.id);
      if (Number.isInteger(id) && id > 0) {
        map.set(id, {
          ...d,
          seasonKey: normalizedKey,
          animeId: id,
          clearedFields: Array.isArray(d.clearedFields) ? d.clearedFields : [],
          genres: Array.isArray(d.genres) ? d.genres : [],
          studios: Array.isArray(d.studios) ? d.studios : [],
          externalLinks: Array.isArray(d.externalLinks) ? d.externalLinks : [],
          updatedAt: toIsoString(d.updatedAt),
        });
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }

  return map;
}

export function mergeSeasonResponseWithFirestore(
  base: SeasonDataResponse,
  fsRecords: Map<number, FirestoreAnimeDoc>,
  includeHidden: boolean
): SeasonDataResponse {
  if (fsRecords.size === 0) return base;

  const { season, year } = parseSeasonKey(base.seasonKey);
  const mergedMap = new Map<number, AnimeItem>();

  for (const item of base.items) {
    const rec = fsRecords.get(item.id);
    if (!rec) {
      if (includeHidden || !item.hidden) {
        mergedMap.set(item.id, item);
      }
      continue;
    }

    if (rec.isDeleted) continue;

    const cleared = new Set(rec.clearedFields || []);
    const startDate = {
      year: rec.startYear ?? item.startDate.year,
      month: rec.startMonth ?? item.startDate.month,
      day: rec.startDay ?? item.startDate.day,
    };

    const merged: AnimeItem = {
      ...item,
      title: {
        romaji: rec.titleRomaji ?? item.title.romaji,
        english: cleared.has('titleEnglish')
          ? null
          : rec.titleEnglish !== null
            ? rec.titleEnglish
            : item.title.english,
        native: cleared.has('titleNative')
          ? null
          : rec.titleNative !== null
            ? rec.titleNative
            : item.title.native,
      },
      arabicTitle: cleared.has('arabicTitle')
        ? null
        : rec.arabicTitle !== null
          ? rec.arabicTitle
          : item.arabicTitle,
      arabicSynopsis: cleared.has('arabicSynopsis')
        ? null
        : rec.arabicSynopsis !== null
          ? rec.arabicSynopsis
          : item.arabicSynopsis,
      description: cleared.has('description')
        ? null
        : rec.description !== null
          ? rec.description
          : item.description,
      coverImage: cleared.has('coverImage')
        ? null
        : rec.coverImage !== null
          ? rec.coverImage
          : item.coverImage,
      bannerImage: cleared.has('bannerImage')
        ? null
        : rec.bannerImage !== null
          ? rec.bannerImage
          : item.bannerImage,
      format: rec.format ?? item.format,
      category: rec.category ?? item.category,
      genres: rec.genres.length > 0 ? rec.genres : item.genres,
      studios: rec.studios.length > 0 ? rec.studios : item.studios,
      startDate,
      datePrecision: rec.datePrecision ?? item.datePrecision,
      weekday: rec.weekday ?? deriveWeekday(startDate, item.nextAiringAt),
      episodes: cleared.has('episodes')
        ? null
        : rec.episodes !== null
          ? rec.episodes
          : item.episodes,
      episodesEstimated: rec.episodesEstimated,
      sourceMaterial: rec.sourceMaterial ?? item.sourceMaterial,
      productionStatus: rec.productionStatus ?? item.productionStatus,
      popularity: rec.popularity ?? item.popularity,
      score: cleared.has('score') ? null : rec.score !== null ? rec.score : item.score,
      officialSiteUrl: cleared.has('officialSiteUrl')
        ? null
        : rec.officialSiteUrl !== null
          ? rec.officialSiteUrl
          : item.officialSiteUrl,
      externalLinks: rec.externalLinks.length > 0 ? rec.externalLinks : item.externalLinks,
      broadcastOverride: cleared.has('broadcastOverride')
        ? null
        : rec.broadcastOverride !== null
          ? rec.broadcastOverride
          : item.broadcastOverride,
      hidden: rec.hidden,
      pinned: rec.pinned,
      reviewStatus: rec.reviewStatus ?? item.reviewStatus,
      dataSource: rec.dataSource ?? item.dataSource,
      lastVerifiedAt: rec.lastVerifiedAt ?? item.lastVerifiedAt,
      isCustom: rec.isCustom || item.isCustom,
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : item.updatedAt,
    };

    if (includeHidden || !merged.hidden) {
      mergedMap.set(item.id, merged);
    }
  }

  for (const [animeId, rec] of fsRecords.entries()) {
    if (mergedMap.has(animeId) || rec.isDeleted) continue;
    if (!includeHidden && rec.hidden) continue;

    const startDate = {
      year: rec.startYear,
      month: rec.startMonth,
      day: rec.startDay,
    };

    mergedMap.set(animeId, {
      id: animeId,
      title: {
        romaji: rec.titleRomaji || rec.titleEnglish || rec.arabicTitle || `Anime #${animeId}`,
        english: rec.titleEnglish,
        native: rec.titleNative,
      },
      arabicTitle: rec.arabicTitle,
      arabicSynopsis: rec.arabicSynopsis,
      description: rec.description,
      format: rec.format || 'TV',
      category: rec.category || 'new',
      genres: rec.genres || [],
      studios: rec.studios || [],
      startDate,
      datePrecision: rec.datePrecision || 'tba',
      weekday: rec.weekday || deriveWeekday(startDate, null),
      episodes: rec.episodes,
      episodesEstimated: rec.episodesEstimated,
      season,
      seasonYear: year,
      status: rec.productionStatus || 'NOT_YET_RELEASED',
      coverImage: rec.coverImage,
      bannerImage: rec.bannerImage,
      popularity: rec.popularity ?? 5000,
      nextAiringAt: null,
      hidden: rec.hidden,
      pinned: rec.pinned,
      broadcastOverride: rec.broadcastOverride,
      sourceMaterial: rec.sourceMaterial,
      productionStatus: rec.productionStatus,
      officialSiteUrl: rec.officialSiteUrl,
      externalLinks: rec.externalLinks || [],
      score: rec.score,
      reviewStatus: rec.reviewStatus || 'published',
      dataSource: rec.dataSource || 'manual',
      lastVerifiedAt: rec.lastVerifiedAt,
      isCustom: rec.isCustom,
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
    });
  }

  const items = Array.from(mergedMap.values()).sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return (b.popularity || 0) - (a.popularity || 0);
  });

  return {
    ...base,
    items,
    totalBeforeOverrides: Math.max(base.totalBeforeOverrides, items.length),
  };
}

// ===========================================================================
// Authenticated Admin Writes
// ===========================================================================

export async function saveAnimeRecordToFirestore(
  seasonKey: string,
  animeId: number,
  input: Partial<FirestoreAnimeDoc>,
  logSummary?: string
): Promise<void> {
  const normalizedKey = normalizeSeasonKeyStrict(seasonKey);
  await ensureFirestoreSeasonMeta(normalizedKey);
  const path = `seasons_meta/${normalizedKey}/anime/${animeId}`;
  try {
    const existingSnap = await getDoc(doc(db, 'seasons_meta', normalizedKey, 'anime', String(animeId)));
    const existingData = existingSnap.exists() ? (existingSnap.data() as Partial<FirestoreAnimeDoc>) : {};
    const payload = buildStrictAnimePayload(normalizedKey, animeId, {
      ...existingData,
      ...input,
    });
    await setDoc(doc(db, 'seasons_meta', normalizedKey, 'anime', String(animeId)), payload);
    if (logSummary) {
      await logActivityToFirestore({
        actionType: input.isDeleted ? 'anime_delete' : existingSnap.exists() ? 'anime_update' : 'anime_create',
        entityType: 'anime',
        entityId: String(animeId),
        summary: logSummary,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function bulkUpdateAnimeInFirestore(
  seasonKey: string,
  itemsToWrite: Array<{ animeId: number; patch: Partial<FirestoreAnimeDoc> }>,
  summary: string
): Promise<void> {
  const normalizedKey = normalizeSeasonKeyStrict(seasonKey);
  await ensureFirestoreSeasonMeta(normalizedKey);
  const path = `seasons_meta/${normalizedKey}/anime`;
  try {
    const existingMap = await fetchFirestoreSeasonRecords(normalizedKey, true);
    const batch = writeBatch(db);
    for (const entry of itemsToWrite) {
      const existingData = existingMap.get(entry.animeId) || {};
      const payload = buildStrictAnimePayload(normalizedKey, entry.animeId, {
        ...existingData,
        ...entry.patch,
      });
      batch.set(doc(db, 'seasons_meta', normalizedKey, 'anime', String(entry.animeId)), payload);
    }
    await batch.commit();
    await logActivityToFirestore({
      actionType: 'anime_bulk',
      entityType: 'anime',
      entityId: normalizedKey,
      summary,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function clearFirestoreSeasonAnimeRecords(seasonKey: string): Promise<number> {
  const normalizedKey = normalizeSeasonKeyStrict(seasonKey);
  const path = `seasons_meta/${normalizedKey}/anime`;
  try {
    const snap = await getDocs(collection(db, 'seasons_meta', normalizedKey, 'anime'));
    if (snap.empty) return 0;
    const docs = snap.docs;
    let count = 0;
    for (let i = 0; i < docs.length; i += 350) {
      const chunk = docs.slice(i, i + 350);
      const batch = writeBatch(db);
      for (const docSnap of chunk) {
        batch.update(docSnap.ref, {
          isDeleted: true,
          hidden: true,
          reviewStatus: 'archived',
          updatedAt: serverTimestamp(),
        });
        count++;
      }
      await batch.commit();
    }
    await logActivityToFirestore({
      actionType: 'anime_clear',
      entityType: 'anime',
      entityId: normalizedKey,
      summary: `تصفير واستبدال أنميات موسم ${normalizedKey} (${count} عمل)`,
    });
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return 0;
  }
}

export async function saveSeasonMetaToFirestore(
  meta: Partial<SeasonMetaRecord> & { seasonKey: string },
  setAsActive = false
): Promise<SeasonMetaRecord> {
  const normalizedKey = normalizeSeasonKeyStrict(meta.seasonKey);
  const { season, year } = parseSeasonKey(normalizedKey);
  const formatted = formatSeasonOption(season, year);
  const path = `seasons_meta/${normalizedKey}`;

  try {
    const ref = doc(db, 'seasons_meta', normalizedKey);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as Partial<SeasonMetaRecord>) : {};

    const nextDoc = {
      seasonKey: normalizedKey,
      seasonName: existing.seasonName || meta.seasonName || season,
      year: existing.year || meta.year || year,
      labelAr: clampStrReq(meta.labelAr ?? existing.labelAr ?? formatted.labelAr, 60, formatted.labelAr),
      labelEn: clampStrReq(meta.labelEn ?? existing.labelEn ?? formatted.labelEn, 60, formatted.labelEn),
      status: (meta.status ?? existing.status ?? 'upcoming') as SeasonLifecycleStatus,
      votingOpen: meta.votingOpen !== undefined ? Boolean(meta.votingOpen) : Boolean(existing.votingOpen ?? true),
      votingStartAt:
        meta.votingStartAt !== undefined
          ? clampStr(meta.votingStartAt, 40)
          : clampStr(existing.votingStartAt ?? null, 40),
      votingEndAt:
        meta.votingEndAt !== undefined
          ? clampStr(meta.votingEndAt, 40)
          : clampStr(existing.votingEndAt ?? null, 40),
      isArchived: meta.isArchived !== undefined ? Boolean(meta.isArchived) : Boolean(existing.isArchived ?? false),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, nextDoc);

    if (setAsActive) {
      await saveSiteSettingsToFirestore({ activeSeason: normalizedKey });
    }

    await logActivityToFirestore({
      actionType: snap.exists() ? 'season_update' : 'season_create',
      entityType: 'season',
      entityId: normalizedKey,
      summary: `${snap.exists() ? 'تحديث' : 'إنشاء'} موسم ${nextDoc.labelAr} (${normalizedKey})`,
    });

    return {
      ...nextDoc,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSiteSettingsToFirestore(
  patch: Partial<AdminSettings>
): Promise<AdminSettings> {
  const path = 'site_settings/global';
  try {
    const ref = doc(db, 'site_settings', 'global');
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as AdminSettings) : undefined;
    const payload = buildStrictSettingsPayload(patch, existing);
    await setDoc(ref, payload);
    await logActivityToFirestore({
      actionType: 'settings_update',
      entityType: 'settings',
      entityId: 'global',
      summary: `تحديث إعدادات الموقع في Firestore (${payload.activeSeason})`,
    });
    return {
      activeSeason: payload.activeSeason,
      nextSeason: payload.nextSeason,
      customLogoUrl: payload.customLogoUrl,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSiteContentToFirestore(
  patch: Partial<SiteContentData>
): Promise<SiteContentData> {
  const path = 'site_content/global';
  try {
    const ref = doc(db, 'site_content', 'global');
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as SiteContentData) : undefined;
    const payload = buildStrictContentPayload(patch, existing);
    await setDoc(ref, payload);
    await logActivityToFirestore({
      actionType: 'content_update',
      entityType: 'content',
      entityId: 'global',
      summary: 'تحديث وحفظ محتوى صفحات الموقع في Firestore',
    });
    return {
      ...payload,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSiteConfigToFirestore(
  patch: Partial<SiteConfigSettings>
): Promise<SiteConfigSettings> {
  const path = 'site_config/global';
  try {
    const ref = doc(db, 'site_config', 'global');
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as SiteConfigSettings) : undefined;
    const payload = buildStrictConfigPayload(patch, existing);
    await setDoc(ref, payload);
    return {
      ...payload,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listAllFirestoreSeasons(): Promise<SeasonMetaRecord[]> {
  const path = 'seasons_meta';
  try {
    const snap = await getDocs(collection(db, 'seasons_meta'));
    const list: SeasonMetaRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      list.push({
        seasonKey: String(d.seasonKey || docSnap.id),
        seasonName: (d.seasonName as SeasonName) || 'WINTER',
        year: Number(d.year) || 2027,
        labelAr: String(d.labelAr || ''),
        labelEn: String(d.labelEn || ''),
        status: (d.status as SeasonLifecycleStatus) || 'upcoming',
        votingOpen: Boolean(d.votingOpen),
        votingStartAt: (d.votingStartAt as string | null) ?? null,
        votingEndAt: (d.votingEndAt as string | null) ?? null,
        isArchived: Boolean(d.isArchived),
        updatedAt: toIsoString(d.updatedAt),
      });
    });

    if (list.length === 0) {
      return buildAvailableSeasons(2027, 3).map((s) => ({
        seasonKey: s.key,
        seasonName: s.season,
        year: s.year,
        labelAr: s.labelAr,
        labelEn: s.labelEn,
        status: 'upcoming',
        votingOpen: true,
        votingStartAt: null,
        votingEndAt: null,
        isArchived: false,
        updatedAt: new Date().toISOString(),
      }));
    }

    return list.sort((a, b) => b.year - a.year || a.seasonKey.localeCompare(b.seasonKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchFirestoreActivityLogs(options?: {
  actionType?: string;
  search?: string;
  limitCount?: number;
}): Promise<{ items: ActivityLogEntry[]; total: number }> {
  const path = 'activity_logs';
  try {
    const q = query(
      collection(db, 'activity_logs'),
      orderBy('createdAt', 'desc'),
      limit(options?.limitCount || 100)
    );
    const snap = await getDocs(q);
    let items: ActivityLogEntry[] = snap.docs.map((docSnap, idx) => {
      const d = docSnap.data();
      return {
        id: idx + 1,
        actorUsername: String(d.actorUsername || 'admin'),
        actorRole: String(d.actorRole || 'admin'),
        actionType: String(d.actionType || ''),
        entityType: String(d.entityType || ''),
        entityId: (d.entityId as string | null) ?? null,
        summary: String(d.summary || ''),
        detailsJson: null,
        createdAt: toIsoString(d.createdAt),
      };
    });

    if (options?.actionType) {
      items = items.filter((i) => i.actionType === options.actionType);
    }
    if (options?.search) {
      const term = options.search.toLowerCase();
      items = items.filter(
        (i) =>
          i.summary.toLowerCase().includes(term) ||
          i.actorUsername.toLowerCase().includes(term)
      );
    }

    return { items, total: items.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchFirestoreCommunityStats(
  seasonKey: string
): Promise<CommunityStats | null> {
  const normalizedKey = normalizeSeasonKeyStrict(seasonKey);
  const path = `community_stats/${normalizedKey}`;
  try {
    const snap = await getDoc(doc(db, 'community_stats', normalizedKey));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      seasonKey: normalizedKey,
      totalParticipants: Number(d.totalParticipants) || 0,
      totalSelections: Number(d.totalSelections) || 0,
      lastUpdatedAt: (d.lastUpdatedAt as string | null) ?? toIsoString(d.updatedAt),
      topPicks: Array.isArray(d.counts) ? (d.counts as CommunityPickRank[]).slice(0, 10) : [],
      allRankings: Array.isArray(d.counts) ? (d.counts as CommunityPickRank[]) : [],
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    return null;
  }
}

export async function saveCommunityStatsToFirestore(stats: CommunityStats): Promise<void> {
  if (!isFirebaseAdminSignedIn()) return;
  const normalizedKey = normalizeSeasonKeyStrict(stats.seasonKey);
  const path = `community_stats/${normalizedKey}`;
  try {
    await setDoc(doc(db, 'community_stats', normalizedKey), {
      seasonKey: normalizedKey,
      totalParticipants: Math.max(0, Math.round(stats.totalParticipants || 0)),
      totalSelections: Math.max(0, Math.round(stats.totalSelections || 0)),
      counts: (stats.allRankings || []).slice(0, 200),
      lastUpdatedAt: stats.lastUpdatedAt || new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function exportFirestoreSnapshot(): Promise<Record<string, unknown>> {
  const bootstrap = await fetchFirestoreBootstrapOverlay();
  const allSeasons = await listAllFirestoreSeasons();
  const animeRecords: FirestoreAnimeDoc[] = [];

  for (const s of allSeasons) {
    const map = await fetchFirestoreSeasonRecords(s.seasonKey, true);
    for (const rec of map.values()) {
      animeRecords.push(rec);
    }
  }

  return {
    exportedAt: new Date().toISOString(),
    source: 'firebase-firestore',
    version: 2,
    adminSettings: bootstrap.settings,
    seasonsMeta: allSeasons,
    siteContent: bootstrap.siteContent,
    siteConfig: bootstrap.siteConfig,
    animeRecords,
  };
}

export function normalizeImportedAnimeForFirestore(
  rec: Record<string, unknown>,
  fallbackSeasonKey?: string
): {
  seasonKey: string;
  animeId: number;
  patch: Partial<FirestoreAnimeDoc>;
} | null {
  const seasonFromPair =
    typeof rec.season === 'string' && rec.seasonYear
      ? `${rec.season}_${rec.seasonYear}`
      : '';
  const rawSeasonKey = String(
    rec.seasonKey || rec.season_key || seasonFromPair || fallbackSeasonKey || ''
  ).trim();
  if (!rawSeasonKey) return null;

  const seasonKey = normalizeSeasonKeyStrict(rawSeasonKey);
  const animeId = Number(rec.animeId ?? rec.anime_id ?? rec.id);
  if (!Number.isInteger(animeId) || animeId <= 0) return null;

  const titleObj =
    rec.title && typeof rec.title === 'object'
      ? (rec.title as { romaji?: unknown; english?: unknown; native?: unknown })
      : null;
  const startDateObj =
    rec.startDate && typeof rec.startDate === 'object'
      ? (rec.startDate as { year?: unknown; month?: unknown; day?: unknown })
      : null;

  let genres: string[] = [];
  let studios: string[] = [];
  let externalLinks: ExternalLinkItem[] = [];
  let clearedFields: string[] = [];

  if (Array.isArray(rec.genres)) genres = rec.genres as string[];
  else if (typeof rec.genres_json === 'string') {
    try { genres = JSON.parse(rec.genres_json); } catch { genres = []; }
  }

  if (Array.isArray(rec.studios)) studios = rec.studios as string[];
  else if (typeof rec.studios_json === 'string') {
    try { studios = JSON.parse(rec.studios_json); } catch { studios = []; }
  }

  if (Array.isArray(rec.externalLinks)) externalLinks = rec.externalLinks as ExternalLinkItem[];
  else if (typeof rec.external_links_json === 'string') {
    try { externalLinks = JSON.parse(rec.external_links_json); } catch { externalLinks = []; }
  }

  if (Array.isArray(rec.clearedFields)) clearedFields = rec.clearedFields as string[];
  else if (typeof rec.cleared_fields_json === 'string') {
    try { clearedFields = JSON.parse(rec.cleared_fields_json); } catch { clearedFields = []; }
  }

  const titleRomaji =
    (rec.titleRomaji ?? rec.title_romaji ?? titleObj?.romaji ?? null) as string | null;
  const titleEnglish =
    (rec.titleEnglish ?? rec.title_english ?? titleObj?.english ?? null) as string | null;
  const titleNative =
    (rec.titleNative ?? rec.title_native ?? titleObj?.native ?? null) as string | null;
  const arabicTitle =
    (rec.arabicTitle ?? rec.arabic_title ?? null) as string | null;
  const arabicSynopsis =
    (rec.arabicSynopsis ?? rec.arabic_synopsis ?? null) as string | null;

  const startYear = (rec.startYear ?? rec.start_year ?? startDateObj?.year ?? null) as number | null;
  const startMonth = (rec.startMonth ?? rec.start_month ?? startDateObj?.month ?? null) as number | null;
  const startDay = (rec.startDay ?? rec.start_day ?? startDateObj?.day ?? null) as number | null;

  const isCustomVal =
    rec.isCustom !== undefined || rec.is_custom !== undefined
      ? Boolean(rec.isCustom ?? rec.is_custom)
      : animeId >= 9_000_000;

  return {
    seasonKey,
    animeId,
    patch: {
      titleRomaji: titleRomaji ?? titleEnglish ?? arabicTitle ?? null,
      titleEnglish,
      titleNative,
      arabicTitle,
      arabicSynopsis,
      description: (rec.description ?? null) as string | null,
      coverImage: (rec.coverImage ?? rec.cover_image ?? null) as string | null,
      bannerImage: (rec.bannerImage ?? rec.banner_image ?? null) as string | null,
      format: (rec.format ?? 'TV') as string | null,
      category: (rec.category ?? 'new') as AnimeCategory,
      genres,
      studios,
      startYear,
      startMonth,
      startDay,
      datePrecision: (rec.datePrecision ?? rec.date_precision ?? 'tba') as DatePrecision,
      weekday: (rec.weekday ?? 'tba') as WeekdayKey,
      episodes: (rec.episodes ?? null) as number | null,
      episodesEstimated: Boolean(rec.episodesEstimated ?? rec.episodes_estimated ?? rec.episodes == null),
      sourceMaterial: (rec.sourceMaterial ?? rec.source_material ?? null) as string | null,
      productionStatus: (rec.productionStatus ?? rec.production_status ?? null) as string | null,
      popularity: (rec.popularity ?? null) as number | null,
      score: (rec.score ?? null) as number | null,
      officialSiteUrl: (rec.officialSiteUrl ?? rec.official_site_url ?? null) as string | null,
      externalLinks,
      broadcastOverride: (rec.broadcastOverride ?? rec.broadcast_override ?? null) as string | null,
      hidden: Boolean(rec.hidden),
      pinned: Boolean(rec.pinned),
      reviewStatus: (rec.reviewStatus ?? rec.review_status ?? 'published') as ContentReviewStatus,
      dataSource: (rec.dataSource ?? rec.data_source ?? 'imported') as 'anilist' | 'manual' | 'imported',
      lastVerifiedAt: (rec.lastVerifiedAt ?? rec.last_verified_at ?? null) as string | null,
      isCustom: isCustomVal,
      isDeleted: Boolean(rec.isDeleted ?? rec.is_deleted),
      clearedFields,
    },
  };
}

export async function restoreFirestoreSnapshot(
  snapshot: {
    adminSettings?: Partial<AdminSettings>;
    seasonsMeta?: SeasonMetaRecord[];
    siteContent?: Partial<SiteContentData>;
    siteConfig?: Partial<SiteConfigSettings>;
    animeRecords?: Array<Record<string, unknown>>;
  },
  options?: {
    skipDuplicates?: boolean;
    replaceSeasonData?: boolean;
    defaultSeasonKey?: string;
  }
): Promise<{ restoredRecords: number; skippedRecords: number; restoredSeasons: number }> {
  let restoredRecords = 0;
  let skippedRecords = 0;
  let restoredSeasons = 0;

  if (snapshot.adminSettings) {
    await saveSiteSettingsToFirestore(snapshot.adminSettings);
  }
  if (snapshot.siteContent) {
    await saveSiteContentToFirestore(snapshot.siteContent);
  }
  if (snapshot.siteConfig) {
    await saveSiteConfigToFirestore(snapshot.siteConfig);
  }
  if (Array.isArray(snapshot.seasonsMeta)) {
    for (const sm of snapshot.seasonsMeta) {
      if (!sm?.seasonKey) continue;
      await saveSeasonMetaToFirestore(sm, false);
      restoredSeasons++;
    }
  }
  if (Array.isArray(snapshot.animeRecords)) {
    const bySeason = new Map<
      string,
      Array<{ animeId: number; patch: Partial<FirestoreAnimeDoc> }>
    >();
    const seenBatchIds = new Set<string>();

    for (const rec of snapshot.animeRecords) {
      const normalized = normalizeImportedAnimeForFirestore(rec, options?.defaultSeasonKey);
      if (!normalized) {
        skippedRecords++;
        continue;
      }

      const batchKey = `${normalized.seasonKey}:${normalized.animeId}`;
      if (seenBatchIds.has(batchKey) && options?.skipDuplicates) {
        skippedRecords++;
        continue;
      }
      seenBatchIds.add(batchKey);

      const list = bySeason.get(normalized.seasonKey) || [];
      list.push({ animeId: normalized.animeId, patch: normalized.patch });
      bySeason.set(normalized.seasonKey, list);
    }

    for (const [seasonKey, entries] of bySeason.entries()) {
      await ensureFirestoreSeasonMeta(seasonKey);
      const existingMap = await fetchFirestoreSeasonRecords(seasonKey, true);
      const path = `seasons_meta/${seasonKey}/anime`;

      const toWrite: Array<{ animeId: number; payload: Record<string, unknown> }> = [];
      for (const entry of entries) {
        const existingData = existingMap.get(entry.animeId);
        if (
          existingData &&
          !existingData.isDeleted &&
          options?.skipDuplicates &&
          !options?.replaceSeasonData
        ) {
          skippedRecords++;
          continue;
        }
        const payload = buildStrictAnimePayload(seasonKey, entry.animeId, {
          ...(existingData || {}),
          ...entry.patch,
        });
        toWrite.push({ animeId: entry.animeId, payload });
      }

      try {
        for (let i = 0; i < toWrite.length; i += 350) {
          const chunk = toWrite.slice(i, i + 350);
          const batch = writeBatch(db);
          for (const item of chunk) {
            batch.set(doc(db, 'seasons_meta', seasonKey, 'anime', String(item.animeId)), item.payload);
          }
          await batch.commit();
          restoredRecords += chunk.length;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }
  }

  await logActivityToFirestore({
    actionType: options?.replaceSeasonData ? 'anime_replace' : 'backup_restore',
    entityType: 'database',
    summary: `استعادة/استيراد إلى Firestore (${restoredRecords} سجل أنمي، تخطي ${skippedRecords}، ${restoredSeasons} موسم)`,
  });

  return { restoredRecords, skippedRecords, restoredSeasons };
}

export async function buildFirestoreOverviewAnalytics(
  timeframe: '7d' | '30d' | '90d' | 'all',
  activeSeasonKey: string,
  seasonItems: AnimeItem[],
  seasonsMeta: SeasonMetaRecord[]
): Promise<AdminOverviewAnalytics> {
  const logsRes = await fetchFirestoreActivityLogs({ limitCount: 15 });
  const visible = seasonItems.filter((i) => !i.hidden);

  const catCounts = new Map<string, number>();
  const statusCounts = new Map<string, number>();
  let upcoming = 0;
  let completed = 0;
  let postponed = 0;
  let pendingReviewCount = 0;
  let needsUpdateCount = 0;

  for (const item of seasonItems) {
    catCounts.set(item.category, (catCounts.get(item.category) || 0) + 1);
    const st = item.productionStatus || item.status || 'NOT_YET_RELEASED';
    statusCounts.set(st, (statusCounts.get(st) || 0) + 1);
    if (st === 'NOT_YET_RELEASED') upcoming++;
    else if (st === 'FINISHED') completed++;
    else if (st === 'CANCELLED' || st === 'HIATUS') postponed++;
    if (item.reviewStatus === 'in_review' || item.reviewStatus === 'draft') pendingReviewCount++;
    if (item.reviewStatus === 'needs_update') needsUpdateCount++;
  }

  return {
    timeframe,
    kpis: {
      totalAnime: seasonItems.length,
      currentSeasonAnime: visible.length,
      upcomingAnime: upcoming,
      completedAnime: completed,
      postponedOrCancelledAnime: postponed,
      totalCommunityVotes: 0,
      totalParticipants: 0,
      pendingReviewCount,
      needsUpdateCount,
    },
    charts: {
      categoryDistribution: Array.from(catCounts.entries()).map(([key, count]) => ({
        key,
        label: key,
        count,
      })),
      statusDistribution: Array.from(statusCounts.entries()).map(([key, count]) => ({
        key,
        label: key,
        count,
      })),
      seasonComparison: seasonsMeta.slice(0, 6).map((s) => ({
        seasonKey: s.seasonKey,
        label: s.labelAr,
        animeCount: s.seasonKey === activeSeasonKey ? seasonItems.length : 0,
        votesCount: 0,
        participantsCount: 0,
      })),
      votingTimeline: [],
      databaseGrowth: [
        { label: activeSeasonKey, count: seasonItems.length },
      ],
    },
    latestAnime: [...seasonItems].slice(0, 6),
    latestEdits: logsRes.items,
    mostPopularAnime: [...visible].sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 6),
    mostWishlistedAnime: [],
  };
}

// ===========================================================================
// Authenticated User Personal Wishlist Sync
// ===========================================================================

export async function loadUserWishlistFromFirestore(seasonKey: string): Promise<number[] | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  const normalizedKey = normalizeSeasonKeyStrict(seasonKey);
  const path = `user_wishlists/${user.uid}/seasons/${normalizedKey}`;
  try {
    const snap = await getDoc(doc(db, 'user_wishlists', user.uid, 'seasons', normalizedKey));
    if (!snap.exists()) return null;
    const d = snap.data() as { animeIds?: unknown };
    if (!Array.isArray(d.animeIds)) return null;
    return d.animeIds.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    return null;
  }
}

export async function syncUserWishlistToFirestore(
  seasonKey: string,
  animeIds: number[]
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const normalizedKey = normalizeSeasonKeyStrict(seasonKey);
  const path = `user_wishlists/${user.uid}/seasons/${normalizedKey}`;
  try {
    const cleanIds = animeIds
      .map((n) => Math.round(Number(n)))
      .filter((n) => Number.isInteger(n) && n > 0)
      .slice(0, 100);
    await setDoc(doc(db, 'user_wishlists', user.uid, 'seasons', normalizedKey), {
      userId: user.uid,
      seasonKey: normalizedKey,
      animeIds: cleanIds,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export function buildAnimeItemLabel(item: AnimeItem): string {
  return getDisplayTitle(item).primary;
}
