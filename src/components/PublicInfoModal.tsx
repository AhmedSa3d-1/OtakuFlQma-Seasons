import { ChevronDown, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { SiteContentData } from '../types/anime';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';

export type PublicDocType = 'privacy' | 'terms' | 'faq';

interface PublicInfoModalProps {
  docType: PublicDocType;
  siteContent?: SiteContentData;
  onClose: () => void;
}

export function PublicInfoModal({ docType, siteContent, onClose }: PublicInfoModalProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const modalRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(modalRef, onClose);

  const title =
    docType === 'privacy'
      ? siteContent?.privacyTitle || 'سياسة الخصوصية – OtakuFlQma'
      : docType === 'terms'
        ? siteContent?.termsTitle || 'شروط الاستخدام – OtakuFlQma'
        : siteContent?.faqTitle || 'الأسئلة الشائعة';

  const body =
    docType === 'privacy'
      ? siteContent?.privacyBody ||
        'التصويت وبناء قائمة الانتظار في OtakuFlQma يتم بشكل مجهول تمامًا دون طلب تسجيل دخول.'
      : siteContent?.termsBody ||
        'تُعرض بيانات الأنمي ومواعيد العرض لأغراض إعلامية ومجتمعية اعتمادًا على المصادر الرسمية.';

  const faqItems = siteContent?.faqItems ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="public-doc-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-[#101318]/15 bg-white dark:border-white/15 dark:bg-[#181B22] surface-elevated p-6 space-y-5 focus:outline-none"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#101318]/10 dark:border-white/10 pb-4">
          <h3
            id="public-doc-title"
            className="font-display text-xl font-bold text-[#101318] dark:text-[#F5F5F5]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#101318]/15 text-[#4B5563] hover:text-[#101318] dark:border-white/15 dark:text-[#BEBBB5] dark:hover:text-[#F5F5F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {docType === 'faq' ? (
          <div className="space-y-3">
            {faqItems.length === 0 ? (
              <p className="text-sm text-[#4B5563] dark:text-[#BEBBB5]">
                لا توجد أسئلة مضافة بعد.
              </p>
            ) : (
              faqItems.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#101318]/10 dark:border-white/10 bg-[#F6F7F9] dark:bg-[#101318]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3.5 text-right text-sm font-bold text-[#101318] dark:text-[#F5F5F5]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-[#E60066]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="border-t border-[#101318]/10 dark:border-white/10 px-4 py-3 text-sm leading-relaxed text-[#4B5563] dark:text-[#BEBBB5]">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <p className="whitespace-pre-line text-sm leading-relaxed text-[#374151] dark:text-[#D6D3CD]">
            {body}
          </p>
        )}
      </div>
    </div>
  );
}
