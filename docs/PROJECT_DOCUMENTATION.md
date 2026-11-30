# توثيق مشروع On The Road (على الطريق)

**الوصف:** منصة مصرية لمشاركة الرحلات بين المحافظات والمدن (Egyptian Intercity Ridesharing Platform).  
**الإصدار:** `1.0.0+1`  
**لغة التطوير:** Flutter (Dart SDK `^3.13.5`) + Supabase Backend  
**الفرع النشط:** `main` (ومزامن مع `codex/live-schema-reconciliation`)

---

## 1. نظرة عامة

تطبيق **On The Road (على الطريق)** يربط بين السائقين والمسافرين بين المدن والمحافظات في مصر، ويوفر تجربة متكاملة تشمل:
- التسجيل والدخول برقم الهاتف المصري والتحقق عبر OTP.
- التحقق من الهوية (OCR للبطاقة الشخصية + فحص حيوي للوجه بالكاميرا داخل التطبيق) وتوثيق السائقين والمركبات.
- البحث عن رحلات أو نشر رحلة جديدة كسائق مع محطات توقف متعددة ونظام مواقع مترابط من 3 مستويات.
- حجز المقاعد والدفع وتأكيد الحجز وإدارة الرحلات.
- خرائط تفاعلية تعرض المسار الحقيقي على الطرق عبر OSRM مع المسافة والوقت التقديري وفتح الملاحة عبر Google Maps.
- محادثات فورية (Real-time Chat)، إشعارات حية، مشاركة أمان الرحلة (SOS)، وتقييم الرحلات.
- دعم كامل للغتين **العربية (RTL)** و**الإنجليزية (LTR)**، مع الوضع الفاتح والداكن.

---

## 2. التقنيات والاعتماديات (`pubspec.yaml`)

| الفئة | الحزمة | الاستخدام |
|---|---|---|
| **Backend & Auth** | `supabase_flutter ^2.18.3` | المصادقة، قاعدة البيانات، التخزين، وRealtime |
| **State Management** | `flutter_riverpod ^3.4.3` | إدارة الحالة والمزودات (Providers) |
| **Navigation** | `go_router ^18.1.2` | التوجيه وحماية المسارات (Auth & Role Guards) |
| **Maps & Geo** | `flutter_map ^8.3.2`, `latlong2 ^0.10.1` | عرض خرائط OpenStreetMap والمسارات والمواقع |
| **Verification & Camera** | `camera ^0.12.2`, `google_mlkit_face_detection ^1.0.0`, `tesseract_ocr ^0.5.0` (local override), `crop_your_image ^2.0.1`, `image_picker ^1.2.4` | التقاط حي للصور، كشف الوجه، وقراءة البطاقة الشخصية |
| **UI & Utilities** | `google_fonts ^9.0.0`, `flutter_localizations`, `url_launcher ^6.3.3`, `cupertino_icons ^1.0.8` | الخطوط، الترجمة، الاتصال الهاتفي، وفتح Google Maps |

---

## 3. هيكل المشروع

### أ. مجلد `lib/`

