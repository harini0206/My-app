import 'package:material_ui/material_ui.dart';
import '../models/incident_model.dart';
import '../services/api_service.dart';
import 'state_views.dart';

class ReportIncidentDialog extends StatefulWidget {
  final ApiService apiService;
  final String defaultLocation;

  const ReportIncidentDialog({
    super.key,
    required this.apiService,
    required this.defaultLocation,
  });

  @override
  State<ReportIncidentDialog> createState() => _ReportIncidentDialogState();
}

class _ReportIncidentDialogState extends State<ReportIncidentDialog> {
  final _formKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  late final TextEditingController _locCtrl;
  final _photoUrlCtrl = TextEditingController();
  String _category = 'suspicious_activity';
  String _severity = 'medium';
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _locCtrl = TextEditingController(text: widget.defaultLocation);
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _locCtrl.dispose();
    _photoUrlCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      final created = await widget.apiService.createIncident(
        title: _titleCtrl.text.trim(),
        description: _descCtrl.text.trim(),
        category: _category,
        severity: _severity,
        location: _locCtrl.text.trim(),
        photoUrl: _photoUrlCtrl.text.trim(),
      );
      if (mounted) Navigator.of(context).pop<IncidentItem>(created);
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString().replaceFirst('Exception: ', '');
          _submitting = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Report Security Incident'),
      content: SizedBox(
        width: 440,
        child: SingleChildScrollView(
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (_error != null) ...[
                  AppErrorBanner(message: _error!),
                  const SizedBox(height: 12),
                ],
                TextFormField(
                  controller: _titleCtrl,
                  decoration: const InputDecoration(labelText: 'Incident Title'),
                  validator: (v) {
                    if (v == null || v.trim().length < 3) {
                      return 'Title must be at least 3 characters';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _descCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Description'),
                  validator: (v) {
                    if (v == null || v.trim().length < 5) {
                      return 'Description must be at least 5 characters';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _category,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Category'),
                        items: const [
                          DropdownMenuItem(value: 'unauthorized_entry', child: Text('Unauthorized Entry')),
                          DropdownMenuItem(value: 'parking_violation', child: Text('Parking Violation')),
                          DropdownMenuItem(value: 'property_damage', child: Text('Property Damage')),
                          DropdownMenuItem(value: 'noise_disturbance', child: Text('Noise Disturbance')),
                          DropdownMenuItem(value: 'suspicious_activity', child: Text('Suspicious Activity')),
                          DropdownMenuItem(value: 'safety_hazard', child: Text('Safety Hazard')),
                          DropdownMenuItem(value: 'other', child: Text('Other')),
                        ],
                        onChanged: (v) => setState(() => _category = v ?? 'suspicious_activity'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _severity,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Severity'),
                        items: const [
                          DropdownMenuItem(value: 'low', child: Text('Low')),
                          DropdownMenuItem(value: 'medium', child: Text('Medium')),
                          DropdownMenuItem(value: 'high', child: Text('High')),
                          DropdownMenuItem(value: 'critical', child: Text('Critical')),
                        ],
                        onChanged: (v) => setState(() => _severity = v ?? 'medium'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _locCtrl,
                  decoration: const InputDecoration(labelText: 'Location'),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _photoUrlCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Photo URL (Optional)',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _submitting ? null : () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _submitting ? null : _submit,
          child: _submitting
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : const Text('Submit Report'),
        ),
      ],
    );
  }
}
