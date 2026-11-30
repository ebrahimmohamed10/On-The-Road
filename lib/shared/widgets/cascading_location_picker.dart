import 'package:flutter/material.dart';
import '../../core/constants/app_strings.dart';
import '../../core/constants/egypt_locations.dart';

/// Opens a 3-step cascading location picker:
/// 1. Governorate (المحافظة)
/// 2. City / Center (المدينة / المركز)
/// 3. Village / District (القرية / المنطقة)
Future<CascadingLocationSelection?> showCascadingLocationPicker({
  required BuildContext context,
  required String title,
  CascadingLocationSelection? initialSelection,
}) {
  return showModalBottomSheet<CascadingLocationSelection>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (ctx) => DraggableScrollableSheet(
      initialChildSize: 0.78,
      minChildSize: 0.5,
      maxChildSize: 0.92,
      expand: false,
      builder: (_, scrollController) => _CascadingLocationSheet(
        title: title,
        initialSelection: initialSelection,
        scrollController: scrollController,
      ),
    ),
  );
}

class _CascadingLocationSheet extends StatefulWidget {
  final String title;
  final CascadingLocationSelection? initialSelection;
  final ScrollController scrollController;

  const _CascadingLocationSheet({
    required this.title,
    this.initialSelection,
    required this.scrollController,
  });

  @override
  State<_CascadingLocationSheet> createState() =>
      _CascadingLocationSheetState();
}

class _CascadingLocationSheetState extends State<_CascadingLocationSheet> {
  int _step = 0; // 0 = governorate, 1 = center, 2 = village
  LocationGovernorate? _selectedGov;
  LocationCenter? _selectedCenter;
  final TextEditingController _searchController = TextEditingController();
  String _query = '';

  @override
  void initState() {
    super.initState();
    _selectedGov = widget.initialSelection?.governorate;
    _selectedCenter = widget.initialSelection?.center;
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _resetSearch() {
    _searchController.clear();
    _query = '';
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);

    final stepTitle = switch (_step) {
      0 => AppStrings.tr(context, ar: 'اختر المحافظة', en: 'Select Governorate'),
      1 => AppStrings.tr(context, ar: 'اختر المدينة / المركز', en: 'Select City / Center'),
      _ => AppStrings.tr(context, ar: 'اختر القرية / المنطقة', en: 'Select Village / District'),
    };

    return Column(
      children: [
        const SizedBox(height: 10),
        Container(
          width: 44,
          height: 4,
          decoration: BoxDecoration(
            color: theme.dividerColor.withValues(alpha: 0.3),
            borderRadius: BorderRadius.circular(2),
          ),
        ),
        const SizedBox(height: 12),

        // Header + Back step button
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: [
              if (_step > 0)
                IconButton(
                  onPressed: () {
                    setState(() {
                      _step -= 1;
                      _resetSearch();
                    });
                  },
                  icon: Icon(AppStrings.backIcon(context), size: 18),
                ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      widget.title,
                      style: TextStyle(
                        fontSize: 12,
                        color: theme.hintColor,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    Text(
                      stepTitle,
                      style: theme.textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.bold,
                        fontSize: 18,
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.close_rounded),
              ),
            ],
          ),
        ),

        // Breadcrumb steps indicator
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
          child: Wrap(
            spacing: 6,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              _BreadcrumbChip(
                label: _selectedGov?.label(context) ??
                    AppStrings.tr(context, ar: '1. المحافظة', en: '1. Governorate'),
                isActive: _step == 0,
                isCompleted: _selectedGov != null && _step > 0,
                onTap: () {
                  setState(() {
                    _step = 0;
                    _resetSearch();
                  });
                },
              ),
              Icon(
                AppStrings.forwardChevron(context),
                size: 12,
                color: theme.hintColor,
              ),
              _BreadcrumbChip(
                label: _selectedCenter?.label(context) ??
                    AppStrings.tr(context, ar: '2. المركز', en: '2. Center'),
                isActive: _step == 1,
                isCompleted: _selectedCenter != null && _step > 1,
                onTap: _selectedGov == null
                    ? null
                    : () {
                        setState(() {
                          _step = 1;
                          _resetSearch();
                        });
                      },
              ),
              Icon(
                AppStrings.forwardChevron(context),
                size: 12,
                color: theme.hintColor,
              ),
              _BreadcrumbChip(
                label: AppStrings.tr(context, ar: '3. القرية / المنطقة', en: '3. Village / Area'),
                isActive: _step == 2,
                isCompleted: false,
                onTap: null,
              ),
            ],
          ),
        ),

