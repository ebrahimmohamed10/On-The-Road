import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../constants/app_constants.dart';
import '../../features/auth/services/auth_service.dart';
// Screens
import '../../features/auth/screens/splash_screen.dart';
import '../../features/auth/screens/hero_welcome_screen.dart';
import '../../features/auth/screens/login_screen.dart';
import '../../features/auth/screens/register_screen.dart';
import '../../features/auth/screens/otp_screen.dart';
import '../../features/verification/screens/personal_details_screen.dart';
import '../../features/verification/screens/verification_intro_screen.dart';
import '../../features/verification/screens/driver_approved_screen.dart';
import '../../features/verification/screens/identity_verification_screen.dart';
import '../../features/verification/screens/driver_documents_screen.dart';
import '../../features/verification/screens/verification_submitted_screen.dart';
import '../../features/trips/screens/passenger_home_screen.dart';
import '../../features/support/screens/emergency_sos_screen.dart';
import '../../features/support/screens/help_support_screen.dart';
import '../../features/trips/screens/active_driver_trip_screen.dart';
import '../../features/trips/screens/driver_earnings_screen.dart';
import '../../features/trips/screens/driver_home_screen.dart';
import '../../features/trips/screens/create_trip_screen.dart';
import '../../features/trips/screens/trip_published_screen.dart';
import '../../features/trips/screens/manage_trip_screen.dart';
import '../../features/trips/screens/booking_request_details_screen.dart';
import '../../features/trips/screens/search_trips_screen.dart';
import '../../features/trips/screens/ride_results_screen.dart';
import '../../features/trips/screens/trip_details_screen.dart';
import '../../features/trips/screens/booked_trip_details_screen.dart';
import '../../features/trips/screens/rate_trip_screen.dart';
import '../../features/bookings/screens/seat_booking_screen.dart';
import '../../features/bookings/screens/payment_screen.dart';
import '../../features/bookings/screens/add_card_screen.dart';
import '../../features/bookings/screens/booking_cancelled_screen.dart';
import '../../features/bookings/screens/booking_confirmation_screen.dart';
import '../../features/bookings/screens/my_bookings_screen.dart';
import '../../features/profile/screens/profile_screen.dart';
import '../../features/chat/screens/chat_screen.dart';
import '../../features/chat/screens/chat_inbox_screen.dart';
import '../../features/notifications/screens/notifications_screen.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final authStream = AppConstants.isSupabaseConfigured
      ? Supabase.instance.client.auth.onAuthStateChange
      : const Stream<dynamic>.empty();
  final authRefresh = GoRouterRefreshStream(authStream);
  final authService = ref.read(authServiceProvider);

  final router = GoRouter(
    initialLocation: '/splash',
    refreshListenable: authRefresh,
    redirect: (context, state) async {
      bool isAuth = false;
      if (AppConstants.isSupabaseConfigured) {
        try {
          final session = Supabase.instance.client.auth.currentSession;
          isAuth = session != null;
        } catch (_) {
          isAuth = false;
        }
      }

      final isSplash = state.matchedLocation == '/splash';
      final isWelcome = state.matchedLocation == '/welcome';
      final isGoingToAuth = state.matchedLocation.startsWith('/auth');
      final isGoingToVerification = state.matchedLocation.startsWith(
        '/verification',
      );
      final isOtp = state.matchedLocation == '/auth/otp';

      if (isSplash) return null;
      if (!isAuth && (isWelcome || isGoingToAuth || isGoingToVerification)) {
        return null;
      }
      if (!isAuth) return '/auth/login';
      // Auth emits a session update as soon as OTP completes. Let OtpScreen
      // finish routing after it has loaded the account's persisted role.
      if (isOtp) return null;
      if (isGoingToAuth || isWelcome) {
        final destination = await authService.landingDestination();
        return destination.location;
      }
      if (state.matchedLocation.startsWith('/driver/')) {
        final destination = await authService.landingDestination();
        return destination.location.startsWith('/driver')
            ? null
            : destination.location;
      }
      return null;
    },
    routes: [
      // Splash & Welcome
      GoRoute(
        path: '/splash',
        pageBuilder: (context, state) => CustomTransitionPage<void>(
          key: state.pageKey,
          transitionDuration: const Duration(milliseconds: 280),
          child: const SplashScreen(),
          transitionsBuilder: (context, animation, secondaryAnimation, child) =>
              FadeTransition(opacity: animation, child: child),
        ),
      ),
      GoRoute(path: '/welcome', builder: (_, _) => const HeroWelcomeScreen()),

      // Auth Flow
      GoRoute(path: '/auth/login', builder: (_, _) => LoginScreen()),
      GoRoute(
        path: '/auth/register',
        builder: (_, _) => const RegisterScreen(),
      ),
      GoRoute(
        path: '/auth/otp',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>? ?? const {};
          return OtpScreen(
            phone: data['phone'] as String? ?? '',
            registration: data['registration'] as bool? ?? false,
            name: data['name'] as String?,
            role: data['role'] as String?,
            signupAttemptId: data['signupAttemptId'] as String?,
          );
        },
      ),

      // Verification Flow
      GoRoute(
        path: '/verification/intro',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>? ?? const {};
          return VerificationIntroScreen(
            role: data['role'] as String? ?? 'passenger',
          );
        },
      ),
      GoRoute(
        path: '/verification/personal-details',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>? ?? const {};
          return PersonalDetailsScreen(
            role: data['role'] as String? ?? 'passenger',
            editProfile: data['editProfile'] as bool? ?? false,
            driverOnboarding: data['driverOnboarding'] as bool? ?? false,
          );
        },
      ),
      GoRoute(
        path: '/verification/identity',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>? ?? const {};
          return IdentityVerificationScreen(
            role: data['role'] as String? ?? 'passenger',
            nationalId: data['nationalId'] as String? ?? '',
            dateOfBirth: data['dateOfBirth'] as String? ?? '',
            gender: data['gender'] as String? ?? 'male',
            city: data['city'] as String? ?? '',
            idFrontPath: data['idFrontPath'] as String?,
            documentPaths:
                (data['documentPaths'] as Map?)?.map(
                  (key, value) => MapEntry(key.toString(), value.toString()),
                ) ??
                const {},
          );
        },
      ),
      GoRoute(
        path: '/verification/driver-docs',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>? ?? const {};
          return DriverDocumentsScreen(
            role: data['role'] as String? ?? 'passenger',
            nationalId: data['nationalId'] as String? ?? '',
            dateOfBirth: data['dateOfBirth'] as String? ?? '',
            gender: data['gender'] as String? ?? 'male',
            city: data['city'] as String? ?? '',
            faceFrontPath: data['faceFrontPath'] as String?,
            faceRightPath: data['faceRightPath'] as String?,
            faceLeftPath: data['faceLeftPath'] as String?,
            poseChallengeCompletedAt: DateTime.tryParse(
              data['poseChallengeCompletedAt'] as String? ?? '',
            ),
            idFrontPath: data['idFrontPath'] as String?,
            documentPaths:
                (data['documentPaths'] as Map?)?.map(
                  (key, value) => MapEntry(key.toString(), value.toString()),
                ) ??
                const {},
          );
        },
      ),
      GoRoute(
        path: '/verification/submitted',
        builder: (_, _) => const VerificationSubmittedScreen(),
      ),

      GoRoute(
        path: '/driver/approved',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>? ?? const {};
          return DriverApprovedScreen(
            vehicleTitle: data['vehicleTitle'] as String?,
            vehicleSubtitle: data['vehicleSubtitle'] as String?,
          );
        },
      ),
      GoRoute(
        path: '/driver/home',
        builder: (_, _) => const DriverHomeScreen(),
      ),
      GoRoute(
        path: '/driver/earnings',
        builder: (_, _) => const DriverEarningsScreen(),
      ),
      GoRoute(
        path: '/driver/active-trip',
        builder: (_, state) => ActiveDriverTripScreen(
          tripId: state.uri.queryParameters['tripId'],
        ),
      ),
      GoRoute(
        path: '/support/sos',
        builder: (_, state) => EmergencySosScreen(
          tripId: state.uri.queryParameters['tripId'],
        ),
      ),
      GoRoute(
        path: '/support/help',
        builder: (_, _) => const HelpSupportScreen(),
      ),
      GoRoute(
        path: '/driver/create-trip',
        builder: (_, _) => const CreateTripScreen(),
      ),
      GoRoute(
        path: '/driver/trip-published',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>? ?? const {};
          return TripPublishedScreen(
            originCity: data['originCity'] as String? ?? '',
            destinationCity: data['destinationCity'] as String? ?? '',
            departureLabel: data['departureLabel'] as String? ?? '',
            totalSeats: data['totalSeats'] as int? ?? 3,
            pricePerSeat: data['pricePerSeat'] as String? ?? '',
          );
        },
      ),
      GoRoute(
        path: '/driver/manage-trip/:id',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>?;
          return ManageTripScreen(
            tripId: state.pathParameters['id']!,
            initialTripData: data,
          );
        },
      ),
      GoRoute(
        path: '/driver/request-details',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>? ?? const {};
          return BookingRequestDetailsScreen(requestData: data);
        },
      ),

      // Passenger Flow
      GoRoute(
        path: '/passenger/home',
        builder: (_, _) => const PassengerHomeScreen(),
      ),
      GoRoute(
        path: '/passenger/search',
        builder: (_, _) => const SearchTripsScreen(),
      ),
      GoRoute(
        path: '/passenger/results',
        builder: (_, state) {
          final params = state.extra as Map<String, dynamic>?;
          return RideResultsScreen(searchParams: params);
        },
      ),
      GoRoute(
        path: '/passenger/trip-details',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>?;
          return BookedTripDetailsScreen(tripData: data);
        },
      ),
      GoRoute(
        path: '/passenger/booked-trip/:id',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>?;
          return BookedTripDetailsScreen(tripData: data);
        },
      ),
      GoRoute(
        path: '/passenger/trip/:id',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>?;
          return TripDetailsScreen(
            tripId: state.pathParameters['id']!,
            tripData: data,
          );
        },
      ),
      GoRoute(
        path: '/passenger/book',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>?;
          return SeatBookingScreen(bookingData: data);
        },
      ),
      GoRoute(
        path: '/passenger/payment',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>?;
          return PaymentScreen(paymentData: data);
        },
      ),
      GoRoute(
        path: '/passenger/add-card',
        builder: (_, _) => const AddCardScreen(),
      ),
      GoRoute(
        path: '/passenger/booking-cancelled',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>? ?? const {};
          return BookingCancelledScreen(
            routeLabel: data['routeLabel'] as String? ?? '',
            departureLabel: data['departureLabel'] as String? ?? '',
            bookingRef: data['bookingRef'] as String? ?? '',
            refundedAmount: data['refundedAmount'] as String? ?? '',
          );
        },
      ),
      GoRoute(
        path: '/passenger/booking-confirmation',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>?;
          return BookingConfirmationScreen(confirmationData: data);
        },
      ),
      GoRoute(
        path: '/passenger/booking-summary',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>?;
          return BookingConfirmationScreen(confirmationData: data);
        },
      ),
      GoRoute(
        path: '/passenger/bookings',
        builder: (_, _) => const MyBookingsScreen(),
      ),
      GoRoute(
        path: '/passenger/profile',
        builder: (_, _) => const ProfileScreen(),
      ),
      GoRoute(
        path: '/passenger/rate-trip',
        builder: (_, state) {
          final data = state.extra as Map<String, dynamic>?;
          return RateTripScreen(tripData: data);
        },
      ),

      // Chat
      GoRoute(path: '/chat/inbox', builder: (_, _) => const ChatInboxScreen()),
      GoRoute(
        path: '/chat/:bookingId',
        builder: (_, state) => ChatScreen(
          bookingId: state.pathParameters['bookingId']!,
          extra: state.extra as Map<String, dynamic>?,
        ),
      ),
      GoRoute(
        path: '/notifications',
        builder: (_, _) => const NotificationsScreen(),
      ),
    ],
  );

  ref.onDispose(() {
    router.dispose();
    authRefresh.dispose();
  });
  return router;
});

class GoRouterRefreshStream extends ChangeNotifier {
  GoRouterRefreshStream(Stream<dynamic> stream) {
    _subscription = stream.listen((_) => notifyListeners());
  }

  late final StreamSubscription<dynamic> _subscription;

  @override
  void dispose() {
    _subscription.cancel();
    super.dispose();
  }
}
