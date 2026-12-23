import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../core/constants/app_constants.dart';
import '../../../core/constants/app_strings.dart';
import '../services/auth_service.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen>
    with SingleTickerProviderStateMixin {
  static const _bgColor = Color(AppConstants.splashBackgroundHex);
  static const _logoAsset = 'assets/images/on_the_road_wordmark_blue.png';

  late final AnimationController _controller;
  late final Animation<double> _baseFade;
  late final Animation<double> _wipeProgress;

  Timer? _textTimer;
  int _messageIndex = 0;
  bool _loadError = false;
  bool _didNavigate = false;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2500),
    );

    // 0.0s -> 0.5s: faint ghost fade-in of the original blue wordmark
    _baseFade = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.0, 0.20, curve: Curves.easeOut),
    );

    // 0.5s -> 1.6s: smooth left-to-right white wipe
    _wipeProgress = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.20, 0.64, curve: Curves.easeInOut),
    );

    _textTimer = Timer.periodic(const Duration(milliseconds: 1050), (_) {
      if (!mounted) return;
      setState(() {
        _messageIndex = (_messageIndex + 1) % 2;
      });
    });

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final reduceMotion = MediaQuery.disableAnimationsOf(context);
      if (reduceMotion) {
        _controller.value = 1.0;
      } else {
        _controller.forward();
      }
      _runStartupSequence(reduceMotion: reduceMotion);
    });
  }

  @override
  void dispose() {
    _textTimer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  Future<void> _runStartupSequence({bool reduceMotion = false}) async {
    setState(() => _loadError = false);

    final minDurationFuture = reduceMotion
        ? Future<void>.delayed(const Duration(milliseconds: 800))
        : Future<void>.delayed(const Duration(milliseconds: 2500));

    try {
      final sessionFuture = _resolveDestination();
      final results = await Future.wait<Object?>([
        minDurationFuture,
        sessionFuture,
      ]);
      if (!mounted || _didNavigate) return;
      _didNavigate = true;

      final target = results[1] as ({String location, Object? extra});
      context.go(target.location, extra: target.extra);
    } catch (_) {
      if (mounted) {
        setState(() => _loadError = true);
      }
    }
  }

  Future<({String location, Object? extra})> _resolveDestination() async {
    final session = Supabase.instance.client.auth.currentSession;
    if (session != null) {
      final destination = await ref
          .read(authServiceProvider)
          .landingDestination();
      return (location: destination.location, extra: destination.extra);
    }
    return (location: '/welcome', extra: null);
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    final logoWidth = (screenWidth * 0.70).clamp(180.0, 300.0);

    final messages = [
      AppStrings.tr(context, ar: 'جاري التحضير…', en: 'Getting ready…'),
      AppStrings.tr(
        context,
        ar: 'بنجهّزلك رحلاتك…',
        en: 'Preparing your rides…',
      ),
    ];

    if (_loadError) {
      return Scaffold(
        backgroundColor: _bgColor,
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  AppStrings.tr(
                    context,
                    ar: 'تعذر تحميل بيانات الحساب. تحقق من الاتصال وحاول مرة أخرى.',
                    en: 'Could not load account data. Check your connection and try again.',
                  ),
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => _runStartupSequence(reduceMotion: true),
                  child: Text(
                    AppStrings.tr(
                      context,
                      ar: 'إعادة المحاولة',
                      en: 'Retry',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      backgroundColor: _bgColor,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Force LTR for the wipe direction even when the app is RTL
            Directionality(
              textDirection: TextDirection.ltr,
              child: AnimatedBuilder(
                animation: _controller,
                builder: (context, _) {
                  return SizedBox(
                    width: logoWidth,
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        // Layer 1: Original blue gradient wordmark (subtle ghost)
                        Opacity(
                          opacity: _baseFade.value,
                          child: Image.asset(
                            _logoAsset,
                            width: logoWidth,
                            fit: BoxFit.contain,
                          ),
                        ),
                        // Layer 2: White masked wordmark revealed left -> right
                        ClipRect(
                          child: Align(
                            alignment: Alignment.centerLeft,
                            widthFactor: _wipeProgress.value,
                            child: ColorFiltered(
                              colorFilter: const ColorFilter.mode(
                                Colors.white,
                                BlendMode.srcIn,
                              ),
                              child: Image.asset(
                                _logoAsset,
                                width: logoWidth,
                                fit: BoxFit.contain,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
            const SizedBox(height: 28),
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 320),
              child: Text(
                messages[_messageIndex],
                key: ValueKey<int>(_messageIndex),
                style: TextStyle(
                  color: Colors.white.withValues(alpha: 0.65),
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
