import 'package:material_ui/material_ui.dart';
import '../theme/app_theme.dart';

class StatusBadge extends StatelessWidget {
  final String status;

  const StatusBadge({super.key, required this.status});

  @override
  Widget build(BuildContext context) {
    final (Color bg, Color fg, String label) = switch (status) {
      'checked_in' => (
          VisoraColors.success.withValues(alpha: 0.16),
          VisoraColors.success,
          'Checked In',
        ),
      'approved' => (
          VisoraColors.royalBlue.withValues(alpha: 0.16),
          VisoraColors.royalBlue,
          'Approved',
        ),
      'pending' => (
          VisoraColors.warning.withValues(alpha: 0.16),
          VisoraColors.warning,
          'Pending',
        ),
      'denied' => (
          VisoraColors.danger.withValues(alpha: 0.16),
          VisoraColors.danger,
          'Denied',
        ),
      'checked_out' => (
          VisoraColors.electricPurple.withValues(alpha: 0.16),
          VisoraColors.electricPurple,
          'Checked Out',
        ),
      _ => (
          Colors.grey.withValues(alpha: 0.16),
          Colors.grey,
          status.replaceAll('_', ' '),
        ),
    };

    return Semantics(
      label: 'Visitor status: $label',
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: fg.withValues(alpha: 0.35)),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: fg,
            fontSize: 12,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}
