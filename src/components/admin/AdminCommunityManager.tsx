import {
  AlertTriangle,
  Download,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { AdminRole, CommunityStats } from '../../types/anime';
import {
  fetchAdminCommunitySummary,
  resetCommunityVotingApi,
  updateAdminSeason,
} from '../../utils/api';
import {
  canEditContent,
  canManageAdmin,
  downloadTextFile,
  escapeCsvCell,
} from './adminTypes';

interface AdminCommunityManagerProps {
  token: string;
  role: AdminRole;
  initialSeasonKey: string;
  onCommunityChanged: () => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

interface SeasonCommunityInfo {
  seasonKey: string;
  labelAr: string;
  votingOpen: boolean;
  votingStartAt: string | null;
  votingEndAt: string | null;
  participantsCount: number;
  votesCount: number;
}

function SvgRankBar({ pct }: { pct: number }) {
  const safe = Math.max(2, Math.min(100, pct));
  return (
    <div className="h-2 w-24 overflow-hidden rounded-full bg-[#EFF1F5] dark:bg-[#101318]">
      <svg viewBox="0 0 100 6" preserveAspectRatio="none" className="block h-full w-full" aria-hidden="true">
        <rect x="0" y="0" width={safe} height="6" rx="3" fill="#E60066" />
      </svg>
    </div>
  );
}

export function AdminCommunityManager({
  token,
  role,
  initialSeasonKey,
  onCommunityChanged,
  onToast,
}: AdminCommunityManagerProps) {
  const [selectedSeasonKey, setSelectedSeasonKey] = useState(initialSeasonKey);
  const [stats, setStats] = useState<CommunityStats | null>(null);
  const [seasonsList, setSeasonsList] = useState<SeasonCommunityInfo[]>([]);
  const [loading, setLoading] = useState(true);

  const [startAtInput, setStartAtInput] = useState('');
  const [endAtInput, setEndAtInput] = useState('');
  const [savingWindow, setSavingWindow] = useState(false);

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const canEdit = canEditContent(role);
  const canManage = canManageAdmin(role);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminCommunitySummary(token, selectedSeasonKey);
      setStats(res.stats);
      setSeasonsList(res.seasons);
      const current = res.seasons.find((s) => s.seasonKey === selectedSeasonKey);
      const toLocal = (iso: string | null) => {
        if (!iso) return '';
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        const p = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
      };
      setStartAtInput(toLocal(current?.votingStartAt ?? null));
      setEndAtInput(toLocal(current?.votingEndAt ?? null));
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر تحميل بيانات مجتمع التصويت.');
    } finally {
      setLoading(false);
    }
  }, [token, selectedSeasonKey, onToast]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const currentSeasonMeta = seasonsList.find((s) => s.seasonKey === selectedSeasonKey);

  const handleToggleVoting = async () => {
    if (!canEdit || !currentSeasonMeta) return;
    try {
      await updateAdminSeason(token, selectedSeasonKey, {
        votingOpen: !currentSeasonMeta.votingOpen,
      });
      onToast(
        'success',
        !currentSeasonMeta.votingOpen
          ? 'تم فتح التصويت لهذا الموسم.'
          : 'تم إغلاق التصويت لهذا الموسم.'
      );
      await loadSummary();
      onCommunityChanged();
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر تحديث حالة التصويت.');
    }
  };

  const handleSaveWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSavingWindow(true);
    try {
      await updateAdminSeason(token, selectedSeasonKey, {
        votingStartAt: startAtInput ? new Date(startAtInput).toISOString() : null,
        votingEndAt: endAtInput ? new Date(endAtInput).toISOString() : null,
      });
      onToast('success', 'تم حفظ نافذة توقيت التصويت.');
      await loadSummary();
      onCommunityChanged();
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر حفظ نافذة التوقيت.');
    } finally {
      setSavingWindow(false);
    }
  };

  const handleResetVoting = async () => {
    if (!canManage) return;
    setResetting(true);
    try {
      const res = await resetCommunityVotingApi(token, selectedSeasonKey);
      onToast(
        'success',
        `تم تصفير تصويتات الموسم (${res.deletedPicks} صوت من ${res.deletedParticipants} مشارك).`
      );
      setConfirmReset(false);
      await loadSummary();
      onCommunityChanged();
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر إعادة تعيين التصويت.');
    } finally {
      setResetting(false);
    }
  };

  const handleExportCsv = () => {
    if (!stats) return;
    const header = ['Rank', 'AnimeID', 'Arabic/Primary Title', 'English Title', 'Votes', 'Percentage'].map(
      escapeCsvCell
    );
    const rows = stats.allRankings.map((r) =>
      [
        r.rank,
        r.animeId,
        r.anime?.title || `#${r.animeId}`,
        r.anime?.englishTitle || '',
        r.count,
        `${r.percentage}%`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadTextFile(
      `otakuflqma-community-${selectedSeasonKey}.csv`,
      '\uFEFF' + [header.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
    onToast('success', 'تم تصدير نتائج التصويت المجمعة بصيغة CSV.');
  };

  const handleExportJson = () => {
    if (!stats) return;
    downloadTextFile(
      `otakuflqma-community-${selectedSeasonKey}.json`,
      JSON.stringify(stats, null, 2),
      'application/json'
    );
    onToast('success', 'تم تصدير نتائج التصويت بصيغة JSON.');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101318] dark:text-[#F5F5F5]">
            إدارة مجتمع أوتاكو في القمة والتصويت
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">
            تحليلات مجمّعة لترتيب الأنميات الأكثر انتظارًا وإدارة نوافذ التصويت دون أي تتبع شخصي.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSeasonKey}
            onChange={(e) => setSelectedSeasonKey(e.target.value)}
            className="rounded-lg border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-3 py-2 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5]"
          >
            {seasonsList.map((s) => (
              <option key={s.seasonKey} value={s.seasonKey}>
                {s.labelAr} ({s.votesCount} صوت)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!stats || stats.allRankings.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-3 py-2 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={!stats || stats.allRankings.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-3 py-2 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* Zero-PII Privacy Safeguard Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200">
        <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
        <p>
          <strong>الخصوصية أولًا:</strong> نظام التصويت في OtakuFlQma مجهول 100%. لا تُجمع أو تُعرض أي أسماء مستخدمين أو حسابات أو عناوين IP، وتقتصر الإحصائيات على إجمالي الأرقام المجمعة لكل أنمي.
        </p>
      </div>

      {/* Summary & Controls Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
              إحصائيات الموسم المختار
            </span>
            <Users className="h-4 w-4 text-[#E60066]" />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-lg bg-[#F6F7F9] dark:bg-[#101318] p-3">
              <p className="text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">المشاركون (مجهول)</p>
              <p className="font-mono-nums text-2xl font-bold text-[#101318] dark:text-[#F5F5F5] mt-1">
                {stats?.totalParticipants ?? 0}
              </p>
            </div>
            <div className="rounded-lg bg-[#F6F7F9] dark:bg-[#101318] p-3">
              <p className="text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">إجمالي الأصوات</p>
              <p className="font-mono-nums text-2xl font-bold text-[#E60066] mt-1">
                {stats?.totalSelections ?? 0}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">
            آخر تحديث:{' '}
            {stats?.lastUpdatedAt
              ? new Date(stats.lastUpdatedAt).toLocaleString('ar-EG', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              : 'لا يوجد نشاط بعد'}
          </p>
        </div>

        {/* Voting Window & Toggle */}
        <form
          onSubmit={handleSaveWindow}
          className="lg:col-span-2 rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                التحكم في فتح وإغلاق التصويت وفترة الصلاحية
              </h3>
              <p className="text-[11px] text-[#4B5563] dark:text-[#BEBBB5]">
                عند الإغلاق أو انتهاء المدة، يتمكن الزوار من استعراض القائمة المحلية دون إرسال أصوات جديدة.
              </p>
            </div>

            {canEdit && currentSeasonMeta && (
              <button
                type="button"
                onClick={handleToggleVoting}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-white ${
                  currentSeasonMeta.votingOpen
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {currentSeasonMeta.votingOpen ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    مفتوح حاليًا (اضغط للإغلاق)
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    مغلق حاليًا (اضغط للفتح)
                  </>
                )}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                تاريخ ووقت البدء (اختياري)
              </label>
              <input
                type="datetime-local"
                dir="ltr"
                disabled={!canEdit}
                value={startAtInput}
                onChange={(e) => setStartAtInput(e.target.value)}
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                تاريخ ووقت الإغلاق (اختياري)
              </label>
              <input
                type="datetime-local"
                dir="ltr"
                disabled={!canEdit}
                value={endAtInput}
                onChange={(e) => setEndAtInput(e.target.value)}
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {canManage ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                تصفير تصويتات هذا الموسم
              </button>
            ) : (
              <span />
            )}

            {canEdit && (
              <button
                type="submit"
                disabled={savingWindow}
                className="rounded-lg bg-[#E60066] px-4 py-2 text-xs font-bold text-white hover:bg-[#FF1A75] disabled:opacity-60"
              >
                {savingWindow ? 'جارٍ الحفظ...' : 'حفظ نافذة التصويت'}
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Rankings Table */}
      <div className="overflow-hidden rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22]">
        <div className="flex items-center justify-between border-b border-[#101318]/10 dark:border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#9A721E] dark:text-[#D4AF65]" />
            <h3 className="font-display text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
              جدول ترتيب الأنميات حسب اختيارات المجتمع
            </h3>
          </div>
          <span className="font-mono-nums text-xs text-[#4B5563] dark:text-[#BEBBB5]">
            {stats?.allRankings.length ?? 0} عمل في الترتيب
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#4B5563] dark:text-[#BEBBB5]">
            جارٍ تحميل النتائج...
          </div>
        ) : !stats || stats.allRankings.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#4B5563] dark:text-[#BEBBB5]">
            لا توجد أصوات مسجلة لهذا الموسم حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#F6F7F9] dark:bg-[#101318] text-[#4B5563] dark:text-[#BEBBB5]">
                <tr>
                  <th className="px-4 py-3 font-semibold">الترتيب</th>
                  <th className="px-4 py-3 font-semibold">الأنمي</th>
                  <th className="px-4 py-3 font-semibold">الصيغة / الاستوديو</th>
                  <th className="px-4 py-3 font-semibold">عدد الأصوات</th>
                  <th className="px-4 py-3 font-semibold">النسبة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#101318]/8 dark:divide-white/[0.06]">
                {stats.allRankings.map((row) => (
                  <tr key={row.animeId} className="hover:bg-[#F6F7F9]/60 dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono-nums font-bold text-[#9A721E] dark:text-[#D4AF65]">
                      #{row.rank}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {row.anime?.coverImage && (
                          <img
                            src={row.anime.coverImage}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-10 w-7 shrink-0 rounded object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-[#101318] dark:text-[#F5F5F5] truncate max-w-[260px]">
                            {row.anime?.title || `Anime #${row.animeId}`}
                          </p>
                          <p className="text-[11px] text-[#4B5563] dark:text-[#BEBBB5] truncate max-w-[260px]" dir="ltr">
                            {row.anime?.englishTitle || ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#4B5563] dark:text-[#BEBBB5]">
                      {row.anime?.format || 'TV'}
                      {row.anime?.studios?.[0] ? ` · ${row.anime.studios[0]}` : ''}
                    </td>
                    <td className="px-4 py-3 font-mono-nums font-bold text-[#101318] dark:text-[#F5F5F5]">
                      {row.count}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <SvgRankBar pct={row.percentage} />
                        <span className="font-mono-nums font-semibold text-[#E60066]">
                          {row.percentage}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm Reset Dialog */}
      {confirmReset && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmReset(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-white dark:bg-[#181B22] p-6 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#101318] dark:text-[#F5F5F5]">
                  تأكيد تصفير تصويتات الموسم
                </h3>
                <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">
                  الموسم: {currentSeasonMeta?.labelAr || selectedSeasonKey}
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#4B5563] dark:text-[#BEBBB5]">
              سيؤدي هذا الإجراء إلى حذف جميع الأصوات والاختيارات المسجلة لهذا الموسم نهائيًا من قاعدة البيانات. لا يمكن التراجع عن هذه الخطوة.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[#101318]/15 px-4 py-2 text-xs font-semibold text-[#4B5563] dark:border-white/15 dark:text-[#BEBBB5]"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={handleResetVoting}
                disabled={resetting}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {resetting ? 'جارٍ التصفير...' : 'نعم، تصفير الأصوات'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
