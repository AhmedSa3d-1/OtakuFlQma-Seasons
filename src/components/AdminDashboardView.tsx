import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Lock,
  Pin,
  RotateCcw,
  Save,
  Search,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { AdminSettings, AnimeItem } from '../types/anime';
import {
  claimAdminPasscode,
  clearDraftOverrides,
  fetchAdminAuthStatus,
  fetchSeasonData,
  fetchSeasonOverridesJson,
  getLoadedSeasonsRegistry,
  getLoadedSiteConfig,
  getRuntimeMode,
  loginAdminPasscode,
  resetAnimeOverrideApi,
  saveAdminSettingsApi,
  saveAnimeOverrideApi,
  saveDraftOverrides,
} from '../utils/api';
import { getDisplayTitle } from '../utils/animeFilter';
import {
  buildOverridesJsonFromItems,
  type CustomAnimeEntry,
  type SeasonsRegistryJson,
} from '../utils/githubConfig';
import type { SeasonOption } from '../utils/season';

interface AdminDashboardViewProps {
  seasons: SeasonOption[];
  settings: AdminSettings;
  adminToken: string | null;
  onTokenChange: (token: string | null) => void;
  onSettingsUpdated: (settings: AdminSettings) => void;
  previewMode: boolean;
  onTogglePreviewMode: () => void;
  onOverridesChanged: () => void;
}

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function AdminDashboardView({
  seasons,
  settings,
  adminToken,
  onTokenChange,
  onSettingsUpdated,
  previewMode,
  onTogglePreviewMode,
  onOverridesChanged,
}: AdminDashboardViewProps) {
  const isStaticMode = getRuntimeMode() === 'static';

  const [needsSetup, setNeedsSetup] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(!isStaticMode);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeSeason, setActiveSeason] = useState(settings.activeSeason);
  const [nextSeason, setNextSeason] = useState(settings.nextSeason);
  const [customLogoUrl, setCustomLogoUrl] = useState(settings.customLogoUrl ?? '');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  const [manageSeasonKey, setManageSeasonKey] = useState(settings.activeSeason);
  const [animeList, setAnimeList] = useState<AnimeItem[]>([]);
  const [customAnimeList, setCustomAnimeList] = useState<CustomAnimeEntry[]>([]);
  const [loadingAnime, setLoadingAnime] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [editingAnime, setEditingAnime] = useState<AnimeItem | null>(null);
  const [editArabicTitle, setEditArabicTitle] = useState('');
  const [editArabicSynopsis, setEditArabicSynopsis] = useState('');
  const [editBroadcast, setEditBroadcast] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);
  const [copiedJsonKey, setCopiedJsonKey] = useState<string | null>(null);

  useEffect(() => {
    if (isStaticMode) {
      setCheckingAuth(false);
      return;
    }
    let cancelled = false;
    fetchAdminAuthStatus(adminToken)
      .then((res) => {
        if (cancelled) return;
        setNeedsSetup(res.needsSetup);
        if (!res.authenticated && adminToken) {
          onTokenChange(null);
        }
      })
      .catch(() => {
        // Ignore if static
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminToken, onTokenChange, isStaticMode]);

  const loadManageSeason = async (key: string, token: string | null) => {
    setLoadingAnime(true);
    try {
      const [res, ovJson] = await Promise.all([
        fetchSeasonData(key, { includeHidden: true, token }),
        fetchSeasonOverridesJson(key),
      ]);
      setAnimeList(res.items);
      setCustomAnimeList(ovJson.customAnime);
    } finally {
      setLoadingAnime(false);
    }
  };

  useEffect(() => {
    if (isStaticMode || adminToken) {
      loadManageSeason(manageSeasonKey, adminToken);
    }
  }, [adminToken, manageSeasonKey, isStaticMode]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = needsSetup
        ? await claimAdminPasscode(passcode)
        : await loginAdminPasscode(passcode);
      setNeedsSetup(false);
      onTokenChange(res.token);
      setPasscode('');
    } catch (err) {
      setAuthError((err as Error).message);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      if (isStaticMode) {
        onSettingsUpdated({
          activeSeason,
          nextSeason,
          customLogoUrl: customLogoUrl.trim() === '' ? null : customLogoUrl.trim(),
          updatedAt: new Date().toISOString(),
        });
        setSettingsMsg('تم تحديث المعاينة! حمّل ملف config.json بالأسفل وارفعه إلى GitHub في public/data/config.json.');
      } else if (adminToken) {
        const res = await saveAdminSettingsApi(adminToken, {
          activeSeason,
          nextSeason,
          customLogoUrl: customLogoUrl.trim() === '' ? null : customLogoUrl.trim(),
        });
        onSettingsUpdated(res.settings);
        setSettingsMsg('تم حفظ إعدادات المواسم والشعار بنجاح.');
      }
    } catch (err) {
      setSettingsMsg((err as Error).message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setSettingsMsg('يفضل ألا يتجاوز حجم الشعار 512 كيلوبايت.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const persistStaticDraft = (updatedList: AnimeItem[]) => {
    const exported = buildOverridesJsonFromItems(manageSeasonKey, updatedList, customAnimeList);
    saveDraftOverrides(manageSeasonKey, exported);
  };

  const handleToggleFlag = async (item: AnimeItem, field: 'hidden' | 'pinned') => {
    const nextVal = !item[field];
    const updatedList = animeList.map((a) => (a.id === item.id ? { ...a, [field]: nextVal } : a));
    setAnimeList(updatedList);

    if (isStaticMode) {
      persistStaticDraft(updatedList);
      onOverridesChanged();
      return;
    }

    if (!adminToken) return;
    await saveAnimeOverrideApi(adminToken, manageSeasonKey, item.id, {
      [field]: nextVal,
    });
    onOverridesChanged();
  };

  const openEditor = (item: AnimeItem) => {
    setEditingAnime(item);
    setEditArabicTitle(item.arabicTitle ?? '');
    setEditArabicSynopsis(item.arabicSynopsis ?? '');
    setEditBroadcast(item.broadcastOverride ?? '');
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnime) return;
    setSavingOverride(true);
    try {
      const updatedList = animeList.map((a) =>
        a.id === editingAnime.id
          ? {
              ...a,
              arabicTitle: editArabicTitle.trim() || null,
              arabicSynopsis: editArabicSynopsis.trim() || null,
              broadcastOverride: editBroadcast.trim() || null,
            }
          : a
      );

      if (isStaticMode) {
        setAnimeList(updatedList);
        persistStaticDraft(updatedList);
        setEditingAnime(null);
        onOverridesChanged();
        return;
      }

      if (!adminToken) return;
      await saveAnimeOverrideApi(adminToken, manageSeasonKey, editingAnime.id, {
        arabicTitle: editArabicTitle.trim() || null,
        arabicSynopsis: editArabicSynopsis.trim() || null,
        broadcastOverride: editBroadcast.trim() || null,
      });
      setAnimeList(updatedList);
      setEditingAnime(null);
      onOverridesChanged();
    } finally {
      setSavingOverride(false);
    }
  };

  const handleResetOverride = async (animeId: number) => {
    if (isStaticMode) {
      const updatedList = animeList.map((a) =>
        a.id === animeId
          ? {
              ...a,
              hidden: false,
              pinned: false,
              arabicTitle: null,
              arabicSynopsis: null,
              broadcastOverride: null,
            }
          : a
      );
      setAnimeList(updatedList);
      persistStaticDraft(updatedList);
      onOverridesChanged();
      return;
    }

    if (!adminToken) return;
    await resetAnimeOverrideApi(adminToken, manageSeasonKey, animeId);
    await loadManageSeason(manageSeasonKey, adminToken);
    onOverridesChanged();
  };

  const buildCurrentConfigJson = () => {
    const base = getLoadedSiteConfig();
    return {
      ...base,
      seasonsFile: base.seasonsFile || './data/seasons.json',
      logoUrl: customLogoUrl.trim() === '' ? base.logoUrl : customLogoUrl.trim(),
      activeSeason,
      nextSeason,
    };
  };

  const buildCurrentSeasonsJson = (): SeasonsRegistryJson => {
    const loaded = getLoadedSeasonsRegistry();
    const existingByKey = new Map((loaded?.seasons ?? []).map((s) => [s.key, s]));
    const seasonEntries = seasons.map((s) => {
      const existing = existingByKey.get(s.key);
      return (
        existing ?? {
          key: s.key,
          season: s.season,
          year: s.year,
          labelAr: s.labelAr,
          labelEn: s.labelEn,
          fullLabel: s.fullLabel,
          dataFile: `./data/seasons/${s.key}.json`,
          overridesFile: `./data/overrides/${s.key}.json`,
          enabled: true,
        }
      );
    });
    return {
      activeSeason,
      nextSeason,
      seasons: seasonEntries,
    };
  };

  const buildCurrentOverridesJson = () =>
    buildOverridesJsonFromItems(manageSeasonKey, animeList, customAnimeList);

  const handleCopyJson = async (kind: 'config' | 'seasons' | 'overrides') => {
    const payload =
      kind === 'config'
        ? buildCurrentConfigJson()
        : kind === 'seasons'
          ? buildCurrentSeasonsJson()
          : buildCurrentOverridesJson();
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopiedJsonKey(kind);
    setTimeout(() => setCopiedJsonKey(null), 2000);
  };

  const filteredAnime = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return animeList;
    return animeList.filter((a) =>
      [a.arabicTitle ?? '', a.title.english ?? '', a.title.romaji].some((t) =>
        t.toLowerCase().includes(q)
      )
    );
  }, [animeList, searchQuery]);

  if (checkingAuth) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[#BEBBB5]">
        جاري التحقق من حالة لوحة الإدارة...
      </section>
    );
  }

  if (!isStaticMode && !adminToken) {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <form
          onSubmit={handleAuthSubmit}
          className="rounded-2xl border border-white/10 bg-[#181B22] p-6 space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E60066]/15 text-[#E60066]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F5F5F5]">
                {needsSetup ? 'إعداد رمز لوحة الإدارة لأول مرة' : 'دخول لوحة الإدارة'}
              </h2>
              <p className="text-xs text-[#BEBBB5]">
                {needsSetup
                  ? 'اختر رمز مرور لإدارة المواسم وتعديل بيانات الأنميات.'
                  : 'أدخل رمز الإدارة للمتابعة.'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-passcode-input" className="block text-xs font-medium text-[#BEBBB5]">
              رمز الإدارة
            </label>
            <input
              id="admin-passcode-input"
              type="password"
              required
              minLength={4}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-lg border border-white/15 bg-[#101318] px-3.5 py-2.5 text-sm text-[#F5F5F5] min-h-[44px]"
            />
          </div>

          {authError && (
            <p className="text-xs font-medium text-[#FF1A75]">{authError}</p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-[#E60066] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75] min-h-[44px]"
          >
            {needsSetup ? 'حفظ الرمز والدخول' : 'تسجيل الدخول'}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
            لوحة إدارة OtakuFlQma {isStaticMode ? '· وضع GitHub JSON' : ''}
          </h2>
          <p className="text-sm text-[#BEBBB5]">
            {isStaticMode
              ? 'عدّل المواسم والأنميات هنا للمعاينة، ثم صدّر ملفات JSON وادفعها إلى مجلد public/data في GitHub.'
              : 'إدارة الموسم المعروض، تثبيت وإخفاء الأعمال، وتخصيص الأسماء والنبذات العربية مع إمكانية التصدير إلى GitHub.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onTogglePreviewMode}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold min-h-[42px] ${
              previewMode
                ? 'border-[#D4AF65] bg-[#D4AF65]/15 text-[#D4AF65]'
                : 'border-white/15 bg-[#181B22] text-[#F5F5F5]'
            }`}
          >
            {previewMode ? 'إيقاف وضع المعاينة' : 'معاينة الموقع قبل النشر'}
          </button>

          {isStaticMode ? (
            <button
              type="button"
              onClick={() => {
                clearDraftOverrides(manageSeasonKey);
                loadManageSeason(manageSeasonKey, null);
                onOverridesChanged();
              }}
              className="rounded-lg border border-white/15 bg-[#181B22] px-4 py-2 text-sm text-[#BEBBB5] hover:text-[#F5F5F5] min-h-[42px]"
            >
              مسح المسودة المحلية
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onTokenChange(null)}
              className="rounded-lg border border-white/15 bg-[#181B22] px-4 py-2 text-sm text-[#BEBBB5] hover:text-[#F5F5F5] min-h-[42px]"
            >
              تسجيل خروج
            </button>
          )}
        </div>
      </div>

      {/* GitHub JSON Export Box */}
      <div className="rounded-2xl border border-[#D4AF65]/35 bg-[#181B22] p-6 space-y-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2.5">
            <FileJson className="h-5 w-5 text-[#D4AF65]" />
            <h3 className="font-display text-lg font-bold text-[#F5F5F5]">
              تصدير ملفات التحكم لـ GitHub Pages
            </h3>
          </div>
          <span className="font-mono-nums text-xs text-[#BEBBB5]" dir="ltr">
            public/data/seasons.json · seasons/{manageSeasonKey}.json · overrides/{manageSeasonKey}.json · config.json
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[#BEBBB5]">
          يمكنك إدارة المواسم وبيانات الأنمي بالكامل من مستودع GitHub دون تعديل الكود المصدري عبر تعديل ملفات JSON داخل مجلد{' '}
          <code className="text-[#D4AF65]" dir="ltr">
            public/data/
          </code>{' '}
          ثم حفظ التعديلات ليتم النشر تلقائيًا عبر GitHub Pages.
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadJsonFile('seasons.json', buildCurrentSeasonsJson())}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E60066] px-4 py-2 text-xs font-bold text-white hover:bg-[#FF1A75] min-h-[40px]"
          >
            <Download className="h-4 w-4" />
            <span>تحميل seasons.json</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadJsonFile(`${manageSeasonKey}.json`, {
                seasonKey: manageSeasonKey,
                fetchedAt: new Date().toISOString(),
                items: animeList,
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF65]/60 bg-[#101318] px-4 py-2 text-xs font-bold text-[#D4AF65] hover:bg-[#D4AF65]/10 min-h-[40px]"
          >
            <Download className="h-4 w-4" />
            <span>تحميل seasons/{manageSeasonKey}.json</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadJsonFile(`${manageSeasonKey}.json`, buildCurrentOverridesJson())
            }
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#101318] px-4 py-2 text-xs font-semibold text-[#F5F5F5] hover:border-white/35 min-h-[40px]"
          >
            <Download className="h-4 w-4" />
            <span>تحميل overrides/{manageSeasonKey}.json</span>
          </button>

          <button
            type="button"
            onClick={() => downloadJsonFile('config.json', buildCurrentConfigJson())}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#101318] px-4 py-2 text-xs font-semibold text-[#F5F5F5] hover:border-white/35 min-h-[40px]"
          >
            <Download className="h-4 w-4" />
            <span>تحميل config.json</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopyJson('seasons')}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#101318] px-4 py-2 text-xs font-semibold text-[#F5F5F5] hover:border-white/35 min-h-[40px]"
          >
            {copiedJsonKey === 'seasons' ? (
              <Check className="h-4 w-4 text-[#D4AF65]" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span>
              {copiedJsonKey === 'seasons' ? 'تم نسخ Seasons JSON' : 'نسخ Seasons JSON'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleCopyJson('overrides')}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#101318] px-4 py-2 text-xs font-semibold text-[#F5F5F5] hover:border-white/35 min-h-[40px]"
          >
            {copiedJsonKey === 'overrides' ? (
              <Check className="h-4 w-4 text-[#D4AF65]" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span>
              {copiedJsonKey === 'overrides' ? 'تم نسخ Overrides JSON' : 'نسخ Overrides JSON'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleCopyJson('config')}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#101318] px-4 py-2 text-xs font-semibold text-[#F5F5F5] hover:border-white/35 min-h-[40px]"
          >
            {copiedJsonKey === 'config' ? (
              <Check className="h-4 w-4 text-[#D4AF65]" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span>{copiedJsonKey === 'config' ? 'تم نسخ Config JSON' : 'نسخ Config JSON'}</span>
          </button>
        </div>
      </div>

      {/* Season & Brand Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-white/10 bg-[#181B22] p-6 space-y-5"
      >
        <h3 className="font-display text-lg font-bold text-[#F5F5F5]">
          إعدادات المواسم والشعار الرسمي
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="admin-active-season" className="block text-xs font-medium text-[#BEBBB5]">
              الموسم المعروض افتراضيًا
            </label>
            <select
              id="admin-active-season"
              value={activeSeason}
              onChange={(e) => setActiveSeason(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#101318] px-3 py-2.5 text-sm text-[#F5F5F5] min-h-[44px]"
            >
              {seasons.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.fullLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-next-season" className="block text-xs font-medium text-[#BEBBB5]">
              الموسم القادم التالي
            </label>
            <select
              id="admin-next-season"
              value={nextSeason}
              onChange={(e) => setNextSeason(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#101318] px-3 py-2.5 text-sm text-[#F5F5F5] min-h-[44px]"
            >
              {seasons.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.fullLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-logo-upload" className="block text-xs font-medium text-[#BEBBB5]">
              شعار OtakuFlQma المخصص (اختياري)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="admin-logo-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoFileChange}
                className="w-full text-xs text-[#BEBBB5] file:ml-3 file:rounded-lg file:border-0 file:bg-[#1E222B] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#F5F5F5]"
              />
              {customLogoUrl && (
                <button
                  type="button"
                  onClick={() => setCustomLogoUrl('')}
                  className="text-xs text-[#FF1A75] hover:underline shrink-0"
                >
                  إزالة
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75] min-h-[44px]"
          >
            <Save className="h-4 w-4" />
            <span>
              {savingSettings
                ? 'جاري الحفظ...'
                : isStaticMode
                  ? 'تطبيق في المعاينة'
                  : 'حفظ الإعدادات'}
            </span>
          </button>
          {settingsMsg && <p className="text-xs font-medium text-[#D4AF65]">{settingsMsg}</p>}
        </div>
      </form>

      {/* Anime Overrides Manager */}
      <div className="rounded-2xl border border-white/10 bg-[#181B22] p-6 space-y-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h3 className="font-display text-lg font-bold text-[#F5F5F5]">
            إدارة أنميات الموسم
          </h3>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="اختر موسم الإدارة"
              value={manageSeasonKey}
              onChange={(e) => setManageSeasonKey(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#101318] px-3 py-2 text-sm text-[#F5F5F5] min-h-[42px]"
            >
              {seasons.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.fullLabel}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#BEBBB5]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث..."
                className="rounded-lg border border-white/15 bg-[#101318] py-2 pr-9 pl-3 text-sm text-[#F5F5F5] min-h-[42px]"
              />
            </div>
          </div>
        </div>

        {loadingAnime ? (
          <p className="text-sm text-[#BEBBB5]">جاري تحميل أنميات الموسم...</p>
        ) : (
          <div className="divide-y divide-white/10 max-h-[540px] overflow-y-auto rounded-xl border border-white/10 bg-[#101318]">
            {filteredAnime.map((item) => {
              const { primary, secondary } = getDisplayTitle(item);
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-[#181B22]">
                      {item.coverImage && (
                        <img
                          src={item.coverImage}
                          alt={primary}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#F5F5F5] truncate">
                        {primary}
                      </p>
                      <p className="text-xs text-[#BEBBB5] truncate" dir="ltr">
                        {secondary || item.title.romaji}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleFlag(item, 'pinned')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                        item.pinned
                          ? 'border-[#D4AF65] bg-[#D4AF65]/15 text-[#D4AF65]'
                          : 'border-white/15 bg-[#181B22] text-[#BEBBB5]'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                      <span>{item.pinned ? 'مثبت' : 'تثبيت'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleFlag(item, 'hidden')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                        item.hidden
                          ? 'border-[#E60066] bg-[#E60066]/15 text-[#FF1A75]'
                          : 'border-white/15 bg-[#181B22] text-[#BEBBB5]'
                      }`}
                    >
                      {item.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{item.hidden ? 'مخفي' : 'إخفاء'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      className="rounded-lg border border-white/15 bg-[#181B22] px-3 py-1.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4AF65] min-h-[36px]"
                    >
                      تعديل البيانات
                    </button>

                    {(item.arabicTitle || item.arabicSynopsis || item.broadcastOverride || item.pinned || item.hidden) && (
                      <button
                        type="button"
                        onClick={() => handleResetOverride(item.id)}
                        aria-label={`استعادة الأصل لـ ${primary}`}
                        className="rounded-lg border border-white/10 bg-[#181B22] p-2 text-[#BEBBB5] hover:text-[#F5F5F5] min-h-[36px]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline Modal for Editing Arabic Metadata */}
      {editingAnime && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-anime-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <form
            onSubmit={handleSaveEditor}
            className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#181B22] p-6 space-y-4"
          >
            <h4 id="edit-anime-modal-title" className="font-display text-lg font-bold text-[#F5F5F5]">
              تعديل بيانات: {editingAnime.title.english || editingAnime.title.romaji}
            </h4>

            <div className="space-y-1.5">
              <label htmlFor="edit-arabic-title" className="block text-xs font-medium text-[#BEBBB5]">
                الاسم العربي
              </label>
              <input
                id="edit-arabic-title"
                type="text"
                value={editArabicTitle}
                onChange={(e) => setEditArabicTitle(e.target.value)}
                placeholder="مثال: فريرين: ما وراء نهاية الرحلة"
                className="w-full rounded-lg border border-white/15 bg-[#101318] px-3.5 py-2.5 text-sm text-[#F5F5F5] min-h-[42px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-broadcast" className="block text-xs font-medium text-[#BEBBB5]">
                بيانات أو موعد العرض المخصص
              </label>
              <input
                id="edit-broadcast"
                type="text"
                value={editBroadcast}
                onChange={(e) => setEditBroadcast(e.target.value)}
                placeholder="مثال: 9 يناير 2027 – كل سبت"
                className="w-full rounded-lg border border-white/15 bg-[#101318] px-3.5 py-2.5 text-sm text-[#F5F5F5] min-h-[42px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-arabic-synopsis" className="block text-xs font-medium text-[#BEBBB5]">
                وصف القصة بالعربية
              </label>
              <textarea
                id="edit-arabic-synopsis"
                rows={4}
                value={editArabicSynopsis}
                onChange={(e) => setEditArabicSynopsis(e.target.value)}
                placeholder="اكتب ملخصًا عربيًا جذابًا..."
                className="w-full rounded-lg border border-white/15 bg-[#101318] px-3.5 py-2.5 text-sm text-[#F5F5F5]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingAnime(null)}
                className="rounded-lg border border-white/15 px-4 py-2 text-sm text-[#BEBBB5] hover:text-[#F5F5F5] min-h-[42px]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingOverride}
                className="rounded-lg bg-[#E60066] px-5 py-2 text-sm font-bold text-white hover:bg-[#FF1A75] min-h-[42px]"
              >
                {savingOverride ? 'جاري الحفظ...' : 'حفظ التعديلات'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
