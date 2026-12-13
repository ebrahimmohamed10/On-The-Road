import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/constants/app_strings.dart';

class TripPublishedScreen extends StatelessWidget {
  final String originCity;
  final String destinationCity;
  final String departureLabel;
  final int totalSeats;
  final String pricePerSeat;

  const TripPublishedScreen({
    super.key,
    required this.originCity,
    required this.destinationCity,
    required this.departureLabel,
    required this.totalSeats,
    required this.pricePerSeat,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);
    final arrow = isAr ? '←' : '→';

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
          child: Column(
            children: [
              const Spacer(flex: 2),
              Container(
                width: 92,
                height: 92,
                decoration: BoxDecoration(
                  color: const Color(0xFF10B981).withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.check_circle_rounded,
                  color: Color(0xFF10B981),
                  size: 58,
                ),
              ),
              const SizedBox(height: 22),
              Text(
                isAr ? 'تم نشر رحلتك' : 'Your trip is published',
                textAlign: TextAlign.center,
                style: theme.textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.bold,
                  fontSize: 24,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                isAr
                    ? 'الركاب دلوقتي يقدروا يشوفوها ويحجزوا معاك'
                    : 'Passengers can now see it and book seats with you',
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
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            '$originCity $arrow $destinationCity',
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 15,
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
                            isAr ? 'منشورة' : 'Published',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (departureLabel.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: Text(
                          departureLabel,
                          style: TextStyle(
                            fontSize: 12,
                            color: theme.hintColor,
                          ),
                        ),
                      ),
                    ],
                    const Divider(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          isAr ? 'المقاعد المتاحة' : 'Available seats',
                          style: TextStyle(fontSize: 13, color: theme.hintColor),
                        ),
                        Text(
                          '$totalSeats',
                          style: const TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 14,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          isAr ? 'سعر المقعد' : 'Seat price',
                          style: TextStyle(fontSize: 13, color: theme.hintColor),
                        ),
                        Text(
                          pricePerSeat,
                          style: const TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 14,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFF0F172A),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  isAr
                      ? 'هنبلغك أول ما راكب يطلب الحجز. تقدر تقبل أو ترفض من «طلبات الركاب».'
                      : 'We will notify you as soon as a passenger requests a seat. You can accept or reject from Passenger Requests.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: Colors.white70,
                    fontSize: 12,
                    height: 1.5,
                  ),
                ),
              ),
              const Spacer(flex: 3),
              ElevatedButton(
                onPressed: () => context.go('/driver/home'),
                style: ElevatedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 52),
                ),
                child: Text(
                  isAr ? 'إدارة الرحلة' : 'Manage Trip',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: () => context.go('/driver/home'),
                child: Text(
                  isAr ? 'رجوع للرئيسية' : 'Back to Home',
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
}
