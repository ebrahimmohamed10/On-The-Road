import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

final tripServiceProvider = Provider<TripService>((ref) {
  return TripService(Supabase.instance.client);
});

final availableTripsProvider =
    FutureProvider.family<List<Map<String, dynamic>>, Map<String, dynamic>>((
      ref,
      filters,
    ) async {
      final service = ref.watch(tripServiceProvider);
      return service.searchTrips(
        originCityId: filters['fromCityId'] as String,
        destinationCityId: filters['toCityId'] as String,
        date: filters['date'] as DateTime,
        seats: filters['seats'] as int,
      );
    });

typedef TripRow = Map<String, dynamic>;

final myBookingsProvider =
    FutureProvider.family<List<TripRow>, bool>((
      ref,
      past,
    ) async {
      final client = Supabase.instance.client;
      final userId = client.auth.currentUser?.id;
      if (userId != null) {
        final channel = client
            .channel('my_bookings_${userId}_$past')
            .onPostgresChanges(
              event: PostgresChangeEvent.all,
              schema: 'public',
              table: 'bookings',
              filter: PostgresChangeFilter(
                type: PostgresChangeFilterType.eq,
                column: 'passenger_id',
                value: userId,
              ),
              callback: (_) => ref.invalidateSelf(),
            )
            .subscribe();
        ref.onDispose(() => client.removeChannel(channel));
      }

      final service = ref.watch(tripServiceProvider);
      return service.getMyBookings(past: past);
    });

final driverTripsProvider =
    FutureProvider.autoDispose<List<TripRow>>((ref) async {
  final client = Supabase.instance.client;
  final userId = client.auth.currentUser?.id;
  if (userId != null) {
    final channel = client
        .channel('driver_trips_$userId')
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'trips',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'driver_id',
            value: userId,
          ),
          callback: (_) => ref.invalidateSelf(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'bookings',
          callback: (_) => ref.invalidateSelf(),
        )
        .subscribe();
    ref.onDispose(() => client.removeChannel(channel));
  }

  return ref.watch(tripServiceProvider).getDriverTrips();
});

final driverPendingBookingsProvider =
    FutureProvider.autoDispose<List<TripRow>>((ref) async {
  final client = Supabase.instance.client;
  final userId = client.auth.currentUser?.id;
  if (userId != null) {
    final channel = client
        .channel('driver_pending_$userId')
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'bookings',
          callback: (_) => ref.invalidateSelf(),
        )
        .subscribe();
    ref.onDispose(() => client.removeChannel(channel));
  }

  return ref.watch(tripServiceProvider).getDriverPendingBookings();
});
class TripService {
  final SupabaseClient _client;
  TripService(this._client);

  static final RegExp _uuidPattern = RegExp(
    r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
  );

  User? get currentUser => _client.auth.currentUser;

  static const List<Map<String, dynamic>> _defaultCities = [
    {'id': 'cairo', 'code': 'CAI', 'name_ar': 'القاهرة', 'name_en': 'Cairo'},
    {'id': 'alexandria', 'code': 'ALY', 'name_ar': 'الإسكندرية', 'name_en': 'Alexandria'},
    {'id': 'giza', 'code': 'GZ', 'name_ar': 'الجيزة', 'name_en': 'Giza'},
    {'id': 'tanta', 'code': 'TAN', 'name_ar': 'طنطا', 'name_en': 'Tanta'},
    {'id': 'mansoura', 'code': 'MNS', 'name_ar': 'المنصورة', 'name_en': 'Mansoura'},
    {'id': 'ismailia', 'code': 'ISM', 'name_ar': 'الإسماعيلية', 'name_en': 'Ismailia'},
    {'id': 'suez', 'code': 'SUZ', 'name_ar': 'السويس', 'name_en': 'Suez'},
    {'id': 'portsaid', 'code': 'PSD', 'name_ar': 'بورسعيد', 'name_en': 'Port Said'},
    {'id': 'damanhour', 'code': 'DMH', 'name_ar': 'دمنهور', 'name_en': 'Damanhour'},
    {'id': 'banha', 'code': 'BNH', 'name_ar': 'بنها', 'name_en': 'Banha'},
    {'id': 'zagazig', 'code': 'ZGZ', 'name_ar': 'الزقازيق', 'name_en': 'Zagazig'},
    {'id': 'asyut', 'code': 'AT', 'name_ar': 'أسيوط', 'name_en': 'Asyut'},
    {'id': 'sohag', 'code': 'SHG', 'name_ar': 'سوهاج', 'name_en': 'Sohag'},
    {'id': 'qena', 'code': 'QNA', 'name_ar': 'قنا', 'name_en': 'Qena'},
    {'id': 'luxor', 'code': 'LXR', 'name_ar': 'الأقصر', 'name_en': 'Luxor'},
    {'id': 'aswan', 'code': 'ASW', 'name_ar': 'أسوان', 'name_en': 'Aswan'},
    {'id': 'hurghada', 'code': 'HRG', 'name_ar': 'الغردقة', 'name_en': 'Hurghada'},
    {'id': 'sharm', 'code': 'SSH', 'name_ar': 'شرم الشيخ', 'name_en': 'Sharm El Sheikh'},
  ];

