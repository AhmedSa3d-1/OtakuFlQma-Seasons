import { ArrowLeft, Check, Copy, Crown, ExternalLink, Megaphone, Share2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { AboutSection } from './components/AboutSection';
import { CommunitySection } from './components/CommunitySection';
import { FeaturedAnimeSection } from './components/FeaturedAnimeSection';
import { FloatingBottomNav } from './components/FloatingBottomNav';
import { HeroSection } from './components/HeroSection';
import { Navbar, type AppView } from './components/Navbar';
import { parseAppUrlState, syncUrlQueryParams, buildViewSeoMetadata, applySeoMetadataToDocument } from './utils/seo';

function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  chunkKey: string
) {
  return lazy(async () => {
    try {
      const mod = await factory();
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem(`lazy_retry_${chunkKey}`);
        } catch {
          // Ignore storage errors
        }
      }
      return mod;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isChunkError =
        msg.includes('Failed to fetch dynamically imported module') ||
        msg.includes('Importing a module script failed') ||
        msg.includes('Loading chunk') ||
        msg.includes('ChunkLoadError');

      if (isChunkError && typeof window !== 'undefined') {
        const storageKey = `lazy_retry_${chunkKey}`;
        let alreadyRetried = false;
        try {
          alreadyRetried = window.sessionStorage.getItem(storageKey) === '1';
          if (!alreadyRetried) {
            window.sessionStorage.setItem(storageKey, '1');
            window.location.reload();
            return await new Promise<{ default: T }>(() => {});
          }
        } catch {
          // Fall through to rethrow
        }
      }
      throw err;
    }
  });
}

const ExploreView = lazyWithRetry(() => import('./components/ExploreView').then((m) => ({ default: m.ExploreView })), 'explore');
const ScheduleView = lazyWithRetry(() => import('./components/ScheduleView').then((m) => ({ default: m.ScheduleView })), 'schedule');
const WishlistAndStoryView = lazyWithRetry(() => import('./components/WishlistAndStoryView').then((m) => ({ default: m.WishlistAndStoryView })), 'wishlist');
const RankingsView = lazyWithRetry(() => import('./components/RankingsView').then((m) => ({ default: m.RankingsView })), 'rankings');
const AdminDashboardView = lazyWithRetry(() => import('./components/AdminDashboardView').then((m) => ({ default: m.AdminDashboardView })), 'admin');
const AnimeDetailModal = lazyWithRetry(() => import('./components/AnimeDetailModal').then((m) => ({ default: m.AnimeDetailModal })), 'anime-detail');
const PublicInfoModal = lazyWithRetry(() => import('./components/PublicInfoModal').then((m) => ({ default: m.PublicInfoModal })), 'public-info');
import type { PublicDocType } from './components/PublicInfoModal';
import type {
  AdminSettings,
  AnimeItem,
  CommunityStats,
  SiteConfigSettings,
  SiteContentData,
} from './types/anime';
import { testConnection } from './firebase';
import { useFirebaseAuth } from './firebase/FirebaseProvider';
import {
  loadUserWishlistFromFirestore,
  syncUserWishlistToFirestore,
} from './firebase/firestoreStore';
import {
  fetchBootstrap,
  fetchCommunityStats,
  fetchSeasonData,
  StaticBackendUnavailableError,
  syncCommunityPicks,
} from './utils/api';
import { moveWishlistItem, toggleWishlistId } from './utils/animeFilter';
import { reconcileCommunityStatsWithSeasonItems } from './utils/communityFilter';
import { formatSeasonOption, parseSeasonKey, type SeasonOption } from './utils/season';
import {
  getOrCreateParticipantId,
  loadSeasonWishlist,
  loadThemePreference,
  saveSeasonWishlist,
  saveThemePreference,
  type ThemeMode,
} from './utils/storage';
import {
  buildWhatsAppIntentUrl,
  buildWishlistShareUrl,
  buildWishlistSummaryText,
  buildXIntentUrl,
  parseSharedWishlistFromUrl,
} from './utils/wishlistShare';
import { sanitizeMediaUrl } from './utils/urlSanitize';

const DEFAULT_SEASONS = [formatSeasonOption('WINTER', 2027)];
const DEFAULT_SETTINGS: AdminSettings = {
  activeSeason: 'WINTER_2027',
  nextSeason: 'WINTER_2027',
  customLogoUrl: null,
  updatedAt: new Date().toISOString(),
};

const EMPTY_COMMUNITY: CommunityStats = {
  seasonKey: 'WINTER_2027',
  totalParticipants: 0,
  totalSelections: 0,
  lastUpdatedAt: null,
  topPicks: [],
  allRankings: [],
};

