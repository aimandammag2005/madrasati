# تطبيق الجوال — مدرستي الذكية | Madrasati

تطبيق Flutter (Android / iOS) يرتبط بواجهة REST الآمنة `/api/mobile/*` الخاصة بمنصة **مدرستي الذكية**.
يوفر لكل دور شاشة رئيسية مخصصة: الطالب، ولي الأمر، المعلم، مدير المدرسة (والمحاسب ومدير المنصة عبر لوحة الملخص).

---

## 1) المتطلبات

- Flutter 3.19+ (Dart 3.3+) — تم إعداده ليعمل على Android 5.0+ و iOS 12+.
- خادم المنصة يعمل (محلياً: `http://localhost:3000`).
- اتصال بالإنترنت أول مرة لتنزيل الحزم (`flutter pub get`).

## 2) التشغيل السريع

```bash
cd mobile
flutter pub get

# Android Emulator (10.0.2.2 يشير إلى جهاز التطوير localhost)
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000

# جهاز حقيقي على نفس الشبكة (استبدل بعنوان IP جهاز التطوير)
flutter run --dart-define=API_BASE_URL=http://192.168.1.20:3000

# iOS Simulator
flutter run --dart-define=API_BASE_URL=http://localhost:3000

# الإنتاج (HTTPS إلزامي)
flutter run --dart-define=API_BASE_URL=https://school.example.com
```

> ملاحظة Android: للاتصال عبر `http` أثناء التطوير فقط أضف `android:usesCleartextTraffic="true"` في `android/app/src/main/AndroidManifest.xml`، واستخدم HTTPS في الإنتاج.

### بناء الحزم

```bash
flutter build apk --release --dart-define=API_BASE_URL=https://school.example.com
flutter build appbundle --release --dart-define=API_BASE_URL=https://school.example.com
flutter build ipa --release --dart-define=API_BASE_URL=https://school.example.com   # يتطلب macOS + Xcode
```

## 3) تسجيل الدخول

يستخدم التطبيق بيانات الحساب الحقيقية التي يزوّدك بها مدير المدرسة أو إدارة المنصة (نفس بريد وكلمة مرور منصة الويب) — لا توجد حسابات أو بيانات تجريبية.

| الدور | الشاشات المتاحة |
|---|---|
| طالب | لوحة الملخص، الحضور، النتائج، الواجبات، الجدول، الإشعارات |
| ولي أمر | لوحة الملخص، أبنائي، الحضور، النتائج، الواجبات، الجدول، الإشعارات |
| معلم | لوحة الملخص، الحضور، الواجبات، الجدول، الإشعارات |
| مدير مدرسة | لوحة الملخص، ملخص الحضور، الواجبات، الإشعارات |
| محاسب | لوحة الملخص المالية، الواجبات (فارغ)، الإشعارات |
| مدير المنصة | لوحة ملخص المنصة، الإشعارات |

## 4) بنية المشروع

```
mobile/
├── pubspec.yaml
├── lib/
│   ├── main.dart                     # MaterialApp عربي RTL + الثيم (أخضر زمردي/كحلي)
│   ├── api_service.dart              # عميل HTTP + تخزين الجلسة (Bearer Token)
│   ├── widgets.dart                  # AppCard, StatTile, Pill, LoadingView, ErrorView, ChildrenChips...
│   └── screens/
│       ├── login_screen.dart         # تسجيل الدخول POST /api/mobile/login
│       ├── home_screen.dart          # لوحة رئيسية حسب الدور + شريط سفلي (الرئيسية/الإشعارات/حسابي)
│       ├── notifications_view.dart   # مركز الإشعارات + تعليم كمقروء
│       ├── account_view.dart         # بيانات الحساب + تسجيل الخروج
│       ├── children_screen.dart      # أبنائي (ولي الأمر) — حضور/متوسط/رسوم
│       ├── attendance_screen.dart    # الحضور لجميع الأدوار (مع شرائح الأبناء لولي الأمر)
│       ├── results_screen.dart       # النتائج للطالب وولي الأمر
│       ├── homework_screen.dart      # الواجبات للطالب/ولي الأمر/المعلم/الإدارة
│       └── timetable_screen.dart     # الجدول الأسبوعي للطالب/ولي الأمر/المعلم
```

