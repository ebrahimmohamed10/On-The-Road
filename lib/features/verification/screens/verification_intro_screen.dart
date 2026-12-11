import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/constants/app_strings.dart';

/// Two-step introduction & privacy consent screen before identity verification:
/// Step 0: "إضافة بياناتك" (Requirements overview)
/// Step 1: "الاعتماد / قبل ما نفحص هويتك" (Privacy consent checkbox)
class VerificationIntroScreen extends StatefulWidget {
  final String role;

  const VerificationIntroScreen({
    super.key,
    this.role = 'passenger',
  });

  @override
  State<VerificationIntroScreen> createState() =>
      _VerificationIntroScreenState();
}

class _VerificationIntroScreenState extends State<VerificationIntroScreen> {
  int _step = 0;
  bool _consented = false;

  void _skipForNow() {
    context.go('/passenger/home');
  }

  void _proceed() {
    if (_step == 0) {
      setState(() => _step = 1);
      return;
    }
    if (!_consented) return;
    context.go(
      '/verification/personal-details',
      extra: {
        'role': widget.role,
        if (widget.role == 'driver') 'driverOnboarding': true,
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);

    return Scaffold(
      appBar: AppBar(
        centerTitle: true,
        title: Text(
          _step == 0
              ? (isAr ? 'إضافة بياناتك' : 'Add your details')
              : (isAr ? 'الاعتماد' : 'Verification'),
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
        ),
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () {
            if (_step == 1) {
              setState(() => _step = 0);
            } else {
              _skipForNow();
            }
          },
        ),
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
          child: _step == 0
              ? _buildRequirementsStep(theme, isAr)
              : _buildConsentStep(theme, isAr),
        ),
      ),
    );
  }

  Widget _buildRequirementsStep(ThemeData theme, bool isAr) {
    final isDriver = widget.role == 'driver';

    return SingleChildScrollView(
      child: Column(
        children: [
          const SizedBox(height: 8),
          SizedBox(
            width: 140,
            height: 105,
            child: Image.asset(
              'assets/images/on_the_road_logo.png',
              fit: BoxFit.contain,
              color: theme.brightness == Brightness.dark
                  ? Colors.white
                  : const Color(0xFF0F172A),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            isDriver
                ? (isAr
                    ? 'انشر رحلاتك وقسّم تكلفة الطريق'
                    : 'Publish your rides and share travel costs')
                : (isAr
                    ? 'احجز رحلاتك وشارك تكلفة الطريق.'
                    : 'Book your rides and share travel costs.'),
            textAlign: TextAlign.center,
            style: theme.textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.bold,
              fontSize: 20,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            isDriver
                ? (isAr
                    ? 'يلزم التأكد من هويتك وعربيتك. الجهات المختصة ستراجع الطلب.'
                    : 'Your identity and vehicle must be verified before publishing.')
                : (isAr
                    ? 'يلزم التحقق من هويتك أولاً.'
                    : 'Identity verification is required first.'),
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 13, color: theme.hintColor),
          ),
          const SizedBox(height: 20),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: Text(
              isAr ? 'ستحتاج' : 'You will need',
              style: theme.textTheme.titleSmall?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
          const SizedBox(height: 12),
          _buildInfoCard(
            theme,
            icon: Icons.badge_outlined,
            title: isDriver
                ? (isAr ? 'البطاقة ورخصة القيادة' : 'National ID & Driver License')
                : (isAr ? 'البطاقة الشخصية' : 'National ID'),
            subtitle: isAr
                ? 'صورة واضحة للأمام والخلف'
                : 'Clear photo of front and back',
          ),
          const SizedBox(height: 12),
          _buildInfoCard(
            theme,
            icon: Icons.face_retouching_natural_rounded,
            title: isAr ? 'مسح سريع للوجه' : 'Quick face scan',
            subtitle: isAr
                ? 'حاول الجلوس في إضاءة جيدة'
                : 'Try sitting in good lighting',
          ),
          if (isDriver) ...[
            const SizedBox(height: 12),
            _buildInfoCard(
              theme,
              icon: Icons.directions_car_outlined,
              title: isAr ? 'رخصة العربية وبياناتها' : 'Vehicle License & Details',
              subtitle: isAr
                  ? 'الماركة والموديل واللون ورقم اللوحة'
                  : 'Make, model, color, and plate number',
            ),
          ],
          const SizedBox(height: 16),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFF10B981).withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Text(
              isDriver
                  ? (isAr
                      ? 'الاعتماد بياخد في العادة يوم أو يومين، وهنبعتلك إشعار أول ما يخلص.'
                      : 'Approval usually takes 1–2 days. We will notify you once completed.')
                  : (isAr
                      ? 'يُفعّل حسابك فور إتمام التحقق الآلي، وفي حال وجود خطأ يمكنك تقديم تظلم.'
                      : 'Your account activates right after automated verification. If there is an error, you can submit an appeal.'),
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 12,
                color: Color(0xFF047857),
                height: 1.5,
              ),
            ),
          ),
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: _proceed,
            style: ElevatedButton.styleFrom(
              minimumSize: const Size(double.infinity, 52),
            ),
            child: Text(
              isAr ? 'ابدأ الاعتماد' : 'Start Verification',
              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
            ),
          ),
          TextButton(
            onPressed: _skipForNow,
            child: Text(
              isAr ? 'لاحقاً' : 'Later',
              style: TextStyle(color: theme.hintColor, fontSize: 14),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildConsentStep(ThemeData theme, bool isAr) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 8),
        Text(
          isAr ? 'قبل ما نفحص هويتك' : 'Before we check your identity',
          style: theme.textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.bold,
            fontSize: 22,
          ),
        ),
        const SizedBox(height: 20),
        _buildInfoCard(
          theme,
          icon: Icons.center_focus_strong_outlined,
          title: isAr
              ? 'نستخدم صورة وجهك للفحص فقط'
              : 'We use your face photo for verification only',
          subtitle: isAr
              ? 'نطابقها مع بطاقتك الشخصية فقط، ولا تُستخدم لأي غرض آخر.'
              : 'Matched only with your National ID and never used for anything else.',
        ),
        const SizedBox(height: 12),
        _buildInfoCard(
          theme,
          icon: Icons.lock_outline_rounded,
          title: isAr ? 'بياناتك مشفرة' : 'Your data is encrypted',
          subtitle: isAr
              ? 'يتم مراجعة البيانات بسرية تامة، ويقتصر الاطلاع على المختصين بالاعتماد فقط.'
              : 'Data is reviewed confidentially and restricted to authorized reviewers.',
        ),
        const SizedBox(height: 12),
        _buildInfoCard(
          theme,
          icon: Icons.delete_outline_rounded,
          title: isAr ? 'تقدر تحذفها' : 'You can delete it',
          subtitle: isAr
              ? 'في حال حذف حسابك، سيتم مسح كافة الصور والوثائق المرتبطة به نهائياً خلال 30 يوماً.'
              : 'If you delete your account, all linked photos and documents are permanently erased.',
        ),
        const SizedBox(height: 18),
        InkWell(
          onTap: () => setState(() => _consented = !_consented),
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: theme.colorScheme.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: _consented
                    ? const Color(0xFFF59E0B)
                    : theme.dividerColor.withValues(alpha: 0.15),
              ),
            ),
            child: Row(
              children: [
                Checkbox(
                  value: _consented,
                  activeColor: const Color(0xFF0F172A),
                  onChanged: (v) => setState(() => _consented = v ?? false),
                ),
                Expanded(
                  child: Text(
                    isAr
                        ? 'أوافق على استخدام بياناتي الشخصية لأغراض التحقق من الهوية.'
                        : 'I agree to the use of my personal data for identity verification.',
                    style: const TextStyle(fontSize: 12.5, height: 1.4),
                  ),
                ),
              ],
            ),
          ),
        ),
        const Spacer(),
        ElevatedButton(
          onPressed: _consented ? _proceed : null,
          style: ElevatedButton.styleFrom(
            minimumSize: const Size(double.infinity, 52),
          ),
          child: Text(
            isAr ? 'التالي' : 'Next',
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
          ),
        ),
        Center(
          child: TextButton(
            onPressed: _skipForNow,
            child: Text(
              isAr ? 'لاحقاً' : 'Later',
              style: TextStyle(color: theme.hintColor, fontSize: 14),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildInfoCard(
    ThemeData theme, {
    required IconData icon,
    required String title,
    required String subtitle,
  }) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: theme.dividerColor.withValues(alpha: 0.12),
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: const Color(0xFFF59E0B).withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: const Color(0xFFD97706), size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(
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
                const SizedBox(height: 3),
                Text(
                  subtitle,
                  style: TextStyle(
                    fontSize: 12,
                    color: theme.hintColor,
                    height: 1.4,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