function sanitizeHttpLink(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const initialUrlState = useMemo(
    () => (typeof window !== 'undefined' ? parseAppUrlState(window.location.search) : { view: null, seasonKey: null, animeId: null, hasSharedPicks: false }),
    []
  );
  const initialShared = useMemo(
    () => (typeof window !== 'undefined' ? parseSharedWishlistFromUrl(window.location.search) : null),
    []
  );

  const [view, setView] = useState<AppView>(() => initialShared ? 'wishlist' : (initialUrlState.view || 'home'));
  const [seasons, setSeasons] = useState<SeasonOption[]>(DEFAULT_SEASONS);
  const [settings, setSettings] = useState<AdminSettings>(DEFAULT_SETTINGS);
  const [siteContent, setSiteContent] = useState<SiteContentData | undefined>(undefined);
  const [siteConfig, setSiteConfig] = useState<SiteConfigSettings | undefined>(undefined);
  const [selectedSeasonKey, setSelectedSeasonKey] = useState<string>(
    () => initialShared?.seasonKey || initialUrlState.seasonKey || 'WINTER_2027'
  );
  const [pendingAnimeId, setPendingAnimeId] = useState<number | null>(() => initialUrlState.animeId);

  const [seasonItems, setSeasonItems] = useState<AnimeItem[]>([]);
  const [seasonLoading, setSeasonLoading] = useState(true);
  const [seasonError, setSeasonError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);

  const [wishlistIds, setWishlistIds] = useState<number[]>(() =>
    initialShared ? initialShared.picks : loadSeasonWishlist(initialUrlState.seasonKey || 'WINTER_2027')
  );
  const [communityStats, setCommunityStats] = useState<CommunityStats>(EMPTY_COMMUNITY);
  const [communityLoading, setCommunityLoading] = useState(true);
  const [communityError, setCommunityError] = useState<string | null>(null);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [communityNotice, setCommunityNotice] = useState<string | null>(null);

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [seasonReloadTick, setSeasonReloadTick] = useState(0);
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [activePublicDoc, setActivePublicDoc] = useState<PublicDocType | null>(null);
  const [homeInspectedAnime, setHomeInspectedAnime] = useState<AnimeItem | null>(null);
  const [focusSearchTrigger, setFocusSearchTrigger] = useState(0);
  const [searchNavActive, setSearchNavActive] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [copiedShareMode, setCopiedShareMode] = useState<'summary' | 'link' | null>(null);
  const [bootstrapReady, setBootstrapReady] = useState(false);
  const shareMenuRef = useRef<HTMLDivElement>(null);
  const pendingHistoryModeRef = useRef<'replace' | 'push'>('replace');
  const requestedUrlSeasonRef = useRef<string | null>(
    initialShared?.seasonKey || initialUrlState.seasonKey || null
  );

  const participantId = useMemo(() => getOrCreateParticipantId(), []);
  const [votedSeasons, setVotedSeasons] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('otakuflqma_voted_seasons');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const handleRegisterCommunityVote = useCallback(
    (seasonKey: string, animeIds: number[]) => {
      if (votedSeasons[seasonKey]) {
        setCommunityNotice('تم تثبيت وتسيجلك مسبقاً لهذا الموسم بأمان تام (لا يمكن التصويت أكثر من مرة).');
        return;
      }
      if (animeIds.length === 0) {
        setCommunityNotice('قائمتك فارغة. أضف أنمي واحد على الأقل لتسجيل وتثبيت التصويت.');
        return;
      }

      syncCommunityPicks({
        participantId,
        seasonKey,
        animeIds,
      })
        .then((updatedStats) => {
          setCommunityStats(updatedStats);
          const nextVoted = { ...votedSeasons, [seasonKey]: true };
          setVotedSeasons(nextVoted);
          try {
            localStorage.setItem('otakuflqma_voted_seasons', JSON.stringify(nextVoted));
          } catch {}
          setCommunityNotice('تم تثبيت وتسجيل تصويتك رسمياً في إحصائيات المجتمع بنجاح! ✓');
        })
        .catch((err: Error) => {
          if (err.message) {
            setCommunityNotice(err.message);
          }
        });
    },
    [participantId, votedSeasons]
  );

  const { user: firebaseUser, isAdmin: firebaseIsAdmin } = useFirebaseAuth();
  const hasAdminSession = Boolean(adminToken) || firebaseIsAdmin;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    metaTheme?.setAttribute('content', theme === 'dark' ? '#101318' : '#F5F6F8');
    saveThemePreference(theme);
  }, [theme]);

  // Sync document SEO title & description when siteConfig changes
  useEffect(() => {
    if (siteConfig?.seoTitle) {
      document.title = siteConfig.seoTitle;
    }
    if (siteConfig?.seoDescription) {
      const desc = document.querySelector('meta[name="description"]');
      if (desc) desc.setAttribute('content', siteConfig.seoDescription);
    }
  }, [siteConfig]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const currentSeasonOption = useMemo(() => {
    const found = seasons.find((s) => s.key === selectedSeasonKey);
    if (found) return found;
    if (!selectedSeasonKey || (bootstrapReady && seasons.length === 0)) {
      return {
        key: '',
        season: 'WINTER' as const,
        year: 2027,
        labelAr: 'لا توجد مواسم متاحة',
        labelEn: 'No Available Seasons',
        fullLabel: 'No Available Seasons – لا توجد مواسم متاحة',
      };
    }
    const parsed = parseSeasonKey(selectedSeasonKey);
    return formatSeasonOption(parsed.season, parsed.year);
  }, [seasons, selectedSeasonKey, bootstrapReady]);

  const reloadBootstrap = useCallback(
    (isInitial = false) => {
      setBootstrapError(null);
      return fetchBootstrap()
        .then((res) => {
          setBootstrapError(null);
          setSettings(res.settings);
          setSeasons(res.availableSeasons);
          if (res.siteContent) setSiteContent(res.siteContent);
          if (res.siteConfig) setSiteConfig(res.siteConfig);

          const visibleKeys = new Set(res.availableSeasons.map((s) => s.key));
          const fallbackPublicKey = visibleKeys.has(res.settings.activeSeason)
            ? res.settings.activeSeason
            : (res.availableSeasons[0]?.key || '');

          if (isInitial) {
            const requestedKey = requestedUrlSeasonRef.current;
            if (requestedKey) {
              if (visibleKeys.has(requestedKey)) {
                setSelectedSeasonKey(requestedKey);
                setWishlistIds(
                  initialShared ? initialShared.picks : loadSeasonWishlist(requestedKey)
                );
              } else {
                // Deep link / shared link points to a hidden or archived season: block access & clear inspected anime
                setPendingAnimeId(null);
                setHomeInspectedAnime(null);
                setSelectedSeasonKey(fallbackPublicKey);
                setWishlistIds(fallbackPublicKey ? loadSeasonWishlist(fallbackPublicKey) : []);
              }
            } else {
              if (!fallbackPublicKey) {
                setPendingAnimeId(null);
                setHomeInspectedAnime(null);
              }
              setSelectedSeasonKey(fallbackPublicKey);
              setWishlistIds(fallbackPublicKey ? loadSeasonWishlist(fallbackPublicKey) : []);
            }
            if (fallbackPublicKey && res.communitySummary.seasonKey === fallbackPublicKey) {
              setCommunityStats(res.communitySummary);
            } else if (!fallbackPublicKey) {
              setCommunityStats(EMPTY_COMMUNITY);
            }
          } else {
            setSelectedSeasonKey((prev) => {
              if (prev && visibleKeys.has(prev)) return prev;
              setHomeInspectedAnime(null);
              setPendingAnimeId(null);
              setWishlistIds(fallbackPublicKey ? loadSeasonWishlist(fallbackPublicKey) : []);
              return fallbackPublicKey;
            });
          }
        })
        .catch((err: Error) => {
          setBootstrapError(
            err?.message || 'تعذر الاتصال بقاعدة البيانات السحابية (Firestore) لتحميل إعدادات الموقع.'
          );
        })
        .finally(() => {
          setBootstrapReady(true);
        });
    },
    [initialShared]
  );

  // Initial bootstrap: active season, logo, available seasons, CMS content & community summary
  useEffect(() => {
    reloadBootstrap(true);
  }, [reloadBootstrap]);

  // Re-sync CMS content & season list whenever admin triggers data reload
  useEffect(() => {
    if (seasonReloadTick > 0) {
      reloadBootstrap(false);
    }
  }, [seasonReloadTick, reloadBootstrap]);

  // Load season anime whenever selectedSeasonKey, previewMode, or reloadTick changes
  useEffect(() => {
    if (!bootstrapReady) return;
    if (!selectedSeasonKey || (seasons.length > 0 && !seasons.some((s) => s.key === selectedSeasonKey))) {
      setSeasonItems([]);
      setFetchedAt(null);
      setSeasonError(null);
      setSeasonLoading(false);
      return;
    }

    let cancelled = false;
    setSeasonLoading(true);
    setSeasonError(null);
    setSeasonItems([]);

    fetchSeasonData(selectedSeasonKey, {
      includeHidden: previewMode && hasAdminSession,
      token: adminToken,
    })
      .then((res) => {
        if (cancelled) return;
        setSeasonItems(res.items);
        setFetchedAt(res.fetchedAt || null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setSeasonItems([]);
        setFetchedAt(null);
        setSeasonError(
          err.message || 'تعذر الاتصال بقاعدة البيانات لتحميل بيانات الموسم.'
        );
      })
      .finally(() => {
        if (!cancelled) setSeasonLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bootstrapReady, seasons, selectedSeasonKey, previewMode, adminToken, hasAdminSession, seasonReloadTick]);

  // Resolve pending deep link anime ID when items load
  useEffect(() => {
    if (pendingAnimeId && seasonItems.length > 0) {
      const match = seasonItems.find((i) => i.id === pendingAnimeId);
      if (match) {
        setHomeInspectedAnime(match);
      }
      setPendingAnimeId(null);
    }
  }, [pendingAnimeId, seasonItems]);

  const reconciledCommunityStats = useMemo(
    () =>
      reconcileCommunityStatsWithSeasonItems(communityStats, seasonItems, {
        seasonReady: !seasonLoading && !seasonError,
        seasonError: seasonError || communityError,
      }) ?? EMPTY_COMMUNITY,
    [communityStats, seasonItems, seasonLoading, seasonError, communityError]
  );

  // Sync URL query params and document SEO metadata
  useEffect(() => {
    const historyMode = pendingHistoryModeRef.current;
    pendingHistoryModeRef.current = 'replace';
    syncUrlQueryParams({
      view,
      seasonKey: selectedSeasonKey,
      activeSeasonKey: settings.activeSeason,
      animeId: homeInspectedAnime?.id,
      historyMode,
    });
    const seo = buildViewSeoMetadata({
      view,
      seasonOption: currentSeasonOption,
      siteConfig,
      inspectedAnime: homeInspectedAnime,
      seasonItems,
      communityStats: reconciledCommunityStats,
      origin: typeof window !== 'undefined' ? window.location.origin : 'https://otakuflqma.app',
      pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    });
    applySeoMetadataToDocument(seo);
  }, [view, selectedSeasonKey, settings.activeSeason, homeInspectedAnime, currentSeasonOption, siteConfig, seasonItems, reconciledCommunityStats]);

  // Handle browser Back/Forward navigation across views, seasons, and deep-linked anime
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const parsed = parseAppUrlState(window.location.search);
      pendingHistoryModeRef.current = 'replace';
      setSearchNavActive(false);
      setView(parsed.view || 'home');
      const fallbackPublicKey = seasons.some((s) => s.key === settings.activeSeason)
        ? settings.activeSeason
        : (seasons[0]?.key || '');
      const targetSeason =
        parsed.seasonKey && seasons.some((s) => s.key === parsed.seasonKey)
          ? parsed.seasonKey
          : fallbackPublicKey;
      if (parsed.seasonKey && !seasons.some((s) => s.key === parsed.seasonKey)) {
        setHomeInspectedAnime(null);
        setPendingAnimeId(null);
      }
      if (targetSeason !== selectedSeasonKey) {
        setSelectedSeasonKey(targetSeason);
        setWishlistIds(targetSeason ? loadSeasonWishlist(targetSeason) : []);
      }
      if (parsed.animeId && (!parsed.seasonKey || seasons.some((s) => s.key === parsed.seasonKey))) {
        const match = seasonItems.find((i) => i.id === parsed.animeId);
        if (match) {
          setHomeInspectedAnime(match);
        } else {
          setPendingAnimeId(parsed.animeId);
        }
      } else {
        setHomeInspectedAnime(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [seasons, settings.activeSeason, selectedSeasonKey, seasonItems]);

  // Load and periodically refresh community stats for active display season (visibility-gated 60s)
  useEffect(() => {
    if (!bootstrapReady) return;
    if (!selectedSeasonKey || (seasons.length > 0 && !seasons.some((s) => s.key === selectedSeasonKey))) {
      setCommunityStats(EMPTY_COMMUNITY);
      setCommunityError(null);
      setCommunityLoading(false);
      return;
    }

    let cancelled = false;
    setCommunityLoading(true);
    setCommunityError(null);

    fetchCommunityStats(selectedSeasonKey)
      .then((stats) => {
        if (cancelled) return;
        setCommunityStats(stats);
        setCommunityError(null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setCommunityError(
          err?.message || 'تعذر الاتصال بقاعدة البيانات السحابية لتحميل إحصائيات الجمهور.'
        );
      })
      .finally(() => {
        if (!cancelled) setCommunityLoading(false);
      });

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchCommunityStats(selectedSeasonKey, { forceServer: true })
          .then((stats) => {
            if (cancelled) return;
            setCommunityStats(stats);
            setCommunityError(null);
          })
          .catch(() => {});
      }
    }, 60000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [bootstrapReady, seasons, selectedSeasonKey, seasonReloadTick]);

  const handleRetryFirestore = useCallback(() => {
    void testConnection(true);
    setSeasonReloadTick((t) => t + 1);
  }, []);

  const handleSelectSeason = useCallback(
    (seasonKey: string) => {
      if (seasons.length > 0 && !seasons.some((s) => s.key === seasonKey)) return;
      pendingHistoryModeRef.current = 'push';
      setSelectedSeasonKey(seasonKey);
      setWishlistIds(loadSeasonWishlist(seasonKey));
      setCommunityNotice(null);
    },
    [seasons]
  );

  const syncToCommunity = useCallback(
    (seasonKey: string, nextIds: number[]) => {
      syncCommunityPicks({
        participantId,
        seasonKey,
        animeIds: nextIds,
      })
        .then((updatedStats) => {
          setCommunityStats(updatedStats);
          setCommunityNotice(null);
        })
        .catch((err: Error) => {
          if (err instanceof StaticBackendUnavailableError) {
            return;
          }
          if (err.message) {
            setCommunityNotice(err.message);
          }
        });
    },
    [participantId]
  );

  // Sync personal wishlist with Cloud Firestore when signed in via Google
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    let cancelled = false;
    loadUserWishlistFromFirestore(selectedSeasonKey)
      .then((cloudIds) => {
        if (cancelled) return;
        if (cloudIds && cloudIds.length > 0) {
          setWishlistIds((prev) => {
            const merged = Array.from(new Set([...cloudIds, ...prev]));
            saveSeasonWishlist(selectedSeasonKey, merged);
            if (merged.length > cloudIds.length) {
              void syncUserWishlistToFirestore(selectedSeasonKey, merged);
            }
            return merged;
          });
        } else {
          const local = loadSeasonWishlist(selectedSeasonKey);
          if (local.length > 0) {
            void syncUserWishlistToFirestore(selectedSeasonKey, local);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [firebaseUser, selectedSeasonKey]);

  const handleToggleWishlist = useCallback(
    (animeId: number) => {
      setWishlistIds((prev) => {
        const next = toggleWishlistId(prev, animeId);
        saveSeasonWishlist(selectedSeasonKey, next);
        void syncUserWishlistToFirestore(selectedSeasonKey, next);
        return next;
      });
    },
    [selectedSeasonKey]
  );

  const handleMoveWishlistItem = useCallback(
    (index: number, direction: 'up' | 'down') => {
      setWishlistIds((prev) => {
        const next = moveWishlistItem(prev, index, direction);
        saveSeasonWishlist(selectedSeasonKey, next);
        void syncUserWishlistToFirestore(selectedSeasonKey, next);
        return next;
      });
    },
    [selectedSeasonKey]
  );

  const handleClearWishlist = useCallback(() => {
    setWishlistIds([]);
    saveSeasonWishlist(selectedSeasonKey, []);
    void syncUserWishlistToFirestore(selectedSeasonKey, []);
  }, [selectedSeasonKey]);



  const handleItemEnriched = useCallback((enriched: AnimeItem) => {
    setSeasonItems((prev) =>
      prev.map((item) => (item.id === enriched.id ? enriched : item))
    );
  }, []);

  const wishlistItems = useMemo(() => {
    const map = new Map<number, AnimeItem>();
    for (const item of seasonItems) {
      map.set(item.id, item);
    }
    return wishlistIds.map((id) => map.get(id)).filter((x): x is AnimeItem => Boolean(x));
  }, [seasonItems, wishlistIds]);

  const visibleSeasonItems = useMemo(
    () => seasonItems.filter((i) => !i.hidden),
    [seasonItems]
  );

  const airingAnimeCount = useMemo(
    () =>
      visibleSeasonItems.filter(
        (i) => (i.productionStatus || i.status) === 'RELEASING'
      ).length,
    [visibleSeasonItems]
  );

  const upcomingAnimeCount = useMemo(
    () =>
      visibleSeasonItems.filter(
        (i) => (i.productionStatus || i.status) === 'NOT_YET_RELEASED'
      ).length,
    [visibleSeasonItems]
  );

  const featuredAnime = useMemo(() => {
    const pinned = visibleSeasonItems.filter((i) => i.pinned);
    if (pinned.length >= 4) return pinned.slice(0, 4);
    const rest = visibleSeasonItems.filter((i) => !i.pinned);
    return [...pinned, ...rest].slice(0, 4);
  }, [visibleSeasonItems]);

  const handleNavigate = useCallback((nextView: AppView) => {
    pendingHistoryModeRef.current = 'push';
    setSearchNavActive(false);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenSearch = useCallback(() => {
    pendingHistoryModeRef.current = 'push';
    setSearchNavActive(true);
    setView('explore');
    setFocusSearchTrigger((t) => t + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);



  const homeInspectedPick = useMemo(() => {
    if (!homeInspectedAnime) return null;
    return (
      reconciledCommunityStats.allRankings.find((r) => r.animeId === homeInspectedAnime.id) ?? null
    );
  }, [homeInspectedAnime, reconciledCommunityStats]);

  const homeRelatedAnime = useMemo(() => {
    if (!homeInspectedAnime) return [];
    const studioSet = new Set(homeInspectedAnime.studios);
    const genreSet = new Set(homeInspectedAnime.genres);
    return seasonItems
      .filter((c) => !c.hidden && c.id !== homeInspectedAnime.id)
      .map((c) => ({
        item: c,
        score:
          (c.studios.some((s) => studioSet.has(s)) ? 3 : 0) +
          c.genres.filter((g) => genreSet.has(g)).length,
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.item.popularity - a.item.popularity)
      .slice(0, 3)
      .map((x) => x.item);
  }, [homeInspectedAnime, seasonItems]);

  const handleSettingsUpdated = useCallback(
    (updated: AdminSettings, updatedCfg?: SiteConfigSettings) => {
      setSettings(updated);
      if (updatedCfg) setSiteConfig(updatedCfg);
      setSelectedSeasonKey(updated.activeSeason);
      setWishlistIds(loadSeasonWishlist(updated.activeSeason));
    },
    []
  );

  const handleAdminTokenChange = useCallback((tok: string | null) => {
    setAdminToken(tok);
    if (!tok) setPreviewMode(false);
  }, []);

  const handleTogglePreviewMode = useCallback(() => {
    setPreviewMode((p) => !p);
  }, []);

  const handleOverridesChanged = useCallback(() => {
    setSeasonReloadTick((t) => t + 1);
  }, []);

  const hasVotedCurrentSeason = Boolean(votedSeasons[selectedSeasonKey]);

  const showStickyWishlistBar =
    wishlistIds.length > 0 && (view === 'explore' || view === 'home' || view === 'schedule');

  useEffect(() => {
    if (!showStickyWishlistBar) {
      setShareMenuOpen(false);
    }
  }, [showStickyWishlistBar]);

  useEffect(() => {
    if (!shareMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target as Node)) {
        setShareMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [shareMenuOpen]);

  const wishlistShareUrl = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://otakuflqma.app/';
    return buildWishlistShareUrl(base, selectedSeasonKey, wishlistIds);
  }, [selectedSeasonKey, wishlistIds]);

  const wishlistSummaryText = useMemo(
    () =>
      buildWishlistSummaryText({
        seasonLabelAr: currentSeasonOption.labelAr,
        wishlistItems,
        wishlistCount: wishlistIds.length,
        shareUrl: wishlistShareUrl,
      }),
    [currentSeasonOption.labelAr, wishlistItems, wishlistIds.length, wishlistShareUrl]
  );

  const xShareUrl = useMemo(() => buildXIntentUrl(wishlistSummaryText), [wishlistSummaryText]);
  const whatsappShareUrl = useMemo(
    () => buildWhatsAppIntentUrl(wishlistSummaryText),
    [wishlistSummaryText]
  );

  const handleCopyShare = useCallback(
    async (mode: 'summary' | 'link') => {
      const value = mode === 'summary' ? wishlistSummaryText : wishlistShareUrl;
      try {
        await navigator.clipboard.writeText(value);
        setCopiedShareMode(mode);
        setTimeout(() => setCopiedShareMode(null), 2200);
      } catch {
        // Ignore clipboard denial
      }
    },
    [wishlistSummaryText, wishlistShareUrl]
  );

  const handleNativeStickyShare = useCallback(async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: `أنمياتي المنتظرة – ${currentSeasonOption.labelAr}`,
        text: wishlistSummaryText,
        url: wishlistShareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  }, [currentSeasonOption.labelAr, wishlistSummaryText, wishlistShareUrl]);

  const safeAnnouncementLink = sanitizeHttpLink(siteContent?.announcementLink);
  const showAnnouncement =
    view !== 'admin' &&
    !announcementDismissed &&
    Boolean(siteContent?.announcementEnabled && siteContent.announcementText.trim());

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#101318] dark:bg-[#101318] dark:text-[#FFFFFF] transition-colors duration-200">
        {showAnnouncement && siteContent && (
          <div
            className={`border-b px-4 py-2 text-xs font-semibold ${
              siteContent.announcementType === 'warning'
                ? 'border-amber-500/35 bg-amber-500/12 text-amber-900 dark:text-amber-200'
                : siteContent.announcementType === 'promo'
                  ? 'border-[#E60066]/35 bg-[#E60066]/12 text-[#C80058] dark:text-[#FF8AB5]'
                  : 'border-sky-500/30 bg-sky-500/10 text-sky-900 dark:text-sky-200'
            }`}
          >
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Megaphone className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{siteContent.announcementText}</span>
                {safeAnnouncementLink && (
                  <a
                    href={safeAnnouncementLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline shrink-0"
                  >
                    <span>التفاصيل</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <button
                type="button"
                aria-label="إخفاء الإعلان"
                onClick={() => setAnnouncementDismissed(true)}
                className="shrink-0 opacity-75 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <Navbar
          currentView={view}
          onNavigate={handleNavigate}
          onOpenSearch={handleOpenSearch}
          wishlistCount={wishlistIds.length}
          activeSeasonLabelAr={currentSeasonOption.labelAr}
          customLogoUrl={settings.customLogoUrl}
          isPreviewMode={previewMode && hasAdminSession}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        {communityNotice && view !== 'admin' && (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs font-semibold text-amber-900 dark:text-amber-200">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
              <span>{communityNotice}</span>
              <button type="button" onClick={() => setCommunityNotice(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-[999] focus:rounded-lg focus:bg-[#E60066] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white focus:shadow-xl focus:outline-none"
        >
          الانتقال إلى المحتوى الرئيسي
        </a>

        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <Suspense fallback={<div className="flex h-64 items-center justify-center text-sm font-semibold text-[#4B5563] dark:text-[#A5A7AE]">جارٍ التحميل...</div>}>
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {view === 'home' && (
                  <>
                    {(seasonError || bootstrapError) && !seasonLoading && (
                      <div
                        role="alert"
                        data-testid="home-season-error"
                        className="border-b border-[#E60066]/35 bg-[#E60066]/10 px-4 py-3 text-xs sm:text-sm font-semibold text-[#101318] dark:text-[#F5F5F5]"
                      >
                        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
                          <span>{seasonError || bootstrapError}</span>
                          <button
                            type="button"
                            onClick={handleRetryFirestore}
                            className="rounded-lg bg-[#E60066] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#FF1A75]"
                          >
                            إعادة المحاولة
                          </button>
                        </div>
                      </div>
                    )}
                    <HeroSection
                      seasonKey={selectedSeasonKey}
                      seasonFullLabel={currentSeasonOption.fullLabel}
                      seasonLabelAr={currentSeasonOption.labelAr}
                      totalSeasonAnime={visibleSeasonItems.length}
                      airingAnimeCount={airingAnimeCount}
                      upcomingAnimeCount={upcomingAnimeCount}
                      wishlistCount={wishlistIds.length}
                      communityStats={reconciledCommunityStats}
                      featuredAnime={featuredAnime}
                      wishlistIds={wishlistIds}
                      siteContent={siteContent}
                      seasonLoading={seasonLoading}
                      seasonError={seasonError || communityError || bootstrapError}
                      onStartSelecting={() => handleNavigate('explore')}
                      onViewSchedule={() => handleNavigate('schedule')}
                      onViewRankings={() => handleNavigate('rankings')}
                      onToggleWishlist={handleToggleWishlist}
                      onInspectAnime={setHomeInspectedAnime}
                    />

                    <FeaturedAnimeSection
                      seasonLabelAr={currentSeasonOption.labelAr}
                      items={seasonItems}
                      wishlistIds={wishlistIds}
                      communityStats={reconciledCommunityStats}
                      loading={seasonLoading}
                      onToggleWishlist={handleToggleWishlist}
                      onInspectAnime={setHomeInspectedAnime}
                      onExploreAll={() => handleNavigate('explore')}
                      onViewSchedule={() => handleNavigate('schedule')}
                    />

                    <CommunitySection
                      seasonLabelAr={currentSeasonOption.labelAr}
                      stats={reconciledCommunityStats}
                      seasonItems={seasonItems}
                      loading={seasonLoading || communityLoading}
                      error={seasonError || communityError || bootstrapError}
                      onRetry={handleRetryFirestore}
                      wishlistIds={wishlistIds}
                      onToggleWishlist={handleToggleWishlist}
                      onInspectAnime={setHomeInspectedAnime}
                      onViewAllRankings={() => handleNavigate('rankings')}
                      onStartSelecting={() => handleNavigate('explore')}
                    />

                    <AboutSection
                      siteContent={siteContent}
                      onStartSelecting={() => handleNavigate('explore')}
                    />
                  </>
                )}

                {view === 'explore' && (
                  <ExploreView
                    seasons={seasons}
                    selectedSeasonKey={selectedSeasonKey}
                    activeSeasonKey={settings.activeSeason}
                    nextSeasonKey={settings.nextSeason}
                    onSelectSeason={handleSelectSeason}
                    items={seasonItems}
                    loading={seasonLoading}
                    error={seasonError}
                    fetchedAt={fetchedAt}
                    onItemEnriched={handleItemEnriched}
                    wishlistIds={wishlistIds}
                    onToggleWishlist={handleToggleWishlist}
                    communityStats={reconciledCommunityStats}
                    focusSearchTrigger={focusSearchTrigger}
                    onRefreshSeason={handleRetryFirestore}
                    inspectedAnime={homeInspectedAnime}
                    onInspectAnime={setHomeInspectedAnime}
                  />
                )}

                {view === 'schedule' && (
                  <ScheduleView
                    seasons={seasons}
                    selectedSeasonKey={selectedSeasonKey}
                    activeSeasonKey={settings.activeSeason}
                    nextSeasonKey={settings.nextSeason}
                    onSelectSeason={handleSelectSeason}
                    items={seasonItems}
                    loading={seasonLoading}
                    error={seasonError}
                    wishlistIds={wishlistIds}
                    onToggleWishlist={handleToggleWishlist}
                    onInspectAnime={setHomeInspectedAnime}
                    onRefreshSeason={handleRetryFirestore}
                    customLogoUrl={settings.customLogoUrl}
                    adminToken={adminToken}
                  />
                )}

                {view === 'wishlist' && (
                  <WishlistAndStoryView
                    seasonOption={currentSeasonOption}
                    seasons={seasons}
                    onSelectSeason={handleSelectSeason}
                    wishlistItems={wishlistItems}
                    onMoveItem={handleMoveWishlistItem}
                    onRemoveItem={handleToggleWishlist}
                    onClearAll={handleClearWishlist}
                    onExploreClick={() => handleNavigate('explore')}
                    customLogoUrl={settings.customLogoUrl}
                    onRegisterVote={() => handleRegisterCommunityVote(selectedSeasonKey, wishlistIds)}
                    hasVoted={Boolean(votedSeasons[selectedSeasonKey])}
                  />
                )}

                {view === 'rankings' && (
                  <RankingsView
                    seasons={seasons}
                    initialSeasonKey={selectedSeasonKey}
                    customLogoUrl={settings.customLogoUrl}
                    activeSeasonKey={settings.activeSeason}
                    sharedSeasonItems={seasonItems}
                    sharedCommunityStats={reconciledCommunityStats}
                    sharedSeasonLoading={seasonLoading}
                    sharedCommunityLoading={communityLoading}
                    sharedError={seasonError || communityError}
                    onRefreshActiveSeason={handleRetryFirestore}
                    wishlistIds={wishlistIds}
                    onToggleWishlist={handleToggleWishlist}
                    onRegisterVote={() => handleRegisterCommunityVote(selectedSeasonKey, wishlistIds)}
                    hasVoted={Boolean(votedSeasons[selectedSeasonKey])}
                    onExploreAnime={() => handleNavigate('explore')}
                  />
                )}

                {view === 'about' && (
                  <AboutSection
                    siteContent={siteContent}
                    onStartSelecting={() => handleNavigate('explore')}
                  />
                )}

                {view === 'admin' && (
                  <AdminDashboardView
                    seasons={seasons}
                    settings={settings}
                    adminToken={adminToken}
                    onTokenChange={handleAdminTokenChange}
                    onSettingsUpdated={handleSettingsUpdated}
                    previewMode={previewMode}
                    onTogglePreviewMode={handleTogglePreviewMode}
                    onOverridesChanged={handleOverridesChanged}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>

        {/* Compact Sticky Selection Bar (<= 15% mobile height) */}
        <AnimatePresence>
          {showStickyWishlistBar && (
            <motion.div
              key="sticky-wishlist-bar"
              data-testid="sticky-wishlist-bar"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="sticky bottom-[calc(5.1rem+env(safe-area-inset-bottom))] lg:bottom-0 z-30 mx-3 mb-2 rounded-2xl border border-[#E60066]/45 lg:mx-0 lg:mb-0 lg:rounded-none lg:border-x-0 lg:border-b-0 glass-surface wishlist-bar-pulse"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#FF1A75]/75 to-transparent"
              />
              <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-2 py-2 sm:h-14 sm:flex-nowrap sm:gap-4 sm:py-0 px-4 sm:px-6 lg:px-8">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Crown
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[#9A721E] dark:text-[#D4AF37]"
                  />
                  <p className="text-xs sm:text-sm font-semibold text-[#101318] dark:text-[#FFFFFF] truncate">
                    تم اختيار{' '}
                    <span className="font-mono-nums font-bold text-[#E60066] dark:text-[#FF1A75] tabular-nums">
                      {wishlistIds.length}
                    </span>{' '}
                    أنمي لموسم {currentSeasonOption.labelAr}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div ref={shareMenuRef} className="relative">
                    <button
                      type="button"
                      data-testid="sticky-wishlist-share-btn"
                      aria-expanded={shareMenuOpen}
                      aria-haspopup="dialog"
                      aria-label="مشاركة قائمتي على مواقع التواصل"
                      onClick={() => setShareMenuOpen((open) => !open)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/15 bg-white/80 px-3 py-2 text-xs sm:text-sm font-semibold text-[#101318] transition-colors hover:border-[#E60066]/45 hover:text-[#C80058] dark:border-white/15 dark:bg-white/[0.06] dark:text-[#F5F5F5] dark:hover:border-[#FF1A75]/50 dark:hover:text-[#FF8AB5] whitespace-nowrap"
                    >
                      <Share2 className="h-4 w-4" />
                      <span className="hidden sm:inline">مشاركة</span>
                    </button>

                    <AnimatePresence>
                      {shareMenuOpen && (
                        <motion.div
                          role="dialog"
                          aria-label="مشاركة قائمة الأنمي"
                          data-testid="sticky-wishlist-share-popover"
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.98 }}
                          transition={{ duration: 0.16, ease: 'easeOut' }}
                          className="absolute bottom-full left-0 mb-3 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#101318]/12 bg-white/95 p-4 shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-[#181B22]/95 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-display text-xs font-bold text-[#101318] dark:text-[#F5F5F5]">
                              مشاركة قائمتي ({wishlistIds.length} أنمي)
                            </p>
                            <button
                              type="button"
                              aria-label="إغلاق نافذة المشاركة"
                              onClick={() => setShareMenuOpen(false)}
                              className="rounded-md p-1 text-[#4B5563] hover:bg-black/5 dark:text-[#BEBBB5] dark:hover:bg-white/10"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="rounded-xl border border-[#101318]/10 bg-[#F6F7F9] p-2.5 text-[11px] leading-relaxed text-[#374151] dark:border-white/10 dark:bg-[#101318] dark:text-[#BEBBB5] max-h-28 overflow-y-auto whitespace-pre-line">
                            {wishlistSummaryText}
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <a
                              href={xShareUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid="share-to-x-link"
                              onClick={() => setShareMenuOpen(false)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#101318] px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-[#101318]"
                            >
                              <span>نشر على X</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>

                            <a
                              href={whatsappShareUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid="share-to-whatsapp-link"
                              onClick={() => setShareMenuOpen(false)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
                            >
                              <span>واتساب</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCopyShare('summary')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#101318]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#101318] hover:border-[#E60066]/45 dark:border-white/15 dark:text-[#F5F5F5]"
                            >
                              {copiedShareMode === 'summary' ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                                  <span>تم نسخ الملخص</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>نسخ الملخص</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleCopyShare('link')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#101318]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#101318] hover:border-[#E60066]/45 dark:border-white/15 dark:text-[#F5F5F5]"
                            >
                              {copiedShareMode === 'link' ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                                  <span>تم نسخ الرابط</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>نسخ الرابط</span>
                                </>
                              )}
                            </button>
                          </div>

                          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                            <button
                              type="button"
                              onClick={() => void handleNativeStickyShare()}
                              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#E60066]/12 px-3 py-1.5 text-[11px] font-bold text-[#C80058] hover:bg-[#E60066]/20 dark:text-[#FF8AB5]"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                              <span>مشاركة عبر تطبيقات الجهاز</span>
                            </button>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <button
                    type="button"
                    data-testid="sticky-wishlist-vote-btn"
                    onClick={() => handleRegisterCommunityVote(selectedSeasonKey, wishlistIds)}
                    disabled={hasVotedCurrentSeason || wishlistIds.length === 0}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold transition-all duration-200 whitespace-nowrap shrink-0 ${
                      hasVotedCurrentSeason
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-default'
                        : 'bg-[#D4AF37] text-[#101318] ring-1 ring-[#9A721E]/35 shadow-sm hover:bg-[#F2D27A] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]'
                    }`}
                  >
                    {hasVotedCurrentSeason ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{hasVotedCurrentSeason ? 'تم التصويت ✓' : 'سجل تصويتي الآن'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleNavigate('wishlist')}
                    className="group relative inline-flex items-center gap-2 overflow-hidden rounded-lg bg-gradient-to-l from-[#E60066] via-[#EE0C6E] to-[#FF1A75] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white ring-1 ring-[#D4AF65]/40 transition-all duration-200 hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] whitespace-nowrap shrink-0 wishlist-btn-pulse"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#FDE68A] transition-transform duration-200 group-hover:scale-110" />
                    <span>عرض قائمتي</span>
                    <span className="font-mono-nums rounded bg-black/25 px-1.5 py-0.5 text-[11px] leading-none text-white tabular-nums">
                      {wishlistIds.length}
                    </span>
                    <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Editorial Footer */}
        <footer className="bg-[#F5F6F8] dark:bg-[#101318] transition-colors duration-200">
          <div aria-hidden="true" className="gold-hairline" />
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 pt-9 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 lg:pb-9 text-xs text-[#434956] dark:text-[#D4D2CD]">
            <div className="flex items-center gap-3.5">
              <img
                src={
                  sanitizeMediaUrl(settings.customLogoUrl) ||
                  './assets/aistudio/file_000000009c288246bfcd7daae0e8cb8e_372f86d9.png'
                }
                alt="شعار أوتاكو في القمة"
                className="h-11 w-auto object-contain shrink-0"
              />
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-[#101318] dark:text-[#FFFFFF] inline-flex items-center gap-1.5">
                  <Crown className="h-3.5 w-3.5 text-[#9A721E] dark:text-[#D4AF37]" aria-hidden="true" />
                  <span>{siteContent?.footerBrandTitle || 'OtakuFlQma – أوتاكو في القمة'}</span>
                </p>
                <p className="text-[#646B7A] dark:text-[#9297A2]">
                  {siteContent?.footerTagline ||
                    'OTAKUFLQMA — من القمة نتابع عالم الأنمي'} ·{' '}
                  {siteContent?.footerCopyright || '© OtakuFlQma'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {siteContent?.socialLinks && siteContent.socialLinks.length > 0 ? (
                <div className="flex flex-wrap items-center gap-3">
                  {siteContent.socialLinks.map((link, idx) => {
                    const safeHref = sanitizeHttpLink(link.url);
                    return safeHref ? (
                      <a
                        key={`${link.platform}-${idx}`}
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#101318] dark:hover:text-[#FFFFFF] transition-colors"
                      >
                        {link.label}
                      </a>
                    ) : null;
                  })}
                </div>
              ) : (
                <span>Facebook · Instagram · Threads</span>
              )}

              <button
                type="button"
                onClick={() => handleNavigate('schedule')}
                className="hover:text-[#E60066] dark:hover:text-[#FF1A75] transition-colors"
              >
                جدول البث
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('rankings')}
                className="hover:text-[#E60066] dark:hover:text-[#FF1A75] transition-colors"
              >
                ترتيب الأنميات
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('about')}
                className="hover:text-[#E60066] dark:hover:text-[#FF1A75] transition-colors"
              >
                عن المنصة
              </button>
              <button
                type="button"
                onClick={() => setActivePublicDoc('faq')}
                className="hover:text-[#101318] dark:hover:text-[#FFFFFF] transition-colors"
              >
                الأسئلة الشائعة
              </button>
              <button
                type="button"
                onClick={() => setActivePublicDoc('privacy')}
                className="hover:text-[#101318] dark:hover:text-[#FFFFFF] transition-colors"
              >
                الخصوصية
              </button>
              <button
                type="button"
                onClick={() => setActivePublicDoc('terms')}
                className="hover:text-[#101318] dark:hover:text-[#FFFFFF] transition-colors"
              >
                الشروط
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="text-[#9A721E] dark:text-[#D4AF37] hover:underline transition-colors font-semibold"
              >
                لوحة الإدارة
              </button>
            </div>
          </div>
        </footer>

        {activePublicDoc && (
          <Suspense fallback={null}>
            <PublicInfoModal
              docType={activePublicDoc}
              siteContent={siteContent}
              onClose={() => setActivePublicDoc(null)}
            />
          </Suspense>
        )}

        <AnimatePresence>
          {homeInspectedAnime && (
            <Suspense fallback={null}>
              <AnimeDetailModal
                anime={homeInspectedAnime}
                selected={wishlistIds.includes(homeInspectedAnime.id)}
                communityPick={homeInspectedPick}
                relatedAnime={homeRelatedAnime}
                onToggle={handleToggleWishlist}
                onSelectAnime={(nextAnime) => setHomeInspectedAnime(nextAnime)}
                onAnimeEnriched={(enriched) => {
                  setHomeInspectedAnime((curr) => (curr && curr.id === enriched.id ? enriched : curr));
                  handleItemEnriched(enriched);
                }}
                onClose={() => setHomeInspectedAnime(null)}
              />
            </Suspense>
          )}
        </AnimatePresence>
        <FloatingBottomNav
          currentView={view}
          isSearchActive={searchNavActive}
          onNavigate={handleNavigate}
          onOpenSearch={handleOpenSearch}
        />
      </div>
    </MotionConfig>
  );
}
