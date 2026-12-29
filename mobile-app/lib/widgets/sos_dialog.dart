import 'package:material_ui/material_ui.dart';
import '../models/sos_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class SosDialog extends StatefulWidget {
  final ApiService apiService;
  final String defaultLocationLabel;

  const SosDialog({
    super.key,
    required this.apiService,
    required this.defaultLocationLabel,
  });

  @override
  State<SosDialog> createState() => _SosDialogState();
}

class _SosDialogState extends State<SosDialog> {
  final _notesCtrl = TextEditingController();
  String _emergencyType = 'security';
  bool _shareLocation = true;
  bool _confirmed = false;
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendSos() async {
    if (!_confirmed) {
      setState(() => _error = 'Please confirm this is a real emergency before sending.');
      return;
    }

    setState(() {
      _sending = true;
      _error = null;
    });

    try {
      final created = await widget.apiService.triggerSos(
        emergencyType: _emergencyType,
        notes: _notesCtrl.text.trim(),
        permissionGranted: _shareLocation,
        addressLabel: _shareLocation ? widget.defaultLocationLabel : '',
      );
      if (mounted) {
        Navigator.of(context).pop<SosAlertItem>(created);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString().replaceFirst('Exception: ', '');
          _sending = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Row(
        children: [
          Icon(Icons.sos_rounded, color: VisoraColors.danger, size: 28),
          SizedBox(width: 10),
          Text('Emergency SOS'),
        ],
      ),
      content: SizedBox(
        width: 400,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_error != null) ...[
                AppErrorBanner(message: _error!),
                const SizedBox(height: 12),
              ],
              DropdownButtonFormField<String>(
                initialValue: _emergencyType,
                isExpanded: true,
                decoration: const InputDecoration(
                  labelText: 'Emergency Type',
                  prefixIcon: Icon(Icons.emergency_outlined),
                ),
                items: const [
                  DropdownMenuItem(value: 'medical', child: Text('Medical Emergency')),
                  DropdownMenuItem(value: 'fire', child: Text('Fire / Hazard')),
                  DropdownMenuItem(value: 'security', child: Text('Security Threat')),
                  DropdownMenuItem(value: 'intruder', child: Text('Intruder Alert')),
                  DropdownMenuItem(value: 'other', child: Text('Other Emergency')),
                ],
                onChanged: (v) => setState(() => _emergencyType = v ?? 'security'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _notesCtrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Details for Responders (Optional)',
                  prefixIcon: Icon(Icons.notes_outlined),
                ),
              ),
              const SizedBox(height: 10),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Share Unit / Location'),
                subtitle: Text(
                  _shareLocation
                      ? 'Location: ${widget.defaultLocationLabel}'
                      : 'Location permission withheld',
                ),
                value: _shareLocation,
                onChanged: (v) => setState(() => _shareLocation = v),
              ),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                value: _confirmed,
                onChanged: (v) => setState(() => _confirmed = v ?? false),
                title: const Text(
                  'Confirm emergency alert to Guards & Admins',
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _sending ? null : () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton.icon(
          onPressed: _sending ? null : _sendSos,
          style: FilledButton.styleFrom(
            backgroundColor: VisoraColors.danger,
            foregroundColor: VisoraColors.pureWhite,
          ),
          icon: _sending
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : const Icon(Icons.warning_amber_rounded, size: 18),
          label: const Text('Send SOS'),
        ),
      ],
    );
  }
}
