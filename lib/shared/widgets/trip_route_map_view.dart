import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/constants/app_strings.dart';
import '../../core/constants/egypt_locations.dart';

class _OsrmRouteResult {
  final List<LatLng> points;
  final double distanceMeters;
  final double durationSeconds;

  const _OsrmRouteResult({
    required this.points,
    required this.distanceMeters,
    required this.durationSeconds,
  });
}

/// Fetches and caches driving routes from the public OSRM demo server.
/// Falls back to `null` silently on any network/timeout/parsing failure.
class _OsrmRouteService {
  static final Map<String, _OsrmRouteResult> _cache = {};

  static String _cacheKey(List<LatLng> waypoints) {
    return waypoints
        .map((p) => '${p.longitude.toStringAsFixed(4)},${p.latitude.toStringAsFixed(4)}')
        .join(';');
  }

  static Future<_OsrmRouteResult?> fetchRoute(List<LatLng> waypoints) async {
    if (waypoints.length < 2) return null;

    final key = _cacheKey(waypoints);
    final cached = _cache[key];
    if (cached != null) return cached;

    final coords = waypoints
        .map((p) => '${p.longitude},${p.latitude}')
        .join(';');
    final uri = Uri.parse(
      'https://router.project-osrm.org/route/v1/driving/$coords'
      '?overview=full&geometries=geojson',
    );

    final client = HttpClient()
      ..connectionTimeout = const Duration(seconds: 6);
    try {
      final request = await client
          .getUrl(uri)
          .timeout(const Duration(seconds: 6));
      request.headers.set(HttpHeaders.acceptHeader, 'application/json');
      final response = await request
          .close()
          .timeout(const Duration(seconds: 6));

      if (response.statusCode != 200) return null;

      final body = await response
          .transform(utf8.decoder)
          .join()
          .timeout(const Duration(seconds: 6));
      final data = jsonDecode(body);
      if (data is! Map<String, dynamic>) return null;
      if (data['code'] != 'Ok') return null;

      final routes = data['routes'];
      if (routes is! List || routes.isEmpty) return null;

      final route = routes.first as Map<String, dynamic>;
      final geometry = route['geometry'] as Map<String, dynamic>?;
      final rawCoords = geometry?['coordinates'];
      if (rawCoords is! List || rawCoords.length < 2) return null;

      final points = <LatLng>[];
      for (final item in rawCoords) {
        if (item is List && item.length >= 2) {
          final lng = (item[0] as num).toDouble();
          final lat = (item[1] as num).toDouble();
          points.add(LatLng(lat, lng));
        }
      }
      if (points.length < 2) return null;

      final result = _OsrmRouteResult(
        points: points,
        distanceMeters: (route['distance'] as num?)?.toDouble() ?? 0,
        durationSeconds: (route['duration'] as num?)?.toDouble() ?? 0,
      );
      _cache[key] = result;
      return result;
    } catch (_) {
      return null;
    } finally {
      client.close(force: true);
    }
  }
}

/// A polished, RTL-aware map widget showing a trip route between cities.
///
/// Improvements:
/// - **A** Resolves coordinates from [EgyptLocations] data first (covers all
///   governorates + centers), then falls back to a small legacy lookup.
/// - **B** Named badges on the origin (green) and destination (red) markers.
/// - **C** Auto-fits the camera to show the full route with padding (fit-bounds).
/// - **D** Loading overlay while OSM tiles are loading; graceful empty state.
/// - **E** RTL-aware route label (arrow mirrors) and [Positioned.directional].
/// - **F** Real driving road polyline + distance/duration via OSRM with caching
///   and silent straight-line fallback.
/// - **G** Copy-route button (copies the full route text to clipboard).
class TripRouteMapView extends StatefulWidget {
  final String originCity;
  final String destinationCity;
  final String? originStation;
  final String? destinationStation;
  final List<String>? waypoints;
  final double height;
  final bool showOpenInGoogleMaps;

  /// Optional pre-resolved selections for more precise coordinates.
  final CascadingLocationSelection? originSelection;
  final CascadingLocationSelection? destinationSelection;

