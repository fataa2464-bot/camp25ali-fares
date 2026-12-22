# 25 DAY STUDY CAMP | FARIS × ALI

تطبيق كامب مذاكرة تنافسي لمدة **25 يومًا** (الثلاثاء 22 ديسمبر 2026 – الجمعة 15 يناير 2027) بين **فارس** و**علي**، مبني بـ **React + TypeScript + Tailwind CSS + Express + PostgreSQL (Drizzle) + WebSockets + Firebase Google Auth**.

## تنزيل التطبيق المستقل (EXE للكمبيوتر + APK للأندرويد + PWA)

### 1. تثبيت فوري مستقل بدون ملفات (PWA)
افتح رابط التطبيق ثم اضغط على زر **«تثبيت التطبيق»** في الشريط العلوي:
- **كمبيوتر (PC — Chrome / Edge)**: تثبيت مباشر على سطح المكتب ويعمل في نافذة مستقلة.
- **موبايل (Android — Chrome)**: القائمة (⋮) ثم **Install App / إضافة إلى الشاشة الرئيسية**.
- **آيفون (iPhone — Safari)**: زر المشاركة (Share) ثم **Add to Home Screen**.

### 2. بناء وتحميل ملفات `.exe` (Windows) و `.apk` (Android) تلقائيًا عبر GitHub Actions
يحتوي المستودع على Workflow جاهز في:
`.github/workflows/build-desktop-and-mobile.yml`

بعد رفع المشروع على GitHub:
1. افتح تبويب **Actions** داخل المستودع على GitHub.
2. اختر **Build Windows EXE & Android APK**.
3. اضغط **Run workflow** وأدخل رابط الموقع المنشور (HTTPS) إذا أردت تغييره.
4. بعد انتهاء البناء بدقائق قليلة، ستجد ملفين جاهزين للتحميل مباشرة من قسم **Artifacts**:
   - **`StudyCamp-Windows-EXE`** → ملف تثبيت الويندوز (`.exe`) عبر Electron.
   - **`StudyCamp-Android-APK`** → ملف تثبيت الأندرويد (`.apk`) عبر Capacitor.

## التشغيل المحلي

```bash
npm install
npm run dev
```

راجع `.env.example` لمتغيرات البيئة المطلوبة (لا تضع أي أسرار داخل المستودع).
