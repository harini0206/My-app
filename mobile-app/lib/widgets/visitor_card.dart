import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import '../models/visitor_model.dart';
import '../theme/app_theme.dart';
import 'status_badge.dart';

class VisitorCard extends StatelessWidget {
  final VisitorLogItem visitor;
  final bool isGuardOrAdmin;
  final void Function(String status) onStatusUpdate;
  final VoidCallback? onShowQr;

  const VisitorCard({
    super.key,
    required this.visitor,
    required this.isGuardOrAdmin,
    required this.onStatusUpdate,
    this.onShowQr,
  });

  IconData _purposeIcon(String purpose) {
    return switch (purpose) {
      'delivery' => Icons.local_shipping_outlined,
      'maintenance' => Icons.build_outlined,
      'cab' => Icons.local_taxi_outlined,
      _ => Icons.person_outline_rounded,
    };
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    gradient: VisoraColors.brandGradient,
                    borderRadius: BorderRadius.circular(11),
                  ),
                  child: Icon(
                    _purposeIcon(visitor.purpose),
                    color: VisoraColors.pureWhite,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        visitor.visitorName,
                        style: textTheme.titleMedium,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Unit ${visitor.unitNumber} • ${visitor.purpose.toUpperCase()}',
                        style: textTheme.bodyMedium?.copyWith(fontSize: 12.5),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                StatusBadge(status: visitor.status),
              ],
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                _InfoChip(
                  icon: Icons.phone_outlined,
                  label: visitor.visitorPhone,
                ),
                InkWell(
                  borderRadius: BorderRadius.circular(8),
                  onTap: () async {
                    await Clipboard.setData(ClipboardData(text: visitor.passCode));
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('Pass code ${visitor.passCode} copied')),
                      );
                    }
                  },
                  child: Semantics(
                    button: true,
                    label: 'Copy pass code ${visitor.passCode}',
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: VisoraColors.electricPurple.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: VisoraColors.electricPurple.withValues(alpha: 0.3),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.qr_code_2_rounded,
                            size: 15,
                            color: VisoraColors.electricPurple,
                          ),
                          const SizedBox(width: 6),
                          Text(
                            visitor.passCode,
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.1,
                              color: VisoraColors.electricPurple,
                              fontSize: 12.5,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                if (visitor.vehicleNumber.isNotEmpty)
                  _InfoChip(
                    icon: Icons.directions_car_outlined,
                    label: visitor.vehicleNumber,
                  ),
                if (visitor.formattedDuration.isNotEmpty)
                  _InfoChip(
                    icon: Icons.timer_outlined,
                    label: 'Duration: ${visitor.formattedDuration}',
                  ),
                if (visitor.hostName.isNotEmpty)
                  _InfoChip(
                    icon: Icons.home_outlined,
                    label: 'Host: ${visitor.hostName}',
                  ),
              ],
            ),
            if (visitor.notes.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(
                visitor.notes,
                style: textTheme.bodyMedium?.copyWith(fontSize: 13),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                if (visitor.status == 'pending') ...[
                  FilledButton.icon(
                    onPressed: () => onStatusUpdate('approved'),
                    icon: const Icon(Icons.check_rounded, size: 18),
                    label: const Text('Approve'),
                  ),
                  OutlinedButton.icon(
                    onPressed: () => onStatusUpdate('denied'),
                    icon: const Icon(Icons.close_rounded, size: 18),
                    label: const Text('Deny'),
                  ),
                ],
                if (visitor.status == 'approved' && onShowQr != null)
                  OutlinedButton.icon(
                    onPressed: onShowQr,
                    icon: const Icon(Icons.qr_code_2_rounded, size: 18),
                    label: const Text('Show QR'),
                  ),
                if (isGuardOrAdmin && visitor.status == 'approved')
                  FilledButton.icon(
                    onPressed: () => onStatusUpdate('checked_in'),
                    icon: const Icon(Icons.login_rounded, size: 18),
                    label: const Text('Check In'),
                  ),
                if (isGuardOrAdmin && visitor.status == 'checked_in')
                  OutlinedButton.icon(
                    onPressed: () => onStatusUpdate('checked_out'),
                    icon: const Icon(Icons.logout_rounded, size: 18),
                    label: const Text('Check Out'),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _InfoChip extends StatelessWidget {
  final IconData icon;
  final String label;

  const _InfoChip({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Theme.of(context).colorScheme.outline),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: Theme.of(context).textTheme.bodyMedium?.color),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              label,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 12.5),
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }
}
