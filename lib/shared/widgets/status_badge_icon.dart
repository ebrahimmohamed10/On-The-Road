import 'package:flutter/material.dart';

class StatusBadgeIcon extends StatelessWidget {
  final bool isError;
  final double size;

  const StatusBadgeIcon({
    super.key,
    this.isError = false,
    this.size = 84,
  });

  const StatusBadgeIcon.success({
    super.key,
    this.size = 84,
  }) : isError = false;

  const StatusBadgeIcon.error({
    super.key,
    this.size = 84,
  }) : isError = true;

  @override
  Widget build(BuildContext context) {
    final accent = isError ? const Color(0xFFEF4444) : const Color(0xFFF59E0B);
    final accentDark =
        isError ? const Color(0xFFDC2626) : const Color(0xFFD97706);
    const navy = Color(0xFF0F172A);
    const navySoft = Color(0xFF1E293B);
    final canvasSize = size * 1.48;

    return SizedBox(
      width: canvasSize,
      height: canvasSize,
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          // Large accent circle behind bottom-right
          Positioned(
            right: canvasSize * 0.14,
            bottom: canvasSize * 0.08,
            child: Container(
              width: size * 0.44,
              height: size * 0.44,
              decoration: BoxDecoration(
                color: accentDark,
                shape: BoxShape.circle,
              ),
            ),
          ),
          // Top accent dot
          Positioned(
            top: canvasSize * 0.10,
            left: canvasSize * 0.43,
            child: Container(
              width: size * 0.14,
              height: size * 0.14,
              decoration: BoxDecoration(
                color: accent,
                shape: BoxShape.circle,
              ),
            ),
          ),
          // Top-left accent dot
          Positioned(
            top: canvasSize * 0.22,
            left: canvasSize * 0.12,
            child: Container(
              width: size * 0.14,
              height: size * 0.14,
              decoration: BoxDecoration(
                color: isError
                    ? const Color(0xFFF87171)
                    : const Color(0xFFFBBF24),
                shape: BoxShape.circle,
              ),
            ),
          ),
          // Right accent dot
          Positioned(
            right: canvasSize * 0.08,
            top: canvasSize * 0.36,
            child: Container(
              width: size * 0.14,
              height: size * 0.14,
              decoration: BoxDecoration(
                color: accent,
                shape: BoxShape.circle,
              ),
            ),
          ),
          // Bottom-left dark navy dot
          Positioned(
            left: canvasSize * 0.16,
            bottom: canvasSize * 0.24,
            child: Container(
              width: size * 0.16,
              height: size * 0.16,
              decoration: const BoxDecoration(
                color: navy,
                shape: BoxShape.circle,
              ),
            ),
          ),
          // Main dark navy circle
          Container(
            width: size,
            height: size,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: const RadialGradient(
                center: Alignment(-0.25, -0.35),
                radius: 0.9,
                colors: [navySoft, navy],
              ),
              boxShadow: [
                BoxShadow(
                  color: navy.withValues(alpha: 0.22),
                  blurRadius: 18,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: Icon(
              isError ? Icons.close_rounded : Icons.check_rounded,
              color: accent,
              size: size * 0.52,
            ),
          ),
        ],
      ),
    );
  }
}