        // Search Bar
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 6, 16, 10),
          child: TextField(
            controller: _searchController,
            onChanged: (val) => setState(() => _query = val.trim().toLowerCase()),
            decoration: InputDecoration(
              hintText: AppStrings.tr(
                context,
                ar: 'ابحث هنا...',
                en: 'Search...',
              ),
              prefixIcon: const Icon(Icons.search_rounded, size: 20),
              suffixIcon: _query.isNotEmpty
                  ? IconButton(
                      icon: const Icon(Icons.clear_rounded, size: 18),
                      onPressed: () => setState(_resetSearch),
                    )
                  : null,
              isDense: true,
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 14,
                vertical: 12,
              ),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
          ),
        ),

        // List for current step
        Expanded(
          child: _buildStepList(context, theme, isAr),
        ),
      ],
    );
  }

  Widget _buildStepList(BuildContext context, ThemeData theme, bool isAr) {
    if (_step == 0) {
      final filtered = EgyptLocations.governorates.where((g) {
        if (_query.isEmpty) return true;
        return g.nameAr.toLowerCase().contains(_query) ||
            g.nameEn.toLowerCase().contains(_query);
      }).toList();

      if (filtered.isEmpty) {
        return Center(
          child: Text(
            AppStrings.tr(context, ar: 'لا توجد نتائج مطابقة', en: 'No matching results'),
            style: TextStyle(color: theme.hintColor),
          ),
        );
      }

      return ListView.separated(
        controller: widget.scrollController,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        itemCount: filtered.length,
        separatorBuilder: (_, _) => const Divider(height: 1),
        itemBuilder: (context, index) {
          final gov = filtered[index];
          return ListTile(
            leading: const Icon(Icons.map_outlined, color: Color(0xFFF59E0B)),
            title: Text(
              gov.label(context),
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            subtitle: Text(
              AppStrings.tr(
                context,
                ar: '${gov.centers.length} مراكز / مدن',
                en: '${gov.centers.length} centers / cities',
              ),
              style: TextStyle(fontSize: 12, color: theme.hintColor),
            ),
            trailing: Icon(AppStrings.forwardChevron(context), size: 16),
            onTap: () {
              setState(() {
                _selectedGov = gov;
                _selectedCenter = null;
                _step = 1;
                _resetSearch();
              });
            },
          );
        },
      );
    }

    if (_step == 1 && _selectedGov != null) {
      final filtered = _selectedGov!.centers.where((c) {
        if (_query.isEmpty) return true;
        return c.nameAr.toLowerCase().contains(_query) ||
            c.nameEn.toLowerCase().contains(_query);
      }).toList();

      if (filtered.isEmpty) {
        return Center(
          child: Text(
            AppStrings.tr(context, ar: 'لا توجد نتائج مطابقة', en: 'No matching results'),
            style: TextStyle(color: theme.hintColor),
          ),
        );
      }

      return ListView.separated(
        controller: widget.scrollController,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        itemCount: filtered.length,
        separatorBuilder: (_, _) => const Divider(height: 1),
        itemBuilder: (context, index) {
          final center = filtered[index];
          return ListTile(
            leading: const Icon(Icons.location_city_rounded, color: Color(0xFF10B981)),
            title: Text(
              center.label(context),
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            subtitle: Text(
              AppStrings.tr(
                context,
                ar: '${center.villages.length} قرى / مناطق',
                en: '${center.villages.length} villages / areas',
              ),
              style: TextStyle(fontSize: 12, color: theme.hintColor),
            ),
            trailing: Icon(AppStrings.forwardChevron(context), size: 16),
            onTap: () {
              if (center.villages.isEmpty) {
                Navigator.pop(
                  context,
                  CascadingLocationSelection(
                    governorate: _selectedGov!,
                    center: center,
                  ),
                );
              } else {
                setState(() {
                  _selectedCenter = center;
                  _step = 2;
                  _resetSearch();
                });
              }
            },
          );
        },
      );
    }

    if (_step == 2 && _selectedGov != null && _selectedCenter != null) {
      final filtered = _selectedCenter!.villages.where((v) {
        if (_query.isEmpty) return true;
        return v.nameAr.toLowerCase().contains(_query) ||
            v.nameEn.toLowerCase().contains(_query);
      }).toList();

      return ListView.separated(
        controller: widget.scrollController,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        itemCount: filtered.length + 1,
        separatorBuilder: (_, _) => const Divider(height: 1),
        itemBuilder: (context, index) {
          if (index == 0) {
            return ListTile(
              leading: const Icon(Icons.my_location_rounded, color: Color(0xFFF59E0B)),
              title: Text(
                AppStrings.tr(
                  context,
                  ar: 'المركز بالكامل (${_selectedCenter!.nameAr})',
                  en: 'Whole Center (${_selectedCenter!.nameEn})',
                ),
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              onTap: () {
                Navigator.pop(
                  context,
                  CascadingLocationSelection(
                    governorate: _selectedGov!,
                    center: _selectedCenter!,
                  ),
                );
              },
            );
          }

          final village = filtered[index - 1];
          return ListTile(
            leading: const Icon(Icons.place_outlined, color: Color(0xFF0EA5E9)),
            title: Text(
              village.label(context),
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            subtitle: Text(
              '${_selectedGov!.label(context)} ← ${_selectedCenter!.label(context)}',
              style: TextStyle(fontSize: 11, color: theme.hintColor),
            ),
            onTap: () {
              Navigator.pop(
                context,
                CascadingLocationSelection(
                  governorate: _selectedGov!,
                  center: _selectedCenter!,
                  village: village,
                ),
              );
            },
          );
        },
      );
    }

    return const SizedBox.shrink();
  }
}

class _BreadcrumbChip extends StatelessWidget {
  final String label;
  final bool isActive;
  final bool isCompleted;
  final VoidCallback? onTap;

  const _BreadcrumbChip({
    required this.label,
    required this.isActive,
    required this.isCompleted,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final bgColor = isActive
        ? const Color(0xFFF59E0B).withValues(alpha: 0.16)
        : isCompleted
            ? const Color(0xFF10B981).withValues(alpha: 0.12)
            : theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.4);
    final fgColor = isActive
        ? const Color(0xFFD97706)
        : isCompleted
            ? const Color(0xFF10B981)
            : theme.hintColor;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: bgColor,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: isActive || isCompleted ? FontWeight.bold : FontWeight.w500,
            color: fgColor,
          ),
        ),
      ),
    );
  }
}
