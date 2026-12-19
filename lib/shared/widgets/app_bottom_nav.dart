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
    final isDriver = _cachedIsDriver ?? false;
    final location = GoRouterState.of(context).matchedLocation;

    return SafeArea(
      top: false,
      child: Container(
        margin: const EdgeInsets.fromLTRB(14, 0, 14, 10),
        decoration: BoxDecoration(
          color: isDark ? const Color(0xFF131C2E) : Colors.white,
          borderRadius: BorderRadius.circular(32),
          border: Border.all(
            color: theme.dividerColor.withValues(alpha: 0.12),
          ),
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
                icon: Icons.adjust_rounded,
                activeIcon: Icons.adjust_rounded,
                label: AppStrings.navRides(context),
                route: '/passenger/bookings',
              ),
              _buildNavItem(
                context,
                isSelected:
                    location.startsWith('/chat') || widget.currentIndex == 2,
                icon: Icons.chat_bubble_outline_rounded,
                activeIcon: Icons.chat_bubble_rounded,
                assetPath: 'assets/images/nav_messages.png',
                label: AppStrings.navMessages(context),
                route: '/chat/inbox',
              ),
              if (isDriver)
                _buildNavItem(
                  context,
                  isSelected: location.startsWith('/driver'),
                  icon: Icons.dashboard_customize_outlined,
                  activeIcon: Icons.dashboard_customize_rounded,
                  label: AppStrings.tr(context, ar: 'السائق', en: 'Driver'),
                  route: '/driver/home',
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
    String? assetPath,
    required String label,
    required String route,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final activeColor = isDark ? Colors.white : const Color(0xFF0F172A);
    final inactiveColor = const Color(0xFF5D678C);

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
              assetPath != null
                  ? Image.asset(
                      assetPath,
                      width: 22,
                      height: 22,
                      color: isSelected ? activeColor : inactiveColor,
                      colorBlendMode: BlendMode.srcIn,
                    )
                  : Icon(
                      isSelected ? activeIcon : icon,
                      size: 22,
                      color: isSelected ? activeColor : inactiveColor,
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