## 5) واجهة الـ API المستخدمة

جميع المسارات (عدا الدخول) تتطلب ترويسة:

```
Authorization: Bearer <token>
```

| الطريقة | المسار | الوصف |
|---|---|---|
| POST | `/api/mobile/login` | `{ email, password }` → `{ token, expiresIn, user }` (JWT موقّع، صلاحية 7 أيام) |
| GET | `/api/mobile/me` | بيانات المستخدم + الملف المرتبط (طالب/معلم/ولي أمر) + عدد الإشعارات غير المقروءة |
| GET | `/api/mobile/dashboard` | `{ role, stats[], itemsTitle, items[] }` حسب الدور |
| GET | `/api/mobile/notifications?take=50&unread=1&type=FEE` | قائمة الإشعارات + `unread` |
| POST | `/api/mobile/notifications` | `{ id }` أو `{ all: true }` لتعليم كمقروء |
| DELETE | `/api/mobile/notifications?id=...` | حذف إشعار يملكه المستخدم |
| GET | `/api/mobile/children` | أبناء ولي الأمر مع مؤشرات الحضور والمتوسط والرسوم |
| GET | `/api/mobile/results?childId=` | نتائج الطالب / أبناء ولي الأمر المنشورة |
| GET | `/api/mobile/attendance?childId=&date=YYYY-MM-DD` | الحضور حسب الدور (طالب/ولي أمر/معلم/مدير مدرسة) |
| GET | `/api/mobile/homework?childId=` | الواجبات حسب الدور والفصل |
| GET | `/api/mobile/timetable?childId=&day=0..6` | الجدول الأسبوعي (0=الأحد … 4=الخميس) |

### رموز الأخطاء

| الرمز | المعنى |
|---|---|
| 400 | بيانات ناقصة/غير صحيحة |
| 401 | بيانات دخول خاطئة أو توكن منتهٍ/غير صالح (يتم تسجيل الخروج تلقائياً) |
| 403 | الدور لا يملك صلاحية للخدمة، أو الحساب موقوف، أو المدرسة موقوفة/غير مفعّلة بعد |
| 404 | العنصر غير موجود (خارج نطاق مدرسة المستخدم أيضاً) |
| 413 | حجم الطلب كبير جداً |
| 429 | محاولات دخول فاشلة كثيرة — راجع ترويسة `Retry-After` وانتظر المدة المذكورة |

**عزل البيانات:** كل استعلام في `/api/mobile/*` مقيّد بـ `schoolId` الخاص بالمستخدم، وأي `childId` لا يخص أبناء ولي الأمر يُتجاهل لصالح الابن الأول. المدرسة الموقوفة (`SUSPENDED`) أو المعلّقة (`PENDING`) لا تستطيع تسجيل الدخول.

## 6) ملاحظات أمنية للإنتاج

- التطبيق يحفظ التوكن في `SharedPreferences` حالياً لتسهيل البدء؛ يُنصح بالانتقال إلى `flutter_secure_storage` (Keychain / Keystore) قبل النشر الفعلي.
- لا تضع `AUTH_SECRET` أو أي أسرار داخل التطبيق؛ التطبيق يتصل بالـ API فقط.
- استخدم HTTPS دائماً، وفعّل certificate pinning عند الحاجة.
- التوكن يُوقَّع بنفس `AUTH_SECRET` الخاص بالويب؛ تغييره يبطل جميع الجلسات (الويب والجوال).

## 7) استكشاف الأخطاء

| المشكلة | الحل |
|---|---|
| «تعذّر الاتصال بالخادم» على المحاكي | تأكد من `API_BASE_URL=http://10.0.2.2:3000` وليس `localhost` |
| 403 عند الدخول | المدرسة موقوفة أو بانتظار موافقة مدير المنصة (من `/platform/schools`) |
| 401 مباشرة بعد الدخول | تأكد من تشغيل الخادم بنفس `AUTH_SECRET` وعدم تغييره |
| `flutter pub get` بطيء | تحقق من الاتصال بـ pub.dev أو اضبط مرآة عبر `PUB_HOSTED_URL` |
