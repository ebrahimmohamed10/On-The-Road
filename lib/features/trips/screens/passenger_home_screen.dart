import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/constants/app_strings.dart';
import '../../../shared/widgets/app_bottom_nav.dart';
import '../../../shared/widgets/notification_bell_button.dart';
import '../services/trip_service.dart';

class PassengerHomeScreen extends ConsumerWidget {
  const PassengerHomeScreen({super.key});

  String _formatDateTime(BuildContext context, dynamic dateTimeVal) {
    if (dateTimeVal == null) return '';
    try {
      final dt = DateTime.parse(dateTimeVal.toString()).toLocal();
      final isAr = AppStrings.isArabic(context);
      final arMonths = [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
      ];
      final enMonths = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      final monthName = isAr ? arMonths[dt.month - 1] : enMonths[dt.month - 1];
      final hour = dt.hour > 12 ? dt.hour - 12 : (dt.hour == 0 ? 12 : dt.hour);
      final period = isAr ? (dt.hour >= 12 ? 'م' : 'ص') : (dt.hour >= 12 ? 'PM' : 'AM');
      final minute = dt.minute.toString().padLeft(2, '0');
      return '${dt.day} $monthName • $hour:$minute $period';
    } catch (_) {
      return dateTimeVal.toString();
    }
  }

