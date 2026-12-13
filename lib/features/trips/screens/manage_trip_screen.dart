import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/constants/app_strings.dart';
import '../../../shared/widgets/app_state_widgets.dart';

class ManageTripScreen extends ConsumerStatefulWidget {
  final String tripId;
  final Map<String, dynamic>? initialTripData;

  const ManageTripScreen({
    super.key,
    required this.tripId,
    this.initialTripData,
  });

  @override
  ConsumerState<ManageTripScreen> createState() => _ManageTripScreenState();
}

class _ManageTripScreenState extends ConsumerState<ManageTripScreen> {
  bool _loading = true;
  bool _updating = false;
  String? _error;
  Map<String, dynamic>? _trip;
  List<Map<String, dynamic>> _confirmedBookings = [];

  @override
  void initState() {
    super.initState();
    _trip = widget.initialTripData;
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final client = Supabase.instance.client;
      final tripRow = await client
          .from('trips')
          .select('id, origin_city, destination_city, departure_time, total_seats, status')
          .eq('id', widget.tripId)
          .maybeSingle();

      final bookingRows = await client
          .from('bookings')
          .select('''
            id,
            passenger_id,
            pickup_city,
            dropoff_city,
            seats_booked,
            total_price,
            status,
            passenger:profiles!passenger_id(id, name, phone)
          ''')
          .eq('trip_id', widget.tripId)
          .inFilter('status', ['confirmed', 'completed'])
          .order('created_at', ascending: true);

      if (!mounted) return;
      setState(() {
        if (tripRow != null) _trip = Map<String, dynamic>.from(tripRow);
        _confirmedBookings = List<Map<String, dynamic>>.from(bookingRows);
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _updateTripStatus(String newStatus) async {
    if (_updating) return;
    setState(() => _updating = true);
    try {
      await Supabase.instance.client
          .from('trips')
          .update({'status': newStatus})
          .eq('id', widget.tripId);
      await _loadData();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            AppStrings.tr(
              context,
              ar: 'تم تحديث حالة الرحلة بنجاح.',
              en: 'Trip status updated.',
            ),
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString()),
          behavior: SnackBarBehavior.floating,
        ),
      );
    } finally {
      if (mounted) setState(() => _updating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);
    final arrow = isAr ? '←' : '→';

    final origin = _trip?['origin_city']?.toString() ?? '';
    final dest = _trip?['destination_city']?.toString() ?? '';
    final status = _trip?['status']?.toString() ?? 'upcoming';
    final totalSeats = (_trip?['total_seats'] as num?)?.toInt() ?? 3;

    final bookedSeats = _confirmedBookings.fold<int>(
      0,
      (sum, b) => sum + ((b['seats_booked'] as num?)?.toInt() ?? 1),
    );
    final expectedEarnings = _confirmedBookings.fold<double>(
      0,
      (sum, b) => sum + ((b['total_price'] as num?)?.toDouble() ?? 0),
    );

    return Scaffold(
      appBar: AppBar(
        centerTitle: true,
        title: Text(
          isAr ? 'إدارة الرحلة' : 'Manage Trip',
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
        ),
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
      ),
      body: _loading
          ? const AppLoadingState()
          : _error != null
              ? AppErrorState(message: _error!, onRetry: _loadData)
              : SafeArea(
                  child: Column(
                    children: [
                      Expanded(
                        child: ListView(
                          padding: const EdgeInsets.all(20),
                          children: [
                            // Trip Header Card
                            Container(
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: theme.colorScheme.surface,
                                borderRadius: BorderRadius.circular(18),
                                border: Border.all(
                                  color: theme.dividerColor.withValues(alpha: 0.12),
                                ),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      '$origin $arrow $dest',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.bold,
                                        fontSize: 16,
                                      ),
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFF0F172A),
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: Text(
                                      status == 'active'
                                          ? (isAr ? 'جارية' : 'Active')
                                          : status == 'completed'
                                              ? (isAr ? 'مكتملة' : 'Completed')
                                              : status == 'cancelled'
                                                  ? (isAr ? 'ملغاة' : 'Cancelled')
                                                  : (isAr ? 'منشورة' : 'Published'),
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 11,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),

                            const SizedBox(height: 14),

                            // KPIs Row
                            Row(
                              children: [
                                Expanded(
                                  child: _buildStatCard(
                                    theme,
                                    label: isAr ? 'الركاب' : 'Passengers',
                                    value: isAr
                                        ? '$bookedSeats من $totalSeats'
                                        : '$bookedSeats of $totalSeats',
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: _buildStatCard(
                                    theme,
                                    label: isAr ? 'أرباح متوقعة' : 'Expected Earnings',
                                    value:
                                        '${expectedEarnings.toStringAsFixed(0)} ${isAr ? 'ج.م' : 'EGP'}',
                                  ),
                                ),
                              ],
                            ),

                            const SizedBox(height: 20),

                            Text(
                              isAr ? 'الركاب المؤكدين' : 'Confirmed Passengers',
                              style: theme.textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 10),

                            if (_confirmedBookings.isEmpty)
                              Container(
                                padding: const EdgeInsets.all(20),
                                decoration: BoxDecoration(
                                  color: theme.colorScheme.surface,
                                  borderRadius: BorderRadius.circular(16),
                                ),
                                child: Text(
                                  isAr
                                      ? 'لا يوجد ركاب مؤكدين على هذه الرحلة بعد.'
                                      : 'No confirmed passengers on this trip yet.',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(color: theme.hintColor, fontSize: 13),
                                ),
                              )
                            else
                              ..._confirmedBookings.map((b) {
                                final passenger =
                                    b['passenger'] as Map<String, dynamic>? ?? {};
                                final pName = passenger['name']?.toString() ??
                                    (isAr ? 'راكب' : 'Passenger');
                                final pickup = b['pickup_city']?.toString() ?? origin;
                                final dropoff =
                                    b['dropoff_city']?.toString() ?? dest;
                                final bId = b['id'].toString();

                                return Container(
                                  margin: const EdgeInsets.only(bottom: 10),
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(
                                    color: theme.colorScheme.surface,
                                    borderRadius: BorderRadius.circular(16),
                                    border: Border.all(
                                      color: theme.dividerColor.withValues(alpha: 0.12),
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      CircleAvatar(
                                        backgroundColor: const Color(0xFF0F172A)
                                            .withValues(alpha: 0.1),
                                        child: Text(
                                          pName.isNotEmpty ? pName[0] : '?',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF0F172A),
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              pName,
                                              style: const TextStyle(
                                                fontWeight: FontWeight.bold,
                                                fontSize: 14,
                                              ),
                                            ),
                                            Text(
                                              '$pickup $arrow $dropoff',
                                              style: TextStyle(
                                                fontSize: 12,
                                                color: theme.hintColor,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      IconButton(
                                        onPressed: () {
                                          context.push(
                                            '/chat/$bId',
                                            extra: {
                                              'bookingId': bId,
                                              'driverName': pName,
                                              'phone': passenger['phone'],
                                              'route': '$pickup $arrow $dropoff',
                                            },
                                          );
                                        },
                                        icon: const Icon(
                                          Icons.chat_bubble_outline_rounded,
                                          color: Color(0xFF0F172A),
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              }),

                            if (status == 'upcoming' || status == 'active') ...[
                              const SizedBox(height: 16),
                              OutlinedButton(
                                onPressed: _updating
                                    ? null
                                    : () => _updateTripStatus('cancelled'),
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: const Color(0xFFEF4444),
                                  side: const BorderSide(color: Color(0xFFEF4444)),
                                  minimumSize: const Size(double.infinity, 48),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                ),
                                child: Text(
                                  isAr ? 'إلغاء الرحلة' : 'Cancel Trip',
                                  style: const TextStyle(fontWeight: FontWeight.bold),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      if (status == 'upcoming' || status == 'active')
                        Padding(
                          padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
                          child: ElevatedButton(
                            onPressed: _updating
                                ? null
                                : () => _updateTripStatus(
                                      status == 'upcoming' ? 'active' : 'completed',
                                    ),
                            style: ElevatedButton.styleFrom(
                              minimumSize: const Size(double.infinity, 52),
                            ),
                            child: Text(
                              status == 'upcoming'
                                  ? (isAr ? 'ابدأ الرحلة' : 'Start Trip')
                                  : (isAr ? 'إنهاء الرحلة' : 'Complete Trip'),
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 16,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
    );
  }

  Widget _buildStatCard(
    ThemeData theme, {
    required String label,
    required String value,
  }) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: theme.dividerColor.withValues(alpha: 0.12)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(fontSize: 12, color: theme.hintColor),
          ),
          const SizedBox(height: 6),
          Text(
            value,
            style: const TextStyle(
              fontWeight: FontWeight.bold,
              fontSize: 18,
            ),
          ),
        ],
      ),
    );
  }
}