```text
lib/
├── main.dart
├── core/
│   ├── constants/
│   │   ├── app_constants.dart        # إعدادات التطبيق وبيئة Supabase (--dart-define)
│   │   ├── app_strings.dart          # النصوص المترجمة (AR/EN) ودوال RTL والتنسيق
│   │   └── egypt_locations.dart      # قاعدة بيانات المواقع الهرمية (17 محافظة، مراكز، قرى + LatLng)
│   ├── router/
│   │   └── app_router.dart           # تعريف كل المسارات وحماية الجلسات والأدوار
│   └── theme/
│       ├── app_theme.dart            # ثيمات التطبيق (Light / Dark)
│       ├── locale_provider.dart      # التحكم في اللغة (عربي / إنجليزي)
│       └── theme_provider.dart       # التحكم في المظهر
├── features/
│   ├── auth/                         # المصادقة (Splash, Welcome, Onboarding, Login, Register, OTP, AuthService, EgyptianPhoneNumber)
│   ├── bookings/                     # الحجوزات (SeatBooking, Payment, BookingConfirmation, BookingSummary, MyBookings)
│   ├── chat/                         # المحادثات الفورية (ChatInbox, ChatScreen, ChatService)
│   ├── notifications/                # الإشعارات (NotificationsScreen, NotificationService)
│   ├── profile/                      # الملف الشخصي (ProfileScreen, AvatarCropScreen)
│   ├── trips/                        # الرحلات (PassengerHome, DriverHome, CreateTrip, SearchTrips, RideResults, TripDetails, BookedTripDetails, RateTrip, TripService)
│   └── verification/                 # التوثيق (PersonalDetails, IdentityVerification, DriverDocuments, InAppCamera, VerificationScreen, VerificationSubmitted, EgyptianIdOcr, VerificationService)
└── shared/
    └── widgets/
        ├── app_bottom_nav.dart       # شريط التنقل السفلي (يشمل تبويب لوحة السائق)
        ├── app_state_widgets.dart    # حالات التحميل والبيانات الفارغة والأخطاء الموحدة
        ├── cascading_location_picker.dart # نافذة اختيار الموقع من 3 مستويات
        ├── language_theme_actions.dart    # أزرار تغيير اللغة والثيم
        ├── notification_bell_button.dart  # جرس الإشعارات مع العداد الحي
        └── trip_route_map_view.dart       # خريطة المسار التفاعلية + OSRM + Google Maps
```

### ب. قاعدة البيانات والخدمات السحابية (`supabase/`)
- **Migrations (`supabase/migrations/`):** أكثر من 35 ملف migration تغطي:
  - سياسات الأمان (RLS) وصلاحيات الأدوار (`profiles`, `identity_verification_requests`, `vehicles`).
  - الجغرافيا والرحلات والمحطات والأسعار والحجز الذري للمقاطع (`atomic_segment_booking`).
  - الأمان ومشاركة الرحلة، المحادثات، الإشعارات، التقييمات، البلاغات، الدعم، والمدفوعات.
  - تتبع محاولات التسجيل بالهاتف ودورة حياة تخزين المستندات وفحص الوجه من 3 زوايا.
- **Edge Functions (`supabase/functions/`):**
  - `ocr-egyptian-id`: استخراج بيانات البطاقة الشخصية المصرية.
  - `account-deletion-worker`: معالجة حذف الحسابات المجدول.
- **Tests (`test/`):**
  - `widget_test.dart`
  - `egyptian_phone_number_test.dart`
  - `signup_attempt_id_test.dart`

---

## 4. المسارات والشاشات (`app_router.dart`)

| المسار | الشاشة | الوصف |
|---|---|---|
| `/splash` | `SplashScreen` | شاشة البداية وفحص الجلسة |
| `/welcome` | `HeroWelcomeScreen` | شاشة الترحيب الرئيسية |
| `/auth/login` | `LoginScreen` | تسجيل الدخول |
| `/auth/register` | `RegisterScreen` | إنشاء حساب جديد (راكب / سائق) |
| `/auth/otp` | `OtpScreen` | تأكيد رمز التحقق (مع حماية زر الرجوع) |
| `/verification/personal-details` | `PersonalDetailsScreen` | البيانات الشخصية |
| `/verification/identity` | `IdentityVerificationScreen` | توثيق الهوية والوجه بالكاميرا |
| `/verification/driver-docs` | `DriverDocumentsScreen` | مستندات السائق والمركبة |
| `/verification/submitted` | `VerificationSubmittedScreen` | شاشة انتظار مراجعة التوثيق |
| `/driver/home` | `DriverHomeScreen` | لوحة تحكم السائق وإدارة الرحلات والطلبات |
| `/driver/create-trip` | `CreateTripScreen` | معالج إنشاء رحلة جديدة |
| `/passenger/home` | `PassengerHomeScreen` | الرئيسية للراكب |
| `/passenger/search` | `SearchTripsScreen` | البحث عن رحلة |
| `/passenger/results` | `RideResultsScreen` | نتائج البحث |
| `/passenger/trip/:id` | `TripDetailsScreen` | تفاصيل الرحلة قبل الحجز |
| `/passenger/book` | `SeatBookingScreen` | اختيار محطة الركوب والنزول وعدد المقاعد |
| `/passenger/payment` | `PaymentScreen` | إتمام الدفع |
| `/passenger/booking-confirmation` | `BookingConfirmationScreen` | تأكيد الحجز |
| `/passenger/bookings` | `MyBookingsScreen` | حجوزات المستخدم |
| `/passenger/booked-trip/:id` و `/passenger/trip-details` | `BookedTripDetailsScreen` | تفاصيل الرحلة المحجوزة + الخريطة + أزرار الطوارئ |
| `/passenger/rate-trip` | `RateTripScreen` | تقييم الرحلة |
| `/passenger/profile` | `ProfileScreen` | الملف الشخصي والإعدادات |
| `/chat/inbox` | `ChatInboxScreen` | صندوق المحادثات |
| `/chat/:bookingId` | `ChatScreen` | شاشة الدردشة والاتصال بالسائق |
| `/notifications` | `NotificationsScreen` | مركز الإشعارات |

