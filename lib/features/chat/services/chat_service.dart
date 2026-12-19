import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

final chatServiceProvider = Provider<ChatService>((ref) {
  return ChatService(Supabase.instance.client);
});

typedef ChatRow = Map<String, dynamic>;

final conversationsProvider =
    FutureProvider.autoDispose<List<ChatRow>>((ref) async {
  final client = Supabase.instance.client;
  final userId = client.auth.currentUser?.id;
  if (userId != null) {
    final channel = client
        .channel('conversations_$userId')
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'messages',
          callback: (_) => ref.invalidateSelf(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'bookings',
          callback: (_) => ref.invalidateSelf(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'conversations',
          callback: (_) => ref.invalidateSelf(),
        )
        .subscribe();
    ref.onDispose(() => client.removeChannel(channel));
  }

  return ref.watch(chatServiceProvider).getConversations();
});

final messagesProvider = FutureProvider.family
    .autoDispose<List<Map<String, dynamic>>, String>((ref, bookingId) async {
  return ref.watch(chatServiceProvider).getMessages(bookingId);
});

class ChatService {
  final SupabaseClient _client;

  ChatService(this._client);

  User? get currentUser => _client.auth.currentUser;

  /// Fetches all active conversations for the current authenticated user
  /// (as either a passenger or a driver).
  Future<List<Map<String, dynamic>>> getConversations() async {
    final user = currentUser;
    if (user == null) return const [];

    final List<Map<String, dynamic>> conversations = [];
    final Set<String> existingBookingIds = {};

    // 1. Fetch from public.conversations (if available)
    try {
      final convRows = await _client
          .from('conversations')
          .select('''
            id,
            booking_id,
            trip_id,
            rider_id,
            driver_id,
            created_at,
            updated_at,
            booking:bookings(id, status, pickup_city, dropoff_city, created_at),
            trip:trips(id, origin_city, destination_city, departure_time),
            rider:profiles!rider_id(id, name, avatar_url, phone),
            driver:profiles!driver_id(id, name, avatar_url, phone)
          ''')
          .or('rider_id.eq.${user.id},driver_id.eq.${user.id}')
          .order('updated_at', ascending: false);

      for (final row in convRows) {
        conversations.add(Map<String, dynamic>.from(row));
        final bId = row['booking_id']?.toString();
        if (bId != null) existingBookingIds.add(bId);
      }
    } catch (_) {
      // Fall back to bookings queries below
    }

    // 2. Fetch bookings where user is the PASSENGER
    try {
      final passengerBookings = await _client
          .from('bookings')
          .select('''
            id,
            trip_id,
            passenger_id,
            status,
            pickup_city,
            dropoff_city,
            created_at,
            trip:trips(id, origin_city, destination_city, departure_time, driver_id, driver:profiles!driver_id(id, name, avatar_url, phone))
          ''')
          .eq('passenger_id', user.id)
          .inFilter('status', ['confirmed', 'completed', 'pending'])
          .order('created_at', ascending: false);

      for (final b in passengerBookings) {
        final bId = b['id']?.toString();
        if (bId != null && existingBookingIds.add(bId)) {
          final trip = b['trip'] as Map<String, dynamic>? ?? {};
          final driver = trip['driver'] as Map<String, dynamic>? ?? {};
          conversations.add({
            'id': bId,
            'booking_id': bId,
            'trip_id': b['trip_id'],
            'rider_id': user.id,
            'driver_id': trip['driver_id'],
            'created_at': b['created_at'],
            'updated_at': b['created_at'],
            'booking': {
              'id': bId,
              'status': b['status'],
              'pickup_city': b['pickup_city'],
              'dropoff_city': b['dropoff_city'],
            },
            'trip': {
              'id': b['trip_id'],
              'origin_city': trip['origin_city'],
              'destination_city': trip['destination_city'],
              'departure_time': trip['departure_time'],
            },
            'driver': driver,
            'rider': {
              'id': user.id,
              'name': user.userMetadata?['name'] ?? 'أنا',
            },
          });
        }
      }
    } catch (_) {}

    // 3. Fetch bookings where user is the DRIVER
    try {
      final driverBookings = await _client
          .from('bookings')
          .select('''
            id,
            trip_id,
            passenger_id,
            status,
            pickup_city,
            dropoff_city,
            created_at,
            passenger:profiles!passenger_id(id, name, avatar_url, phone),
            trip:trips!inner(id, origin_city, destination_city, departure_time, driver_id)
          ''')
          .eq('trip.driver_id', user.id)
          .inFilter('status', ['confirmed', 'completed', 'pending'])
          .order('created_at', ascending: false);

      for (final b in driverBookings) {
        final bId = b['id']?.toString();
        if (bId != null && existingBookingIds.add(bId)) {
          final trip = b['trip'] as Map<String, dynamic>? ?? {};
          final passenger = b['passenger'] as Map<String, dynamic>? ?? {};
          conversations.add({
            'id': bId,
            'booking_id': bId,
            'trip_id': b['trip_id'],
            'rider_id': b['passenger_id'],
            'driver_id': user.id,
            'created_at': b['created_at'],
            'updated_at': b['created_at'],
            'booking': {
              'id': bId,
              'status': b['status'],
              'pickup_city': b['pickup_city'],
              'dropoff_city': b['dropoff_city'],
            },
            'trip': {
              'id': b['trip_id'],
              'origin_city': trip['origin_city'],
              'destination_city': trip['destination_city'],
              'departure_time': trip['departure_time'],
            },
            'driver': {
              'id': user.id,
              'name': user.userMetadata?['name'] ?? 'أنا',
            },
            'rider': passenger,
          });
        }
      }
    } catch (_) {}

    // 3b. Safe fallback: if complex FK joins failed (e.g. RLS or alias mismatch),
    // fetch bookings directly without nested profile joins.
    if (conversations.isEmpty) {
      try {
        final rawBookings = await _client
            .from('bookings')
            .select('id, trip_id, passenger_id, status, pickup_city, dropoff_city, created_at')
            .order('created_at', ascending: false);

        final tripIds = rawBookings
            .map((b) => b['trip_id']?.toString())
            .whereType<String>()
            .toSet()
            .toList();

        final Map<String, Map<String, dynamic>> tripsById = {};
        if (tripIds.isNotEmpty) {
          final tripRows = await _client
              .from('trips')
              .select('id, origin_city, destination_city, departure_time, driver_id')
              .inFilter('id', tripIds);
          for (final t in tripRows) {
            final tid = t['id']?.toString();
            if (tid != null) tripsById[tid] = Map<String, dynamic>.from(t);
          }
        }

        final profileIds = <String>{};
        for (final b in rawBookings) {
          final pid = b['passenger_id']?.toString();
          if (pid != null) profileIds.add(pid);
          final tid = b['trip_id']?.toString();
          final tripMap = tid != null ? tripsById[tid] : null;
          final did = tripMap?['driver_id']?.toString();
          if (did != null) profileIds.add(did);
        }

        final Map<String, Map<String, dynamic>> profilesById = {};
        if (profileIds.isNotEmpty) {
          try {
            final profileRows = await _client
                .from('profiles')
                .select('id, name, avatar_url, phone')
                .inFilter('id', profileIds.toList());
            for (final p in profileRows) {
              final pid = p['id']?.toString();
              if (pid != null) profilesById[pid] = Map<String, dynamic>.from(p);
            }
          } catch (_) {}
        }

        for (final b in rawBookings) {
          final bId = b['id']?.toString();
          final tId = b['trip_id']?.toString();
          final passengerId = b['passenger_id']?.toString();
          final trip = tId != null ? (tripsById[tId] ?? {}) : <String, dynamic>{};
          final driverId = trip['driver_id']?.toString();
          final isParticipant = passengerId == user.id || driverId == user.id;
          if (!isParticipant || bId == null || !existingBookingIds.add(bId)) {
            continue;
          }
          conversations.add({
            'id': bId,
            'booking_id': bId,
            'trip_id': tId,
            'rider_id': passengerId,
            'driver_id': driverId,
            'created_at': b['created_at'],
            'updated_at': b['created_at'],
            'booking': {
              'id': bId,
              'status': b['status'],
              'pickup_city': b['pickup_city'],
              'dropoff_city': b['dropoff_city'],
            },
            'trip': {
              'id': tId,
              'origin_city': trip['origin_city'],
              'destination_city': trip['destination_city'],
              'departure_time': trip['departure_time'],
            },
            'driver': driverId != null
                ? (profilesById[driverId] ?? {'id': driverId, 'name': 'السائق'})
                : {'id': '', 'name': 'السائق'},
            'rider': passengerId != null
                ? (profilesById[passengerId] ?? {'id': passengerId, 'name': 'الراكب'})
                : {'id': '', 'name': 'الراكب'},
          });
        }
      } catch (_) {}
    }

    // 4. Attach latest message for each conversation
    for (final conv in conversations) {
      final bookingId = conv['booking_id']?.toString();
      if (bookingId != null) {
        try {
          final lastMsg = await _client
              .from('messages')
              .select('id, content, sender_id, created_at')
              .eq('booking_id', bookingId)
              .order('created_at', ascending: false)
              .limit(1)
              .maybeSingle();
          if (lastMsg != null) {
            conv['last_message'] = lastMsg;
            conv['updated_at'] = lastMsg['created_at'] ?? conv['updated_at'];
          }
        } catch (_) {}
      }
    }

    // 5. Sort by latest activity (like Messenger)
    conversations.sort((a, b) {
      final aTime = (a['updated_at'] ?? a['created_at'] ?? '').toString();
      final bTime = (b['updated_at'] ?? b['created_at'] ?? '').toString();
      return bTime.compareTo(aTime);
    });

    return conversations;
  }

  /// Fetches message history for a specific booking.
  Future<List<Map<String, dynamic>>> getMessages(String bookingId) async {
    final user = currentUser;
    if (user == null) return const [];

    try {
      final rows = await _client
          .from('messages')
          .select('''
            id,
            booking_id,
            sender_id,
            content,
            created_at,
            sender:profiles!sender_id(id, name, avatar_url)
          ''')
          .eq('booking_id', bookingId)
          .order('created_at', ascending: true);

      return List<Map<String, dynamic>>.from(rows);
    } catch (e) {
      return const [];
    }
  }

  /// Sends a message inside a booking thread.
  Future<Map<String, dynamic>?> sendMessage({
    required String bookingId,
    required String content,
  }) async {
    final user = currentUser;
    if (user == null) throw const ChatAuthException('User is not signed in');

    final trimmed = content.trim();
    if (trimmed.isEmpty) return null;

    try {
      // Primary: Call the secure RPC function
      final res = await _client.rpc(
        'send_message',
        params: {
          'p_booking_id': bookingId,
          'p_content': trimmed,
        },
      );
      if (res is Map<String, dynamic>) return res;
      if (res is List && res.isNotEmpty) {
        return Map<String, dynamic>.from(res.first as Map);
      }
      return {
        'booking_id': bookingId,
        'sender_id': user.id,
        'content': trimmed,
        'created_at': DateTime.now().toIso8601String(),
      };
    } catch (_) {
      // Fallback: Direct insert if RPC is not available or during client tests
      try {
        final inserted = await _client
            .from('messages')
            .insert({
              'booking_id': bookingId,
              'sender_id': user.id,
              'content': trimmed,
            })
            .select()
            .single();
        return inserted;
      } catch (insertError) {
        rethrow;
      }
    }
  }

/// Realtime subscription for incoming messages in a booking thread.
  RealtimeChannel subscribeToMessages({
    required String bookingId,
    required void Function(Map<String, dynamic> message) onNewMessage,
  }) {
    final channelName = 'messages_${bookingId}_${DateTime.now().millisecondsSinceEpoch}';
    final channel = _client.channel(channelName);

    channel.onPostgresChanges(
      event: PostgresChangeEvent.insert,
      schema: 'public',
      table: 'messages',
      callback: (payload) {
        final newRecord = payload.newRecord;
        if (newRecord.isNotEmpty &&
            newRecord['booking_id']?.toString() == bookingId) {
          onNewMessage(newRecord);
        }
      },
    ).subscribe((status, [error]) {
      // ignore: avoid_print
      print('CHAT REALTIME [$bookingId]: $status ${error ?? ''}');
    });

    return channel;
  }
}

class ChatAuthException implements Exception {
  final String message;
  const ChatAuthException(this.message);

  @override
  String toString() => message;
}
