import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/constants/app_strings.dart';

class BookingRequestDetailsScreen extends ConsumerStatefulWidget {
  final Map<String, dynamic> requestData;

  const BookingRequestDetailsScreen({
    super.key,
    required this.requestData,
  });

  @override
  ConsumerState<BookingRequestDetailsScreen> createState() =>
      _BookingRequestDetailsScreenState();
}

class _BookingRequestDetailsScreenState
    extends ConsumerState<BookingRequestDetailsScreen> {
  bool _processing = false;

  Future<void> _acceptRequest() async {
    final bookingId = widget.requestData['id']?.toString();
    if (bookingId == null || _processing) return;
    setState(() => _processing = true);
    try {
      await Supabase.instance.client
          .from('bookings')
          .update({'status': 'confirmed'})
          .eq('id', bookingId);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            AppStrings.tr(
              context,
              ar: 'تم قبول طلب الحجز بنجاح.',
              en: 'Booking request accepted.',
            ),
          ),
          backgroundColor: const Color(0xFF10B981),
          behavior: SnackBarBehavior.floating,
        ),
      );
      context.pop(true);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), behavior: SnackBarBehavior.floating),
      );
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  void _showRejectSheet() {
    final isAr = AppStrings.isArabic(context);
    final passengerName =
        widget.requestData['passengerName']?.toString() ??
        (isAr ? 'الراكب' : 'the passenger');

    final reasons = [
      isAr ? 'لا توجد مقاعد' : 'No seats available',
      isAr ? 'خارج مساري' : 'Outside my route',
      isAr ? 'الموعد غير مناسب' : 'Schedule not suitable',
      isAr ? 'سبب آخر' : 'Other reason',
    ];
    String selectedReason = reasons.first;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          final theme = Theme.of(ctx);
          return Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: theme.dividerColor.withValues(alpha: 0.3),
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                const SizedBox(height: 16),
                Text(
                  isAr ? 'رفض الطلب؟' : 'Reject request?',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 18,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  isAr
                      ? 'حدد سبب الرفض لإبلاغ $passengerName.'
                      : 'Select a reason to notify $passengerName.',
                  style: TextStyle(fontSize: 13, color: theme.hintColor),
                ),
                const SizedBox(height: 16),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: reasons.map((r) {
                    final selected = selectedReason == r;
                    return ChoiceChip(
                      label: Text(r),
                      selected: selected,
                      selectedColor: const Color(0xFF0F172A),
                      labelStyle: TextStyle(
                        color: selected
                            ? Colors.white
                            : theme.textTheme.bodyMedium?.color,
                        fontWeight: FontWeight.w600,
                        fontSize: 12.5,
                      ),
                      onSelected: (_) =>
                          setSheetState(() => selectedReason = r),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 16),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Text(
                    isAr
                        ? 'سيتم إشعار الراكب دون خصم أي مبلغ.'
                        : 'The passenger will be notified without any charge.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: _processing
                      ? null
                      : () async {
                          Navigator.pop(ctx);
                          final bookingId =
                              widget.requestData['id']?.toString();
                          if (bookingId == null) return;
                          setState(() => _processing = true);
                          try {
                            await Supabase.instance.client
                                .from('bookings')
                                .update({'status': 'rejected'})
                                .eq('id', bookingId);
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                  AppStrings.tr(
                                    context,
                                    ar: 'تم رفض الطلب.',
                                    en: 'Request rejected.',
                                  ),
                                ),
                                behavior: SnackBarBehavior.floating,
                              ),
                            );
                            context.pop(false);
                          } catch (e) {
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(e.toString()),
                                behavior: SnackBarBehavior.floating,
                              ),
                            );
                          } finally {
                            if (mounted) setState(() => _processing = false);
                          }
                        },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFDC2626),
                    foregroundColor: Colors.white,
                    minimumSize: const Size(double.infinity, 50),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  child: Text(
                    isAr ? 'تأكيد الرفض' : 'Confirm Rejection',
                    style: const TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: 15,
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                OutlinedButton(
                  onPressed: () => Navigator.pop(ctx),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(double.infinity, 46),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  child: Text(isAr ? 'رجوع' : 'Back'),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);

    final passengerName =
        widget.requestData['passengerName']?.toString() ??
        (isAr ? 'راكب' : 'Passenger');
    final pickup = widget.requestData['pickupCity']?.toString() ?? '';
    final dropoff = widget.requestData['dropoffCity']?.toString() ?? '';
    final seats = (widget.requestData['seatsBooked'] as num?)?.toInt() ?? 1;
    final price = widget.requestData['totalPrice']?.toString() ?? '0';
    final bookingId = widget.requestData['id']?.toString() ?? '';

    return Scaffold(
      appBar: AppBar(
        centerTitle: true,
        title: Text(
          isAr ? 'تفاصيل الطلب' : 'Request Details',
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
        ),
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () => context.pop(),
        ),
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  // Passenger Card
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
                      children: [
                        CircleAvatar(
                          radius: 24,
                          backgroundColor:
                              const Color(0xFF0F172A).withValues(alpha: 0.1),
                          child: Text(
                            passengerName.isNotEmpty ? passengerName[0] : '?',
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
                                passengerName,
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 15,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF0F172A),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(
                                  isAr ? 'هوية موثقة' : 'Verified ID',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        if (bookingId.isNotEmpty)
                          IconButton(
                            onPressed: () => context.push(
                              '/chat/$bookingId',
                              extra: {
                                'bookingId': bookingId,
                                'driverName': passengerName,
                              },
                            ),
                            icon: const Icon(Icons.chat_bubble_outline_rounded),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),

                  // Route Card
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surface,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: theme.dividerColor.withValues(alpha: 0.12),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isAr ? 'نقطة الركوب' : 'Pickup Point',
                          style: TextStyle(fontSize: 11.5, color: theme.hintColor),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          pickup,
                          style: const TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 14.5,
                          ),
                        ),
                        const Divider(height: 24),
                        Text(
                          isAr ? 'نقطة النزول' : 'Drop-off Point',
                          style: TextStyle(fontSize: 11.5, color: theme.hintColor),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          dropoff,
                          style: const TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 14.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),

                  // Summary Card
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surface,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: theme.dividerColor.withValues(alpha: 0.12),
                      ),
                    ),
                    child: Column(
                      children: [
                        _row(theme, isAr ? 'عدد المقاعد' : 'Seats', '$seats'),
                        const SizedBox(height: 10),
                        _row(
                          theme,
                          isAr ? 'هتكسب' : 'You earn',
                          '$price ${isAr ? 'ج.م' : 'EGP'}',
                          bold: true,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
              child: Row(
                children: [
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      onPressed: _processing ? null : _acceptRequest,
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size(0, 50),
                      ),
                      child: Text(
                        isAr ? 'قبول الطلب' : 'Accept Request',
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 15,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: OutlinedButton(
                      onPressed: _processing ? null : _showRejectSheet,
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 50),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      child: Text(
                        isAr ? 'رفض' : 'Reject',
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _row(
    ThemeData theme,
    String label,
    String value, {
    bool bold = false,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: TextStyle(fontSize: 13, color: theme.hintColor)),
        Text(
          value,
          style: TextStyle(
            fontSize: 14,
            fontWeight: bold ? FontWeight.bold : FontWeight.w600,
          ),
        ),
      ],
    );
  }
}