  Future<List<Map<String, dynamic>>> getActiveCities() async {
    try {
      final rows = await _client
          .from('cities')
          .select('id, code, name_ar, name_en')
          .eq('is_active', true)
          .order('name_en');
      final list = List<Map<String, dynamic>>.from(rows);
      if (list.isNotEmpty) return list;
    } catch (_) {
      // In dev, test, or before DB seed, return complete Egyptian cities list
    }
    return _defaultCities;
  }

  Future<Map<String, dynamic>?> getCurrentTariff() async {
    try {
      final row = await _client
          .from('tariff_versions')
          .select('id, tiers, model_factor_new, model_factor_old, service_fee_pct, traffic_share_pct')
          .eq('is_current', true)
          .order('effective_from', ascending: false)
          .limit(1)
          .maybeSingle();
      if (row != null) return Map<String, dynamic>.from(row);
    } catch (_) {}
    return null;
  }

  Future<List<Map<String, dynamic>>> searchTrips({
    required String originCityId,
    required String destinationCityId,
    required DateTime date,
    required int seats,
  }) async {
    try {
      final startLocal = DateTime(date.year, date.month, date.day);
      final endLocal = startLocal.add(const Duration(days: 1));
      final matches = await _client.rpc(
        'search_trips',
        params: {
          'p_origin_city_id': originCityId,
          'p_destination_city_id': destinationCityId,
          'p_from': startLocal.toUtc().toIso8601String(),
          'p_to': endLocal.toUtc().toIso8601String(),
          'p_seats': seats,
        },
      );
      final summaries = List<Map<String, dynamic>>.from(matches as List);
      if (summaries.isEmpty) return const [];

      final tripIds = summaries
          .map((row) => row['trip_id'] as String)
          .toList(growable: false);
      final trips = await _client
          .from('trips')
          .select(
            '*, segments:trip_segments(*), '
            'stops:trip_stops(*, city:cities!trip_stops_city_fkey(*), '
            'stop:approved_stops!trip_stops_approved_stop_city_fkey(*)), '
            'fares:trip_fares(*)',
          )
          .eq('status', 'published')
          .inFilter('id', tripIds);
      final tripRows = List<Map<String, dynamic>>.from(trips);
      if (tripRows.isEmpty) return const [];

      final driverIds = tripRows
          .map((trip) => trip['driver_id'] as String)
          .toSet()
          .toList();
      final drivers = await _client
          .from('driver_public_profiles')
          .select(
            'id, name, avatar_url, rating, trips_count, car_model, car_color',
          )
          .inFilter('id', driverIds);
      final driversById = {
        for (final driver in drivers) driver['id'] as String: driver,
      };
      final tripsById = {
        for (final trip in tripRows) trip['id'] as String: trip,
      };

      return summaries
          .where((summary) => tripsById.containsKey(summary['trip_id']))
          .map((summary) {
            final trip = tripsById[summary['trip_id']]!;
            return {
              ...trip,
              'driver': driversById[trip['driver_id']],
              'search_seats_available': summary['seats_available'],
              'search_price_minor': summary['price_minor'],
            };
          })
          .toList(growable: false);
    } catch (e) {
      // Preserve the existing behavior for the results screen.
      return [];
    }
  }

  /// Creates a booking through the server-side atomic reservation RPC.
  Future<Map<String, dynamic>> createBooking({
    required String tripId,
    required String pickupCity,
    required String dropoffCity,
    required int seatsBooked,
  }) async {
    if (_client.auth.currentUser == null) {
      throw const BookingAuthException();
    }

    final result = await _client.rpc(
      'create_booking',
      params: {
        'p_trip_id': tripId,
        'p_pickup_city': pickupCity,
        'p_dropoff_city': dropoffCity,
        'p_seats_booked': seatsBooked,
      },
    );

    if (result is Map<String, dynamic>) return result;
    if (result is List && result.isNotEmpty && result.first is Map) {
      return Map<String, dynamic>.from(result.first as Map);
    }
    throw const FormatException('Booking RPC returned an unexpected response.');
  }

