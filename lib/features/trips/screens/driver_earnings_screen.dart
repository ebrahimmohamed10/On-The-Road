import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/constants/app_strings.dart';
import '../../../shared/widgets/app_bottom_nav.dart';
import '../services/trip_service.dart';

class DriverEarningsScreen extends ConsumerStatefulWidget {
  const DriverEarningsScreen({super.key});

  @override
  ConsumerState<DriverEarningsScreen> createState() =>
      _DriverEarningsScreenState();
}

class _DriverEarningsScreenState extends ConsumerState<DriverEarningsScreen> {
  int _selectedPeriod = 0; // 0 = Week, 1 = Month, 2 = All

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final tripsAsync = ref.watch(driverTripsProvider);

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go('/driver/home');
            }
          },
        ),
        title: Text(AppStrings.tr(context, ar: 'الأرباح', en: 'Earnings')),
      ),
      body: tripsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(
          child: Text(
            AppStrings.tr(
              context,
              ar: 'تعذر تحميل الأرباح',
              en: 'Could not load earnings',
            ),
            style: TextStyle(color: theme.hintColor),
          ),
        ),
        data: (trips) {
          final now = DateTime.now();
          final completedTrips = trips.where((t) {
            final status = (t['status'] ?? '').toString();
            return status == 'completed' || status == 'published';
          }).toList();

          final filteredTrips = completedTrips.where((t) {
            if (_selectedPeriod == 2) return true;
            final dt = DateTime.tryParse(
              (t['departure_time'] ?? '').toString(),
            );
            if (dt == null) return false;
            if (_selectedPeriod == 0) {
              return now.difference(dt).inDays <= 7;
            }
            return dt.year == now.year && dt.month == now.month;
          }).toList();

          double totalEarnings = 0;
          int totalPassengers = 0;
          for (final t in filteredTrips) {
            final price = ((t['price_per_seat'] ?? 0) as num).toDouble();
            final totalSeats = ((t['total_seats'] ?? 0) as num).toInt();
            final availSeats = ((t['available_seats'] ?? 0) as num).toInt();
            final booked = (totalSeats - availSeats).clamp(0, totalSeats);
            totalPassengers += booked;
            totalEarnings += price * booked;
          }

          return SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Period tabs (Week / Month / All)
                Container(
                  padding: const EdgeInsets.all(4),
                  decoration: BoxDecoration(
                    color: isDark
                        ? Colors.white.withValues(alpha: 0.06)
                        : const Color(0xFFF1F5F9),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Row(
                    children: [
                      _periodTab(
                        context,
                        0,
                        AppStrings.tr(context, ar: 'الأسبوع', en: 'Week'),
                        isDark,
                      ),
                      _periodTab(
                        context,
                        1,
                        AppStrings.tr(context, ar: 'الشهر', en: 'Month'),
                        isDark,
                      ),
                      _periodTab(
                        context,
                        2,
                        AppStrings.tr(context, ar: 'الكل', en: 'All'),
                        isDark,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),

                // Dark navy summary card
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _selectedPeriod == 0
                                  ? AppStrings.tr(
                                      context,
                                      ar: 'أرباح الأسبوع',
                                      en: 'Weekly earnings',
                                    )
                                  : _selectedPeriod == 1
                                      ? AppStrings.tr(
                                          context,
                                          ar: 'أرباح الشهر',
                                          en: 'Monthly earnings',
                                        )
                                      : AppStrings.tr(
                                          context,
                                          ar: 'إجمالي الأرباح',
                                          en: 'Total earnings',
                                        ),
                              style: const TextStyle(
                                color: Color(0xFF94A3B8),
                                fontSize: 12,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '${totalEarnings.toStringAsFixed(0)} ${AppStrings.tr(context, ar: 'ج.م', en: 'EGP')}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 28,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              filteredTrips.isEmpty
                                  ? AppStrings.tr(
                                      context,
                                      ar: 'لا توجد أرباح مسجلة حتى الآن.',
                                      en: 'No earnings recorded yet.',
                                    )
                                  : '${filteredTrips.length} ${AppStrings.tr(context, ar: 'رحلات', en: 'trips')} · $totalPassengers ${AppStrings.tr(context, ar: 'راكب', en: 'passengers')}',
                              style: const TextStyle(
                                color: Color(0xFFCBD5E1),
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Container(
                        width: 52,
                        height: 52,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: const Icon(
                          Icons.account_balance_wallet_outlined,
                          color: Color(0xFF94A3B8),
                          size: 26,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 20),

                if (filteredTrips.isEmpty) ...[
                  const SizedBox(height: 24),
                  Center(
                    child: Container(
                      width: 68,
                      height: 68,
                      decoration: const BoxDecoration(
                        color: Color(0xFF0F172A),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.route_rounded,
                        color: Colors.white,
                        size: 30,
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    AppStrings.tr(
                      context,
                      ar: 'ابدأ بأول رحلة',
                      en: 'Start your first trip',
                    ),
                    textAlign: TextAlign.center,
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    AppStrings.tr(
                      context,
                      ar: 'انشر رحلتك واستقبل أول حجز، وأرباحك ستظهر هنا.',
                      en: 'Publish your trip, accept your first booking, and your earnings will appear here.',
                    ),
                    textAlign: TextAlign.center,
                    style: TextStyle(color: theme.hintColor, fontSize: 13),
                  ),
                  const SizedBox(height: 20),
                  ElevatedButton(
                    onPressed: () => context.push('/driver/create-trip'),
                    child: Text(
                      AppStrings.tr(
                        context,
                        ar: 'رحلة جديدة',
                        en: 'New trip',
                      ),
                    ),
                  ),
                ] else ...[
                  Text(
                    AppStrings.tr(
                      context,
                      ar: 'آخر الرحلات',
                      en: 'Recent trips',
                    ),
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 10),
                  ...filteredTrips.map((trip) {
                    final origin = (trip['origin_city'] ?? '').toString();
                    final dest = (trip['destination_city'] ?? '').toString();
                    final price =
                        ((trip['price_per_seat'] ?? 0) as num).toDouble();
                    final totalSeats =
                        ((trip['total_seats'] ?? 0) as num).toInt();
                    final availSeats =
                        ((trip['available_seats'] ?? 0) as num).toInt();
                    final booked =
                        (totalSeats - availSeats).clamp(0, totalSeats);
                    final tripEarned = price * booked;

                    return Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: theme.colorScheme.surface,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: theme.dividerColor.withValues(alpha: 0.14),
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 40,
                            height: 40,
                            decoration: const BoxDecoration(
                              color: Color(0xFF0F172A),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.route_rounded,
                              color: Colors.white,
                              size: 18,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '$origin ← $dest',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 14,
                                  ),
                                ),
                                Text(
                                  '$booked ${AppStrings.tr(context, ar: 'ركاب', en: 'passengers')}',
                                  style: TextStyle(
                                    color: theme.hintColor,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            '+ ${tripEarned.toStringAsFixed(0)} ${AppStrings.tr(context, ar: 'ج.م', en: 'EGP')}',
                            style: const TextStyle(
                              color: Color(0xFF10B981),
                              fontWeight: FontWeight.w800,
                              fontSize: 14,
                            ),
                          ),
                        ],
                      ),
                    );
                  }),
                ],
              ],
            ),
          );
        },
      ),
      bottomNavigationBar: const AppBottomNav(currentIndex: 0),
    );
  }

  Widget _periodTab(
    BuildContext context,
    int index,
    String label,
    bool isDark,
  ) {
    final selected = _selectedPeriod == index;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _selectedPeriod = index),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            color: selected
                ? (isDark ? const Color(0xFF1E293B) : Colors.white)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 13,
              fontWeight: selected ? FontWeight.w800 : FontWeight.w500,
              color: selected
                  ? (isDark ? Colors.white : const Color(0xFF0F172A))
                  : Theme.of(context).hintColor,
            ),
          ),
        ),
      ),
    );
  }
}
