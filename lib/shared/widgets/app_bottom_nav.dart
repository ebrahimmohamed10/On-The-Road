import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../core/constants/app_strings.dart';

class AppBottomNav extends StatefulWidget {
  final int currentIndex;

  const AppBottomNav({super.key, required this.currentIndex});

  @override
  State<AppBottomNav> createState() => _AppBottomNavState();
}

class _AppBottomNavState extends State<AppBottomNav> {
  static bool? _cachedIsDriver;

  @override
  void initState() {
    super.initState();
    _checkDriverRole();
  }

  Future<void> _checkDriverRole() async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) {
      _cachedIsDriver = false;
      return;
    }
    try {
      final res = await Supabase.instance.client
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();
      final isDriver = res?['role'] == 'driver';
      if (mounted && _cachedIsDriver != isDriver) {
        setState(() => _cachedIsDriver = isDriver);
      } else {
        _cachedIsDriver = isDriver;
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final location = GoRouterState.of(context).matchedLocation;

    return SafeArea(
      top: false,
      child: Container(
        margin: const EdgeInsets.fromLTRB(14, 0, 14, 10),
        decoration: BoxDecoration(
          color: isDark ? const Color(0xFF131C2E) : Colors.white,
          borderRadius: BorderRadius.circular(32),
          border: Border.all(color: theme.dividerColor.withValues(alpha: 0.12)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.06),
              blurRadius: 16,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 62),
          child: Row(
            children: [
              _buildNavItem(
                context,
                isSelected:
                    location.startsWith('/passenger/home') ||
                    (widget.currentIndex == 0 &&
                        !location.startsWith('/passenger/profile')),
                icon: Icons.home_outlined,
                activeIcon: Icons.home_rounded,
                label: AppStrings.navHome(context),
                route: '/passenger/home',
              ),
              _buildNavItem(
                context,
                isSelected:
                    location.startsWith('/passenger/bookings') ||
                    location.startsWith('/passenger/trip-details') ||
                    location.startsWith('/passenger/booked-trip') ||
                    location.startsWith('/passenger/payment') ||
                    location.startsWith('/passenger/booking-confirmation') ||
                    widget.currentIndex == 1,
                icon: Icons.map_outlined,
                activeIcon: Icons.map_rounded,
                label: AppStrings.navRides(context),
                route: '/passenger/bookings',
              ),
              _buildNavItem(
                context,
                isSelected:
                    location.startsWith('/chat') || widget.currentIndex == 2,
                icon: Icons.forum_outlined,
                activeIcon: Icons.forum_rounded,
                useTwoBubblesIcon: true,
                label: AppStrings.navMessages(context),
                route: '/chat/inbox',
              ),
              _buildNavItem(
                context,
                isSelected: location.startsWith('/passenger/profile'),
                icon: Icons.person_outline_rounded,
                activeIcon: Icons.person_rounded,
                label: AppStrings.navAccount(context),
                route: '/passenger/profile',
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNavItem(
    BuildContext context, {
    required bool isSelected,
    required IconData icon,
    required IconData activeIcon,
    bool useTwoBubblesIcon = false,
    String? assetPath,
    required String label,
    required String route,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final activeColor = isDark ? Colors.white : const Color(0xFF0F172A);
    final inactiveColor = const Color(0xFF5D678C);
    final iconColor = isSelected ? activeColor : inactiveColor;

    return Expanded(
      child: InkWell(
        onTap: () {
          if (!isSelected) {
            context.go(route);
          }
        },
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              useTwoBubblesIcon
                  ? SizedBox(
                      width: 22,
                      height: 22,
                      child: CustomPaint(
                        painter: _TwoBubblesPainter(
                          color: iconColor,
                          filled: isSelected,
                        ),
                      ),
                    )
                  : assetPath != null
                      ? Image.asset(
                          assetPath,
                          width: 22,
                          height: 22,
                          color: iconColor,
                          colorBlendMode: BlendMode.srcIn,
                        )
                      : Icon(
                          isSelected ? activeIcon : icon,
                          size: 22,
                          color: iconColor,
                        ),
              const SizedBox(height: 3),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                  color: isSelected ? activeColor : inactiveColor,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TwoBubblesPainter extends CustomPainter {
  final Color color;
  final bool filled;

  const _TwoBubblesPainter({
    required this.color,
    required this.filled,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final paint = Paint()
      ..color = color
      ..style = filled ? PaintingStyle.fill : PaintingStyle.stroke
      ..strokeWidth = 1.7
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Back (top-right) rounded speech bubble
    final backBubble = Path()
      ..addRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(w * 0.34, h * 0.08, w * 0.58, h * 0.48),
          Radius.circular(w * 0.24),
        ),
      );
    final backTail = Path()
      ..moveTo(w * 0.72, h * 0.52)
      ..lineTo(w * 0.84, h * 0.68)
      ..lineTo(w * 0.82, h * 0.48)
      ..close();

    // Front (bottom-left) rounded speech bubble
    final frontBubble = Path()
      ..addRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(w * 0.06, h * 0.28, w * 0.60, h * 0.50),
          Radius.circular(w * 0.25),
        ),
      );
    final frontTail = Path()
      ..moveTo(w * 0.22, h * 0.74)
      ..lineTo(w * 0.14, h * 0.92)
      ..lineTo(w * 0.38, h * 0.76)
      ..close();

    canvas.drawPath(backBubble, paint);
    canvas.drawPath(backTail, paint);

    if (filled) {
      // Clear a subtle gap so both bubbles stay distinct
      final gapPaint = Paint()
        ..color = Colors.transparent
        ..blendMode = BlendMode.clear;
      canvas.saveLayer(Rect.fromLTWH(0, 0, w, h), Paint());
      canvas.drawPath(backBubble, paint);
      canvas.drawPath(backTail, paint);
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(w * 0.01, h * 0.23, w * 0.70, h * 0.60),
          Radius.circular(w * 0.28),
        ),
        gapPaint,
      );
      canvas.drawPath(frontBubble, paint);
      canvas.drawPath(frontTail, paint);
      canvas.restore();
    } else {
      canvas.drawPath(frontBubble, paint);
      canvas.drawPath(frontTail, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _TwoBubblesPainter oldDelegate) {
    return oldDelegate.color != color || oldDelegate.filled != filled;
  }
}