  /// Fetches passenger bookings from Supabase, split into Upcoming and Past.
  Future<List<Map<String, dynamic>>> getMyBookings({bool past = false}) async {
    final user = currentUser;
    if (user == null) return const [];

    try {
      final query = _client
          .from('bookings')
          .select(
            '*, trip:trips(*, '
            'vehicle:vehicles!trips_vehicle_id_fkey(make, model, color, plate), '
            'driver:profiles!driver_id(id, name, avatar_url, rating, trips_count, car_model, car_color))',
          )
          .eq('passenger_id', user.id);

      final List<dynamic> rows;
      if (past) {
        rows = await query
            .or('status.in.(completed,cancelled,rejected,no_show)')
            .order('created_at', ascending: false);
      } else {
        rows = await query
            .inFilter('status', ['pending', 'confirmed'])
            .order('created_at', ascending: false);
      }

      return rows.map<Map<String, dynamic>>((row) {
        final booking = Map<String, dynamic>.from(row as Map);
        final trip = booking['trip'];
        if (trip is Map) {
          final driver = trip['driver'];
          final vehicle = trip['vehicle'];
          if (driver is Map && vehicle is Map) {
            final make = vehicle['make']?.toString().trim() ?? '';
            final model = vehicle['model']?.toString().trim() ?? '';
            final fullCar = '$make $model'.trim();
            if (fullCar.isNotEmpty) {
              driver['car_model'] = fullCar;
            }
            if (vehicle['color'] != null) {
              driver['car_color'] = vehicle['color'];
            }
            driver['car_plate'] = vehicle['plate'];
          }
        }
        return booking;
      }).toList();
    } catch (e) {
      debugPrint('TripService.getMyBookings failed: $e');
      return const [];
    }
  }

  /// Cancels an existing booking owned by the caller.
/// Cancels an existing booking owned by the caller.
  Future<void> cancelBooking(String bookingId, {String? reason}) async {
    final user = currentUser;
    if (user == null) throw const BookingAuthException();

    await _client
        .from('bookings')
        .update({
          'status': 'cancelled',
          'cancelled_at': DateTime.now().toUtc().toIso8601String(),
          'cancellation_reason': (reason != null && reason.trim().isNotEmpty)
              ? reason.trim()
              : 'Cancelled by passenger',
        })
        .eq('id', bookingId)
        .eq('passenger_id', user.id);
  }

  /// Submits a rating/review for a completed booking.
  Future<void> submitRating({
    required String bookingId,
    required int score,
    String? comment,
  }) async {
    final user = currentUser;
    if (user == null) throw const BookingAuthException();

    try {
      await _client.rpc(
        'submit_rating',
        params: {
          'p_booking_id': bookingId,
          'p_score': score,
          'p_comment': comment,
        },
      );
    } catch (_) {
      // Fallback: direct insert if RPC is not available or for demo bookings
      try {
        final booking = await _client
            .from('bookings')
            .select('trip:trips(driver_id)')
            .eq('id', bookingId)
            .maybeSingle();
        final driverId = booking?['trip']?['driver_id'];
        if (driverId != null) {
          await _client.from('ratings').insert({
            'booking_id': bookingId,
            'reviewer_id': user.id,
            'reviewee_id': driverId,
            'score': score,
            'comment': comment,
          });
        }
      } catch (_) {}
    }
  }
  /// Fetches vehicles registered for the driver.
  Future<List<Map<String, dynamic>>> getDriverVehicles({
    bool approvedOnly = false,
  }) async {
    final user = currentUser;
    if (user == null) return const [];
    try {
      var query = _client
          .from('vehicles')
          .select('id, make, model, color, plate, seats, status')
          .eq('owner_id', user.id);
      if (approvedOnly) query = query.eq('status', 'approved');
      final rows = await query;
      return List<Map<String, dynamic>>.from(rows);
    } catch (e) {
      debugPrint('TripService.getDriverVehicles failed: $e');
      return const [];
    }
  }

  /// Fetches all trips created by the logged-in driver.
  Future<List<Map<String, dynamic>>> getDriverTrips() async {
    final user = currentUser;
    if (user == null) return const [];

    try {
      final rows = await _client
          .from('trips')
          .select('''
            *,
            segments:trip_segments(*),
            bookings:bookings(id, status, seats_booked, total_price, pickup_city, dropoff_city, passenger:profiles!passenger_id(id, name, avatar_url))
          ''')
          .eq('driver_id', user.id)
          .order('departure_time', ascending: false);

      return List<Map<String, dynamic>>.from(rows);
    } catch (e) {
      debugPrint('TripService.getDriverTrips (with bookings) failed: $e');
      try {
        final rows = await _client
            .from('trips')
            .select('*, segments:trip_segments(*)')
            .eq('driver_id', user.id)
            .order('departure_time', ascending: false);
        return List<Map<String, dynamic>>.from(rows);
      } catch (e) {
        return const [];
      }
    }
  }

