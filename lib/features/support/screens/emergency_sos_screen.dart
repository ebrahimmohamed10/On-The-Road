import 'dart:async';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../core/constants/app_strings.dart';

enum _SosStage { idle, countdown, sent, tracking, closed }

class EmergencySosScreen extends StatefulWidget {
  final String? tripId;

  const EmergencySosScreen({super.key, this.tripId});

  @override
  State<EmergencySosScreen> createState() => _EmergencySosScreenState();
}

class _EmergencySosScreenState extends State<EmergencySosScreen> {
  _SosStage _stage = _SosStage.idle;
  int _countdown = 3;
  Timer? _countdownTimer;
  bool _isHolding = false;
  late String _reportCode;
  late String _closedTime;

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    _reportCode = '${1000 + (now.minute * 60 + now.second) % 8999}';
    final h = now.hour > 12 ? now.hour - 12 : (now.hour == 0 ? 12 : now.hour);
    final m = now.minute.toString().padLeft(2, '0');
    final p = now.hour >= 12 ? 'م' : 'ص';
    _closedTime = '$h:$m $p';
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    super.dispose();
  }

  void _startHold() {
    setState(() {
      _isHolding = true;
      _stage = _SosStage.countdown;
      _countdown = 3;
    });
    _countdownTimer?.cancel();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_countdown <= 1) {
        timer.cancel();
        setState(() {
          _isHolding = false;
          _stage = _SosStage.sent;
        });
      } else {
        setState(() => _countdown -= 1);
      }
    });
  }

  void _cancelCountdown() {
    _countdownTimer?.cancel();
    setState(() {
      _isHolding = false;
      _stage = _SosStage.idle;
      _countdown = 3;
    });
  }

  Future<void> _callPolice() async {
    final uri = Uri(scheme: 'tel', path: '122');
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    }
  }

  void _closeEmergency() {
    final now = DateTime.now();
    final h = now.hour > 12 ? now.hour - 12 : (now.hour == 0 ? 12 : now.hour);
    final m = now.minute.toString().padLeft(2, '0');
    final isAr = AppStrings.isArabic(context);
    final p = isAr
        ? (now.hour >= 12 ? 'م' : 'ص')
        : (now.hour >= 12 ? 'PM' : 'AM');
    setState(() {
      _closedTime = '$h:$m $p';
      _stage = _SosStage.closed;
    });
  }

  @override
  Widget build(BuildContext context) {
    switch (_stage) {
      case _SosStage.idle:
        return _buildIdleView(context);
      case _SosStage.countdown:
        return _buildCountdownView(context);
      case _SosStage.sent:
        return _buildSentView(context);
      case _SosStage.tracking:
        return _buildTrackingView(context);
      case _SosStage.closed:
        return _buildClosedView(context);
    }
  }

  Widget _buildIdleView(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: Column(
        children: [
          // Top map header placeholder
          Container(
            height: MediaQuery.of(context).size.height * 0.34,
            width: double.infinity,
            decoration: const BoxDecoration(
              color: Color(0xFF1E293B),
              image: null,
            ),
            child: SafeArea(
              child: Stack(
                children: [
                  Positioned(
                    top: 8,
                    left: 8,
                    right: 8,
                    child: Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: IconButton(
                        style: IconButton.styleFrom(
                          backgroundColor: Colors.white.withValues(alpha: 0.9),
                        ),
                        icon: Icon(
                          AppStrings.backIcon(context),
                          color: const Color(0xFF0F172A),
                          size: 20,
                        ),
                        onPressed: () => context.pop(),
                      ),
                    ),
                  ),
                  Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.location_on_rounded,
                          color: Color(0xFFEF4444),
                          size: 40,
                        ),
                        const SizedBox(height: 6),
                        Text(
                          AppStrings.tr(
                            context,
                            ar: 'جاري تحديد موقعك المباشر',
                            en: 'Tracking your live location',
                          ),
                          style: const TextStyle(
                            color: Colors.white70,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          // Bottom sheet content
          Expanded(
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.fromLTRB(24, 24, 24, 24),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(28),
                ),
              ),
              child: Column(
                children: [
                  Text(
                    AppStrings.tr(
                      context,
                      ar: 'هل تحتاج إلى مساعدة؟',
                      en: 'Do you need help?',
                    ),
                    style: theme.textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    AppStrings.tr(
                      context,
                      ar: 'اضغط مطولاً لمدة 3 ثوانٍ لإرسال استغاثة عاجلة للدعم.',
                      en: 'Press and hold for 3 seconds to send an urgent SOS alert to support.',
                    ),
                    textAlign: TextAlign.center,
                    style: TextStyle(color: theme.hintColor, fontSize: 13),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF1F5F9),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      AppStrings.tr(
                        context,
                        ar: 'يُرسل موقعك المباشر وبيانات المركبة تلقائياً',
                        en: 'Your live location and vehicle info are sent automatically',
                      ),
                      style: const TextStyle(
                        fontSize: 11,
                        color: Color(0xFF475569),
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const Spacer(),
                  GestureDetector(
                    onTapDown: (_) => _startHold(),
                    onTap: _startHold,
                    child: AnimatedScale(
                      scale: _isHolding ? 0.94 : 1.0,
                      duration: const Duration(milliseconds: 150),
                      child: Container(
                        width: 144,
                        height: 144,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: const Color(0xFFEF4444).withValues(alpha: 0.14),
                        ),
                        alignment: Alignment.center,
                        child: Container(
                          width: 112,
                          height: 112,
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            color: Color(0xFFDC2626),
                          ),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              const Icon(
                                Icons.shield_outlined,
                                color: Colors.white,
                                size: 28,
                              ),
                              const SizedBox(height: 4),
                              const Text(
                                'SOS',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 22,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                              Text(
                                AppStrings.tr(
                                  context,
                                  ar: 'اضغط مع الاستمرار',
                                  en: 'Hold to alert',
                                ),
                                style: const TextStyle(
                                  color: Colors.white70,
                                  fontSize: 10,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                  const Spacer(),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: _callPolice,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: const Color(0xFFDC2626),
                        side: const BorderSide(color: Color(0xFFFECACA)),
                        backgroundColor: const Color(0xFFFEF2F2),
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      icon: const Icon(Icons.phone_rounded, size: 18),
                      label: Text(
                        AppStrings.tr(
                          context,
                          ar: 'اتصل بشرطة النجدة (122)',
                          en: 'Call Emergency Police (122)',
                        ),
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextButton(
                    onPressed: () => context.pop(),
                    child: Text(
                      AppStrings.tr(context, ar: 'إلغاء', en: 'Cancel'),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCountdownView(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF991B1B),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              const Spacer(),
              Container(
                width: 190,
                height: 190,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: Colors.white.withValues(alpha: 0.35),
                    width: 4,
                  ),
                  color: const Color(0xFFDC2626),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      '$_countdown',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 72,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    Text(
                      AppStrings.tr(context, ar: 'ثوانٍ', en: 'seconds'),
                      style: const TextStyle(
                        color: Colors.white70,
                        fontSize: 16,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 36),
              Text(
                AppStrings.tr(
                  context,
                  ar: 'جاري إرسال الاستغاثة للدعم...',
                  en: 'Sending SOS alert to support...',
                ),
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.25),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  AppStrings.tr(
                    context,
                    ar: 'يتم الآن إرسال موقعك المباشر وبيانات الرحلة تلقائياً',
                    en: 'Sending your live location and trip info automatically',
                  ),
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ),
              const Spacer(),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _cancelCountdown,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: const Color(0xFF991B1B),
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  child: Text(
                    AppStrings.tr(
                      context,
                      ar: 'إلغاء الإرسال',
                      en: 'Cancel alert',
                    ),
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSentView(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 6,
                ),
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  AppStrings.tr(
                    context,
                    ar: 'بلاغ طوارئ نشط • #$_reportCode',
                    en: 'Active Emergency • #$_reportCode',
                  ),
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0F172A),
                  ),
                ),
              ),
              const SizedBox(height: 24),
              Container(
                width: 68,
                height: 68,
                decoration: const BoxDecoration(
                  color: Color(0xFF0F172A),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.check_rounded,
                  color: Color(0xFFF59E0B),
                  size: 36,
                ),
              ),
              const SizedBox(height: 16),
              Text(
                AppStrings.tr(
                  context,
                  ar: 'تم إرسال الاستغاثة للدعم',
                  en: 'SOS Alert Sent to Support',
                ),
                style: theme.textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                AppStrings.tr(
                  context,
                  ar: 'يتابع فريق الأمان موقعك المباشر الآن.',
                  en: 'The safety team is tracking your live location now.',
                ),
                style: TextStyle(color: theme.hintColor, fontSize: 13),
              ),
              const SizedBox(height: 24),
              _statusRow(
                context,
                Icons.check_circle_outline_rounded,
                AppStrings.tr(
                  context,
                  ar: 'تم إرسال موقعك المباشر',
                  en: 'Live location sent',
                ),
                AppStrings.tr(
                  context,
                  ar: 'يتحدث تلقائياً كل 5 ثوانٍ',
                  en: 'Updates automatically every 5 seconds',
                ),
              ),
              const SizedBox(height: 10),
              _statusRow(
                context,
                Icons.check_circle_outline_rounded,
                AppStrings.tr(
                  context,
                  ar: 'تم إرسال بيانات الرحلة والمركبة',
                  en: 'Trip & vehicle details sent',
                ),
                AppStrings.tr(
                  context,
                  ar: 'رقم اللوحة، المسار، وبيانات السائق',
                  en: 'Plate number, route, and driver info',
                ),
              ),
              const SizedBox(height: 10),
              _statusRow(
                context,
                Icons.phone_in_talk_rounded,
                AppStrings.tr(
                  context,
                  ar: 'فريق الدعم يتواصل معك حالياً',
                  en: 'Support team is reaching out',
                ),
                AppStrings.tr(
                  context,
                  ar: 'يرجى إبقاء هاتفك متاحاً لاستقبال المكالمة',
                  en: 'Please keep your phone available for a call',
                ),
              ),
              const Spacer(),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () => setState(() => _stage = _SosStage.tracking),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF0F172A),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  icon: const Icon(Icons.share_location_rounded, size: 18),
                  label: Text(
                    AppStrings.tr(
                      context,
                      ar: 'متابعة حالة البلاغ',
                      en: 'Track alert status',
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: _callPolice,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: const Color(0xFFDC2626),
                    side: const BorderSide(color: Color(0xFFFECACA)),
                    backgroundColor: const Color(0xFFFEF2F2),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  icon: const Icon(Icons.phone_rounded, size: 18),
                  label: Text(
                    AppStrings.tr(
                      context,
                      ar: 'اتصل بشرطة النجدة (122)',
                      en: 'Call Emergency Police (122)',
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: _closeEmergency,
                child: Text(
                  AppStrings.tr(
                    context,
                    ar: 'إنهاء حالة الطوارئ والعودة للرحلة',
                    en: 'End emergency and return to trip',
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTrackingView(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () => setState(() => _stage = _SosStage.sent),
        ),
        title: Text(AppStrings.tr(context, ar: 'الدعم معاك', en: 'Support is with you')),
      ),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: const Color(0xFF991B1B),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  AppStrings.tr(context, ar: 'بلاغ مفتوح', en: 'Open alert'),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 24),
            _timelineStep(
              context,
              title: AppStrings.tr(context, ar: 'وصل البلاغ', en: 'Alert received'),
              subtitle: AppStrings.tr(
                context,
                ar: 'الموقع وبيانات الرحلة وصلت للفريق',
                en: 'Location and trip info received',
              ),
              done: true,
            ),
            _timelineStep(
              context,
              title: AppStrings.tr(
                context,
                ar: 'موظف الدعم بيتواصل معاك',
                en: 'Support agent is contacting you',
              ),
              subtitle: AppStrings.tr(
                context,
                ar: 'هيتصل بيك دلوقتي',
                en: 'Calling you now',
              ),
              active: true,
            ),
            _timelineStep(
              context,
              title: AppStrings.tr(
                context,
                ar: 'التأكد من سلامتك',
                en: 'Confirming your safety',
              ),
              subtitle: '',
            ),
            const Spacer(),
            ElevatedButton(
              onPressed: _callPolice,
              child: Text(
                AppStrings.tr(context, ar: 'اتصال بالدعم', en: 'Call support'),
              ),
            ),
            const SizedBox(height: 10),
            OutlinedButton(
              onPressed: _closeEmergency,
              style: OutlinedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 14),
                side: BorderSide(color: theme.dividerColor.withValues(alpha: 0.3)),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: Text(
                AppStrings.tr(
                  context,
                  ar: 'أنا بخير، إنهاء البلاغ',
                  en: "I'm safe, close alert",
                ),
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildClosedView(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              const Spacer(),
              Container(
                width: 72,
                height: 72,
                decoration: const BoxDecoration(
                  color: Color(0xFF0F172A),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.check_rounded,
                  color: Color(0xFFF59E0B),
                  size: 38,
                ),
              ),
              const SizedBox(height: 20),
              Text(
                AppStrings.tr(
                  context,
                  ar: 'الحمد لله إنك بخير',
                  en: 'Glad you are safe',
                ),
                style: theme.textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                AppStrings.tr(
                  context,
                  ar: 'قفلنا البلاغ. لو احتجت حاجة تانية أبلغنا.',
                  en: 'The alert is closed. Let us know if you need anything else.',
                ),
                textAlign: TextAlign.center,
                style: TextStyle(color: theme.hintColor, fontSize: 13),
              ),
              const SizedBox(height: 28),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: theme.colorScheme.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: theme.dividerColor.withValues(alpha: 0.14),
                  ),
                ),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          AppStrings.tr(
                            context,
                            ar: 'رقم الاستغاثة',
                            en: 'Alert ID',
                          ),
                          style: TextStyle(color: theme.hintColor, fontSize: 13),
                        ),
                        Text(
                          _reportCode,
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                      ],
                    ),
                    const Divider(height: 20),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          AppStrings.tr(
                            context,
                            ar: 'وقت الإغلاق',
                            en: 'Closed at',
                          ),
                          style: TextStyle(color: theme.hintColor, fontSize: 13),
                        ),
                        Text(
                          _closedTime,
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const Spacer(),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => context.pop(),
                  child: Text(
                    AppStrings.tr(
                      context,
                      ar: 'رجوع للرحلة',
                      en: 'Return to trip',
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => context.push('/support/help'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  child: Text(
                    AppStrings.tr(
                      context,
                      ar: 'ابعت تفاصيل للدعم',
                      en: 'Send details to support',
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _statusRow(
    BuildContext context,
    IconData icon,
    String title,
    String subtitle,
  ) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: theme.dividerColor.withValues(alpha: 0.14)),
      ),
      child: Row(
        children: [
          Icon(icon, color: const Color(0xFF0F172A), size: 22),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                  ),
                ),
                Text(
                  subtitle,
                  style: TextStyle(color: theme.hintColor, fontSize: 11),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _timelineStep(
    BuildContext context, {
    required String title,
    required String subtitle,
    bool done = false,
    bool active = false,
  }) {
    final color = done
        ? const Color(0xFF10B981)
        : active
            ? const Color(0xFFF59E0B)
            : Colors.grey.shade400;
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 24,
            height: 24,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: done || active ? color : Colors.transparent,
              border: Border.all(color: color, width: 2),
            ),
            child: done
                ? const Icon(Icons.check, color: Colors.white, size: 14)
                : active
                    ? const Icon(Icons.circle, color: Colors.white, size: 8)
                    : null,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 14,
                  ),
                ),
                if (subtitle.isNotEmpty)
                  Text(
                    subtitle,
                    style: TextStyle(
                      color: Theme.of(context).hintColor,
                      fontSize: 12,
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
