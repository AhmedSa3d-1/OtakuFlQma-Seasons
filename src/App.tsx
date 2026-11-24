import { ArrowLeft, ExternalLink, Megaphone, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminDashboardView } from './components/AdminDashboardView';
import { CommunitySection } from './components/CommunitySection';
import { ExploreView } from './components/ExploreView';
import { HeroSection } from './components/HeroSection';
import { Navbar, type AppView } from './components/Navbar';
import { PublicInfoModal, type PublicDocType } from './components/PublicInfoModal';
import { RankingsView } from './components/RankingsView';
import { WishlistAndStoryView } from './components/WishlistAndStoryView';
import type {
  AdminSettings,
  AnimeItem,
  CommunityStats,
  SiteConfigSettings,
  SiteContentData,
} from './types/anime';
import {
  fetchBootstrap,
  fetchCommunityStats,
  fetchSeasonData,
  refreshSeasonData,
  syncCommunityPicks,
} from './utils/api';
import { moveWishlistItem, toggleWishlistId } from './utils/animeFilter';
import { buildAvailableSeasons, formatSeasonOption, parseSeasonKey, type SeasonOption } from './utils/season';
import {
  getOrCreateParticipantId,
  loadSeasonWishlist,
  loadThemePreference,
  saveSeasonWishlist,
  saveThemePreference,
  type ThemeMode,
} from './utils/storage';

