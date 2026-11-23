import {
  Eye,
  EyeOff,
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
  fetchAdminAuthStatus,
  fetchSeasonData,
  loginAdminPasscode,
  resetAnimeOverrideApi,
  saveAdminSettingsApi,
  saveAnimeOverrideApi,
} from '../utils/api';
import { getDisplayTitle } from '../utils/animeFilter';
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
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeSeason, setActiveSeason] = useState(settings.activeSeason);
  const [nextSeason, setNextSeason] = useState(settings.nextSeason);
  const [customLogoUrl, setCustomLogoUrl] = useState(settings.customLogoUrl ?? '');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  const [manageSeasonKey, setManageSeasonKey] = useState(settings.activeSeason);
  const [animeList, setAnimeList] = useState<AnimeItem[]>([]);
  const [loadingAnime, setLoadingAnime] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [editingAnime, setEditingAnime] = useState<AnimeItem | null>(null);
  const [editArabicTitle, setEditArabicTitle] = useState('');
  const [editArabicSynopsis, setEditArabicSynopsis] = useState('');
  const [editBroadcast, setEditBroadcast] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);

  useEffect(() => {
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
        // Ignore network errors cleanly
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminToken, onTokenChange]);

  const loadManageSeason = async (key: string, token: string | null) => {
    setLoadingAnime(true);
    try {
      const res = await fetchSeasonData(key, { includeHidden: true, token });
      setAnimeList(res.items);
    } finally {
      setLoadingAnime(false);
    }
  };

  useEffect(() => {
    if (adminToken) {
      loadManageSeason(manageSeasonKey, adminToken);
    }
  }, [adminToken, manageSeasonKey]);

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
    if (!adminToken) return;
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const res = await saveAdminSettingsApi(adminToken, {
        activeSeason,
        nextSeason,
        customLogoUrl: customLogoUrl.trim() === '' ? null : customLogoUrl.trim(),
      });
      onSettingsUpdated(res.settings);
      setSettingsMsg('تم حفظ إعدادات المواسم والشعار بنجاح.');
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

  const handleToggleFlag = async (item: AnimeItem, field: 'hidden' | 'pinned') => {
    if (!adminToken) return;
    const nextVal = !item[field];
    const updatedList = animeList.map((a) => (a.id === item.id ? { ...a, [field]: nextVal } : a));
    setAnimeList(updatedList);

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
    if (!editingAnime || !adminToken) return;
    setSavingOverride(true);
    try {
      await saveAnimeOverrideApi(adminToken, manageSeasonKey, editingAnime.id, {
        arabicTitle: editArabicTitle.trim() || null,
        arabicSynopsis: editArabicSynopsis.trim() || null,
        broadcastOverride: editBroadcast.trim() || null,
      });
      await loadManageSeason(manageSeasonKey, adminToken);
      setEditingAnime(null);
      onOverridesChanged();
    } finally {
      setSavingOverride(false);
    }
  };

  const handleResetOverride = async (animeId: number) => {
    if (!adminToken) return;
    await resetAnimeOverrideApi(adminToken, manageSeasonKey, animeId);
    await loadManageSeason(manageSeasonKey, adminToken);
    onOverridesChanged();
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
      <section className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[#4B5563] dark:text-[#BEBBB5]">
        جاري التحقق من حالة لوحة الإدارة...
      </section>
    );
  }

  if (!adminToken) {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <form
          onSubmit={handleAuthSubmit}
          className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/10 dark:bg-[#181B22] surface-elevated p-6 space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E60066]/15 text-[#E60066]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#101318] dark:text-[#F5F5F5]">
                {needsSetup ? 'إعداد رمز لوحة الإدارة لأول مرة' : 'دخول لوحة الإدارة'}
              </h2>
              <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                {needsSetup
                  ? 'اختر رمز مرور لإدارة المواسم وتعديل بيانات الأنميات.'
                  : 'أدخل رمز الإدارة للمتابعة.'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-passcode-input"
              className="block text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]"
            >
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
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3.5 py-2.5 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px]"
            />
          </div>

          {authError && (
            <p className="text-xs font-medium text-[#C80058] dark:text-[#FF1A75]">{authError}</p>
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
      <div className="flex flex-col gap-4 border-b border-[#101318]/10 dark:border-white/10 pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#101318] dark:text-[#F5F5F5]">
            لوحة إدارة OtakuFlQma
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-[#BEBBB5]">
            إدارة الموسم المعروض، الشعار، تثبيت وإخفاء الأعمال، وتخصيص الأسماء والنبذات العربية مباشرة من لوحة الإدارة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onTogglePreviewMode}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold min-h-[42px] ${
              previewMode
                ? 'border-[#9A721E] bg-[#9A721E]/10 text-[#9A721E] dark:border-[#D4AF65] dark:bg-[#D4AF65]/15 dark:text-[#D4AF65]'
                : 'border-[#101318]/15 bg-white text-[#101318] dark:border-white/15 dark:bg-[#181B22] dark:text-[#F5F5F5]'
            }`}
          >
            {previewMode ? 'إيقاف وضع المعاينة' : 'معاينة الموقع قبل النشر'}
          </button>

          <button
            type="button"
            onClick={() => onTokenChange(null)}
            className="rounded-lg border border-[#101318]/15 bg-white px-4 py-2 text-sm text-[#4B5563] hover:text-[#101318] dark:border-white/15 dark:bg-[#181B22] dark:text-[#BEBBB5] dark:hover:text-[#F5F5F5] min-h-[42px]"
          >
            تسجيل خروج
          </button>
        </div>
      </div>

      {/* Season & Brand Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/10 dark:bg-[#181B22] surface-elevated p-6 space-y-5"
      >
        <h3 className="font-display text-lg font-bold text-[#101318] dark:text-[#F5F5F5]">
          إعدادات المواسم والشعار الرسمي
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-active-season"
              className="block text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]"
            >
              الموسم المعروض افتراضيًا
            </label>
            <select
              id="admin-active-season"
              value={activeSeason}
              onChange={(e) => setActiveSeason(e.target.value)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px]"
            >
              {seasons.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.fullLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-next-season"
              className="block text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]"
            >
              الموسم القادم التالي
            </label>
            <select
              id="admin-next-season"
              value={nextSeason}
              onChange={(e) => setNextSeason(e.target.value)}
              className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2.5 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[44px]"
            >
              {seasons.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.fullLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-logo-upload"
              className="block text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]"
            >
              شعار OtakuFlQma المخصص (اختياري)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="admin-logo-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoFileChange}
                className="w-full text-xs text-[#4B5563] dark:text-[#BEBBB5] file:ml-3 file:rounded-lg file:border-0 file:bg-[#EFF1F5] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#101318] dark:file:bg-[#1E222B] dark:file:text-[#F5F5F5]"
              />
              {customLogoUrl && (
                <button
                  type="button"
                  onClick={() => setCustomLogoUrl('')}
                  className="text-xs text-[#C80058] dark:text-[#FF1A75] hover:underline shrink-0"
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
            <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
          </button>
          {settingsMsg && (
            <p className="text-xs font-medium text-[#9A721E] dark:text-[#D4AF65]">{settingsMsg}</p>
          )}
        </div>
      </form>

      {/* Anime Overrides Manager */}
      <div className="rounded-2xl border border-[#101318]/10 bg-white dark:border-white/10 dark:bg-[#181B22] surface-elevated p-6 space-y-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h3 className="font-display text-lg font-bold text-[#101318] dark:text-[#F5F5F5]">
            إدارة أنميات الموسم
          </h3>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="اختر موسم الإدارة"
              value={manageSeasonKey}
              onChange={(e) => setManageSeasonKey(e.target.value)}
              className="rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3 py-2 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[42px]"
            >
              {seasons.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.fullLabel}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B5563] dark:text-[#BEBBB5]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث..."
                className="rounded-lg border border-[#101318]/15 bg-[#F6F7F9] py-2 pr-9 pl-3 text-sm text-[#101318] placeholder-[#6B7280] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[42px]"
              />
            </div>
          </div>
        </div>

        {loadingAnime ? (
          <p className="text-sm text-[#4B5563] dark:text-[#BEBBB5]">جاري تحميل أنميات الموسم...</p>
        ) : (
          <div className="divide-y divide-[#101318]/10 dark:divide-white/10 max-h-[540px] overflow-y-auto rounded-xl border border-[#101318]/10 bg-[#F6F7F9] dark:border-white/10 dark:bg-[#101318]">
            {filteredAnime.map((item) => {
              const { primary, secondary } = getDisplayTitle(item);
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-[#EFF1F5] dark:bg-[#181B22]">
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
                      <p className="font-display text-sm font-bold text-[#101318] dark:text-[#F5F5F5] truncate">
                        {primary}
                      </p>
                      <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5] truncate" dir="ltr">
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
                          ? 'border-[#9A721E] bg-[#9A721E]/10 text-[#9A721E] dark:border-[#D4AF65] dark:bg-[#D4AF65]/15 dark:text-[#D4AF65]'
                          : 'border-[#101318]/15 bg-white text-[#4B5563] dark:border-white/15 dark:bg-[#181B22] dark:text-[#BEBBB5]'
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
                          ? 'border-[#E60066] bg-[#E60066]/10 text-[#C80058] dark:bg-[#E60066]/15 dark:text-[#FF1A75]'
                          : 'border-[#101318]/15 bg-white text-[#4B5563] dark:border-white/15 dark:bg-[#181B22] dark:text-[#BEBBB5]'
                      }`}
                    >
                      {item.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{item.hidden ? 'مخفي' : 'إخفاء'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      className="rounded-lg border border-[#101318]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#101318] hover:border-[#9A721E] dark:border-white/15 dark:bg-[#181B22] dark:text-[#F5F5F5] dark:hover:border-[#D4AF65] min-h-[36px]"
                    >
                      تعديل البيانات
                    </button>

                    {(item.arabicTitle || item.arabicSynopsis || item.broadcastOverride || item.pinned || item.hidden) && (
                      <button
                        type="button"
                        onClick={() => handleResetOverride(item.id)}
                        aria-label={`استعادة الأصل لـ ${primary}`}
                        className="rounded-lg border border-[#101318]/15 bg-white p-2 text-[#4B5563] hover:text-[#101318] dark:border-white/10 dark:bg-[#181B22] dark:text-[#BEBBB5] dark:hover:text-[#F5F5F5] min-h-[36px]"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 dark:bg-black/75 p-4"
        >
          <form
            onSubmit={handleSaveEditor}
            className="w-full max-w-lg rounded-2xl border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] surface-elevated p-6 space-y-4"
          >
            <h4
              id="edit-anime-modal-title"
              className="font-display text-lg font-bold text-[#101318] dark:text-[#F5F5F5]"
            >
              تعديل بيانات: {editingAnime.title.english || editingAnime.title.romaji}
            </h4>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-arabic-title"
                className="block text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]"
              >
                الاسم العربي
              </label>
              <input
                id="edit-arabic-title"
                type="text"
                value={editArabicTitle}
                onChange={(e) => setEditArabicTitle(e.target.value)}
                placeholder="مثال: فريرين: ما وراء نهاية الرحلة"
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3.5 py-2.5 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[42px]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-broadcast"
                className="block text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]"
              >
                بيانات أو موعد العرض المخصص
              </label>
              <input
                id="edit-broadcast"
                type="text"
                value={editBroadcast}
                onChange={(e) => setEditBroadcast(e.target.value)}
                placeholder="مثال: 9 يناير 2027 – كل سبت"
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3.5 py-2.5 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5] min-h-[42px]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-arabic-synopsis"
                className="block text-xs font-medium text-[#4B5563] dark:text-[#BEBBB5]"
              >
                وصف القصة بالعربية
              </label>
              <textarea
                id="edit-arabic-synopsis"
                rows={4}
                value={editArabicSynopsis}
                onChange={(e) => setEditArabicSynopsis(e.target.value)}
                placeholder="اكتب ملخصًا عربيًا جذابًا..."
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] px-3.5 py-2.5 text-sm text-[#101318] dark:border-white/15 dark:bg-[#101318] dark:text-[#F5F5F5]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingAnime(null)}
                className="rounded-lg border border-[#101318]/15 px-4 py-2 text-sm text-[#4B5563] hover:text-[#101318] dark:border-white/15 dark:text-[#BEBBB5] dark:hover:text-[#F5F5F5] min-h-[42px]"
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