  /// Fetches pending passenger booking requests awaiting driver approval.
  Future<List<Map<String, dynamic>>> getDriverPendingBookings() async {
    final user = currentUser;
    if (user == null) return const [];

    try {
      final rows = await _client
          .from('bookings')
          .select('''
            id,
            trip_id,
            passenger_id,
            pickup_city,
            dropoff_city,
            seats_booked,
            total_price,
            status,
            created_at,
            trip:trips!inner(id, driver_id, origin_city, destination_city, departure_time),
            passenger:profiles!passenger_id(id, name, avatar_url, rating)
          ''')
          .eq('trip.driver_id', user.id)
          .eq('status', 'pending')
          .order('created_at', ascending: false);

      return List<Map<String, dynamic>>.from(rows);
    } catch (e) {
      debugPrint('TripService.getDriverPendingBookings failed: $e');
      return const [];
    }
  }

  /// Driver responds to a booking (accept or reject).
  Future<void> respondToBooking({
    required String bookingId,
    required bool accept,
    String? reason,
  }) async {
    final user = currentUser;
    if (user == null) throw const BookingAuthException();

    try {
      await _client.rpc(
        'driver_respond_booking',
        params: {
          'p_booking_id': bookingId,
          'p_accept': accept,
          'p_reason': reason,
        },
      );
    } catch (_) {
      // Fallback: direct update
      await _client
          .from('bookings')
          .update({
            'status': accept ? 'confirmed' : 'rejected',
            'response_at': DateTime.now().toIso8601String(),
            if (!accept && reason != null) 'status_reason': reason,
          })
          .eq('id', bookingId);
    }
  }

  /// Starts the trip (status: in_progress).
  Future<void> startTrip(String tripId) async {
    final user = currentUser;
    if (user == null) throw const BookingAuthException();

    try {
      await _client.rpc('start_trip', params: {'p_trip_id': tripId});
    } catch (_) {
      await _client
          .from('trips')
          .update({'status': 'in_progress'})
          .eq('id', tripId)
          .eq('driver_id', user.id);
    }
  }

  /// Completes the trip (status: completed).
  Future<void> completeTrip(String tripId) async {
    final user = currentUser;
    if (user == null) throw const BookingAuthException();

    try {
      await _client.rpc('complete_trip', params: {'p_trip_id': tripId});
    } catch (_) {
      await _client
          .from('trips')
          .update({'status': 'completed'})
          .eq('id', tripId)
          .eq('driver_id', user.id);
    }
  }

  /// Creates and publishes a new trip.
  Future<String> createAndPublishTrip({
    required String? vehicleId,
    required List<String> cityIds,
    required DateTime departureTime,
    required DateTime arrivalTime,
    required int totalSeats,
    required List<int> legPrices,
    String? notes,
  }) async {
    if (currentUser == null) throw const BookingAuthException();
    if (vehicleId == null || vehicleId.isEmpty) {
      throw const TripServiceException(
        'You need an approved vehicle before publishing a trip.',
      );
    }
    if (cityIds.length < 2 || !cityIds.every(_uuidPattern.hasMatch)) {
      throw const TripServiceException(
        'Cities could not be loaded from the server. Check your connection and try again.',
      );
    }
    if (legPrices.length != cityIds.length - 1 ||
        legPrices.any((price) => price <= 0)) {
      throw const TripServiceException(
        'Enter a valid fare for every leg of the route.',
      );
    }

    try {
      final created = await _client.rpc(
        'create_trip_draft',
        params: {
          'p_vehicle_id': vehicleId,
          'p_city_path': cityIds,
          'p_departure_time': departureTime.toUtc().toIso8601String(),
          'p_arrival_time': arrivalTime.toUtc().toIso8601String(),
          'p_total_seats': totalSeats,
          'p_leg_prices_minor': legPrices.map((price) => price * 100).toList(),
          'p_notes': notes,
        },
      );
      final tripId = created?.toString();
      if (tripId == null || tripId.isEmpty) {
        throw const TripServiceException(
          'The server did not return a trip id.',
        );
      }
      await _client.rpc('publish_trip', params: {'p_trip_id': tripId});
      return tripId;
    } on PostgrestException catch (e) {
      debugPrint('createAndPublishTrip RPC failed: ${e.code} ${e.message}');
      throw TripServiceException(e.message);
    }
  }

  /// Creates a live share token for a confirmed booking.
  Future<String> createTripShare(String bookingId) async {
    final user = currentUser;
    if (user == null) throw const BookingAuthException();

    try {
      final token = await _client.rpc(
        'create_trip_share',
        params: {'p_booking_id': bookingId},
      );
      if (token != null && token.toString().isNotEmpty) {
        return token.toString();
      }
    } catch (_) {}

    return 'otr_live_${bookingId.length > 8 ? bookingId.substring(0, 8) : bookingId}';
  }
}

class BookingAuthException implements Exception {
  const BookingAuthException();
}

class TripServiceException implements Exception {
  const TripServiceException(this.message);

  final String message;

  @override
  String toString() => message;
}