const DEFAULT_SEASONS = buildAvailableSeasons(2027, 3);
const DEFAULT_SETTINGS: AdminSettings = {
  activeSeason: 'WINTER_2027',
  nextSeason: 'SPRING_2027',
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
  const [view, setView] = useState<AppView>('home');
  const [seasons, setSeasons] = useState<SeasonOption[]>(DEFAULT_SEASONS);
  const [settings, setSettings] = useState<AdminSettings>(DEFAULT_SETTINGS);
  const [siteContent, setSiteContent] = useState<SiteContentData | undefined>(undefined);
  const [siteConfig, setSiteConfig] = useState<SiteConfigSettings | undefined>(undefined);
  const [selectedSeasonKey, setSelectedSeasonKey] = useState<string>('WINTER_2027');

  const [seasonItems, setSeasonItems] = useState<AnimeItem[]>([]);
  const [seasonLoading, setSeasonLoading] = useState(true);
  const [seasonError, setSeasonError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [wishlistIds, setWishlistIds] = useState<number[]>(() =>
    loadSeasonWishlist('WINTER_2027')
  );
  const [communityStats, setCommunityStats] = useState<CommunityStats>(EMPTY_COMMUNITY);
  const [communityNotice, setCommunityNotice] = useState<string | null>(null);

  const [adminToken, setAdminToken] = useState<string | null>(() => {
    try {
      return window.sessionStorage.getItem('otakuflqma_admin_token');
    } catch {
      return null;
    }
  });
  const [previewMode, setPreviewMode] = useState(false);
  const [seasonReloadTick, setSeasonReloadTick] = useState(0);
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [activePublicDoc, setActivePublicDoc] = useState<PublicDocType | null>(null);

  const participantId = useMemo(() => getOrCreateParticipantId(), []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#101318' : '#F6F7F9');
    }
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
    const parsed = parseSeasonKey(selectedSeasonKey);
    return formatSeasonOption(parsed.season, parsed.year);
  }, [seasons, selectedSeasonKey]);

  const reloadBootstrap = useCallback((isInitial = false) => {
    return fetchBootstrap()
      .then((res) => {
        setSettings(res.settings);
        setSeasons(res.availableSeasons);
        if (res.siteContent) setSiteContent(res.siteContent);
        if (res.siteConfig) setSiteConfig(res.siteConfig);
        if (isInitial) {
          setSelectedSeasonKey(res.settings.activeSeason);
          setWishlistIds(loadSeasonWishlist(res.settings.activeSeason));
          setCommunityStats(res.communitySummary);
        }
      })
      .catch(() => {
        // Continue with defaults if bootstrap fails temporarily
      });
  }, []);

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
    let cancelled = false;
    setSeasonLoading(true);
    setSeasonError(null);

    fetchSeasonData(selectedSeasonKey, {
      includeHidden: previewMode && Boolean(adminToken),
      token: adminToken,
    })
      .then((res) => {
        if (cancelled) return;
        setSeasonItems(res.items);
        setFetchedAt(res.fetchedAt);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setSeasonError(err.message || 'تعذر تحميل بيانات الموسم.');
      })
      .finally(() => {
        if (!cancelled) setSeasonLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedSeasonKey, previewMode, adminToken, seasonReloadTick]);

  // Load and periodically refresh community stats for the active display season
  useEffect(() => {
    let cancelled = false;
    fetchCommunityStats(selectedSeasonKey)
      .then((stats) => {
        if (!cancelled) setCommunityStats(stats);
      })
      .catch(() => {});

    const interval = setInterval(() => {
      fetchCommunityStats(selectedSeasonKey)
        .then((stats) => {
          if (!cancelled) setCommunityStats(stats);
        })
        .catch(() => {});
    }, 15000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [selectedSeasonKey, seasonReloadTick]);

  const handleSelectSeason = useCallback((seasonKey: string) => {
    setSelectedSeasonKey(seasonKey);
    setWishlistIds(loadSeasonWishlist(seasonKey));
    setCommunityNotice(null);
  }, []);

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
          if (err.message) {
            setCommunityNotice(err.message);
          }
        });
    },
    [participantId]
  );

  const handleToggleWishlist = useCallback(
    (animeId: number) => {
      setWishlistIds((prev) => {
        const next = toggleWishlistId(prev, animeId);
        saveSeasonWishlist(selectedSeasonKey, next);
        syncToCommunity(selectedSeasonKey, next);
        return next;
      });
    },
    [selectedSeasonKey, syncToCommunity]
  );

  const handleMoveWishlistItem = useCallback(
    (index: number, direction: 'up' | 'down') => {
      setWishlistIds((prev) => {
        const next = moveWishlistItem(prev, index, direction);
        saveSeasonWishlist(selectedSeasonKey, next);
        return next;
      });
    },
    [selectedSeasonKey]
  );

  const handleClearWishlist = useCallback(() => {
    setWishlistIds([]);
    saveSeasonWishlist(selectedSeasonKey, []);
    syncToCommunity(selectedSeasonKey, []);
  }, [selectedSeasonKey, syncToCommunity]);

  const handleRefreshSeason = useCallback(async () => {
    setIsRefreshing(true);
    setSeasonError(null);
    try {
      const res = await refreshSeasonData(selectedSeasonKey, {
        includeHidden: previewMode && Boolean(adminToken),
        token: adminToken,
      });
      setSeasonItems(res.items);
      setFetchedAt(res.fetchedAt);
    } catch (err) {
      setSeasonError((err as Error).message || 'تعذر تحديث بيانات الموسم.');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedSeasonKey, previewMode, adminToken]);

  const wishlistItems = useMemo(() => {
    const map = new Map<number, AnimeItem>();
    for (const item of seasonItems) {
      map.set(item.id, item);
    }
    return wishlistIds.map((id) => map.get(id)).filter((x): x is AnimeItem => Boolean(x));
  }, [seasonItems, wishlistIds]);

  const featuredAnime = useMemo(() => {
    const visible = seasonItems.filter((i) => !i.hidden);
    const pinned = visible.filter((i) => i.pinned);
    if (pinned.length >= 3) return pinned.slice(0, 3);
    const rest = visible.filter((i) => !i.pinned);
    return [...pinned, ...rest].slice(0, 3);
  }, [seasonItems]);

  const handleNavigate = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
    try {
      if (tok) {
        window.sessionStorage.setItem('otakuflqma_admin_token', tok);
      } else {
        window.sessionStorage.removeItem('otakuflqma_admin_token');
      }
    } catch {
      // Ignore storage access restrictions
    }
    if (!tok) setPreviewMode(false);
  }, []);

  const handleTogglePreviewMode = useCallback(() => {
    setPreviewMode((p) => !p);
  }, []);

  const handleOverridesChanged = useCallback(() => {
    setSeasonReloadTick((t) => t + 1);
  }, []);

  const showStickyWishlistBar =
    wishlistIds.length > 0 && (view === 'explore' || view === 'home');

  const safeAnnouncementLink = sanitizeHttpLink(siteContent?.announcementLink);
  const showAnnouncement =
    view !== 'admin' &&
    !announcementDismissed &&
    Boolean(siteContent?.announcementEnabled && siteContent.announcementText.trim());

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#101318] dark:bg-[#101318] dark:text-[#F5F5F5] transition-colors duration-200">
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
          wishlistCount={wishlistIds.length}
          customLogoUrl={settings.customLogoUrl}
          isPreviewMode={previewMode && Boolean(adminToken)}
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

        <main className="flex-1">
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
                  <HeroSection
                    seasonFullLabel={currentSeasonOption.fullLabel}
                    seasonLabelAr={currentSeasonOption.labelAr}
                    totalSeasonAnime={seasonItems.length}
                    wishlistCount={wishlistIds.length}
                    communityStats={communityStats}
                    featuredAnime={featuredAnime}
                    wishlistIds={wishlistIds}
                    siteContent={siteContent}
                    onStartSelecting={() => handleNavigate('explore')}
                    onViewRankings={() => handleNavigate('rankings')}
                    onToggleWishlist={handleToggleWishlist}
                  />

                  <CommunitySection
                    seasonLabelAr={currentSeasonOption.labelAr}
                    stats={communityStats}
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
                  onSelectSeason={handleSelectSeason}
                  items={seasonItems}
                  loading={seasonLoading}
                  error={seasonError}
                  fetchedAt={fetchedAt}
                  isRefreshing={isRefreshing}
                  onRefreshSeason={handleRefreshSeason}
                  wishlistIds={wishlistIds}
                  onToggleWishlist={handleToggleWishlist}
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
                />
              )}

              {view === 'rankings' && (
                <RankingsView
                  seasons={seasons}
                  initialSeasonKey={selectedSeasonKey}
                  customLogoUrl={settings.customLogoUrl}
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
              className="sticky bottom-0 z-30 border-t border-[#E60066]/45 glass-surface wishlist-bar-pulse"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#FF1A75]/75 to-transparent"
              />
              <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 lg:px-8">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center"
                  >
                    <span className="absolute inline-flex h-full w-full rounded-full bg-[#FF1A75]/65 motion-safe:animate-ping [animation-duration:2.6s]" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#E60066] dark:bg-[#FF1A75]" />
                  </span>
                  <p className="text-xs sm:text-sm font-semibold text-[#101318] dark:text-[#F5F5F5] truncate">
                    تم اختيار{' '}
                    <span className="font-mono-nums font-bold text-[#C80058] dark:text-[#FF1A75] tabular-nums">
                      {wishlistIds.length}
                    </span>{' '}
                    أنمي لموسم {currentSeasonOption.labelAr}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleNavigate('wishlist')}
                  className="group relative inline-flex items-center gap-2 overflow-hidden rounded-lg bg-gradient-to-l from-[#E60066] via-[#EE0C6E] to-[#FF1A75] px-4 py-2 text-xs sm:text-sm font-bold text-white ring-1 ring-[#D4AF65]/40 transition-all duration-200 hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] whitespace-nowrap shrink-0 wishlist-btn-pulse"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FDE68A] transition-transform duration-200 group-hover:scale-110" />
                  <span>عرض قائمتي</span>
                  <span className="font-mono-nums rounded bg-black/25 px-1.5 py-0.5 text-[11px] leading-none text-white tabular-nums">
                    {wishlistIds.length}
                  </span>
                  <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quiet Editorial Footer */}
        <footer className="bg-[#F6F7F9] dark:bg-[#101318] transition-colors duration-200">
          <div aria-hidden="true" className="gold-hairline" />
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-9 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 text-xs text-[#4B5563] dark:text-[#BEBBB5]">
            <div className="flex items-center gap-3.5">
              <img
                src={
                  settings.customLogoUrl ||
                  './assets/aistudio/file_000000009c288246bfcd7daae0e8cb8e_372f86d9.png'
                }
                alt="شعار أوتاكو في القمة"
                className="h-11 w-auto object-contain shrink-0"
              />
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                  {siteContent?.footerBrandTitle || 'OtakuFlQma – أوتاكو في القمة'}
                </p>
                <p>
                  {siteContent?.footerTagline ||
                    'اختار أنمياتك.. وشارك حماسك للموسم الجديد!'} ·{' '}
                  {siteContent?.footerCopyright || '© OtakuFlQma'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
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
                        className="hover:text-[#101318] dark:hover:text-[#F5F5F5] transition-colors"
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
                onClick={() => setActivePublicDoc('faq')}
                className="hover:text-[#101318] dark:hover:text-[#F5F5F5] transition-colors"
              >
                الأسئلة الشائعة
              </button>
              <button
                type="button"
                onClick={() => setActivePublicDoc('privacy')}
                className="hover:text-[#101318] dark:hover:text-[#F5F5F5] transition-colors"
              >
                الخصوصية
              </button>
              <button
                type="button"
                onClick={() => setActivePublicDoc('terms')}
                className="hover:text-[#101318] dark:hover:text-[#F5F5F5] transition-colors"
              >
                الشروط
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('rankings')}
                className="hover:text-[#101318] dark:hover:text-[#F5F5F5] transition-colors"
              >
                ترتيب الأنميات
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="text-[#9A721E] dark:text-[#D4AF65] hover:underline transition-colors font-semibold"
              >
                لوحة الإدارة
              </button>
            </div>
          </div>
        </footer>

        {activePublicDoc && (
          <PublicInfoModal
            docType={activePublicDoc}
            siteContent={siteContent}
            onClose={() => setActivePublicDoc(null)}
          />
        )}
      </div>
    </MotionConfig>
  );
}
