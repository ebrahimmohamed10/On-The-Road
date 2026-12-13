import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/constants/app_strings.dart';

class BookingCancelledScreen extends StatelessWidget {
  final String routeLabel;
  final String departureLabel;
  final String bookingRef;
  final String refundedAmount;

  const BookingCancelledScreen({
    super.key,
    required this.routeLabel,
    required this.departureLabel,
    required this.bookingRef,
    required this.refundedAmount,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
          child: Column(
            children: [
              const Spacer(flex: 2),
              Container(
                width: 88,
                height: 88,
                decoration: const BoxDecoration(
                  color: Color(0xFF0F172A),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.check_rounded,
                  color: Colors.white,
                  size: 48,
                ),
              ),
              const SizedBox(height: 22),
              Text(
                isAr ? 'تم إلغاء حجزك' : 'Your booking is cancelled',
                textAlign: TextAlign.center,
                style: theme.textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.bold,
                  fontSize: 24,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                isAr
                    ? 'هيترد لك $refundedAmount على بطاقتك خلال ٣–٥ أيام عمل.'
                    : '$refundedAmount will be refunded to your card within 3–5 business days.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: theme.hintColor),
              ),
              const SizedBox(height: 24),
              Container(
                width: double.infinity,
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
                    _row(theme, isAr ? 'الرحلة' : 'Trip', routeLabel),
                    if (departureLabel.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      _row(theme, isAr ? 'الموعد' : 'Date', departureLabel),
                    ],
                    const SizedBox(height: 10),
                    _row(theme, isAr ? 'رقم الحجز' : 'Booking ID', bookingRef),
                    const SizedBox(height: 10),
                    _row(
                      theme,
                      isAr ? 'المبلغ المسترد' : 'Refunded Amount',
                      refundedAmount,
                      bold: true,
                    ),
                  ],
                ),
              ),
              const Spacer(flex: 3),
              ElevatedButton(
                onPressed: () => context.go('/passenger/search'),
                style: ElevatedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 52),
                ),
                child: Text(
                  isAr ? 'ابحث عن رحلة تانية' : 'Search Another Ride',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: () => context.go('/passenger/bookings'),
                child: Text(
                  isAr ? 'الرجوع لرحلاتي' : 'Back to My Trips',
                  style: TextStyle(
                    color: theme.hintColor,
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                  ),
                ),
              ),
            ],
          ),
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
            fontSize: 13.5,
            fontWeight: bold ? FontWeight.bold : FontWeight.w600,
          ),
        ),
      ],
    );
  }
}
