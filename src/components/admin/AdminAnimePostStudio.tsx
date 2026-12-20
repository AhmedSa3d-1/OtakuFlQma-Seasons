import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Download,
  FolderArchive,
  Globe,
  Image as ImageIcon,
  Images,
  Layers,
  ListOrdered,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Swords,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { StudioPresetRecord } from '../../firebase/studioStore';
import type { AnimeItem, WeekdayKey } from '../../types/anime';
import { getDisplayTitle, normalizeSearchText } from '../../utils/animeFilter';
import {
  renderAnimePostCanvas,
  renderCarouselTopSlides,
} from '../../utils/animePostRenderer';
import { renderDayScheduleCanvas, type StoryBackgroundTheme } from '../../utils/canvasRenderer';
import {
  compareScheduleByAirDate,
  type ScheduleGraphicFormat,
  type ScheduleGraphicLayout,
} from '../../utils/scheduleImage';
import {
  buildSocialCaptionForPost,
  DEFAULT_STUDIO_STYLE,
  SOCIAL_ASPECT_PRESETS,
  type AnimePostRenderConfig,
  type AnimePostTemplateKind,
  type SocialAspectPreset,
  type StudioStyleConfig,
  type TierListRow,
  type TierRankKey,
} from '../../utils/socialStudioTypes';
import { WEEKDAY_LABELS_AR, type SeasonOption } from '../../utils/season';
import { createZipBlob, triggerBlobDownload, type ZipEntryInput } from '../../utils/zipBuilder';
import { StudioPresetsQueuePanel } from './StudioPresetsQueuePanel';
import { StudioStyleControls } from './StudioStyleControls';
import { useStudioAnimeCatalog } from './useStudioAnimeCatalog';

interface AdminAnimePostStudioProps {
  seasons: SeasonOption[];
  activeSeasonKey: string;
  customLogoUrl?: string | null;
  token: string | null;
  onToast: (type: 'success' | 'error', text: string) => void;
}

type StudioTemplateTab = AnimePostTemplateKind | 'day_schedule';

const TEMPLATE_TABS: Array<{ id: StudioTemplateTab; label: string; Icon: typeof Sparkles }> = [
  { id: 'spotlight', label: 'أنمي مميز / خبر', Icon: Sparkles },
  { id: 'ranked_list', label: 'قائمة مرقمة', Icon: ListOrdered },
  { id: 'grid_picks', label: 'شبكة بوسترات', Icon: Layers },
  { id: 'versus', label: 'مواجهة VS', Icon: Swords },
  { id: 'tier_list', label: 'تير ليست S-A-B-C', Icon: Crown },
  { id: 'carousel_top', label: 'كاروسيل توب 5/10', Icon: Images },
  { id: 'weekly_overview', label: 'جدول الأسبوع', Icon: CalendarDays },
  { id: 'day_schedule', label: 'جدول يوم محدد', Icon: CalendarDays },
];

const WEEKDAYS_LIST: Array<{ key: WeekdayKey; label: string }> = [
  { key: 'saturday', label: 'السبت' },
  { key: 'sunday', label: 'الأحد' },
  { key: 'monday', label: 'الاثنين' },
  { key: 'tuesday', label: 'الثلاثاء' },
  { key: 'wednesday', label: 'الأربعاء' },
  { key: 'thursday', label: 'الخميس' },
  { key: 'friday', label: 'الجمعة' },
  { key: 'tba', label: 'غير محدد' },
];

const KICKER_PRESETS = [
  'ترشيح أوتاكو في القمة',
  'خبر حصري',
  'موعد العرض الرسمي',
  'أنمي يستحق المشاهدة',
  'تذكير حلقة جديدة',
];

const TIER_DEFAULTS: Array<{ rank: TierRankKey; label: string; colorHex: string }> = [
  { rank: 'S', label: 'أسطوري', colorHex: '#EF4444' },
  { rank: 'A', label: 'ممتاز', colorHex: '#F97316' },
  { rank: 'B', label: 'جيد جداً', colorHex: '#EAB308' },
  { rank: 'C', label: 'مقبول', colorHex: '#10B981' },
  { rank: 'D', label: 'عادي', colorHex: '#64748B' },
];

