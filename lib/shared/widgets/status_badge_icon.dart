import 'package:flutter/material.dart';

enum StatusBadgeType { success, error, warning, danger, sos }

class StatusBadgeIcon extends StatelessWidget {
  final StatusBadgeType type;
  final double size;

  const StatusBadgeIcon({
    super.key,
    this.type = StatusBadgeType.success,
    this.size = 112,
  });

  const StatusBadgeIcon.success({
    super.key,
    this.size = 112,
  }) : type = StatusBadgeType.success;

  const StatusBadgeIcon.error({
    super.key,
    this.size = 112,
  }) : type = StatusBadgeType.error;

  const StatusBadgeIcon.warning({
    super.key,
    this.size = 112,
  }) : type = StatusBadgeType.warning;

  const StatusBadgeIcon.danger({
    super.key,
    this.size = 112,
  }) : type = StatusBadgeType.danger;

  const StatusBadgeIcon.sos({
    super.key,
    this.size = 112,
  }) : type = StatusBadgeType.sos;

  String get _assetPath {
    switch (type) {
      case StatusBadgeType.success:
        return 'assets/images/status_success.png';
      case StatusBadgeType.error:
        return 'assets/images/status_error.png';
      case StatusBadgeType.warning:
        return 'assets/images/status_warning.png';
      case StatusBadgeType.danger:
        return 'assets/images/status_danger.png';
      case StatusBadgeType.sos:
        return 'assets/images/status_sos.png';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Image.asset(
      _assetPath,
      width: size,
      height: size,
      fit: BoxFit.contain,
    );
  }
}
