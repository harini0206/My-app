import 'package:material_ui/material_ui.dart';
import '../models/parking_model.dart';
import '../models/user_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class ParkingDialog extends StatefulWidget {
  final ApiService apiService;
  final VisoraUser user;

  const ParkingDialog({
    super.key,
    required this.apiService,
    required this.user,
  });

  @override
  State<ParkingDialog> createState() => _ParkingDialogState();
}

class _ParkingDialogState extends State<ParkingDialog> {
  ParkingSlotsPage _data = const ParkingSlotsPage();
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await widget.apiService.getParkingSlots();
      if (mounted) setState(() => _data = page);
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _allocate(ParkingSlotItem slot) async {
    final vehicleCtrl = TextEditingController();
    final formKey = GlobalKey<FormState>();
    String? dialogError;

    final allocated = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Allocate Slot ${slot.slotCode}'),
          content: Form(
            key: formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (dialogError != null) ...[
                  AppErrorBanner(message: dialogError!),
                  const SizedBox(height: 10),
                ],
                TextFormField(
                  controller: vehicleCtrl,
                  textCapitalization: TextCapitalization.characters,
                  decoration: const InputDecoration(
                    labelText: 'Vehicle Number (e.g. KA01AB1234)',
                  ),
                  validator: (v) {
                    final t = v?.trim() ?? '';
                    if (t.length < 3) return 'Enter a valid vehicle number';
                    return null;
                  },
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(
              onPressed: () async {
                if (!(formKey.currentState?.validate() ?? false)) return;
                try {
                  await widget.apiService.allocateParkingSlot(
                    slotId: slot.id,
                    vehicleNumber: vehicleCtrl.text.trim(),
                    ownerType: widget.user.role == 'resident' ? 'resident' : 'visitor',
                    unitNumber: widget.user.unitNumber,
                  );
                  if (ctx.mounted) Navigator.pop(ctx, true);
                } catch (e) {
                  setDialogState(() {
                    dialogError = e.toString().replaceFirst('Exception: ', '');
                  });
                }
              },
              child: const Text('Allocate'),
            ),
          ],
        ),
      ),
    );
    if (allocated == true) {
      await _load();
    }
  }

  Future<void> _release(ParkingSlotItem slot) async {
    try {
      await widget.apiService.releaseParkingSlot(slot.id);
      await _load();
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(
        'Parking Slots (${_data.summary.available} / ${_data.summary.total} free)',
      ),
      content: SizedBox(
        width: 460,
        height: 390,
        child: _loading
            ? const AppLoadingState(message: 'Loading parking slots...')
            : _error != null
                ? AppErrorBanner(message: _error!, onRetry: _load)
                : _data.slots.isEmpty
                    ? const AppEmptyState(
                        icon: Icons.local_parking_outlined,
                        title: 'No parking slots configured',
                        subtitle: 'Administrators can add visitor and resident parking slots.',
                      )
                    : ListView.separated(
                        itemCount: _data.slots.length,
                        separatorBuilder: (_, _) => const Divider(height: 1),
                        itemBuilder: (context, index) {
                          final slot = _data.slots[index];
                          final isFree = slot.status == 'available';
                          return ListTile(
                            leading: Icon(
                              Icons.local_parking_rounded,
                              color: isFree ? VisoraColors.success : VisoraColors.warning,
                            ),
                            title: Text('${slot.slotCode} • ${slot.zone}'),
                            subtitle: Text(
                              isFree
                                  ? '${slot.slotType.toUpperCase()} • Available'
                                  : 'Occupied by ${slot.vehicleNumber}',
                            ),
                            trailing: isFree
                                ? FilledButton.tonal(
                                    onPressed: () => _allocate(slot),
                                    child: const Text('Park'),
                                  )
                                : slot.status == 'occupied'
                                    ? OutlinedButton(
                                        onPressed: () => _release(slot),
                                        child: const Text('Release'),
                                      )
                                    : null,
                          );
                        },
                      ),
      ),
      actions: [
        FilledButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Close'),
        ),
      ],
    );
  }
}