---

## 5. التطويرات والتعديلات المنجزة (آخر المراحل)

### 1. مراجعة شاملة للـ UI و Navigation (`fea66a8`)
- إصلاح خطأ بناء الشجرة في `hero_welcome_screen.dart` وإصلاح منطق التوجيه لمسارات السائق `/driver/*` في `app_router.dart`.
- تفعيل أزرار الطوارئ الفعلية (122 شرطة، 123 إسعاف، 128 مرور) والاتصال بالسائق عبر `url_launcher` (`tel:`).
- حماية زر الرجوع في شاشة OTP باستخدام `canPop()` مع مسار بديل آمن.
- فحص وتصحيح حالات الـ Layout Overflow وتداخل العناصر في الشاشات.

### 2. توحيد اللغة وRTL وحالات التحميل والبيانات الفارغة (`0e3a38f`)
- إنشاء [app_state_widgets.dart](file:///c:/Users/ENG_EBRAHIM/OneDrive/Desktop/On%20The%20Road/on_the_road/lib/shared/widgets/app_state_widgets.dart) لتوحيد `AppLoadingState` و `AppEmptyState` و `AppErrorState` في كل الشاشات.
- إضافة دوال مساعدة في [app_strings.dart](file:///c:/Users/ENG_EBRAHIM/OneDrive/Desktop/On%20The%20Road/on_the_road/lib/core/constants/app_strings.dart): `backIcon`, `forwardChevron`, `monthName`, `amPm`.
- تحويل أيقونات الرجوع وفقاقيع الدردشة (`BorderRadiusDirectional`) وأرقام الهاتف (`TextDirection.ltr`) لتكون متوافقة تماماً مع RTL.
- ترجمة كافة النصوص المتبقية (رسائل الأخطاء، أنواع المستندات، الشهور، Fallback المدن) لتكون ثنائية اللغة بالكامل.

### 3. ميزة المواقع المترابطة من 3 مستويات (`4fa1ec6`)
- إنشاء [egypt_locations.dart](file:///c:/Users/ENG_EBRAHIM/OneDrive/Desktop/On%20The%20Road/on_the_road/lib/core/constants/egypt_locations.dart): يضم **17 محافظة مصرية** مع مراكزها وقراها (مثل: الدقهلية ← السنبلاوين ← ميت غراب) مع ربطها بأسماء المدن على السيرفر (`resolveServerCity`).
- إنشاء [cascading_location_picker.dart](file:///c:/Users/ENG_EBRAHIM/OneDrive/Desktop/On%20The%20Road/on_the_road/lib/shared/widgets/cascading_location_picker.dart): نافذة اختيار متدرجة (`DraggableScrollableSheet`) تدعم البحث الحي والتنقل عبر شريط المسار (Breadcrumbs).
- ربطها بشاشتي البحث عن رحلة ([search_trips_screen.dart](file:///c:/Users/ENG_EBRAHIM/OneDrive/Desktop/On%20The%20Road/on_the_road/lib/features/trips/screens/search_trips_screen.dart)) وإنشاء رحلة ([create_trip_screen.dart](file:///c:/Users/ENG_EBRAHIM/OneDrive/Desktop/On%20The%20Road/on_the_road/lib/features/trips/screens/create_trip_screen.dart)) بما في ذلك محطات التوقف.

### 4. تحسينات الخرائط وتوجيه الطرق عبر OSRM (`2f19dd6` & `f27221a`)
- إضافة إحداثيات `LatLng` لجميع المحافظات والمراكز في `EgyptLocations` مع دوال `coordForSelection` و `coordForCityName`.
- تحديث [trip_route_map_view.dart](file:///c:/Users/ENG_EBRAHIM/OneDrive/Desktop/On%20The%20Road/on_the_road/lib/shared/widgets/trip_route_map_view.dart) ليشمل:
  - **Fit-bounds Auto Zoom:** ضبط مستوى التكبير تلقائياً حسب المسافة بين الانطلاق والوصول.
  - **تسميات الماركرات:** شارات ملونة بأسماء نقطة الانطلاق والوصول.
  - **توافق RTL:** عكس اتجاه السهم ومحاذاة الشارات عبر `Positioned.directional`.
  - **نسخ المسار:** زر لنسخ مسار الرحلة للحافظة مع رسالة تأكيد.
  - **مسار الطرق الحقيقي (OSRM):** جلب مسار القيادة الفعلي عبر `router.project-osrm.org` باستخدام `dart:io` `HttpClient` بدون باكدجات إضافية، مع Cache بالذاكرة، وعرض المسافة والوقت التقديري، وFallback صامت للخط المستقيم عند تعذر الاتصال.

### 5. سجل آخر 20 Commit
- `f27221a` — `feat(maps): add real road routing, distance and duration via OSRM`
- `2f19dd6` — `feat(maps): improve map widget - fit-bounds zoom, RTL label, marker badges, copy-route, loading state, EgyptLocations LatLng`
- `4fa1ec6` — `feat(locations): add 3-level cascading locations picker for trip creation and search`
- `0e3a38f` — `fix(i18n): unify RTL directionality, bilingual strings, and loading/empty states`
- `fea66a8` — `fix(ui): audit and fix all navigation, layout overflow, and button routing issues`
- `4b2aed3` — `feat: add driver dashboard tab to bottom nav bar and clean up profile/appbar`
- `1d2465e` — `feat: add realtime sync for chat and bookings, fix driver home layout`
- `5afe59c` — `Fix unverified profile details flow to complete identity verification`
- `818d0d3` — `fix(trips,verification): load car plate from vehicles, enforce approved vehicle, and prevent onboarding screen flicker`
- `397e282` — `fix: stabilize signup and document verification`
- `80af165` — `fix: complete driver verification onboarding`
- `f667326` — `feat(maps): implement interactive route map and Google Maps live navigation`
- `5ef0a03` — `chore(release): configure Android production readiness, permissions, and keystore signing`
- `1f7dfe5` — `fix(lints): resolve all 14 analyzer warnings and linter hints across features`
- `a46ca62` — `feat(ui): add notification bell to bookings/profile and implement support center modal`
- `bb096e6` — `feat(notifications): implement real-time notification center, bell badge, and trip safety sharing (SOS)`
- `99c0d2a` — `feat(driver): complete 100% driver dashboard, trip creation wizard, and booking requests management`
- `3bb6835` — `feat(chat): implement 100% complete in-app chat & real-time messaging with inbox and Supabase integration`
- `cbe54bf` — `refactor(verification): enforce live camera capture only and remove gallery option`
- `4d0b4e8` — `feat(verification): complete 100% identity and driver verification flow`

---

## 6. حالة التحقق وإعدادات الإطلاق (Production Checklist)

- **التحليل الساكن (`dart analyze lib/`):** خالٍ تماماً من الأخطاء (`No issues found!`).
- **بيئة الاختبار الحالية:** تم التطوير والاختبار على بيئة **On The Road Test**.
- **متطلبات ما قبل النشر على Production:**
  1. تطبيق تعديلات وملفات `supabase/migrations/` على قاعدة بيانات الـ **Production**.
  2. تمرير مفاتيح Production Supabase عبر `--dart-define` عند بناء نسخة الإصدار (عدم كتابتها مباشرة في الكود).
  3. إجراء تجربة شاملة (QA) على جهاز فعلي وتجهيز التوقيع (`keystore`) للرفع على المتاجر.
