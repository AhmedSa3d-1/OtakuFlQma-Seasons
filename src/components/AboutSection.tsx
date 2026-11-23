interface AboutSectionProps {
  onStartSelecting: () => void;
}

export function AboutSection({ onStartSelecting }: AboutSectionProps) {
  return (
    <section className="border-b border-white/10 bg-[#101318]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <p className="text-xs font-semibold text-[#D4AF65]">عن التجربة</p>
            <h2 className="font-display text-2xl font-bold text-[#F5F5F5] sm:text-3xl">
              اختار أنمياتك.. وشارك حماسك للموسم الجديد!
            </h2>
            <p className="text-sm leading-relaxed text-[#BEBBB5]">
              منصة OtakuFlQma (أوتاكو في القمة) صُممت لتكون مساحة اجتماعية تفاعلية تجمع عشاق الأنمي قبل انطلاق كل موسم جديد، بعيدًا عن قوائم المشاهدة المعقدة أو إجبارك على إنشاء حساب.
            </p>
            <button
              type="button"
              onClick={onStartSelecting}
              className="inline-flex items-center justify-center rounded-lg bg-[#E60066] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#FF1A75] min-h-[44px]"
            >
              ابدأ اختيار أنمياتك الآن
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
            <div className="rounded-xl border border-white/10 bg-[#181B22] p-5 space-y-2">
              <p className="font-mono-nums text-xs font-bold text-[#D4AF65]">01</p>
              <h3 className="font-display text-base font-bold text-[#F5F5F5]">
                استعراض منظم وموثوق
              </h3>
              <p className="text-xs leading-relaxed text-[#BEBBB5]">
                بيانات رسمية محدثة مباشرة من AniList مع تمييز واضح بين مواعيد العرض المؤكدة والتقديرية دون أي تواريخ مختلقة.
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#181B22] p-5 space-y-2">
              <p className="font-mono-nums text-xs font-bold text-[#D4AF65]">02</p>
              <h3 className="font-display text-base font-bold text-[#F5F5F5]">
                صورة ستوري جاهزة للنشر
              </h3>
              <p className="text-xs leading-relaxed text-[#BEBBB5]">
                صمّم بطاقة 1080×1920 تضم بوسترات أعمالك المنتظرة بتوزيع تلقائي يحافظ على وضوح الشخصيات والأسماء.
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#181B22] p-5 space-y-2">
              <p className="font-mono-nums text-xs font-bold text-[#D4AF65]">03</p>
              <h3 className="font-display text-base font-bold text-[#F5F5F5]">
                تصويت مجهول وشفاف
              </h3>
              <p className="text-xs leading-relaxed text-[#BEBBB5]">
                اختياراتك تساهم تلقائيًا في إحصائيات جمهور أوتاكو في القمة باستخدام معرف عشوائي دون أي حساب أو بيانات شخصية.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
