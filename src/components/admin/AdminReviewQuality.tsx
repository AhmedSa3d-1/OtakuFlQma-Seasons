import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck2,
  CalendarX2,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AdminRole,
  AnimeItem,
  ContentReviewStatus,
  DataQualityIssue,
  WeekdayKey,
} from '../../types/anime';
import {
  fetchQualityIssues,
  fetchSeasonData,
  fixWeekdayMismatches,
  updateAdminAnime,
} from '../../utils/api';
import { getDisplayTitle } from '../../utils/animeFilter';
import {
  deriveExpectedWeekdayFromDate,
  detectWeekdayMismatches,
  type WeekdayMismatchRecord,
} from '../../utils/scheduleAudit';
import { WEEKDAY_LABELS_AR, type SeasonOption } from '../../utils/season';
import {
  canEditContent,
  REVIEW_STATUS_BADGE_CLASSES,
  REVIEW_STATUS_LABELS,
} from './adminTypes';

interface AdminReviewQualityProps {
  token: string;
  role: AdminRole;
  seasons: SeasonOption[];
  activeSeasonKey: string;
  onJumpToAnime: (seasonKey: string, animeId: number) => void;
  onDataUpdated: () => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const ALL_SEASONS_KEY = '__all__';

const ISSUE_TYPE_LABELS: Record<DataQualityIssue['issueType'], string> = {
  missing_arabic_title: 'عنوان عربي ناقص',
  missing_synopsis: 'نبذة عربية ناقصة',
  missing_image: 'صورة غلاف مفقودة',
  missing_studio: 'الاستوديو غير محدد',
  invalid_url: 'رابط غير صالح',
  duplicate_title: 'تشابه أو تكرار اسم',
  imminent_premiere: 'موعد عرض قريب',
  schedule_conflict: 'تضارب جدول بث',
  weekday_mismatch: 'تاريخ صحيح / يوم خطأ',
};

export function AdminReviewQuality({
  token,
  role,
  seasons,
  activeSeasonKey,
  onJumpToAnime,
  onDataUpdated,
  onToast,
}: AdminReviewQualityProps) {
  const [tab, setTab] = useState<'issues' | 'weekdays' | 'queue'>('issues');
  const [issues, setIssues] = useState<DataQualityIssue[]>([]);
  const [loadingIssues, setLoadingIssues] = useState(true);
  const [issueSeverityFilter, setIssueSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');

  const [auditSeasonKey, setAuditSeasonKey] = useState<string>(ALL_SEASONS_KEY);
  const [auditResults, setAuditResults] = useState<WeekdayMismatchRecord[]>([]);
  const [auditTotalChecked, setAuditTotalChecked] = useState(0);
  const [auditValidDateCount, setAuditValidDateCount] = useState(0);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditLoadedOnce, setAuditLoadedOnce] = useState(false);
  const [fixingKey, setFixingKey] = useState<string | null>(null);

  const [queueSeasonKey, setQueueSeasonKey] = useState(activeSeasonKey);
  const [queueStatusFilter, setQueueStatusFilter] = useState<ContentReviewStatus | 'all'>('in_review');
  const [seasonItems, setSeasonItems] = useState<AnimeItem[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);

  const canEdit = canEditContent(role);

  const loadIssues = useCallback(async () => {
    setLoadingIssues(true);
    try {
      const res = await fetchQualityIssues(token);
      setIssues(res.issues);
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر تشغيل فحص جودة البيانات.');
    } finally {
      setLoadingIssues(false);
    }
  }, [token, onToast]);

  const loadWeekdayAudit = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const targetSeasons =
        auditSeasonKey === ALL_SEASONS_KEY
          ? seasons
          : seasons.filter((s) => s.key === auditSeasonKey);

      const responses = await Promise.allSettled(
        targetSeasons.map(async (s) => ({
          seasonKey: s.key,
          data: await fetchSeasonData(s.key, { includeHidden: true, token }),
        }))
      );

      let totalChecked = 0;
      let validDates = 0;
      const allMismatches: WeekdayMismatchRecord[] = [];
      let failedCount = 0;

      for (const result of responses) {
        if (result.status !== 'fulfilled') {
          failedCount++;
          continue;
        }
        const { seasonKey, data } = result.value;
        totalChecked += data.items.length;
        for (const item of data.items) {
          if (deriveExpectedWeekdayFromDate(item.startDate)) {
            validDates++;
          }
        }
        allMismatches.push(...detectWeekdayMismatches(seasonKey, data.items));
      }

      allMismatches.sort((a, b) => a.isoDate.localeCompare(b.isoDate));
      setAuditTotalChecked(totalChecked);
      setAuditValidDateCount(validDates);
      setAuditResults(allMismatches);
      setAuditLoadedOnce(true);

      if (failedCount > 0 && failedCount === targetSeasons.length) {
        onToast('error', 'تعذر تحميل بيانات المواسم لفحص التواريخ.');
      } else if (failedCount > 0) {
        onToast('error', `تعذر فحص ${failedCount} من المواسم أثناء التحقق من أيام العرض.`);
      }
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر فحص تطابق التواريخ مع أيام العرض.');
    } finally {
      setLoadingAudit(false);
    }
  }, [auditSeasonKey, seasons, token, onToast]);

  const loadQueue = useCallback(async () => {
    setLoadingQueue(true);
    try {
      const res = await fetchSeasonData(queueSeasonKey, { includeHidden: true, token });
      setSeasonItems(res.items);
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر تحميل قائمة المراجعة.');
    } finally {
      setLoadingQueue(false);
    }
  }, [queueSeasonKey, token, onToast]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  useEffect(() => {
    if (tab === 'weekdays') {
      loadWeekdayAudit();
    } else if (tab === 'queue') {
      loadQueue();
    }
  }, [tab, loadWeekdayAudit, loadQueue]);

  const filteredIssues = useMemo(() => {
    if (issueSeverityFilter === 'all') return issues;
    return issues.filter((i) => i.severity === issueSeverityFilter);
  }, [issues, issueSeverityFilter]);

  const filteredQueueItems = useMemo(() => {
    if (queueStatusFilter === 'all') return seasonItems;
    return seasonItems.filter((item) => (item.reviewStatus ?? 'published') === queueStatusFilter);
  }, [seasonItems, queueStatusFilter]);

  const mismatchBadgeCount = useMemo(() => {
    if (auditLoadedOnce) return auditResults.length;
    return issues.filter((i) => i.issueType === 'weekday_mismatch').length;
  }, [auditLoadedOnce, auditResults.length, issues]);

  const auditMatchingCount = Math.max(0, auditValidDateCount - auditResults.length);

  const handleQuickReviewStatus = async (
    seasonKey: string,
    animeId: number,
    nextStatus: ContentReviewStatus
  ) => {
    if (!canEdit) return;
    try {
      await updateAdminAnime(token, seasonKey, animeId, { reviewStatus: nextStatus });
      onToast('success', `تم تغيير حالة المراجعة إلى "${REVIEW_STATUS_LABELS[nextStatus]}".`);
      await Promise.all([loadIssues(), tab === 'queue' ? loadQueue() : Promise.resolve()]);
      onDataUpdated();
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر تحديث حالة المراجعة.');
    }
  };

  const handleFixSingleWeekday = async (
    seasonKey: string,
    animeId: number,
    expectedWeekday: WeekdayKey,
    title?: string
  ) => {
    if (!canEdit || expectedWeekday === 'tba') return;
    const key = `${seasonKey}:${animeId}`;
    setFixingKey(key);
    try {
      const res = await fixWeekdayMismatches(token, [{ seasonKey, animeId, expectedWeekday }]);
      if (res.fixedCount > 0) {
        const dayLabel = WEEKDAY_LABELS_AR[expectedWeekday];
        onToast(
          'success',
          title
            ? `تم تصحيح يوم عرض "${title}" إلى ${dayLabel} دون تعديل التاريخ أو بقية البيانات.`
            : `تم تصحيح يوم العرض إلى ${dayLabel} بنجاح.`
        );
      }
      await Promise.all([
        loadIssues(),
        auditLoadedOnce || tab === 'weekdays' ? loadWeekdayAudit() : Promise.resolve(),
      ]);
      onDataUpdated();
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر تصحيح يوم العرض.');
    } finally {
      setFixingKey(null);
    }
  };

  const handleFixAllWeekdays = async () => {
    if (!canEdit || auditResults.length === 0) return;
    setFixingKey('__bulk__');
    try {
      const payload = auditResults.map((record) => ({
        seasonKey: record.seasonKey,
        animeId: record.animeId,
        expectedWeekday: record.expectedWeekday,
      }));
      const res = await fixWeekdayMismatches(token, payload);
      onToast(
        'success',
        `تم تصحيح يوم العرض لعدد ${res.fixedCount} أنمي وفقًا لتواريخ العرض الصحيحة.`
      );
      await Promise.all([loadIssues(), loadWeekdayAudit()]);
      onDataUpdated();
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر تنفيذ الإصلاح الجماعي لأيام العرض.');
    } finally {
      setFixingKey(null);
    }
  };

  const handleRefreshActive = () => {
    if (tab === 'weekdays') {
      loadWeekdayAudit();
      loadIssues();
    } else if (tab === 'queue') {
      loadQueue();
    } else {
      loadIssues();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101318] dark:text-[#F5F5F5]">
            مركز المراجعة والتحقق من جودة البيانات
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">
            كشف تلقائي للبيانات الناقصة أو المكررة أو أخطاء تطابق التاريخ مع يوم العرض وإدارة حالات الاعتماد.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-lg border border-[#101318]/12 bg-white p-1 dark:border-white/10 dark:bg-[#181B22]">
            <button
              type="button"
              onClick={() => setTab('issues')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'issues'
                  ? 'bg-[#E60066] text-white'
                  : 'text-[#4B5563] dark:text-[#BEBBB5]'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              تنبيهات الجودة ({issues.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('weekdays')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'weekdays'
                  ? 'bg-[#E60066] text-white'
                  : 'text-[#4B5563] dark:text-[#BEBBB5]'
              }`}
            >
              <CalendarX2 className="h-3.5 w-3.5" />
              تصحيح أيام العرض ({mismatchBadgeCount})
            </button>
            <button
              type="button"
              onClick={() => setTab('queue')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'queue'
                  ? 'bg-[#E60066] text-white'
                  : 'text-[#4B5563] dark:text-[#BEBBB5]'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              طابور المراجعة والاعتماد
            </button>
          </div>

          <button
            type="button"
            onClick={handleRefreshActive}
            className="inline-flex items-center gap-1 rounded-lg border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-3 py-2 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${(loadingIssues || loadingAudit || loadingQueue) ? 'animate-spin' : ''}`} />
            إعادة فحص
          </button>
        </div>
      </div>

      {tab === 'issues' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: `الكل (${issues.length})` },
                {
                  id: 'critical',
                  label: `حرجة (${issues.filter((i) => i.severity === 'critical').length})`,
                },
                {
                  id: 'warning',
                  label: `تحذيرات (${issues.filter((i) => i.severity === 'warning').length})`,
                },
                {
                  id: 'info',
                  label: `تنبيهات (${issues.filter((i) => i.severity === 'info').length})`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setIssueSeverityFilter(f.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  issueSeverityFilter === f.id
                    ? 'border-[#E60066] bg-[#E60066]/10 text-[#C80058] dark:text-[#FF4D94]'
                    : 'border-[#101318]/12 bg-white text-[#4B5563] dark:border-white/10 dark:bg-[#181B22] dark:text-[#BEBBB5]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22]">
            {loadingIssues ? (
              <div className="p-8 text-center text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                جارٍ فحص قاعدة البيانات...
              </div>
            ) : filteredIssues.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                <p className="text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                  لا توجد مشاكل في هذه الفئة
                </p>
                <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                  البيانات مكتملة ومطابقة لمعايير النشر.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#101318]/8 dark:divide-white/[0.06]">
                {filteredIssues.map((issue, idx) => {
                  const fixKey = `${issue.seasonKey}:${issue.animeId}`;
                  const canQuickFixWeekday =
                    canEdit &&
                    issue.issueType === 'weekday_mismatch' &&
                    issue.expectedWeekday &&
                    issue.expectedWeekday !== 'tba';

                  return (
                    <div
                      key={`${issue.animeId}-${issue.issueType}-${idx}`}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                              issue.severity === 'critical'
                                ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : issue.severity === 'warning'
                                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  : 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            <AlertTriangle className="h-3 w-3" />
                            {ISSUE_TYPE_LABELS[issue.issueType]}
                          </span>
                          <span className="font-mono-nums text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">
                            {issue.seasonKey} · #{issue.animeId}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                              REVIEW_STATUS_BADGE_CLASSES[issue.reviewStatus]
                            }`}
                          >
                            {REVIEW_STATUS_LABELS[issue.reviewStatus]}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                          {issue.title}
                        </p>
                        <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">{issue.message}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canQuickFixWeekday && issue.expectedWeekday && (
                          <button
                            type="button"
                            disabled={fixingKey !== null}
                            onClick={() =>
                              handleFixSingleWeekday(
                                issue.seasonKey,
                                issue.animeId,
                                issue.expectedWeekday!,
                                issue.title
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Wrench className="h-3.5 w-3.5" />
                            {fixingKey === fixKey
                              ? 'جارٍ التصحيح...'
                              : `تصحيح إلى يوم ${WEEKDAY_LABELS_AR[issue.expectedWeekday]}`}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onJumpToAnime(issue.seasonKey, issue.animeId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#101318]/15 dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5] hover:border-[#E60066]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          تعديل وإصلاح
                        </button>
                        {canEdit && issue.reviewStatus !== 'needs_update' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickReviewStatus(issue.seasonKey, issue.animeId, 'needs_update')
                            }
                            className="rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-500/25"
                          >
                            تعليم كـ يحتاج تحديث
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'weekdays' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={auditSeasonKey}
                onChange={(e) => setAuditSeasonKey(e.target.value)}
                aria-label="اختيار الموسم لفحص أيام العرض"
                className="rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5]"
              >
                <option value={ALL_SEASONS_KEY}>كل المواسم ({seasons.length})</option>
                {seasons.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.labelAr}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={loadingAudit || fixingKey !== null}
                onClick={loadWeekdayAudit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5] hover:border-[#E60066] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
                إعادة فحص التواريخ
              </button>
            </div>

            {canEdit && (
              <button
                type="button"
                disabled={loadingAudit || fixingKey !== null || auditResults.length === 0}
                onClick={handleFixAllWeekdays}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45"
              >
                <Wrench className="h-3.5 w-3.5" />
                {fixingKey === '__bulk__'
                  ? 'جارٍ إصلاح جميع الأيام...'
                  : `إصلاح جميع الأيام الخاطئة (${auditResults.length})`}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] p-4">
              <p className="text-[11px] font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                إجمالي الأعمال المفحوصة
              </p>
              <p className="mt-1 font-mono-nums text-2xl font-bold text-[#101318] dark:text-[#F5F5F5]">
                {loadingAudit ? '…' : auditTotalChecked}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CalendarCheck2 className="h-3.5 w-3.5" />
                أعمال بتاريخ صحيح مطابق لليوم
              </div>
              <p className="mt-1 font-mono-nums text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                {loadingAudit ? '…' : auditMatchingCount}
              </p>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                <CalendarX2 className="h-3.5 w-3.5" />
                أخطاء يوم العرض المكتشفة
              </div>
              <p className="mt-1 font-mono-nums text-2xl font-bold text-amber-800 dark:text-amber-300">
                {loadingAudit ? '…' : auditResults.length}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-sky-500/25 bg-sky-500/8 px-4 py-3 text-xs text-sky-900 dark:text-sky-200">
            يعتمد هذا الفحص على التاريخ الميلادي الدقيق لكل أنمي (اليوم / الشهر / السنة) لتحديد اليوم الصحيح في التقويم. عند الإصلاح، يتم تحديث يوم العرض فقط دون تغيير التاريخ أو العنوان العربي أو النبذة أو ملاحظة العرض المخصصة.
          </div>

          <div className="overflow-hidden rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22]">
            {loadingAudit ? (
              <div className="p-8 text-center text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                جارٍ مطابقة تواريخ العرض مع أيام الأسبوع...
              </div>
            ) : auditResults.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                <p className="text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                  جميع أيام العرض مطابقة لتواريخها الصحيحة
                </p>
                <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                  لم يتم العثور على أي أنمي بتاريخ صحيح مسجل في يوم أسبوع خاطئ.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#101318]/8 dark:divide-white/[0.06]">
                {auditResults.map((record) => {
                  const rowKey = `${record.seasonKey}:${record.animeId}`;
                  const isFixingThis = fixingKey === rowKey || fixingKey === '__bulk__';

                  return (
                    <div
                      key={rowKey}
                      className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {record.coverImage ? (
                          <img
                            src={record.coverImage}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-14 w-10 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <div className="h-14 w-10 shrink-0 rounded-md bg-[#101318]/10 dark:bg-white/10" />
                        )}

                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-[#101318] dark:text-[#F5F5F5] truncate">
                              {record.title}
                            </span>
                            <span className="font-mono-nums text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">
                              {record.seasonKey} · #{record.animeId}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="rounded-md border border-[#101318]/12 bg-[#F6F7F9] dark:border-white/10 dark:bg-[#101318] px-2 py-0.5 font-semibold text-[#101318] dark:text-[#F5F5F5]">
                              {record.formattedDate}
                              <span dir="ltr" className="mr-1.5 font-mono-nums text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">
                                ({record.isoDate})
                              </span>
                            </span>

                            <span className="rounded-md border border-rose-500/35 bg-rose-500/12 px-2 py-0.5 font-bold text-rose-700 dark:text-rose-300">
                              {record.currentWeekday === 'tba'
                                ? 'غير محدد'
                                : WEEKDAY_LABELS_AR[record.currentWeekday]}
                            </span>

                            <ArrowLeft className="h-3.5 w-3.5 text-[#4B5563] dark:text-[#BEBBB5]" />

                            <span className="rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                              {WEEKDAY_LABELS_AR[record.expectedWeekday]}
                            </span>
                          </div>

                          {record.broadcastOverride && (
                            <p className="text-[11px] text-amber-800 dark:text-amber-300">
                              ملاحظة العرض المخصصة محفوظة ولن تتغير: «{record.broadcastOverride}»
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canEdit && (
                          <button
                            type="button"
                            disabled={fixingKey !== null}
                            onClick={() =>
                              handleFixSingleWeekday(
                                record.seasonKey,
                                record.animeId,
                                record.expectedWeekday,
                                record.title
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Wrench className="h-3.5 w-3.5" />
                            {isFixingThis ? 'جارٍ الإصلاح...' : 'إصلاح اليوم'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onJumpToAnime(record.seasonKey, record.animeId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#101318]/15 dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5] hover:border-[#E60066]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          فتح المحرر
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] p-4">
            <select
              value={queueSeasonKey}
              onChange={(e) => setQueueSeasonKey(e.target.value)}
              className="rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
            >
              {seasons.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.labelAr}
                </option>
              ))}
            </select>

            <select
              value={queueStatusFilter}
              onChange={(e) => setQueueStatusFilter(e.target.value as ContentReviewStatus | 'all')}
              className="rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
            >
              <option value="all">كل الحالات</option>
              <option value="in_review">قيد المراجعة</option>
              <option value="needs_update">يحتاج إلى تحديث</option>
              <option value="draft">مسودة</option>
              <option value="published">منشور</option>
              <option value="archived">مؤرشف</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22]">
            {loadingQueue ? (
              <div className="p-8 text-center text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                جارٍ التحميل...
              </div>
            ) : filteredQueueItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                لا توجد أعمال مطابقة لهذا الفلتر.
              </div>
            ) : (
              <div className="divide-y divide-[#101318]/8 dark:divide-white/[0.06]">
                {filteredQueueItems.map((item) => {
                  const status = item.reviewStatus ?? 'published';
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.coverImage && (
                          <img
                            src={item.coverImage}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-12 w-9 shrink-0 rounded object-cover"
                          />
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-[#101318] dark:text-[#F5F5F5] truncate">
                              {getDisplayTitle(item).primary}
                            </span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                                REVIEW_STATUS_BADGE_CLASSES[status]
                              }`}
                            >
                              {REVIEW_STATUS_LABELS[status]}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">
                            المصدر: {item.dataSource || 'anilist'} · آخر تحقق:{' '}
                            {item.lastVerifiedAt
                              ? new Date(item.lastVerifiedAt).toLocaleDateString('ar-EG')
                              : 'غير موثق'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onJumpToAnime(queueSeasonKey, item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#101318]/15 dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          فتح المحرر
                        </button>
                        {canEdit && status !== 'published' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickReviewStatus(queueSeasonKey, item.id, 'published')
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            اعتماد ونشر
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
