import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/constants/app_strings.dart';

enum _DriverTripStage { ready, verifyPin, enRoute, confirmEnd, completed }

class ActiveDriverTripScreen extends StatefulWidget {
  final String? tripId;

  const ActiveDriverTripScreen({super.key, this.tripId});

  @override
  State<ActiveDriverTripScreen> createState() => _ActiveDriverTripScreenState();
}

class _ActiveDriverTripScreenState extends State<ActiveDriverTripScreen> {
  _DriverTripStage _stage = _DriverTripStage.ready;
  String _pin = '';
  bool _passengerConfirmed = false;

  void _appendDigit(String d) {
    if (_pin.length >= 4) return;
    setState(() => _pin += d);
  }

  void _backspace() {
    if (_pin.isEmpty) return;
    setState(() => _pin = _pin.substring(0, _pin.length - 1));
  }

  @override
  Widget build(BuildContext context) {
    switch (_stage) {
      case _DriverTripStage.ready:
        return _buildReady(context);
      case _DriverTripStage.verifyPin:
        return _buildVerifyPin(context);
      case _DriverTripStage.enRoute:
        return _buildEnRoute(context);
      case _DriverTripStage.confirmEnd:
        return _buildConfirmEnd(context);
      case _DriverTripStage.completed:
        return _buildCompleted(context);
    }
  }