  const TripRouteMapView({
    super.key,
    required this.originCity,
    required this.destinationCity,
    this.originStation,
    this.destinationStation,
    this.waypoints,
    this.height = 240,
    this.showOpenInGoogleMaps = true,
    this.originSelection,
    this.destinationSelection,
  });

  @override
  State<TripRouteMapView> createState() => _TripRouteMapViewState();
}

class _TripRouteMapViewState extends State<TripRouteMapView> {
  final MapController _mapController = MapController();
  bool _tilesLoading = true;
  bool _mapReady = false;
  bool _routeLoading = false;
  _OsrmRouteResult? _osrmRoute;
  int _routeRequestId = 0;

  @override
  void initState() {
    super.initState();
    _loadOsrmRoute();
  }

  @override
  void didUpdateWidget(covariant TripRouteMapView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.originCity != widget.originCity ||
        oldWidget.destinationCity != widget.destinationCity ||
        oldWidget.originSelection != widget.originSelection ||
        oldWidget.destinationSelection != widget.destinationSelection ||
        !_listEquals(oldWidget.waypoints, widget.waypoints)) {
      _osrmRoute = null;
      _loadOsrmRoute();
    }
  }

  static bool _listEquals(List<String>? a, List<String>? b) {
    if (identical(a, b)) return true;
    if (a == null || b == null || a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  List<LatLng> _buildBaseWaypoints() {
    final originLatLng = _resolve(
      widget.originCity,
      widget.originSelection,
      const LatLng(30.0444, 31.2357),
    );
    final destLatLng = _resolve(
      widget.destinationCity,
      widget.destinationSelection,
      const LatLng(31.2001, 29.9187),
    );

    final points = <LatLng>[originLatLng];
    if (widget.waypoints != null) {
      for (final w in widget.waypoints!) {
        points.add(_resolve(w, null));
      }
    }
    points.add(destLatLng);
    return points;
  }

  Future<void> _loadOsrmRoute() async {
    final requestId = ++_routeRequestId;
    final basePoints = _buildBaseWaypoints();

    if (mounted) setState(() => _routeLoading = true);
    final result = await _OsrmRouteService.fetchRoute(basePoints);

    if (!mounted || requestId != _routeRequestId) return;

    setState(() {
      _routeLoading = false;
      _osrmRoute = result;
    });

    if (result != null && _mapReady) {
      final (center, zoom) = _fitBounds(result.points);
      _mapController.move(center, zoom);
    }
  }

  // ── Coordinate resolution ─────────────────────────────────────────────────

  /// Resolves a [LatLng] for a city using:
  /// 1. A pre-resolved [CascadingLocationSelection] (most precise).
  /// 2. [EgyptLocations.coordForCityName] (covers all governorates & centers).
  /// 3. The legacy inline lookup (extra resilience).
  /// 4. Cairo as a last-resort fallback.
  static LatLng _resolve(
    String name,
    CascadingLocationSelection? selection, [
    LatLng fallback = const LatLng(30.0444, 31.2357),
  ]) {
    if (selection != null) {
      return EgyptLocations.coordForSelection(selection);
    }
    final fromData = EgyptLocations.coordForCityName(name);
    if (fromData != null) return fromData;
    return _legacyLookup(name) ?? fallback;
  }

  static const Map<String, LatLng> _legacy = {
    'cairo': LatLng(30.0444, 31.2357),
    'القاهرة': LatLng(30.0444, 31.2357),
    'alexandria': LatLng(31.2001, 29.9187),
    'الإسكندرية': LatLng(31.2001, 29.9187),
    'giza': LatLng(30.0131, 31.2089),
    'الجيزة': LatLng(30.0131, 31.2089),
    'tanta': LatLng(30.7865, 31.0004),
    'طنطا': LatLng(30.7865, 31.0004),
    'mansoura': LatLng(31.0409, 31.3785),
    'المنصورة': LatLng(31.0409, 31.3785),
    'ismailia': LatLng(30.5965, 32.2715),
    'الإسماعيلية': LatLng(30.5965, 32.2715),
    'suez': LatLng(29.9668, 32.5498),
    'السويس': LatLng(29.9668, 32.5498),
    'portsaid': LatLng(31.2653, 32.3019),
    'بورسعيد': LatLng(31.2653, 32.3019),
    'hurghada': LatLng(27.2579, 33.8116),
    'الغردقة': LatLng(27.2579, 33.8116),
    'sharm': LatLng(27.9158, 34.3299),
    'شرم الشيخ': LatLng(27.9158, 34.3299),
  };

  static LatLng? _legacyLookup(String name) {
    final clean = name.trim().toLowerCase();
    for (final e in _legacy.entries) {
      if (clean.contains(e.key.toLowerCase()) ||
          e.key.toLowerCase().contains(clean)) {
        return e.value;
      }
    }
    return null;
  }

  // ── Fit-bounds helper ─────────────────────────────────────────────────────

  /// Computes a zoom level and center so the full route is visible.
  static (LatLng center, double zoom) _fitBounds(List<LatLng> points) {
    if (points.isEmpty) return (const LatLng(30.0444, 31.2357), 6.5);
    if (points.length == 1) return (points.first, 10.0);

    double minLat = points.first.latitude;
    double maxLat = points.first.latitude;
    double minLng = points.first.longitude;
    double maxLng = points.first.longitude;

    for (final p in points) {
      if (p.latitude < minLat) minLat = p.latitude;
      if (p.latitude > maxLat) maxLat = p.latitude;
      if (p.longitude < minLng) minLng = p.longitude;
      if (p.longitude > maxLng) maxLng = p.longitude;
    }

    final centerLat = (minLat + maxLat) / 2;
    final centerLng = (minLng + maxLng) / 2;

    final latDelta = (maxLat - minLat).abs();
    final lngDelta = (maxLng - minLng).abs();
    final maxDelta = math.max(latDelta, lngDelta);

    // Map degree-span → zoom level (empirically tuned for a ~300dp map)
    double zoom;
    if (maxDelta < 0.05) {
      zoom = 13.0;
    } else if (maxDelta < 0.3) {
      zoom = 11.0;
    } else if (maxDelta < 1.0) {
      zoom = 9.5;
    } else if (maxDelta < 2.5) {
      zoom = 8.0;
    } else if (maxDelta < 5.0) {
      zoom = 7.0;
    } else if (maxDelta < 10.0) {
      zoom = 6.0;
    } else {
      zoom = 5.0;
    }

    return (LatLng(centerLat, centerLng), zoom);
  }

  // ── Formatting helpers ────────────────────────────────────────────────────

  static String _formatRouteStats(
    BuildContext context,
    _OsrmRouteResult route,
  ) {
    final km = (route.distanceMeters / 1000).round();
    final totalMinutes = (route.durationSeconds / 60).round();
    final hours = totalMinutes ~/ 60;
    final minutes = totalMinutes % 60;

    final isAr = AppStrings.isArabic(context);
    final distText = isAr ? '$km كم' : '$km km';

    String durText;
    if (hours > 0 && minutes > 0) {
      durText = isAr ? '$hours س $minutes د' : '${hours}h ${minutes}m';
    } else if (hours > 0) {
      durText = isAr ? '$hours س' : '${hours}h';
    } else {
      durText = isAr ? '$minutes د' : '${minutes}m';
    }

    return '$distText • $durText';
  }

  // ── Google Maps launch ────────────────────────────────────────────────────

  Future<void> _openGoogleMaps(BuildContext context) async {
    final originQuery = widget.originStation?.isNotEmpty == true
        ? '${widget.originStation}, ${widget.originCity}, Egypt'
        : '${widget.originCity}, Egypt';
    final destQuery = widget.destinationStation?.isNotEmpty == true
        ? '${widget.destinationStation}, ${widget.destinationCity}, Egypt'
        : '${widget.destinationCity}, Egypt';

    final uri = Uri.parse(
      'https://www.google.com/maps/dir/?api=1'
      '&origin=${Uri.encodeComponent(originQuery)}'
      '&destination=${Uri.encodeComponent(destQuery)}'
      '&travelmode=driving',
    );
    try {
      final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && context.mounted) {
        await launchUrl(uri, mode: LaunchMode.platformDefault);
      }
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              AppStrings.tr(
                context,
                ar: 'تعذر فتح خرائط جوجل على الجهاز.',
                en: 'Could not open Google Maps on this device.',
              ),
            ),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    }
  }

  // ── Copy route ────────────────────────────────────────────────────────────

  void _copyRoute(BuildContext context) {
    final parts = <String>[];
    parts.add(widget.originCity);
    if (widget.waypoints != null) parts.addAll(widget.waypoints!);
    parts.add(widget.destinationCity);
    final text = parts.join(' → ');
    Clipboard.setData(ClipboardData(text: text));
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          AppStrings.tr(
            context,
            ar: 'تم نسخ المسار: $text',
            en: 'Route copied: $text',
          ),
        ),
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 2),
      ),
    );
  }

  // ── Build ─────────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isRtl = Directionality.of(context) == TextDirection.rtl;

    final baseWaypoints = _buildBaseWaypoints();
    final originLatLng = baseWaypoints.first;
    final destLatLng = baseWaypoints.last;
    final routePoints = _osrmRoute?.points ?? baseWaypoints;
    final isRoadRoute = _osrmRoute != null;

    final (initialCenter, initialZoom) = _fitBounds(routePoints);

    // RTL-aware route label arrow
    final arrowChar = isRtl ? '←' : '→';
    final labelParts = <String>[widget.originCity];
    if (widget.waypoints != null) labelParts.addAll(widget.waypoints!);
    labelParts.add(widget.destinationCity);
    final routeLabel = labelParts.join(' $arrowChar ');

    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: theme.dividerColor.withValues(alpha: 0.15),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            height: widget.height,
            child: Stack(
              children: [
                // ── Map ───────────────────────────────────────────────────
                FlutterMap(
                  mapController: _mapController,
                  options: MapOptions(
                    initialCenter: initialCenter,
                    initialZoom: initialZoom,
                    interactionOptions: const InteractionOptions(
                      flags: InteractiveFlag.pinchZoom | InteractiveFlag.drag,
                    ),
                    onMapReady: () {
                      if (mounted) {
                        setState(() {
                          _tilesLoading = false;
                          _mapReady = true;
                        });
                        if (_osrmRoute != null) {
                          final (center, zoom) = _fitBounds(_osrmRoute!.points);
                          _mapController.move(center, zoom);
                        }
                      }
                    },
                  ),
                  children: [
                    TileLayer(
                      urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'com.ontheroad.app.on_the_road',
                    ),
                    // Route polyline (road route from OSRM, or fallback straight line)
                    PolylineLayer(
                      polylines: [
                        if (isRoadRoute)
                          Polyline(
                            points: routePoints,
                            strokeWidth: 7.0,
                            color: const Color(0xFF0F172A).withValues(alpha: 0.25),
                          ),
                        Polyline(
                          points: routePoints,
                          strokeWidth: isRoadRoute ? 4.5 : 3.5,
                          color: isRoadRoute
                              ? const Color(0xFFF59E0B)
                              : const Color(0xFFF59E0B).withValues(alpha: 0.65),
                        ),
                      ],
                    ),
                    // Markers with labels (B)
                    MarkerLayer(
                      markers: [
                        _buildMarker(
                          point: originLatLng,
                          icon: Icons.trip_origin_rounded,
                          color: const Color(0xFF10B981),
                          label: widget.originStation?.isNotEmpty == true
                              ? widget.originStation!
                              : widget.originCity,
                          isRtl: isRtl,
                          alignLeft: true,
                        ),
                        _buildMarker(
                          point: destLatLng,
                          icon: Icons.location_on_rounded,
                          color: const Color(0xFFEF4444),
                          label: widget.destinationStation?.isNotEmpty == true
                              ? widget.destinationStation!
                              : widget.destinationCity,
                          isRtl: isRtl,
                          alignLeft: false,
                        ),
                      ],
                    ),
                  ],
                ),

                // ── Loading overlay (D) ───────────────────────────────────
                if (_tilesLoading)
                  Positioned.fill(
                    child: Container(
                      color: theme.colorScheme.surface.withValues(alpha: 0.6),
                      child: Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const SizedBox(
                              width: 24,
                              height: 24,
                              child: CircularProgressIndicator(
                                strokeWidth: 2.5,
                                color: Color(0xFFF59E0B),
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              AppStrings.tr(
                                context,
                                ar: 'جارٍ تحميل الخريطة…',
                                en: 'Loading map…',
                              ),
                              style: TextStyle(
                                fontSize: 11,
                                color: theme.hintColor,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),

                // ── Route label chip – RTL-aware (E) ─────────────────────
                Positioned.directional(
                  textDirection: Directionality.of(context),
                  top: 10,
                  end: 10,
                  child: Container(
                    constraints: const BoxConstraints(maxWidth: 220),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0F172A).withValues(alpha: 0.85),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      routeLabel,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),

                // ── Distance & duration / OSRM status badge (F) ───────────
                if (_osrmRoute != null || _routeLoading)
                  Positioned.directional(
                    textDirection: Directionality.of(context),
                    bottom: 10,
                    start: 10,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 5,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0F172A).withValues(alpha: 0.80),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (_routeLoading) ...[
                            const SizedBox(
                              width: 11,
                              height: 11,
                              child: CircularProgressIndicator(
                                strokeWidth: 1.8,
                                color: Color(0xFFF59E0B),
                              ),
                            ),
                            const SizedBox(width: 6),
                            Text(
                              AppStrings.tr(
                                context,
                                ar: 'حساب المسار…',
                                en: 'Routing…',
                              ),
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ] else ...[
                            const Icon(
                              Icons.route_rounded,
                              color: Color(0xFFF59E0B),
                              size: 13,
                            ),
                            const SizedBox(width: 5),
                            Text(
                              _formatRouteStats(context, _osrmRoute!),
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),

                // ── Copy-route button (G) ─────────────────────────────────
                Positioned.directional(
                  textDirection: Directionality.of(context),
                  bottom: 10,
                  end: 10,
                  child: GestureDetector(
                    onTap: () => _copyRoute(context),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 5,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0F172A).withValues(alpha: 0.80),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.copy_rounded,
                            color: Colors.white,
                            size: 13,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            AppStrings.tr(
                              context,
                              ar: 'نسخ المسار',
                              en: 'Copy route',
                            ),
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),

          // ── Bottom bar: navigation ────────────────────────────────────
          if (widget.showOpenInGoogleMaps)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              color: theme.colorScheme.surface,
              child: Row(
                children: [
                  const Icon(
                    Icons.navigation_rounded,
                    color: Color(0xFFF59E0B),
                    size: 18,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      AppStrings.tr(
                        context,
                        ar: 'توجيه حي وملاحة خطوة بخطوة',
                        en: 'Live GPS navigation & directions',
                      ),
                      style: TextStyle(
                        fontSize: 12,
                        color: theme.hintColor,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                  TextButton.icon(
                    onPressed: () => _openGoogleMaps(context),
                    icon: const Icon(Icons.open_in_new_rounded, size: 14),
                    label: Text(
                      AppStrings.tr(
                        context,
                        ar: 'خرائط Google',
                        en: 'Google Maps',
                      ),
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFFF59E0B),
                      ),
                    ),
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  /// Builds a map marker with a colored icon and a small label badge (B).
  static Marker _buildMarker({
    required LatLng point,
    required IconData icon,
    required Color color,
    required String label,
    required bool isRtl,
    required bool alignLeft,
  }) {
    return Marker(
      point: point,
      width: 130,
      height: 52,
      alignment: alignLeft
          ? (isRtl ? Alignment.centerRight : Alignment.centerLeft)
          : (isRtl ? Alignment.centerLeft : Alignment.centerRight),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!alignLeft) const Spacer(),
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Label badge
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.92),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 9,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              const SizedBox(height: 2),
              Icon(icon, color: color, size: 28),
            ],
          ),
          if (alignLeft) const Spacer(),
        ],
      ),
    );
  }
}
