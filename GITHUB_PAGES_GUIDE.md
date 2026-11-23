# دليل تشغيل وإدارة OtakuFlQma عبر GitHub و GitHub Pages

يمكنك استضافة وتشغيل الموقع بالكامل مجانًا عبر **GitHub Pages** والتحكم في المواسم والأنميات والنصوص العربية مباشرة عبر تعديل ملفات JSON داخل المستودع.

---

## 1. تفعيل GitHub Pages لأول مرة

1. ارفع ملفات المشروع إلى مستودع على GitHub على فرع `main`.
2. من إعدادات المستودع افتح **Settings → Pages**.
3. تحت **Build and deployment → Source** اختر **GitHub Actions**.
4. سيعمل ملف `.github/workflows/deploy-pages.yml` تلقائيًا مع كل تعديل على `main` لبناء ونشر مجلد `dist/` على رابط GitHub Pages.

---

## 2. ملفات التحكم عبر JSON داخل GitHub

توجد جميع إعدادات الموقع في مجلد `public/data/`:

### أ) الإعدادات العامة: `public/data/config.json`

```json
{
  "brandName": "OtakuFlQma",
  "brandNameAr": "أوتاكو في القمة",
  "logoUrl": "./assets/aistudio/file_000000009c288246bfcd7daae0e8cb8e_372f86d9.png",
  "activeSeason": "WINTER_2027",
  "nextSeason": "SPRING_2027",
  "availableSeasons": [
    "WINTER_2027",
    "SPRING_2027",
    "SUMMER_2027",
    "FALL_2027",
    "WINTER_2028"
  ],
  "shareText": "نص المشاركة الافتراضي...",
  "social": {
    "handle": "@OtakuFlQma",
    "platforms": ["Facebook", "Instagram", "Threads"]
  },
  "communityApiBase": "",
  "staticCommunityStatsUrl": ""
}
```

- لتغيير الموسم الافتراضي إلى ربيع 2027 مثلًا، عدّل `"activeSeason"` إلى `"SPRING_2027"` و`"nextSeason"` إلى `"SUMMER_2027"`.
- للربط مع خادم إحصائيات مجتمع حيّ مستقبلاً، ضع رابط الخادم في `"communityApiBase"` (أو رابط ملف JSON إحصائي في `"staticCommunityStatsUrl"`).

### ب) التحكم في أنميات كل موسم: `public/data/overrides/<SEASON_KEY>.json`

مثال: `public/data/overrides/WINTER_2027.json`

```json
{
  "seasonKey": "WINTER_2027",
  "hiddenIds": [123456],
  "pinnedIds": [177704, 189323],
  "items": {
    "177704": {
      "arabicTitle": "ماشل: السحر والعضلات - الموسم الثالث",
      "arabicSynopsis": "ملخص القصة بالعربية...",
      "broadcastOverride": "9 يناير 2027 (رسمي) · السبت"
    }
  },
  "customAnime": [
    {
      "id": 990001,
      "arabicTitle": "عمل إضافي مخصص",
      "englishTitle": "Custom Special Anime",
      "format": "TV",
      "category": "new",
      "genres": ["Action", "Fantasy"],
      "studios": ["Studio Name"],
      "startDateText": "شتاء 2027",
      "synopsis": "وصف العمل...",
      "coverImage": "https://example.com/poster.jpg",
      "pinned": true
    }
  ]
}
```

- **`hiddenIds`**: أرقام `id` الخاصة بالأنميات التي تريد إخفاءها.
- **`pinnedIds`**: أرقام `id` للأنميات المميزة التي تظهر أولًا.
- **`items`**: تخصيص الاسم العربي، وصف القصة بالعربية، أو موعد العرض لأي أنمي عبر رقم الـ `id` الخاص به على AniList.
- **`customAnime`**: إضافة أعمال غير موجودة أو إضافات يدوية خاصة بالموسم.

### ج) نسخة احتياطية سريعة للموسم: `public/data/seasons/<SEASON_KEY>.json`

يقرأ الموقع بيانات الأنمي من `public/data/seasons/<SEASON_KEY>.json` إن وُجد لتسريع الفتح الفوري، كما يجلب أحدث البيانات مباشرة من AniList GraphQL API عند اختيار مواسم جديدة أو الضغط على «تحديث بيانات الموسم».

---

## 3. التعديل البصري وتصدير JSON بضغطة زر

بدلًا من كتابة JSON يدويًا، افتح **«لوحة الإدارة»** داخل الموقع، عدّل المواسم أو الأسماء العربية أو التثبيت والإخفاء، ثم اضغط:
- **تحميل `config.json`**
- **تحميل `overrides/<SEASON>.json`**
- **تحميل بيانات الموسم (Snapshot)**

وارفع الملفات مباشرة داخل `public/data/` على GitHub.