function triggerPngDownload(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function mapAspectToScheduleFormat(aspect: SocialAspectPreset): ScheduleGraphicFormat {
  if (aspect === 'story_9x16') return 'story_1080x1920';
  if (aspect === 'square_1x1') return 'square_1080x1080';
  return 'post_1080x1350';
}

function mapLegacyScheduleTheme(theme: StudioStyleConfig['theme']): StoryBackgroundTheme {
  if (theme === 'gold' || theme === 'obsidian' || theme === 'crimson') return theme;
  return 'crimson';
}

export function AdminAnimePostStudio({
  seasons,
  activeSeasonKey,
  customLogoUrl,
  token,
  onToast,
}: AdminAnimePostStudioProps) {
  const handleCatalogError = useCallback(
    (msg: string) => onToast('error', msg),
    [onToast]
  );

  const {
    seasonMode,
    setSeasonMode,
    seasonKey,
    setSeasonKey,
    selectedSeason,
    items,
    itemMap,
    loading: loadingSeason,
    formatItemOptionLabel,
  } = useStudioAnimeCatalog({
    seasons,
    activeSeasonKey,
    token,
    onError: handleCatalogError,
  });

  const [templateTab, setTemplateTab] = useState<StudioTemplateTab>('spotlight');
  const [aspect, setAspect] = useState<SocialAspectPreset>('portrait_4x5');
  const [style, setStyle] = useState<StudioStyleConfig>({ ...DEFAULT_STUDIO_STYLE });
  const [socialHandle, setSocialHandle] = useState('@OtakuFlQma');
  const [searchTerm, setSearchTerm] = useState('');

  // Spotlight state
  const [spotlightId, setSpotlightId] = useState<number | null>(null);
  const [kickerBadge, setKickerBadge] = useState('ترشيح أوتاكو في القمة');
  const [headlineOverride, setHeadlineOverride] = useState('');
  const [synopsisOverride, setSynopsisOverride] = useState('');
  const [ctaText, setCtaText] = useState('هل هذا الأنمي في قائمتك؟ شاركنا رأيك!');
  const [showScore, setShowScore] = useState(true);
  const [showAirDate, setShowAirDate] = useState(true);
  const [showSynopsis, setShowSynopsis] = useState(true);

  // List / Grid state
  const [selectedListIds, setSelectedListIds] = useState<number[]>([]);
  const [listTitle, setListTitle] = useState('أبرز أنميات الموسم المنتظرة');
  const [listSubtitle, setListSubtitle] = useState('');
  const [showNumbers, setShowNumbers] = useState(true);

  // Versus state
  const [versusIdA, setVersusIdA] = useState<number | null>(null);
  const [versusIdB, setVersusIdB] = useState<number | null>(null);
  const [versusBadge, setVersusBadge] = useState('مواجهة الموسم');
  const [versusPrompt, setVersusPrompt] = useState('أيهما تفضل أكثر؟ شاركنا اختيارك!');
  const [labelA, setLabelA] = useState('A');
  const [labelB, setLabelB] = useState('B');

  // Tier List state
  const [tierTitle, setTierTitle] = useState('تقييم أنميات الموسم (Tier List)');
  const [tierSubtitle, setTierSubtitle] = useState('');
  const [tierShowTitles, setTierShowTitles] = useState(false);
  const [tierIncludeD, setTierIncludeD] = useState(false);
  const [activeTierTarget, setActiveTierTarget] = useState<TierRankKey>('S');
  const [tierIdsByRank, setTierIdsByRank] = useState<Record<TierRankKey, number[]>>({
    S: [],
    A: [],
    B: [],
    C: [],
    D: [],
  });

  // Carousel Top 5 / Top 10 state
  const [carouselCount, setCarouselCount] = useState<5 | 10>(5);
  const [carouselIds, setCarouselIds] = useState<number[]>([]);
  const [carouselTitle, setCarouselTitle] = useState('أفضل 5 أنميات في الموسم');
  const [carouselSubtitle, setCarouselSubtitle] = useState('');
  const [countdownOrder, setCountdownOrder] = useState(true);
  const [carouselSlideIdx, setCarouselSlideIdx] = useState(0);

  // Schedule state
  const [selectedDay, setSelectedDay] = useState<WeekdayKey>('saturday');
  const [dayLayoutMode, setDayLayoutMode] = useState<ScheduleGraphicLayout>('list');
  const [weeklyMaxPerDay, setWeeklyMaxPerDay] = useState(4);
  const [weeklyTitle, setWeeklyTitle] = useState('جدول البث الأسبوعي الكامل');

  // Preview state
  const [rendering, setRendering] = useState(false);
  const [batchExporting, setBatchExporting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const autoDistributeTiers = useCallback((pool: AnimeItem[]) => {
    const scored = [...pool].sort((a, b) => {
      const sa = a.crossSource?.unifiedScore ?? a.score ?? 0;
      const sb = b.crossSource?.unifiedScore ?? b.score ?? 0;
      return sb - sa || (b.popularity || 0) - (a.popularity || 0);
    });
    setTierIdsByRank({
      S: scored.slice(0, 3).map((i) => i.id),
      A: scored.slice(3, 7).map((i) => i.id),
      B: scored.slice(7, 11).map((i) => i.id),
      C: scored.slice(11, 14).map((i) => i.id),
      D: scored.slice(14, 17).map((i) => i.id),
    });
  }, []);

  // Initialize selection defaults when catalog changes
  useEffect(() => {
    if (items.length === 0) return;
    setSpotlightId((prev) => (prev && itemMap.has(prev) ? prev : items[0].id));
    setSelectedListIds((prev) => {
      const valid = prev.filter((id) => itemMap.has(id));
      return valid.length > 0 ? valid : items.slice(0, 6).map((i) => i.id);
    });
    setVersusIdA((prev) => (prev && itemMap.has(prev) ? prev : items[0].id));
    setVersusIdB((prev) => (prev && itemMap.has(prev) ? prev : items[1]?.id ?? items[0].id));
    setCarouselIds((prev) => {
      const valid = prev.filter((id) => itemMap.has(id));
      return valid.length >= 3 ? valid : items.slice(0, carouselCount).map((i) => i.id);
    });
    setTierIdsByRank((prev) => {
      const existingCount = Object.values(prev).reduce((sum, arr) => sum + arr.filter((id) => itemMap.has(id)).length, 0);
      if (existingCount > 0) return prev;
      const scored = [...items].sort((a, b) => {
        const sa = a.crossSource?.unifiedScore ?? a.score ?? 0;
        const sb = b.crossSource?.unifiedScore ?? b.score ?? 0;
        return sb - sa || (b.popularity || 0) - (a.popularity || 0);
      });
      return {
        S: scored.slice(0, 3).map((i) => i.id),
        A: scored.slice(3, 7).map((i) => i.id),
        B: scored.slice(7, 11).map((i) => i.id),
        C: scored.slice(11, 14).map((i) => i.id),
        D: scored.slice(14, 17).map((i) => i.id),
      };
    });
  }, [items, itemMap, carouselCount]);

  const filteredSearchItems = useMemo(() => {
    const q = normalizeSearchText(searchTerm);
    if (!q) return items.slice(0, 30);
    return items
      .filter((item) => {
        const hay = normalizeSearchText(
          `${item.arabicTitle || ''} ${item.title.english || ''} ${item.title.romaji || ''} ${item.studios.join(' ')}`
        );
        return hay.includes(q);
      })
      .slice(0, 30);
  }, [items, searchTerm]);

  const groupedByDay = useMemo(() => {
    const map: Record<WeekdayKey, AnimeItem[]> = {
      saturday: [],
      sunday: [],
      monday: [],
      tuesday: [],
      wednesday: [],
      thursday: [],
      friday: [],
      tba: [],
    };
    items.forEach((item) => {
      map[item.weekday || 'tba'].push(item);
    });
    (Object.keys(map) as WeekdayKey[]).forEach((k) => {
      map[k].sort(compareScheduleByAirDate);
    });
    return map;
  }, [items]);

  const spotlightAnime = useMemo(
    () => (spotlightId ? itemMap.get(spotlightId) ?? items[0] : items[0]) ?? null,
    [spotlightId, itemMap, items]
  );

  const listAnimes = useMemo(
    () => selectedListIds.map((id) => itemMap.get(id)).filter((x): x is AnimeItem => Boolean(x)),
    [selectedListIds, itemMap]
  );

  const carouselAnimes = useMemo(
    () =>
      carouselIds
        .slice(0, carouselCount)
        .map((id) => itemMap.get(id))
        .filter((x): x is AnimeItem => Boolean(x)),
    [carouselIds, carouselCount, itemMap]
  );

  const totalCarouselSlides = Math.max(1, carouselAnimes.length + 1);
  const clampedCarouselSlide = Math.min(carouselSlideIdx, totalCarouselSlides - 1);

  const versusA = useMemo(
    () => (versusIdA ? itemMap.get(versusIdA) ?? items[0] : items[0]) ?? null,
    [versusIdA, itemMap, items]
  );
  const versusB = useMemo(
    () => (versusIdB ? itemMap.get(versusIdB) ?? items[1] ?? items[0] : items[1] ?? items[0]) ?? null,
    [versusIdB, itemMap, items]
  );

  const activeSeasonLabelAr =
    seasonMode === 'all' ? 'مختارات كل المواسم' : selectedSeason?.labelAr || seasonKey;
  const activeSeasonLabelEn =
    seasonMode === 'all' ? 'ALL SEASONS' : selectedSeason?.labelEn || seasonKey;

  const buildPostConfig = useCallback(
    (targetAspect: SocialAspectPreset): AnimePostRenderConfig | null => {
      const brand = {
        customLogoUrl,
        socialHandle,
        socialPlatforms: ['Facebook', 'Instagram', 'Threads'],
      };

      if (templateTab === 'spotlight') {
        if (!spotlightAnime) return null;
        return {
          kind: 'spotlight',
          anime: spotlightAnime,
          kickerBadge,
          headlineOverride,
          synopsisOverride,
          showScore,
          showAirDate,
          showSynopsis,
          ctaText,
          seasonLabelAr: activeSeasonLabelAr,
          seasonLabelEn: activeSeasonLabelEn,
          aspect: targetAspect,
          theme: style.theme,
          style,
          brand,
        };
      }

      if (templateTab === 'ranked_list' || templateTab === 'grid_picks') {
        if (listAnimes.length === 0) return null;
        return {
          kind: templateTab,
          items: listAnimes,
          title: listTitle,
          subtitle: listSubtitle || `${activeSeasonLabelAr} · ${activeSeasonLabelEn}`,
          showNumbers,
          showScore,
          showStudioOrDate: true,
          seasonLabelAr: activeSeasonLabelAr,
          seasonLabelEn: activeSeasonLabelEn,
          aspect: targetAspect,
          theme: style.theme,
          style,
          brand,
        };
      }

      if (templateTab === 'versus') {
        if (!versusA || !versusB) return null;
        return {
          kind: 'versus',
          animeA: versusA,
          animeB: versusB,
          headerBadge: versusBadge,
          promptQuestion: versusPrompt,
          labelA,
          labelB,
          showSpecs: showScore,
          seasonLabelAr: activeSeasonLabelAr,
          seasonLabelEn: activeSeasonLabelEn,
          aspect: targetAspect,
          theme: style.theme,
          style,
          brand,
        };
      }

      if (templateTab === 'tier_list') {
        const activeMeta = tierIncludeD ? TIER_DEFAULTS : TIER_DEFAULTS.slice(0, 4);
        const tiers: TierListRow[] = activeMeta.map((row) => ({
          rank: row.rank,
          label: row.label,
          colorHex: row.colorHex,
          items: (tierIdsByRank[row.rank] ?? [])
            .map((id) => itemMap.get(id))
            .filter((x): x is AnimeItem => Boolean(x)),
        }));
        return {
          kind: 'tier_list',
          title: tierTitle,
          subtitle: tierSubtitle || `${activeSeasonLabelAr} · ما رأيك في هذا الترتيب؟`,
          tiers,
          showTitles: tierShowTitles,
          seasonLabelAr: activeSeasonLabelAr,
          seasonLabelEn: activeSeasonLabelEn,
          aspect: targetAspect,
          theme: style.theme,
          style,
          brand,
        };
      }

      if (templateTab === 'carousel_top') {
        if (carouselAnimes.length === 0) return null;
        return {
          kind: 'carousel_top',
          items: carouselAnimes,
          title: carouselTitle,
          subtitle: carouselSubtitle || activeSeasonLabelAr,
          countdownOrder,
          showScore,
          showSynopsis,
          seasonLabelAr: activeSeasonLabelAr,
          seasonLabelEn: activeSeasonLabelEn,
          aspect: targetAspect,
          theme: style.theme,
          style,
          brand,
        };
      }

      if (templateTab === 'weekly_overview') {
        return {
          kind: 'weekly_overview',
          itemsByDay: groupedByDay,
          title: weeklyTitle,
          maxPerDay: weeklyMaxPerDay,
          seasonLabelAr: activeSeasonLabelAr,
          seasonLabelEn: activeSeasonLabelEn,
          aspect: targetAspect,
          theme: style.theme,
          style,
          brand,
        };
      }

      return null;
    },
    [
      customLogoUrl,
      socialHandle,
      templateTab,
      spotlightAnime,
      kickerBadge,
      headlineOverride,
      synopsisOverride,
      showScore,
      showAirDate,
      showSynopsis,
      ctaText,
      activeSeasonLabelAr,
      activeSeasonLabelEn,
      style,
      listAnimes,
      listTitle,
      listSubtitle,
      showNumbers,
      versusA,
      versusB,
      versusBadge,
      versusPrompt,
      labelA,
      labelB,
      tierIncludeD,
      tierIdsByRank,
      itemMap,
      tierTitle,
      tierSubtitle,
      tierShowTitles,
      carouselAnimes,
      carouselTitle,
      carouselSubtitle,
      countdownOrder,
      groupedByDay,
      weeklyTitle,
      weeklyMaxPerDay,
    ]
  );

  const renderForAspect = useCallback(
    async (targetAspect: SocialAspectPreset) => {
      if (templateTab === 'day_schedule') {
        return renderDayScheduleCanvas({
          dayKey: selectedDay,
          items: groupedByDay[selectedDay] ?? [],
          seasonLabelAr: activeSeasonLabelAr,
          seasonLabelEn: activeSeasonLabelEn,
          format: mapAspectToScheduleFormat(targetAspect),
          layoutMode: dayLayoutMode,
          backgroundTheme: mapLegacyScheduleTheme(style.theme),
          studioTheme: style.theme,
          studioStyle: style,
          showTime: showAirDate,
          showCount: true,
          customLogoUrl,
          socialHandle,
          socialPlatforms: ['Facebook', 'Instagram', 'Threads'],
        });
      }
      const cfg = buildPostConfig(targetAspect);
      if (!cfg) return null;
      return renderAnimePostCanvas(cfg, { carouselSlideIndex: clampedCarouselSlide });
    },
    [
      templateTab,
      selectedDay,
      groupedByDay,
      activeSeasonLabelAr,
      activeSeasonLabelEn,
      dayLayoutMode,
      style,
      showAirDate,
      customLogoUrl,
      socialHandle,
      buildPostConfig,
      clampedCarouselSlide,
    ]
  );

  const handleGenerate = useCallback(async () => {
    setRendering(true);
    try {
      const res = await renderForAspect(aspect);
      if (res) {
        setPreviewUrl(res.dataUrl);
      }
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر توليد التصميم.');
    } finally {
      setRendering(false);
    }
  }, [aspect, renderForAspect, onToast]);

  useEffect(() => {
    if (loadingSeason || items.length === 0) return;
    const t = window.setTimeout(() => {
      void handleGenerate();
    }, 220);
    return () => window.clearTimeout(t);
  }, [loadingSeason, items.length, handleGenerate]);

  const captionText = useMemo(() => {
    if (templateTab === 'day_schedule') {
      const dayItems = groupedByDay[selectedDay] ?? [];
      const lines = dayItems.slice(0, 12).map((a, idx) => `${idx + 1}. ${getDisplayTitle(a).primary}`);
      return [
        `📅 جدول أنميات يوم ${WEEKDAY_LABELS_AR[selectedDay]} (${activeSeasonLabelAr})`,
        '',
        ...lines,
        '',
        `تابعنا يوميًا: ${socialHandle}`,
        '#جدول_الأنمي #OtakuFlQma',
      ].join('\n');
    }
    const cfg = buildPostConfig(aspect);
    if (!cfg) return '';
    return buildSocialCaptionForPost(cfg, socialHandle);
  }, [templateTab, groupedByDay, selectedDay, activeSeasonLabelAr, socialHandle, buildPostConfig, aspect]);

  const handleDownloadCurrent = () => {
    if (!previewUrl) return;
    const suffix =
      templateTab === 'carousel_top' ? `-slide-${clampedCarouselSlide + 1}` : '';
    triggerPngDownload(previewUrl, `otakuflqma-${templateTab}${suffix}-${aspect}.png`);
    onToast('success', 'تم تنزيل صورة البوست بجودة عالية.');
  };

  const handleExportZipBundle = async () => {
    setBatchExporting(true);
    try {
      const entries: ZipEntryInput[] = [];
      if (templateTab === 'carousel_top') {
        const cfg = buildPostConfig(aspect);
        if (!cfg || cfg.kind !== 'carousel_top') return;
        const slides = await renderCarouselTopSlides(cfg);
        slides.forEach((s) => {
          entries.push({ name: s.filename, data: s.image.blob });
        });
      } else {
        const presets: SocialAspectPreset[] = ['portrait_4x5', 'story_9x16', 'square_1x1'];
        for (const p of presets) {
          const res = await renderForAspect(p);
          if (res) {
            entries.push({ name: `otakuflqma-${templateTab}-${p}.png`, data: res.blob });
          }
        }
      }

      if (captionText) {
        entries.push({ name: 'caption.txt', data: captionText });
      }
      if (entries.length === 0) return;

      const zipBlob = await createZipBlob(entries);
      triggerBlobDownload(zipBlob, `otakuflqma-${templateTab}-pack.zip`);
      onToast(
        'success',
        templateTab === 'carousel_top'
          ? `تم تصدير حزمة الكاروسيل (${entries.length - (captionText ? 1 : 0)} شرائح + النص) في ملف ZIP.`
          : 'تم تصدير جميع المقاسات (4:5 + 9:16 + 1:1) والنص في ملف ZIP.'
      );
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر إنشاء ملف ZIP.');
    } finally {
      setBatchExporting(false);
    }
  };

  const handleCopyCaption = async () => {
    if (!captionText) return;
    try {
      await navigator.clipboard.writeText(captionText);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      onToast('error', 'تعذر نسخ النص الترويجي.');
    }
  };

  const toggleListAnime = (animeId: number) => {
    if (templateTab === 'carousel_top') {
      setCarouselIds((prev) =>
        prev.includes(animeId) ? prev.filter((id) => id !== animeId) : [...prev, animeId].slice(0, carouselCount)
      );
      return;
    }
    setSelectedListIds((prev) =>
      prev.includes(animeId) ? prev.filter((id) => id !== animeId) : [...prev, animeId].slice(0, 12)
    );
  };

  const moveListAnime = (idx: number, dir: 'up' | 'down') => {
    const updater = (prev: number[]) => {
      const next = [...prev];
      const target = dir === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    };
    if (templateTab === 'carousel_top') setCarouselIds(updater);
    else setSelectedListIds(updater);
  };

  const toggleAnimeInTier = (animeId: number, targetRank: TierRankKey) => {
    setTierIdsByRank((prev) => {
      const next: Record<TierRankKey, number[]> = {
        S: prev.S.filter((id) => id !== animeId),
        A: prev.A.filter((id) => id !== animeId),
        B: prev.B.filter((id) => id !== animeId),
        C: prev.C.filter((id) => id !== animeId),
        D: prev.D.filter((id) => id !== animeId),
      };
      if (!prev[targetRank].includes(animeId)) {
        next[targetRank] = [...next[targetRank], animeId].slice(0, 10);
      }
      return next;
    });
  };

  const randomizeVersus = () => {
    if (items.length < 2) return;
    const poolSize = Math.min(items.length, 32);
    const i1 = Math.floor(Math.random() * poolSize);
    let i2 = Math.floor(Math.random() * poolSize);
    if (i2 === i1) i2 = (i1 + 1) % items.length;
    setVersusIdA(items[i1].id);
    setVersusIdB(items[i2].id);
  };

  const handleApplyPreset = (preset: StudioPresetRecord) => {
    setStyle({
      theme: preset.theme,
      accentHex: preset.accentHex,
      customBgStart: preset.customBgStart,
      customBgEnd: preset.customBgEnd,
      gradientAngle: preset.gradientAngle,
      customBgImageUrl: preset.customBgImageUrl,
      overlayOpacity: preset.overlayOpacity,
      fontPreset: preset.fontPreset,
      cardRadius: preset.cardRadius,
      showLogo: preset.showLogo,
      logoPosition: preset.logoPosition,
      showFooter: preset.showFooter,
    });
    setAspect(preset.defaultAspect);
    if (preset.socialHandle) setSocialHandle(preset.socialHandle);
    onToast('success', `تم تطبيق تنسيق "${preset.name}".`);
  };

  const { suggestedQueueTitle, queueAnimeTitles, compactConfigJson } = useMemo(() => {
    let title = 'بوست استوديو OtakuFlQma';
    let picked: AnimeItem[] = [];
    if (templateTab === 'spotlight' && spotlightAnime) {
      title = headlineOverride || getDisplayTitle(spotlightAnime).primary;
      picked = [spotlightAnime];
    } else if (templateTab === 'versus' && versusA && versusB) {
      title = `${getDisplayTitle(versusA).primary} ضد ${getDisplayTitle(versusB).primary}`;
      picked = [versusA, versusB];
    } else if (templateTab === 'tier_list') {
      title = tierTitle;
      picked = (['S', 'A', 'B'] as TierRankKey[]).flatMap((r) =>
        tierIdsByRank[r].map((id) => itemMap.get(id)).filter((x): x is AnimeItem => Boolean(x))
      );
    } else if (templateTab === 'carousel_top') {
      title = carouselTitle;
      picked = carouselAnimes;
    } else if (templateTab === 'weekly_overview') {
      title = weeklyTitle;
    } else if (templateTab === 'day_schedule') {
      title = `جدول يوم ${WEEKDAY_LABELS_AR[selectedDay]}`;
      picked = groupedByDay[selectedDay] ?? [];
    } else {
      title = listTitle;
      picked = listAnimes;
    }

    const configSummary = {
      templateTab,
      aspect,
      seasonMode,
      seasonKey: seasonMode === 'all' ? 'ALL_SEASONS' : seasonKey,
      theme: style.theme,
      fontPreset: style.fontPreset,
      animeIds: picked.map((p) => p.id).slice(0, 16),
    };

    return {
      suggestedQueueTitle: title,
      queueAnimeTitles: picked.slice(0, 10).map((a) => getDisplayTitle(a).primary),
      compactConfigJson: JSON.stringify(configSummary),
    };
  }, [
    templateTab,
    spotlightAnime,
    headlineOverride,
    versusA,
    versusB,
    tierTitle,
    tierIdsByRank,
    itemMap,
    carouselTitle,
    carouselAnimes,
    weeklyTitle,
    selectedDay,
    groupedByDay,
    listTitle,
    listAnimes,
    aspect,
    seasonMode,
    seasonKey,
    style.theme,
    style.fontPreset,
  ]);

  const activeListSelection = templateTab === 'carousel_top' ? carouselAnimes : listAnimes;
  const activeListIds = templateTab === 'carousel_top' ? carouselIds : selectedListIds;

  return (
    <div className="space-y-6">
      {/* Studio Header & Template Switcher */}
      <div className="flex flex-col gap-4 border-b border-[#101318]/10 pb-5 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-extrabold text-[#101318] dark:text-white">
              صانع بوستات الأنمي الاحترافية
            </h1>
            <p className="mt-1 text-xs text-[#4B5563] dark:text-[#BEBBB5]">
              ثيمات متعددة، خطوط عربية مخصصة، تير ليست، كاروسيل توب 5/10 مع تصدير ZIP وحفظ القوالب والطابور.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Single-Season vs All-Seasons Toggle */}
            <div className="inline-flex items-center rounded-lg border border-[#101318]/15 bg-[#EBEEF3] p-0.5 dark:border-white/15 dark:bg-[#181B22]">
              <button
                type="button"
                onClick={() => setSeasonMode('single')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  seasonMode === 'single'
                    ? 'bg-white text-[#101318] shadow-sm dark:bg-[#E60066] dark:text-white'
                    : 'text-[#4B5563] dark:text-[#BEBBB5]'
                }`}
              >
                موسم محدد
              </button>
              <button
                type="button"
                onClick={() => setSeasonMode('all')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  seasonMode === 'all'
                    ? 'bg-white text-[#101318] shadow-sm dark:bg-[#E60066] dark:text-white'
                    : 'text-[#4B5563] dark:text-[#BEBBB5]'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>كل المواسم</span>
              </button>
            </div>

            {seasonMode === 'single' && (
              <select
                value={seasonKey}
                onChange={(e) => setSeasonKey(e.target.value)}
                aria-label="اختيار الموسم"
                className="rounded-lg border border-[#101318]/15 bg-white px-3 py-2 text-xs font-bold text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#181B22] dark:text-white"
              >
                {seasons.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.labelAr} ({s.labelEn})
                  </option>
                ))}
              </select>
            )}

            <span className="font-mono-nums rounded-lg border border-[#101318]/12 bg-white px-2.5 py-2 text-[11px] font-bold text-[#4B5563] dark:border-white/12 dark:bg-[#181B22] dark:text-[#BEBBB5]">
              {items.length} أنمي
            </span>
          </div>
        </div>

        {/* Template Mode Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#EBEEF3] p-1.5 dark:bg-[#181B22]">
          {TEMPLATE_TABS.map(({ id, label, Icon }) => {
            const active = templateTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTemplateTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#E60066] text-white shadow-sm'
                    : 'text-[#434956] hover:bg-white/70 hover:text-[#101318] dark:text-[#BEBBB5] dark:hover:bg-white/[0.06] dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Controls Column */}
        <div className="xl:col-span-5 space-y-5 rounded-2xl border border-[#101318]/10 bg-white p-5 dark:border-white/10 dark:bg-[#181B22]">
          <StudioStyleControls
            aspect={aspect}
            onAspectChange={setAspect}
            style={style}
            onStyleChange={setStyle}
            socialHandle={socialHandle}
            onSocialHandleChange={setSocialHandle}
            onError={(msg) => onToast('error', msg)}
          />

          {/* Template-Specific Controls */}
          {templateTab === 'spotlight' && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#101318] dark:text-white">
                  اختر الأنمي {seasonMode === 'all' ? '(بحث عبر كل المواسم)' : ''}
                </label>
                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#646B7A]" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="ابحث بالعربي أو الإنجليزي أو الاستوديو..."
                    className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] pr-8 pl-3 py-2 text-xs text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white"
                  />
                </div>
                <select
                  value={spotlightAnime?.id ?? ''}
                  onChange={(e) => {
                    setSpotlightId(Number(e.target.value));
                    setHeadlineOverride('');
                    setSynopsisOverride('');
                  }}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs font-semibold text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white"
                >
                  {filteredSearchItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {formatItemOptionLabel(item)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#101318] dark:text-white">
                  شارة التصنيف العليا
                </label>
                <input
                  type="text"
                  value={kickerBadge}
                  onChange={(e) => setKickerBadge(e.target.value)}
                  className="mb-2 w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  {KICKER_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setKickerBadge(preset)}
                      className="rounded-md border border-[#101318]/12 bg-[#F6F7F9] px-2 py-1 text-[11px] font-semibold text-[#434956] hover:border-[#E60066] dark:border-white/12 dark:bg-[#101318] dark:text-[#BEBBB5]"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#101318] dark:text-white">
                  عنوان مخصص (اختياري)
                </label>
                <input
                  type="text"
                  value={headlineOverride}
                  onChange={(e) => setHeadlineOverride(e.target.value)}
                  placeholder={spotlightAnime ? getDisplayTitle(spotlightAnime).primary : ''}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#101318] dark:text-white">
                  نبذة القصة على البوست (اختياري)
                </label>
                <textarea
                  rows={3}
                  value={synopsisOverride}
                  onChange={(e) => setSynopsisOverride(e.target.value)}
                  placeholder={spotlightAnime?.arabicSynopsis || 'تستخدم النبذة العربية التلقائية عند الترك فارغًا...'}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#101318] dark:text-white">
                  عبارة التفاعل السفلية
                </label>
                <input
                  type="text"
                  value={ctaText}
                  onChange={(e) => setCtaText(e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-[#101318] dark:text-white">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showScore} onChange={(e) => setShowScore(e.target.checked)} />
                  <span>عرض التقييم</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showAirDate} onChange={(e) => setShowAirDate(e.target.checked)} />
                  <span>موعد العرض</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showSynopsis} onChange={(e) => setShowSynopsis(e.target.checked)} />
                  <span>نبذة القصة</span>
                </label>
              </div>
            </div>
          )}

          {(templateTab === 'ranked_list' || templateTab === 'grid_picks' || templateTab === 'carousel_top') && (
            <div className="space-y-4">
              {templateTab === 'carousel_top' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold">عدد المراكز:</span>
                    {([5, 10] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          setCarouselCount(cnt);
                          setCarouselTitle(`أفضل ${cnt} أنميات في ${activeSeasonLabelAr}`);
                          setCarouselSlideIdx(0);
                          setCarouselIds((prev) =>
                            prev.length < cnt
                              ? [...prev, ...items.map((i) => i.id).filter((id) => !prev.includes(id))].slice(0, cnt)
                              : prev.slice(0, cnt)
                          );
                        }}
                        className={`rounded-lg px-3 py-1 text-xs font-bold font-mono-nums ${
                          carouselCount === cnt
                            ? 'bg-[#E60066] text-white'
                            : 'bg-white text-[#101318] dark:bg-[#181B22] dark:text-white'
                        }`}
                      >
                        Top {cnt}
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={countdownOrder}
                      onChange={(e) => setCountdownOrder(e.target.checked)}
                    />
                    <span>عد تنازلي للـ #1</span>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#101318] dark:text-white">
                    {templateTab === 'carousel_top' ? 'عنوان شريحة الغلاف' : 'عنوان القائمة'}
                  </label>
                  <input
                    type="text"
                    value={templateTab === 'carousel_top' ? carouselTitle : listTitle}
                    onChange={(e) =>
                      templateTab === 'carousel_top'
                        ? setCarouselTitle(e.target.value)
                        : setListTitle(e.target.value)
                    }
                    className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#101318] dark:text-white">
                    عنوان فرعي (اختياري)
                  </label>
                  <input
                    type="text"
                    value={templateTab === 'carousel_top' ? carouselSubtitle : listSubtitle}
                    onChange={(e) =>
                      templateTab === 'carousel_top'
                        ? setCarouselSubtitle(e.target.value)
                        : setListSubtitle(e.target.value)
                    }
                    placeholder={activeSeasonLabelAr}
                    className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs text-[#101318] outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318] dark:text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const limit = templateTab === 'carousel_top' ? carouselCount : 6;
                    const picked = items.slice(0, limit).map((i) => i.id);
                    if (templateTab === 'carousel_top') setCarouselIds(picked);
                    else setSelectedListIds(picked);
                  }}
                  className="rounded-lg border border-[#101318]/15 px-2.5 py-1.5 text-[11px] font-bold hover:border-[#E60066] dark:border-white/15"
                >
                  الأشهر ({templateTab === 'carousel_top' ? carouselCount : 6})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const limit = templateTab === 'carousel_top' ? carouselCount : 8;
                    const picked = [...items]
                      .sort((a, b) => (b.score || 0) - (a.score || 0))
                      .slice(0, limit)
                      .map((i) => i.id);
                    if (templateTab === 'carousel_top') setCarouselIds(picked);
                    else setSelectedListIds(picked);
                  }}
                  className="rounded-lg border border-[#101318]/15 px-2.5 py-1.5 text-[11px] font-bold hover:border-[#E60066] dark:border-white/15"
                >
                  الأعلى تقييمًا ({templateTab === 'carousel_top' ? carouselCount : 8})
                </button>
                {templateTab !== 'carousel_top' ? (
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold mr-auto">
                    <input type="checkbox" checked={showNumbers} onChange={(e) => setShowNumbers(e.target.checked)} />
                    <span>ترقيم العناصر</span>
                  </label>
                ) : (
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold mr-auto">
                    <input type="checkbox" checked={showSynopsis} onChange={(e) => setShowSynopsis(e.target.checked)} />
                    <span>نبذة في الشرائح</span>
                  </label>
                )}
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto rounded-xl border border-[#101318]/10 bg-[#F6F7F9] p-2.5 dark:border-white/10 dark:bg-[#101318]">
                <p className="text-[11px] font-bold text-[#646B7A] dark:text-[#9297A2]">
                  {templateTab === 'carousel_top'
                    ? `ترتيب المراكز #1 إلى #${carouselCount} (${activeListSelection.length}/${carouselCount})`
                    : `العناصر المختارة (${activeListSelection.length}/12)`}
                </p>
                {activeListSelection.map((a, idx) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs dark:bg-[#181B22]"
                  >
                    <span className="font-mono-nums font-bold text-[#E60066] w-6">
                      {templateTab === 'carousel_top' ? `#${idx + 1}` : `${idx + 1}.`}
                    </span>
                    <span className="flex-1 truncate font-semibold">{formatItemOptionLabel(a)}</span>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => moveListAnime(idx, 'up')} className="p-1 opacity-70 hover:opacity-100">
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => moveListAnime(idx, 'down')} className="p-1 opacity-70 hover:opacity-100">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => toggleListAnime(a.id)} className="p-1 text-rose-500">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ابحث لإضافة أنمي..."
                  className="mb-2 w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318]"
                />
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {filteredSearchItems.slice(0, 12).map((item) => {
                    const picked = activeListIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleListAnime(item.id)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-right text-xs transition-colors ${
                          picked
                            ? 'bg-[#E60066]/10 font-bold text-[#C80058] dark:text-[#FF8AB5]'
                            : 'hover:bg-[#F6F7F9] dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="truncate">{formatItemOptionLabel(item)}</span>
                        {picked ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Plus className="h-3.5 w-3.5 shrink-0 opacity-60" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {templateTab === 'tier_list' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold">إعداد لوحة Tier List (S / A / B / C)</span>
                <button
                  type="button"
                  onClick={() => autoDistributeTiers(items)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/45 px-2.5 py-1 text-[11px] font-bold text-[#9A721E] hover:bg-[#D4AF37]/10 dark:text-[#F2D27A]"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>توزيع ذكي حسب التقييم</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={tierTitle}
                  onChange={(e) => setTierTitle(e.target.value)}
                  placeholder="عنوان التير ليست"
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101318]"
                />
                <input
                  type="text"
                  value={tierSubtitle}
                  onChange={(e) => setTierSubtitle(e.target.value)}
                  placeholder={`${activeSeasonLabelAr} · ما رأيك في هذا الترتيب؟`}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101318]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={tierShowTitles} onChange={(e) => setTierShowTitles(e.target.checked)} />
                  <span>عرض أسماء الأنمي</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={tierIncludeD} onChange={(e) => setTierIncludeD(e.target.checked)} />
                  <span>إضافة صف D</span>
                </label>
              </div>

              {/* Active Target Rank Selector + Current Tiers */}
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {(tierIncludeD ? TIER_DEFAULTS : TIER_DEFAULTS.slice(0, 4)).map((row) => {
                  const assigned = (tierIdsByRank[row.rank] ?? [])
                    .map((id) => itemMap.get(id))
                    .filter((x): x is AnimeItem => Boolean(x));
                  const isTarget = activeTierTarget === row.rank;
                  return (
                    <div
                      key={row.rank}
                      onClick={() => setActiveTierTarget(row.rank)}
                      className={`cursor-pointer rounded-xl border p-2.5 transition-colors ${
                        isTarget
                          ? 'border-[#E60066] bg-[#E60066]/5'
                          : 'border-[#101318]/12 bg-[#F6F7F9] dark:border-white/12 dark:bg-[#101318]'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md font-mono-nums text-xs font-black text-white"
                            style={{ backgroundColor: row.colorHex }}
                          >
                            {row.rank}
                          </span>
                          <span className="text-xs font-bold">{row.label}</span>
                        </div>
                        <span className="font-mono-nums text-[10px] text-[#646B7A]">
                          {isTarget ? 'نشط للإضافة · ' : ''}({assigned.length})
                        </span>
                      </div>

                      {assigned.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {assigned.map((anime) => (
                            <span
                              key={anime.id}
                              className="inline-flex items-center gap-1 rounded-md border border-[#101318]/12 bg-white px-2 py-0.5 text-[11px] font-semibold dark:border-white/12 dark:bg-[#181B22]"
                            >
                              <span className="max-w-[130px] truncate">{getDisplayTitle(anime).primary}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleAnimeInTier(anime.id, row.rank);
                                }}
                                className="text-rose-500 hover:text-rose-600"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={`ابحث لإضافة أو نقل إلى صف ${activeTierTarget}...`}
                  className="mb-2 w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs outline-none focus:border-[#E60066] dark:border-white/15 dark:bg-[#101318]"
                />
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {filteredSearchItems.slice(0, 12).map((item) => {
                    const currentRank = (['S', 'A', 'B', 'C', 'D'] as TierRankKey[]).find((r) =>
                      tierIdsByRank[r].includes(item.id)
                    );
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleAnimeInTier(item.id, activeTierTarget)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-right text-xs hover:bg-[#F6F7F9] dark:hover:bg-white/[0.04]"
                      >
                        <span className="truncate">{formatItemOptionLabel(item)}</span>
                        <span className="font-mono-nums text-[10px] font-bold text-[#E60066] shrink-0">
                          {currentRank ? `في ${currentRank}` : `+ ${activeTierTarget}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {templateTab === 'versus' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#101318] dark:text-white">أطراف المواجهة</span>
                <button
                  type="button"
                  onClick={randomizeVersus}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 px-2.5 py-1 text-[11px] font-bold text-[#9A721E] hover:bg-[#D4AF37]/10 dark:text-[#F2D27A]"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>مواجهة عشوائية</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#E60066]">الأنمي الأول (A)</label>
                  <select
                    value={versusA?.id ?? ''}
                    onChange={(e) => setVersusIdA(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs font-semibold dark:border-white/15 dark:bg-[#101318]"
                  >
                    {items.slice(0, 120).map((item) => (
                      <option key={item.id} value={item.id}>
                        {formatItemOptionLabel(item)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#D4AF37]">الأنمي الثاني (B)</label>
                  <select
                    value={versusB?.id ?? ''}
                    onChange={(e) => setVersusIdB(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs font-semibold dark:border-white/15 dark:bg-[#101318]"
                  >
                    {items.slice(0, 120).map((item) => (
                      <option key={item.id} value={item.id}>
                        {formatItemOptionLabel(item)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">سؤال المواجهة</label>
                <input
                  type="text"
                  value={versusPrompt}
                  onChange={(e) => setVersusPrompt(e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101318]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">الشارة</label>
                  <input
                    type="text"
                    value={versusBadge}
                    onChange={(e) => setVersusBadge(e.target.value)}
                    className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-[#101318]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">رمز A</label>
                  <input
                    type="text"
                    value={labelA}
                    onChange={(e) => setLabelA(e.target.value)}
                    className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-[#101318]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">رمز B</label>
                  <input
                    type="text"
                    value={labelB}
                    onChange={(e) => setLabelB(e.target.value)}
                    className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-[#101318]"
                  />
                </div>
              </div>
            </div>
          )}

          {templateTab === 'weekly_overview' && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold">عنوان لوحة الأسبوع</label>
                <input
                  type="text"
                  value={weeklyTitle}
                  onChange={(e) => setWeeklyTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101318]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">
                  الحد الأقصى للأنميات في كل يوم ({weeklyMaxPerDay})
                </label>
                <input
                  type="range"
                  min={2}
                  max={6}
                  value={weeklyMaxPerDay}
                  onChange={(e) => setWeeklyMaxPerDay(Number(e.target.value))}
                  className="w-full accent-[#E60066]"
                />
              </div>
            </div>
          )}

          {templateTab === 'day_schedule' && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold">اختر اليوم</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {WEEKDAYS_LIST.map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => setSelectedDay(d.key)}
                      className={`rounded-lg border px-2 py-2 text-xs font-bold transition-colors ${
                        selectedDay === d.key
                          ? 'border-[#E60066] bg-[#E60066]/12 text-[#C80058] dark:text-[#FF8AB5]'
                          : 'border-[#101318]/12 text-[#4B5563] dark:border-white/12 dark:text-[#BEBBB5]'
                      }`}
                    >
                      <span>{d.label}</span>
                      <span className="mr-1 font-mono-nums text-[10px] opacity-70">
                        ({(groupedByDay[d.key] ?? []).length})
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDayLayoutMode('list')}
                  className={`flex-1 rounded-lg border py-2 text-xs font-bold ${
                    dayLayoutMode === 'list'
                      ? 'border-[#E60066] bg-[#E60066]/12 text-[#C80058] dark:text-[#FF8AB5]'
                      : 'border-[#101318]/12 dark:border-white/12'
                  }`}
                >
                  قائمة تفصيلية
                </button>
                <button
                  type="button"
                  onClick={() => setDayLayoutMode('grid')}
                  className={`flex-1 rounded-lg border py-2 text-xs font-bold ${
                    dayLayoutMode === 'grid'
                      ? 'border-[#E60066] bg-[#E60066]/12 text-[#C80058] dark:text-[#FF8AB5]'
                      : 'border-[#101318]/12 dark:border-white/12'
                  }`}
                >
                  شبكة بوسترات
                </button>
              </div>
            </div>
          )}

          {/* Export Actions */}
          <div className="space-y-2.5 border-t border-[#101318]/10 pt-4 dark:border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadCurrent}
                disabled={!previewUrl || rendering}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#E60066] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#FF1A75] disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>
                  {templateTab === 'carousel_top'
                    ? `تحميل الشريحة (${clampedCarouselSlide + 1})`
                    : 'تحميل المقاس الحالي'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleExportZipBundle}
                disabled={batchExporting || items.length === 0}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/55 bg-[#D4AF37]/12 px-4 py-2.5 text-xs font-bold text-[#9A721E] hover:bg-[#D4AF37]/20 dark:text-[#F2D27A] disabled:opacity-60 whitespace-nowrap"
              >
                <FolderArchive className="h-4 w-4 shrink-0" />
                <span>
                  {batchExporting
                    ? 'جارٍ الضغط...'
                    : templateTab === 'carousel_top'
                      ? `تصدير كل الشرائح (${totalCarouselSlides}) ZIP`
                      : 'تصدير كل المقاسات (ZIP)'}
                </span>
              </button>
            </div>

            {captionText && (
              <div className="rounded-xl border border-[#101318]/10 bg-[#F6F7F9] p-3 dark:border-white/10 dark:bg-[#101318]">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#9A721E] dark:text-[#F2D27A]">
                    نص المنشور الجاهز (Caption)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-[#E60066] hover:bg-[#E60066]/10"
                  >
                    {copiedCaption ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCaption ? 'تم النسخ' : 'نسخ النص'}</span>
                  </button>
                </div>
                <pre className="max-h-28 overflow-y-auto whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-[#434956] dark:text-[#D4D2CD]">
                  {captionText}
                </pre>
              </div>
            )}
          </div>

          <StudioPresetsQueuePanel
            studioKind="post"
            templateKind={templateTab}
            seasonKey={seasonMode === 'all' ? 'ALL_SEASONS' : seasonKey}
            aspect={aspect}
            style={style}
            socialHandle={socialHandle}
            suggestedTitle={suggestedQueueTitle}
            caption={captionText}
            animeTitles={queueAnimeTitles}
            configJson={compactConfigJson}
            onApplyPreset={handleApplyPreset}
            onToast={onToast}
          />
        </div>

        {/* Live Preview Stage */}
        <div className="xl:col-span-7 flex flex-col items-center justify-center rounded-2xl border border-[#101318]/10 bg-[#EBEEF3] p-5 sm:p-7 dark:border-white/10 dark:bg-[#14171F]">
          <div className="mb-3 flex flex-wrap w-full items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#101318] dark:text-white flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-[#E60066]" />
              <span>معاينة التصميم المباشرة ({SOCIAL_ASPECT_PRESETS[aspect].ratioLabel})</span>
            </span>
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={rendering}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/15 bg-white px-3 py-1.5 text-[11px] font-bold text-[#101318] hover:border-[#E60066] dark:border-white/15 dark:bg-[#181B22] dark:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${rendering ? 'animate-spin' : ''}`} />
              <span>تحديث المعاينة</span>
            </button>
          </div>

          {/* Interactive Carousel Slide Navigator */}
          {templateTab === 'carousel_top' && (
            <div className="mb-4 flex flex-wrap w-full items-center justify-between gap-2 rounded-xl border border-[#101318]/10 bg-white px-3 py-2 dark:border-white/10 dark:bg-[#181B22]">
              <button
                type="button"
                onClick={() => setCarouselSlideIdx((i) => Math.max(0, i - 1))}
                disabled={clampedCarouselSlide === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-[#101318]/12 px-2.5 py-1 text-xs font-bold disabled:opacity-40 dark:border-white/12"
              >
                <ChevronRight className="h-3.5 w-3.5" />
                <span>السابق</span>
              </button>

              <div className="flex flex-wrap items-center gap-1">
                {Array.from({ length: totalCarouselSlides }).map((_, idx) => {
                  const rankNum = countdownOrder ? carouselAnimes.length - idx + 1 : idx;
                  const lbl = idx === 0 ? 'الغلاف' : `#${rankNum}`;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCarouselSlideIdx(idx)}
                      className={`font-mono-nums rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
                        clampedCarouselSlide === idx
                          ? 'bg-[#E60066] text-white'
                          : 'bg-[#EBEEF3] text-[#434956] hover:bg-[#D4AF37]/20 dark:bg-[#101318] dark:text-[#BEBBB5]'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setCarouselSlideIdx((i) => Math.min(totalCarouselSlides - 1, i + 1))}
                disabled={clampedCarouselSlide >= totalCarouselSlides - 1}
                className="inline-flex items-center gap-1 rounded-lg border border-[#101318]/12 px-2.5 py-1 text-xs font-bold disabled:opacity-40 dark:border-white/12"
              >
                <span>التالي</span>
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {loadingSeason ? (
            <div className="flex h-[520px] w-full max-w-[440px] animate-pulse items-center justify-center rounded-2xl bg-white/60 dark:bg-white/[0.04]">
              <span className="text-xs font-semibold text-[#646B7A]">
                {seasonMode === 'all' ? 'جارٍ تجميع أنميات كل المواسم...' : 'جارٍ تحميل بيانات الموسم...'}
              </span>
            </div>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt="معاينة بوست الأنمي"
              className="max-h-[76vh] w-auto rounded-2xl border border-white/15 shadow-2xl object-contain"
            />
          ) : (
            <div className="flex h-[480px] w-full max-w-[440px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#101318]/20 text-xs text-[#646B7A] dark:border-white/15">
              <span>اختر أنميًا أو قالبًا لبدء المعاينة</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
