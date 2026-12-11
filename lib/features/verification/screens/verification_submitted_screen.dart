import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/constants/app_strings.dart';

class VerificationSubmittedScreen extends ConsumerWidget {
  const VerificationSubmittedScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);

    return Scaffold(
      appBar: AppBar(
        centerTitle: true,
        automaticallyImplyLeading: false,
        title: Text(
          isAr ? 'حالة الاعتماد' : 'Verification Status',
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
        ),
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            children: [
              const SizedBox(height: 8),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: theme.colorScheme.surface,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: theme.dividerColor.withValues(alpha: 0.12),
                  ),
                ),
                child: Column(
                  children: [
                    _buildTimelineStep(
                      theme,
                      icon: Icons.check_circle_rounded,
                      iconColor: const Color(0xFF10B981),
                      title: isAr ? 'استلمنا طلبك' : 'Request received',
                      subtitle: isAr
                          ? 'الوثائق وبيانات العربية وصلت'
                          : 'Documents and vehicle details arrived',
                      showConnector: true,
                    ),
                    _buildTimelineStep(
                      theme,
                      icon: Icons.check_circle_rounded,
                      iconColor: const Color(0xFF10B981),
                      title: isAr ? 'الفحص الآلي' : 'Automated check',
                      subtitle: isAr
                          ? 'الصور واضحة والبيانات متطابقة'
                          : 'Photos are clear and details match',
                      showConnector: true,
                    ),
                    _buildTimelineStep(
                      theme,
                      icon: Icons.access_time_filled_rounded,
                      iconColor: const Color(0xFFF59E0B),
                      title: isAr
                          ? 'مراجعة الجهات المختصة'
                          : 'Specialist review',
                      subtitle: isAr
                          ? 'جاري مراجعة بياناتك، بتاخد يوم أو يومين في العادة.'
                          : 'Reviewing your details, usually takes 1–2 days.',
                      showConnector: true,
                    ),
                    _buildTimelineStep(
                      theme,
                      icon: Icons.radio_button_unchecked_rounded,
                      iconColor: theme.hintColor.withValues(alpha: 0.5),
                      title: isAr ? 'اعتماد السائق' : 'Driver approval',
                      subtitle: isAr
                          ? 'بعدها تقدر تنشر رحلاتك'
                          : 'Then you can publish your rides',
                      showConnector: false,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFF3B82F6).withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  isAr
                      ? 'شكراً لإرسال البيانات. جاري مراجعتها حالياً، وبمجرد التأكد من سلامة كافة التفاصيل سنرسل إشعار الاعتماد مباشرة.'
                      : 'Thanks for submitting your details. Once verified, we will send an approval notification directly.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 12,
                    color: theme.brightness == Brightness.dark
                        ? Colors.blue.shade200
                        : const Color(0xFF1E3A8A),
                    height: 1.5,
                  ),
                ),
              ),
              const Spacer(),
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF0F172A),
                  foregroundColor: Colors.white,
                  minimumSize: const Size(double.infinity, 52),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                onPressed: () => context.go('/passenger/home'),
                child: Text(
                  isAr ? 'ارجع للرئيسية' : 'Back to Home',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                  ),
                ),
              ),
              const SizedBox(height: 8),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTimelineStep(
    ThemeData theme, {
    required IconData icon,
    required Color iconColor,
    required String title,
    required String subtitle,
    required bool showConnector,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Column(
          children: [
            Icon(icon, color: iconColor, size: 22),
            if (showConnector)
              Container(
                width: 2,
                height: 30,
                margin: const EdgeInsets.symmetric(vertical: 4),
                color: theme.dividerColor.withValues(alpha: 0.2),
              ),
          ],
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Padding(
            padding: EdgeInsets.only(bottom: showConnector ? 14 : 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  style: TextStyle(
                    fontSize: 12,
                    color: theme.hintColor,
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