  Widget _buildEmptyUpcoming(BuildContext context, ThemeData theme) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: theme.dividerColor.withValues(alpha: 0.14),
        ),
      ),
      child: Column(
        children: [
          Text(
            AppStrings.tr(context, ar: 'مفيش رحلات جاية', en: 'No upcoming trips'),
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: theme.colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            AppStrings.tr(
              context,
              ar: 'أول ما تحجز رحلة هتظهر هنا',
              en: 'Your next booked trip will appear here',
            ),
            style: TextStyle(
              fontSize: 12,
              color: theme.hintColor,
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final upcomingAsync = ref.watch(myBookingsProvider(false));

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // الترويسة: التحية + زر الإشعارات الدائري
              Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          AppStrings.tr(context, ar: 'أهلاً بك', en: 'Welcome'),
                          style: theme.textTheme.headlineMedium?.copyWith(
                            fontWeight: FontWeight.w800,
                            fontSize: 24,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          AppStrings.tr(
                            context,
                            ar: 'رايح فين النهارده؟',
                            en: 'Where are you heading today?',
                          ),
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: theme.hintColor,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surface,
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: theme.dividerColor.withValues(alpha: 0.14),
                      ),
                    ),
                    child: const Center(child: NotificationBellButton()),
                  ),
                ],
              ),
              const SizedBox(height: 20),

            // بطاقة البحث عن رحلة
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: theme.dividerColor.withValues(alpha: 0.15),
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.03),
                    blurRadius: 16,
                    spreadRadius: 2,
                  ),
                ],
              ),
              child: Column(
                children: [
                  InkWell(
                    onTap: () => context.push('/passenger/search'),
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      decoration: BoxDecoration(
                        color: theme.colorScheme.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: theme.dividerColor.withValues(alpha: 0.15),
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 10,
                            height: 10,
                            decoration: const BoxDecoration(
                              color: Color(0xFF10B981),
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  AppStrings.tr(context, ar: 'من', en: 'From'),
                                  style: TextStyle(color: theme.hintColor, fontSize: 11),
                                ),
                                Text(
                                  AppStrings.tr(context, ar: 'موقعي الحالي', en: 'My current location'),
                                  style: TextStyle(
                                    color: theme.colorScheme.onSurface,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),

                  const SizedBox(height: 10),

                  InkWell(
                    onTap: () => context.push('/passenger/search'),
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      decoration: BoxDecoration(
                        color: theme.colorScheme.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: theme.dividerColor.withValues(alpha: 0.15),
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 10,
                            height: 10,
                            decoration: const BoxDecoration(
                              color: Color(0xFFF59E0B),
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  AppStrings.tr(context, ar: 'إلى', en: 'To'),
                                  style: TextStyle(color: theme.hintColor, fontSize: 11),
                                ),
                                Text(
                                  AppStrings.tr(context, ar: 'اختار وجهتك', en: 'Choose your destination'),
                                  style: TextStyle(
                                    color: theme.hintColor,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),

                  const SizedBox(height: 18),

                  ElevatedButton.icon(
                    onPressed: () => context.push('/passenger/search'),
                    icon: const Icon(Icons.search_rounded),
                    label: Text(AppStrings.searchRidesBtn(context)),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 18),

            // بطاقة دعوة السائقين (التصميم الداكن المطابق لـ Figma)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Row(
                children: [
                  Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Icon(
                      Icons.directions_car_rounded,
                      color: Color(0xFF0F172A),
                      size: 28,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          AppStrings.tr(
                            context,
                            ar: 'عندك عربية؟ انشر رحلاتك',
                            en: 'Have a car? Publish your trips',
                          ),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          AppStrings.tr(
                            context,
                            ar: 'وقسّم تكلفة الطريق مع الركاب',
                            en: 'And share the road cost with passengers',
                          ),
                          style: const TextStyle(
                            color: Color(0xFFCBD5E1),
                            fontSize: 12,
                          ),
                        ),
                        const SizedBox(height: 12),
                        SizedBox(
                          height: 36,
                          child: ElevatedButton(
                            onPressed: () =>
                                context.push('/verification/intro?role=driver'),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: Colors.white,
                              foregroundColor: const Color(0xFF0F172A),
                              elevation: 0,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(10),
                              ),
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 18),
                            ),
                            child: Text(
                              AppStrings.tr(
                                context,
                                ar: 'اعرف أكتر',
                                en: 'Learn more',
                              ),
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 24),

            // قسم رحلاتي القادمة
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  AppStrings.upcoming(context),
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                TextButton(
                  onPressed: () => context.go('/passenger/bookings'),
                  child: Text(
                    AppStrings.tr(context, ar: 'عرض الكل', en: 'View all'),
                    style: const TextStyle(
                      color: Color(0xFFF59E0B),
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 10),

            // كارت رحلة قادمة حي من سوبابيز
            upcomingAsync.when(
              loading: () => const Center(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 24),
                  child: CircularProgressIndicator(),
                ),
              ),
              error: (_, _) => _buildEmptyUpcoming(context, theme),
              data: (bookings) {
                if (bookings.isEmpty) {
                  return _buildEmptyUpcoming(context, theme);
                }
                final booking = bookings.first;
                final trip = booking['trip'] as Map<String, dynamic>? ?? {};
                final driver = trip['driver'] as Map<String, dynamic>? ?? {};
                final from = booking['pickup_city']?.toString() ??
                    trip['origin_city']?.toString() ??
                    AppStrings.tr(context, ar: 'القاهرة', en: 'Cairo');
                final to = booking['dropoff_city']?.toString() ??
                    trip['destination_city']?.toString() ??
                    AppStrings.tr(context, ar: 'الإسكندرية', en: 'Alexandria');
                final dateStr = _formatDateTime(context, trip['departure_time'] ?? booking['created_at']);
                final seats = (booking['seats_booked'] as num?)?.toInt() ?? 1;
                final driverName = driver['name']?.toString() ??
                    (AppStrings.isArabic(context) ? 'أحمد حسن' : 'Ahmed Hassan');
                final car = driver['car_model']?.toString() ??
                    AppStrings.tr(context, ar: 'تويوتا كورولا', en: 'Toyota Corolla');
                final status = booking['status']?.toString() ?? 'confirmed';

                final rawPrice = booking['total_price'] ?? booking['total_price_minor'];
                final int price;
                if (rawPrice is num) {
                  price = rawPrice > 1000 ? (rawPrice / 100).round() : rawPrice.round();
                } else {
                  price = 180;
                }

                final idStr = booking['id']?.toString() ?? '2841';
                final shortId = (idStr.length >= 4 ? idStr.substring(0, 4) : idStr).toUpperCase();
                final statusLabel = switch (status.toLowerCase()) {
                  'pending' => AppStrings.pendingStatus(context),
                  'completed' => AppStrings.completedStatus(context),
                  'cancelled' => AppStrings.tr(context, ar: 'ملغي', en: 'Cancelled'),
                  'rejected' => AppStrings.tr(context, ar: 'مرفوض', en: 'Rejected'),
                  _ => AppStrings.confirmedStatus(context),
                };

                return InkWell(
                  onTap: () {
                    context.push('/passenger/trip-details', extra: {
                      'bookingId': booking['id']?.toString(),
                      'bookingRef': '#OTR-$shortId',
                      'driverName': driverName,
                      'driverInitials': driverName.split(' ').map((e) => e.isNotEmpty ? e[0] : '').take(2).join(),
                      'driverRating': driver['rating']?.toString() ?? '4.9',
                      'tripsCount': driver['trips_count']?.toString() ?? '126',
                      'carModel': car,
                      'price': price,
                      'from': from,
                      'to': to,
                      'date': dateStr,
                      'status': statusLabel,
                      'rawStatus': status,
                      'seats': seats,
                      'isPast': false,
                    });
                  },
                  borderRadius: BorderRadius.circular(16),
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: theme.dividerColor.withValues(alpha: 0.15),
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: const Color(0xFFF59E0B).withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.directions_car_rounded, color: Color(0xFFF59E0B)),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '$from ➔ $to',
                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '$dateStr • $seats ${AppStrings.tr(context, ar: "مقاعد", en: "seats")}',
                                style: TextStyle(fontSize: 12, color: theme.hintColor),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: const Color(0xFF10B981).withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            AppStrings.confirmedStatus(context),
                            style: const TextStyle(
                              color: Color(0xFF10B981),
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ],
        ),
        ),
      ),
      bottomNavigationBar: const AppBottomNav(currentIndex: 0),
    );
  }
}