  Widget _buildReady(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () => context.pop(),
        ),
        title: Text(AppStrings.tr(context, ar: 'بدء الرحلة', en: 'Start Trip')),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: theme.dividerColor.withValues(alpha: 0.14),
                ),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          AppStrings.tr(
                            context,
                            ar: 'المنصورة ← القاهرة',
                            en: 'Mansoura → Cairo',
                          ),
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 15,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          AppStrings.tr(
                            context,
                            ar: '2 ركاب من 3 مقاعد',
                            en: '2 passengers of 3 seats',
                          ),
                          style: TextStyle(color: theme.hintColor, fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0F172A),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      AppStrings.tr(
                        context,
                        ar: 'جاهزة للبدء',
                        en: 'Ready to start',
                      ),
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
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
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    AppStrings.tr(context, ar: 'الركاب', en: 'Passengers'),
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 14,
                    ),
                  ),
                  const SizedBox(height: 12),
                  _passengerRow(
                    context,
                    name: AppStrings.tr(
                      context,
                      ar: 'سارة محمود',
                      en: 'Sara Mahmoud',
                    ),
                    route: AppStrings.tr(
                      context,
                      ar: 'المنصورة ← القاهرة',
                      en: 'Mansoura → Cairo',
                    ),
                    confirmed: _passengerConfirmed,
                    onTap: () => setState(() {
                      _pin = '';
                      _stage = _DriverTripStage.verifyPin;
                    }),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.verified_user_outlined,
                    color: Colors.white70,
                    size: 18,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      AppStrings.tr(
                        context,
                        ar: 'يُرجى التحقق من رمز الركوب لكل راكب قبل الانطلاق.',
                        en: 'Please verify each passenger boarding PIN before departure.',
                      ),
                      style: const TextStyle(color: Colors.white, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ),
            const Spacer(),
            ElevatedButton(
              onPressed: () => setState(() => _stage = _DriverTripStage.enRoute),
              child: Text(
                AppStrings.tr(context, ar: 'ابدأ الرحلة', en: 'Start trip'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildVerifyPin(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () => setState(() => _stage = _DriverTripStage.ready),
        ),
        title: Text(
          AppStrings.tr(
            context,
            ar: 'تأكيد ركوب الراكب',
            en: 'Verify Passenger Boarding',
          ),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            const CircleAvatar(
              radius: 34,
              backgroundColor: Color(0xFF0F172A),
              child: Icon(Icons.person_rounded, color: Colors.white, size: 36),
            ),
            const SizedBox(height: 12),
            Text(
              AppStrings.tr(context, ar: 'سارة محمود', en: 'Sara Mahmoud'),
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              AppStrings.tr(
                context,
                ar: 'أدخل رمز الركوب',
                en: 'Enter boarding PIN',
              ),
              style: TextStyle(color: theme.hintColor, fontSize: 13),
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(4, (i) {
                final filled = i < _pin.length;
                final active = i == _pin.length;
                return Container(
                  width: 54,
                  height: 58,
                  margin: const EdgeInsets.symmetric(horizontal: 6),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: theme.colorScheme.surface,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: active
                          ? const Color(0xFFF59E0B)
                          : theme.dividerColor.withValues(alpha: 0.25),
                      width: active ? 2 : 1,
                    ),
                  ),
                  child: Text(
                    filled ? _pin[i] : '',
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                );
              }),
            ),
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                AppStrings.tr(
                  context,
                  ar: 'يظهر رمز الركوب للراكب في شاشة الحجز.',
                  en: 'The boarding PIN is shown on the passenger booking screen.',
                ),
                style: const TextStyle(color: Colors.white, fontSize: 12),
              ),
            ),
            const Spacer(),
            GridView.count(
              crossAxisCount: 3,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              childAspectRatio: 2.1,
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              children: [
                ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(
                  (d) => _keyButton(context, d, () => _appendDigit(d)),
                ),
                const SizedBox.shrink(),
                _keyButton(context, '0', () => _appendDigit('0')),
                _keyButton(
                  context,
                  '⌫',
                  _backspace,
                  isAction: true,
                ),
              ],
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _pin.length == 4
                    ? () => setState(() {
                          _passengerConfirmed = true;
                          _stage = _DriverTripStage.ready;
                        })
                    : null,
                child: Text(
                  AppStrings.tr(
                    context,
                    ar: 'تأكيد الركوب',
                    en: 'Confirm boarding',
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEnRoute(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: Column(
        children: [
          Container(
            height: MediaQuery.of(context).size.height * 0.36,
            width: double.infinity,
            color: const Color(0xFF1E293B),
            child: SafeArea(
              child: Stack(
                children: [
                  Positioned(
                    top: 8,
                    left: 8,
                    right: 8,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        IconButton(
                          style: IconButton.styleFrom(
                            backgroundColor: Colors.white.withValues(alpha: 0.9),
                          ),
                          icon: Icon(
                            AppStrings.backIcon(context),
                            color: const Color(0xFF0F172A),
                            size: 20,
                          ),
                          onPressed: () =>
                              setState(() => _stage = _DriverTripStage.ready),
                        ),
                        IconButton(
                          style: IconButton.styleFrom(
                            backgroundColor: const Color(0xFFDC2626),
                          ),
                          icon: const Icon(
                            Icons.sos_rounded,
                            color: Colors.white,
                            size: 20,
                          ),
                          onPressed: () => context.push('/support/sos'),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          Expanded(
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(24),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0F172A),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(
                          Icons.location_on_outlined,
                          color: Colors.white,
                          size: 18,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          AppStrings.tr(
                            context,
                            ar: 'تم الوصول: محطة الوصول',
                            en: 'Reached: Next stop',
                          ),
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Spacer(),
                  ElevatedButton(
                    onPressed: () =>
                        setState(() => _stage = _DriverTripStage.confirmEnd),
                    child: Text(
                      AppStrings.tr(
                        context,
                        ar: 'المتابعة إلى إنهاء الرحلة',
                        en: 'Proceed to end trip',
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton(
                    onPressed: () =>
                        setState(() => _stage = _DriverTripStage.ready),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    child: Text(
                      AppStrings.tr(
                        context,
                        ar: 'لم يحضر الراكب',
                        en: 'Passenger did not show up',
                      ),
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

  Widget _buildConfirmEnd(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              const Spacer(),
              const CircleAvatar(
                radius: 34,
                backgroundColor: Color(0xFF0F172A),
                child: Icon(
                  Icons.location_on_outlined,
                  color: Colors.white,
                  size: 32,
                ),
              ),
              const SizedBox(height: 16),
              Text(
                AppStrings.tr(context, ar: 'إنهاء الرحلة؟', en: 'End trip?'),
                style: theme.textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                AppStrings.tr(
                  context,
                  ar: 'سيتم إبلاغ الركاب وفتح التقييم.',
                  en: 'Passengers will be notified and rating will open.',
                ),
                textAlign: TextAlign.center,
                style: TextStyle(color: theme.hintColor, fontSize: 13),
              ),
              const SizedBox(height: 24),
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: const Color(0xFF0F172A),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      AppStrings.tr(
                        context,
                        ar: 'أرباح الرحلة',
                        en: 'Trip earnings',
                      ),
                      style: const TextStyle(color: Colors.white70),
                    ),
                    Text(
                      '300 ${AppStrings.tr(context, ar: 'ج.م', en: 'EGP')}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () =>
                      setState(() => _stage = _DriverTripStage.completed),
                  child: Text(
                    AppStrings.tr(context, ar: 'إنهاء الرحلة', en: 'End trip'),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () =>
                      setState(() => _stage = _DriverTripStage.enRoute),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  child: Text(
                    AppStrings.tr(
                      context,
                      ar: 'الرحلة جارية',
                      en: 'Keep trip active',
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

  Widget _buildCompleted(BuildContext context) {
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
              const SizedBox(height: 16),
              Text(
                AppStrings.tr(
                  context,
                  ar: 'انتهت الرحلة',
                  en: 'Trip completed',
                ),
                style: theme.textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 20),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: const Color(0xFF0F172A),
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      AppStrings.tr(
                        context,
                        ar: 'أرباح الرحلة',
                        en: 'Trip earnings',
                      ),
                      style: const TextStyle(color: Colors.white70, fontSize: 12),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '300 ${AppStrings.tr(context, ar: 'ج.م', en: 'EGP')}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 28,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => context.go('/driver/home'),
                  child: Text(
                    AppStrings.tr(
                      context,
                      ar: 'قيّم الركاب',
                      en: 'Rate passengers',
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => context.push('/driver/earnings'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  child: Text(
                    AppStrings.tr(
                      context,
                      ar: 'عرض الأرباح',
                      en: 'View earnings',
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 6),
              TextButton(
                onPressed: () => context.go('/driver/home'),
                child: Text(
                  AppStrings.tr(
                    context,
                    ar: 'الرجوع للرئيسية',
                    en: 'Back to home',
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _passengerRow(
    BuildContext context, {
    required String name,
    required String route,
    required bool confirmed,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Row(
        children: [
          const CircleAvatar(
            radius: 20,
            backgroundColor: Color(0xFF0F172A),
            child: Icon(Icons.person_rounded, color: Colors.white, size: 22),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  name,
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                  ),
                ),
                Text(
                  route,
                  style: TextStyle(
                    color: Theme.of(context).hintColor,
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
              color: const Color(0xFF0F172A),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              confirmed
                  ? AppStrings.tr(
                      context,
                      ar: 'تم تأكيد الركوب',
                      en: 'Boarded',
                    )
                  : AppStrings.tr(
                      context,
                      ar: 'قيد الانتظار',
                      en: 'Waiting',
                    ),
              style: const TextStyle(
                color: Colors.white,
                fontSize: 11,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _keyButton(
    BuildContext context,
    String label,
    VoidCallback onTap, {
    bool isAction = false,
  }) {
    return OutlinedButton(
      onPressed: onTap,
      style: OutlinedButton.styleFrom(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        side: BorderSide(
          color: Theme.of(context).dividerColor.withValues(alpha: 0.2),
        ),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: isAction ? 18 : 19,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
