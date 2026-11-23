# دليل تشغيل وإدارة OtakuFlQma عبر GitHub و GitHub Pages

يمكنك استضافة وتشغيل الموقع بالكامل مجانًا عبر **GitHub Pages** والتحكم في المواسم، بيانات الأنميات الأساسية، والنصوص العربية مباشرة عبر تعديل ملفات JSON داخل مجلد `public/data/` دون الحاجة لتعديل الكود المصدري.

---

## 1. تفعيل GitHub Pages لأول مرة

1. ارفع ملفات المشروع إلى مستودع على GitHub على فرع `main`.
2. من إعدادات المستودع افتح **Settings → Pages**.
3. تحت **Build and deployment → Source** اختر **GitHub Actions**.
4. سيعمل ملف `.github/workflows/deploy-pages.yml` تلقائيًا مع كل تعديل على `main` لبناء ونشر مجلد `dist/` على رابط GitHub Pages.

---

## 2. ملفات التحكم عبر JSON داخل GitHub (`public/data/`)

### أ) سجل وإعدادات المواسم: `public/data/seasons.json`

يتحكم هذا الملف في قائمة المواسم المتاحة، الموسم الافتراضي، التسميات العربية والإنجليزية، مسارات ملفات البيانات والتخصيص، وتفعيل أو إخفاء أي موسم:

```json
{
  "activeSeason": "WINTER_2027",
  "nextSeason": "SPRING_2027",
  "seasons": [
    {
      "key": "WINTER_2027",
      "season": "WINTER",
      "year": 2027,
      "labelAr": "شتاء 2027",
      "labelEn": "Winter 2027",
      "fullLabel": "Winter 2027 – شتاء 2027",
      "dataFile": "./data/seasons/WINTER_2027.json",
      "overridesFile": "./data/overrides/WINTER_2027.json",
      "enabled": true
    }
  ]
}
```

- لتغيير الموسم المعروض افتراضيًا، عدّل `"activeSeason"` و`"nextSeason"`.
- لإضافة موسم جديد (مثلاً `WINTER_2029`)، أضف كائنًا جديدًا داخل مصفوفة `"seasons"`.
- لإخفاء موسم مؤقتًا دون حذفه، غيّر `"enabled"` إلى `false`.

---

### ب) بيانات الأنمي الأساسية لكل موسم: `public/data/seasons/<SEASON_KEY>.json`

توجد ملفات البيانات الأساسية جاهزة لشتاء، ربيع، صيف، وخريف 2027 داخل `public/data/seasons/`:
- `WINTER_2027.json`
- `SPRING_2027.json`
- `SUMMER_2027.json`
- `FALL_2027.json`

يعتمد الموقع (في وضع GitHub Pages ووضع الخادم) على هذه الملفات كمصدر أساسي فوري، ويمكنك تعديل أي أنمي أو إضافة عمل أو تحديث موعد عرض أو استوديو أو صورة بوستر داخل `items` مباشرة من GitHub، أو استبدال الملف بنسخة محدّثة.

---

### ج) التخصيصات والنصوص العربية: `public/data/overrides/<SEASON_KEY>.json`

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
- **`items`**: تخصيص الاسم العربي، وصف القصة بالعربية، البوستر، أو موعد العرض عبر الـ `id`.
- **`customAnime`**: إضافة أعمال إضافية يدويًا داخل الموسم.

---

### د) الإعدادات العامة للعلامة والمشاركة: `public/data/config.json`

```json
{
  "brandName": "OtakuFlQma",
  "brandNameAr": "أوتاكو في القمة",
  "logoUrl": "./assets/aistudio/file_000000009c288246bfcd7daae0e8cb8e_372f86d9.png",
  "seasonsFile": "./data/seasons.json",
  "activeSeason": "WINTER_2027",
  "nextSeason": "SPRING_2027",
  "availableSeasons": ["WINTER_2027", "SPRING_2027", "SUMMER_2027", "FALL_2027"],
  "shareText": "نص المشاركة الافتراضي...",
  "social": {
    "handle": "@OtakuFlQma",
    "platforms": ["Facebook", "Instagram", "Threads"]
  },
  "communityApiBase": "",
  "staticCommunityStatsUrl": ""
}
```

---

## 3. التعديل البصري وتصدير JSON بضغطة زر

بدلًا من كتابة JSON يدويًا، افتح **«لوحة الإدارة»** داخل الموقع، عدّل المواسم أو الأسماء العربية أو التثبيت والإخفاء، ثم اضغط:
- **تحميل `seasons.json`** → احفظه في `public/data/seasons.json`
- **تحميل `seasons/<SEASON>.json`** → احفظه في `public/data/seasons/<SEASON>.json`
- **تحميل `overrides/<SEASON>.json`** → احفظه في `public/data/overrides/<SEASON>.json`
- **تحميل `config.json`** → احفظه في `public/data/config.json`
