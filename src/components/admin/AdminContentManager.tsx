import {
  Eye,
  FileText,
  Globe,
  HelpCircle,
  Megaphone,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { AdminRole, SiteContentData } from '../../types/anime';
import { fetchAdminContent, saveAdminContent } from '../../utils/api';
import { canEditContent } from './adminTypes';

interface AdminContentManagerProps {
  token: string;
  role: AdminRole;
  onContentSaved: () => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

type ContentTab = 'hero' | 'about' | 'banner' | 'legal' | 'footer';

export function AdminContentManager({
  token,
  role,
  onContentSaved,
  onToast,
}: AdminContentManagerProps) {
  const [content, setContent] = useState<SiteContentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<ContentTab>('hero');
  const [showPreview, setShowPreview] = useState(false);

  const canEdit = canEditContent(role);

  const loadContent = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminContent(token);
      setContent(res.content);
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر تحميل نصوص وصفحات الموقع.');
    } finally {
      setLoading(false);
    }
  }, [token, onToast]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  const handleSave = async () => {
    if (!content || !canEdit) return;
    setSaving(true);
    try {
      const res = await saveAdminContent(token, content);
      setContent(res.content);
      onToast('success', 'تم حفظ ونشر التعديلات على صفحات الموقع بنجاح.');
      onContentSaved();
    } catch (err) {
      onToast('error', (err as Error).message || 'تعذر حفظ المحتوى.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !content) {
    return (
      <div className="h-96 animate-pulse rounded-xl border border-[#101318]/10 bg-white dark:border-white/10 dark:bg-[#181B22]" />
    );
  }

  if (!content) return null;

  const updateField = <K extends keyof SiteContentData>(key: K, val: SiteContentData[K]) => {
    setContent((prev) => (prev ? { ...prev, [key]: val } : prev));
  };

  const tabs: Array<{ id: ContentTab; label: string; icon: typeof Sparkles }> = [
    { id: 'hero', label: 'الواجهة الرئيسية (Hero)', icon: Sparkles },
    { id: 'about', label: 'عن المنصة والركائز', icon: FileText },
    { id: 'banner', label: 'شريط الإعلانات العلوي', icon: Megaphone },
    { id: 'legal', label: 'الخصوصية والشروط والأسئلة', icon: HelpCircle },
    { id: 'footer', label: 'التذييل وروابط التواصل', icon: Globe },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101318] dark:text-[#F5F5F5]">
            إدارة محتوى وصفحات الموقع
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">
            حرّر نصوص الرئيسية، عن الموقع، السياسات، الأسئلة الشائعة، والتذييل مع معاينة قبل النشر.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-4 py-2 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5]"
          >
            <Eye className="h-4 w-4" />
            معاينة قبل النشر
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E60066] px-5 py-2 text-xs font-bold text-white hover:bg-[#FF1A75] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'جارٍ الحفظ...' : 'حفظ ونشر'}
            </button>
          )}
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#E60066] bg-[#E60066]/10 text-[#C80058] dark:text-[#FF4D94]'
                  : 'border-[#101318]/12 bg-white text-[#4B5563] dark:border-white/10 dark:bg-[#181B22] dark:text-[#BEBBB5]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="rounded-xl border border-[#101318]/10 bg-white dark:border-white/[0.08] dark:bg-[#181B22] p-6 space-y-5">
        {activeTab === 'hero' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                الشارة التعريفية (Tag)
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroTag}
                onChange={(e) => updateField('heroTag', e.target.value)}
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-sm text-[#101318] dark:text-[#F5F5F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                العنوان الرئيسي
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroTitle}
                onChange={(e) => updateField('heroTitle', e.target.value)}
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-sm text-[#101318] dark:text-[#F5F5F5]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                النص التمهيدي (Subtitle)
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={content.heroSubtitle}
                onChange={(e) => updateField('heroSubtitle', e.target.value)}
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-sm text-[#101318] dark:text-[#F5F5F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                نص الزر الأساسي
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroPrimaryCta}
                onChange={(e) => updateField('heroPrimaryCta', e.target.value)}
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-sm text-[#101318] dark:text-[#F5F5F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                نص الزر الثانوي
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroSecondaryCta}
                onChange={(e) => updateField('heroSecondaryCta', e.target.value)}
                className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-sm text-[#101318] dark:text-[#F5F5F5]"
              />
            </div>
          </div>
        )}

        {activeTab === 'about' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                  وسم القسم
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={content.aboutBadge}
                  onChange={(e) => updateField('aboutBadge', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-sm text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                  عنوان قسم عن المنصة
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={content.aboutTitle}
                  onChange={(e) => updateField('aboutTitle', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-sm text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                  الوصف التعريفي
                </label>
                <textarea
                  rows={3}
                  disabled={!canEdit}
                  value={content.aboutDescription}
                  onChange={(e) => updateField('aboutDescription', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-sm text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-[#101318]/10 dark:border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                  ركائز وتجربة الموقع
                </h3>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      updateField('aboutPillars', [
                        ...content.aboutPillars,
                        {
                          index: String(content.aboutPillars.length + 1).padStart(2, '0'),
                          title: 'ميزة جديدة',
                          description: 'وصف مختصر للميزة',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#101318]/15 dark:border-white/15 px-3 py-1 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    إضافة ركيزة
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {content.aboutPillars.map((pillar, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#101318]/10 bg-[#F6F7F9] dark:border-white/10 dark:bg-[#101318] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={pillar.index}
                        onChange={(e) => {
                          const next = [...content.aboutPillars];
                          next[idx] = { ...pillar, index: e.target.value };
                          updateField('aboutPillars', next);
                        }}
                        className="w-14 rounded border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-2 py-1 font-mono-nums text-xs text-center text-[#101318] dark:text-[#F5F5F5]"
                      />
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={pillar.title}
                        onChange={(e) => {
                          const next = [...content.aboutPillars];
                          next[idx] = { ...pillar, title: e.target.value };
                          updateField('aboutPillars', next);
                        }}
                        className="flex-1 rounded border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-2.5 py-1 text-xs font-bold text-[#101318] dark:text-[#F5F5F5]"
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'aboutPillars',
                              content.aboutPillars.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-rose-600 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      value={pillar.description}
                      onChange={(e) => {
                        const next = [...content.aboutPillars];
                        next[idx] = { ...pillar, description: e.target.value };
                        updateField('aboutPillars', next);
                      }}
                      className="w-full rounded border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-2.5 py-1.5 text-xs text-[#101318] dark:text-[#F5F5F5]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'banner' && (
          <div className="space-y-4">
            <label className="inline-flex items-center gap-2 text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={content.announcementEnabled}
                onChange={(e) => updateField('announcementEnabled', e.target.checked)}
                className="accent-[#E60066]"
              />
              تفعيل شريط التنبيهات / الإعلانات أعلى الموقع
            </label>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                  نص الإعلان
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={content.announcementText}
                  onChange={(e) => updateField('announcementText', e.target.value)}
                  placeholder="مثال: تصويت أنميات موسم شتاء 2027 متاح الآن!"
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-sm text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                  نوع التنبيه
                </label>
                <select
                  disabled={!canEdit}
                  value={content.announcementType}
                  onChange={(e) =>
                    updateField('announcementType', e.target.value as 'info' | 'warning' | 'promo')
                  }
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
                >
                  <option value="info">معلومة عامة (Info)</option>
                  <option value="promo">حدث / تصويت (Promo)</option>
                  <option value="warning">تنبيه مهم (Warning)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                  رابط اختياري (https://...)
                </label>
                <input
                  type="url"
                  dir="ltr"
                  disabled={!canEdit}
                  value={content.announcementLink}
                  onChange={(e) => updateField('announcementLink', e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'legal' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#101318] dark:text-[#F5F5F5]">
                  عنوان صفحة سياسة الخصوصية
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={content.privacyTitle}
                  onChange={(e) => updateField('privacyTitle', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
                />
                <textarea
                  rows={5}
                  disabled={!canEdit}
                  value={content.privacyBody}
                  onChange={(e) => updateField('privacyBody', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#101318] dark:text-[#F5F5F5]">
                  عنوان صفحة شروط الاستخدام
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={content.termsTitle}
                  onChange={(e) => updateField('termsTitle', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
                />
                <textarea
                  rows={5}
                  disabled={!canEdit}
                  value={content.termsBody}
                  onChange={(e) => updateField('termsBody', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-[#101318]/10 dark:border-white/10 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  disabled={!canEdit}
                  value={content.faqTitle}
                  onChange={(e) => updateField('faqTitle', e.target.value)}
                  className="rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-1.5 text-sm font-bold text-[#101318] dark:text-[#F5F5F5]"
                />
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      updateField('faqItems', [
                        ...content.faqItems,
                        { q: 'سؤال جديد؟', a: 'الإجابة هنا.' },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#101318]/15 dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    إضافة سؤال شائع
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {content.faqItems.map((faq, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#101318]/10 bg-[#F6F7F9] dark:border-white/10 dark:bg-[#101318] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={faq.q}
                        onChange={(e) => {
                          const next = [...content.faqItems];
                          next[idx] = { ...faq, q: e.target.value };
                          updateField('faqItems', next);
                        }}
                        className="flex-1 rounded border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-2.5 py-1.5 text-xs font-bold text-[#101318] dark:text-[#F5F5F5]"
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'faqItems',
                              content.faqItems.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-rose-600 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      value={faq.a}
                      onChange={(e) => {
                        const next = [...content.faqItems];
                        next[idx] = { ...faq, a: e.target.value };
                        updateField('faqItems', next);
                      }}
                      className="w-full rounded border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] px-2.5 py-1.5 text-xs text-[#101318] dark:text-[#F5F5F5]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'footer' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                  اسم العلامة في التذييل
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={content.footerBrandTitle}
                  onChange={(e) => updateField('footerBrandTitle', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                  الشعار النصي (Tagline)
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={content.footerTagline}
                  onChange={(e) => updateField('footerTagline', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4B5563] dark:text-[#BEBBB5]">
                  حقوق النشر
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={content.footerCopyright}
                  onChange={(e) => updateField('footerCopyright', e.target.value)}
                  className="w-full rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-3 py-2 text-xs text-[#101318] dark:text-[#F5F5F5]"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-[#101318]/10 dark:border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#101318] dark:text-[#F5F5F5]">
                  روابط الشبكات الاجتماعية
                </h3>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      updateField('socialLinks', [
                        ...content.socialLinks,
                        { platform: 'X', label: 'X / Twitter', url: 'https://x.com/OtakuFlQma' },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#101318]/15 dark:border-white/15 px-3 py-1 text-xs font-semibold text-[#101318] dark:text-[#F5F5F5]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    إضافة رابط
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {content.socialLinks.map((link, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={link.platform}
                      onChange={(e) => {
                        const next = [...content.socialLinks];
                        next[idx] = { ...link, platform: e.target.value };
                        updateField('socialLinks', next);
                      }}
                      placeholder="المنصة"
                      className="w-28 rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-2.5 py-1.5 text-xs text-[#101318] dark:text-[#F5F5F5]"
                    />
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={link.label}
                      onChange={(e) => {
                        const next = [...content.socialLinks];
                        next[idx] = { ...link, label: e.target.value };
                        updateField('socialLinks', next);
                      }}
                      placeholder="اسم الظهور"
                      className="w-36 rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-2.5 py-1.5 text-xs text-[#101318] dark:text-[#F5F5F5]"
                    />
                    <input
                      type="url"
                      dir="ltr"
                      disabled={!canEdit}
                      value={link.url}
                      onChange={(e) => {
                        const next = [...content.socialLinks];
                        next[idx] = { ...link, url: e.target.value };
                        updateField('socialLinks', next);
                      }}
                      placeholder="https://..."
                      className="flex-1 min-w-[200px] rounded-lg border border-[#101318]/15 bg-[#F6F7F9] dark:border-white/15 dark:bg-[#101318] px-2.5 py-1.5 text-xs text-[#101318] dark:text-[#F5F5F5]"
                    />
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            'socialLinks',
                            content.socialLinks.filter((_, i) => i !== idx)
                          )
                        }
                        className="rounded p-1.5 text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Preview Before Publish Modal */}
      {showPreview && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowPreview(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#101318]/10 dark:border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-[#101318] dark:text-[#F5F5F5]">
                معاينة حية قبل النشر
              </h3>
              <button type="button" onClick={() => setShowPreview(false)}>
                <X className="h-4 w-4 text-[#4B5563] dark:text-[#BEBBB5]" />
              </button>
            </div>

            {content.announcementEnabled && content.announcementText && (
              <div className="rounded-lg border border-[#E60066]/40 bg-[#E60066]/10 px-4 py-2.5 text-center text-xs font-bold text-[#C80058] dark:text-[#FF4D94]">
                {content.announcementText}
              </div>
            )}

            <div className="rounded-xl border border-[#101318]/10 bg-[#101318] p-6 text-[#F5F5F5] space-y-3">
              <span className="inline-block text-[11px] font-semibold text-[#D4AF65]">
                {content.heroTag}
              </span>
              <h4 className="font-display text-2xl font-bold">{content.heroTitle}</h4>
              <p className="text-xs text-[#BEBBB5] leading-relaxed">{content.heroSubtitle}</p>
              <div className="flex gap-2 pt-2">
                <span className="rounded-lg bg-[#E60066] px-4 py-2 text-xs font-bold text-white">
                  {content.heroPrimaryCta}
                </span>
                <span className="rounded-lg border border-white/20 px-4 py-2 text-xs font-bold">
                  {content.heroSecondaryCta}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#101318]/10 bg-[#F6F7F9] dark:border-white/10 dark:bg-[#101318] p-5 space-y-2">
              <p className="text-xs font-bold text-[#E60066]">{content.aboutBadge}</p>
              <h5 className="font-display text-base font-bold text-[#101318] dark:text-[#F5F5F5]">
                {content.aboutTitle}
              </h5>
              <p className="text-xs text-[#4B5563] dark:text-[#BEBBB5]">{content.aboutDescription}</p>
            </div>

            <div className="flex items-center justify-between border-t border-[#101318]/10 dark:border-white/10 pt-3 text-xs text-[#4B5563] dark:text-[#BEBBB5]">
              <span>
                {content.footerBrandTitle} · {content.footerCopyright}
              </span>
              <span>{content.socialLinks.map((l) => l.label).join(' · ')}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
