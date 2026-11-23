import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AdminRole,
  AnimeItem,
  ContentReviewStatus,
  DataQualityIssue,
} from '../../types/anime';
import {
  fetchQualityIssues,
  fetchSeasonData,
  updateAdminAnime,
} from '../../utils/api';
import { getDisplayTitle } from '../../utils/animeFilter';
import type { SeasonOption } from '../../utils/season';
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

const ISSUE_TYPE_LABELS: Record<DataQualityIssue['issueType'], string> = {
  missing_arabic_title: 'عنوان عربي ناقص',
  missing_synopsis: 'نبذة عربية ناقصة',
  missing_image: 'صورة غلاف مفقودة',
  missing_studio: 'الاستوديو غير محدد',
  invalid_url: 'رابط غير صالح',
  duplicate_title: 'تشابه أو تكرار اسم',
  imminent_premiere: 'موعد عرض قريب',
  schedule_conflict: 'تضارب جدول بث',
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
  const [tab, setTab] = useState<'issues' | 'queue'>('issues');
  const [issues, setIssues] = useState<DataQualityIssue[]>([]);
  const [loadingIssues, setLoadingIssues] = useState(true);
  const [issueSeverityFilter, setIssueSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');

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
    if (tab === 'queue') {
      loadQueue();
    }
  }, [tab, loadQueue]);

  const filteredIssues = useMemo(() => {
    if (issueSeverityFilter === 'all') return issues;
    return issues.filter((i) => i.severity === issueSeverityFilter);
  }, [issues, issueSeverityFilter]);

  const filteredQueueItems = useMemo(() => {
    if (queueStatusFilter === 'all') return seasonItems;
    return seasonItems.filter((item) => (item.reviewStatus ?? 'published') === queueStatusFilter);
  }, [seasonItems, queueStatusFilter]);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101318] dark:text-[#F5F5F5]">
            مركز المراجعة والتحقق من جودة البيانات
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">
            كشف تلقائي للبيانات الناقصة أو المكررة أو الروابط غير الصالحة وإدارة حالات الاعتماد.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#101318]/12 bg-white p-1 dark:border-white/10 dark:bg-[#181B22]">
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
            onClick={loadIssues}
            className="inline-flex items-center gap-1 rounded-lg border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-3 py-2 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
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
                {filteredIssues.map((issue, idx) => (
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
                ))}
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
