import { ArrowLeft } from 'lucide-react';

interface AboutSectionProps {
  onStartSelecting: () => void;
}

const PILLARS = [
  {
    index: '01',
    title: 'استعراض منظم وموثوق',
    description:
      'بيانات رسمية محدثة مباشرة من AniList مع تمييز واضح بين مواعيد العرض المؤكدة والتقديرية دون أي تواريخ مختلقة.',
  },
  {
    index: '02',
    title: 'صورة ستوري جاهزة للنشر',
    description:
      'صمّم بطاقة 1080×1920 تضم بوسترات أعمالك المنتظرة بتوزيع تلقائي يحافظ على وضوح الشخصيات والأسماء.',
  },
  {
    index: '03',
    title: 'تصويت مجهول وشفاف',
    description:
      'اختياراتك تساهم تلقائيًا في إحصائيات جمهور أوتاكو في القمة باستخدام معرف عشوائي دون أي حساب أو بيانات شخصية.',
  },
];

export function AboutSection({ onStartSelecting }: AboutSectionProps) {
  return (
    <section className="border-b border-white/[0.08] bg-[#101318]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          {/* Editorial Narrative Column */}
          <div className="space-y-5 lg:col-span-5">
            <div className="flex items-center gap-3 text-xs font-semibold text-[#D4AF65]">
              <span aria-hidden="true" className="h-[1px] w-6 bg-[#D4AF65]/80" />
              <span>عن التجربة</span>
            </div>
            <h2 className="font-display text-2xl font-bold leading-snug text-[#F5F5F5] sm:text-3xl text-balance">
              اختار أنمياتك.. وشارك حماسك للموسم الجديد!
            </h2>
            <p className="text-sm leading-relaxed text-[#BEBBB5] sm:text-base">
              منصة OtakuFlQma (أوتاكو في القمة) صُممت لتكون مساحة اجتماعية تفاعلية تجمع عشاق الأنمي قبل انطلاق كل موسم جديد، بعيدًا عن قوائم المشاهدة المعقدة أو إجبارك على إنشاء حساب.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onStartSelecting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E60066] px-6 py-3 text-sm font-bold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)] transition-all duration-150 hover:bg-[#FF1A75] active:scale-[0.98] min-h-[44px]"
              >
                <span>ابدأ اختيار أنمياتك الآن</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Asymmetric Editorial Numbered Ledger (Whitespace + Hairlines instead of 3 boxed clones) */}
          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08] lg:col-span-7">
            {PILLARS.map((item) => (
              <div
                key={item.index}
                className="group flex flex-col gap-3 py-6 sm:flex-row sm:items-baseline sm:gap-8"
              >
                <span className="font-mono-nums text-lg font-bold text-[#D4AF65] shrink-0">
                  {item.index}
                </span>
                <div className="space-y-1.5">
                  <h3 className="font-display text-base font-bold text-[#F5F5F5] transition-colors duration-150 group-hover:text-[#FF1A75]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#BEBBB5]">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
