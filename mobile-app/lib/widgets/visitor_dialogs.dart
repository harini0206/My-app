import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../models/visitor_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class CreateVisitorDialog extends StatefulWidget {
  final ApiService apiService;
  final bool isResident;
  final String defaultUnit;
  final String defaultHost;

  const CreateVisitorDialog({
    super.key,
    required this.apiService,
    required this.isResident,
    required this.defaultUnit,
    this.defaultHost = '',
  });

  @override
  State<CreateVisitorDialog> createState() => _CreateVisitorDialogState();
}

class _CreateVisitorDialogState extends State<CreateVisitorDialog> {
  static final _phoneRegex = RegExp(r'^\+?[0-9\s\-()]{7,20}$');
  static final _vehicleRegex = RegExp(r'^[A-Za-z0-9\s-]{3,20}$');

  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  late final TextEditingController _unitCtrl;
  late final TextEditingController _hostCtrl;
  final _vehicleCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  String _purpose = 'guest';
  String _arrivalWindow = 'now';
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _unitCtrl = TextEditingController(text: widget.defaultUnit);
    _hostCtrl = TextEditingController(text: widget.defaultHost);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _unitCtrl.dispose();
    _hostCtrl.dispose();
    _vehicleCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  DateTime _resolveExpectedAt() {
    final now = DateTime.now();
    return switch (_arrivalWindow) {
      '1h' => now.add(const Duration(hours: 1)),
      '3h' => now.add(const Duration(hours: 3)),
      'tomorrow' => now.add(const Duration(days: 1)),
      _ => now,
    };
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      final created = await widget.apiService.createVisitor(
        visitorName: _nameCtrl.text.trim(),
        visitorPhone: _phoneCtrl.text.trim(),
        purpose: _purpose,
        unitNumber: _unitCtrl.text.trim(),
        hostName: _hostCtrl.text.trim(),
        expectedAt: _resolveExpectedAt(),
        vehicleNumber: _vehicleCtrl.text.trim(),
        notes: _notesCtrl.text.trim(),
      );
      if (mounted) Navigator.of(context).pop(created);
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
      title: Text(widget.isResident ? 'Pre-Approve Visitor' : 'Log Walk-In Visitor'),
      content: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 460),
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
                  controller: _nameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Visitor Name',
                    prefixIcon: Icon(Icons.person_outline_rounded),
                  ),
                  textInputAction: TextInputAction.next,
                  validator: (v) {
                    if (v == null || v.trim().length < 2) {
                      return 'Enter a valid visitor name';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'Phone Number',
                    prefixIcon: Icon(Icons.phone_outlined),
                  ),
                  textInputAction: TextInputAction.next,
                  validator: (v) {
                    final t = v?.trim() ?? '';
                    if (!_phoneRegex.hasMatch(t)) {
                      return 'Enter a valid phone number';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _unitCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Apartment / Unit',
                          prefixIcon: Icon(Icons.home_outlined),
                        ),
                        validator: (v) {
                          if (v == null || v.trim().isEmpty) {
                            return 'Apartment is required';
                          }
                          return null;
                        },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _hostCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Host Name',
                          prefixIcon: Icon(Icons.badge_outlined),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _purpose,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Visit Purpose'),
                        items: const [
                          DropdownMenuItem(value: 'guest', child: Text('Guest')),
                          DropdownMenuItem(value: 'delivery', child: Text('Delivery')),
                          DropdownMenuItem(value: 'maintenance', child: Text('Maintenance')),
                          DropdownMenuItem(value: 'cab', child: Text('Cab / Taxi')),
                          DropdownMenuItem(value: 'other', child: Text('Other')),
                        ],
                        onChanged: (v) => setState(() => _purpose = v ?? 'guest'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _arrivalWindow,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Expected Arrival'),
                        items: const [
                          DropdownMenuItem(value: 'now', child: Text('Arriving Now')),
                          DropdownMenuItem(value: '1h', child: Text('In 1 Hour')),
                          DropdownMenuItem(value: '3h', child: Text('In 3 Hours')),
                          DropdownMenuItem(value: 'tomorrow', child: Text('Tomorrow')),
                        ],
                        onChanged: (v) => setState(() => _arrivalWindow = v ?? 'now'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _vehicleCtrl,
                  textCapitalization: TextCapitalization.characters,
                  decoration: const InputDecoration(
                    labelText: 'Vehicle Number (Optional)',
                    prefixIcon: Icon(Icons.directions_car_outlined),
                  ),
                  validator: (v) {
                    final t = v?.trim() ?? '';
                    if (t.isNotEmpty && !_vehicleRegex.hasMatch(t)) {
                      return 'Enter a valid vehicle number (3-20 chars)';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _notesCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Notes (Optional)',
                    prefixIcon: Icon(Icons.notes_outlined),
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
              : const Text('Create Pass'),
        ),
      ],
    );
  }
}

class VerifyPassDialog extends StatefulWidget {
  final ApiService apiService;

  const VerifyPassDialog({super.key, required this.apiService});

  @override
  State<VerifyPassDialog> createState() => _VerifyPassDialogState();
}

class _VerifyPassDialogState extends State<VerifyPassDialog> {
  final _formKey = GlobalKey<FormState>();
  final _codeCtrl = TextEditingController();
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _codeCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      final verified = await widget.apiService.verifyPassCode(_codeCtrl.text.trim());
      if (mounted) Navigator.of(context).pop<VisitorLogItem>(verified);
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
      title: const Text('Verify Gate Pass'),
      content: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 380),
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
                controller: _codeCtrl,
                textCapitalization: TextCapitalization.characters,
                decoration: const InputDecoration(
                  labelText: 'Pass Code or QR Payload',
                  hintText: 'e.g. VSR402 or visora://pass?...',
                  prefixIcon: Icon(Icons.qr_code_scanner_rounded),
                ),
                validator: (v) {
                  if (v == null || v.trim().length < 6) {
                    return 'Enter the 6-character pass code or QR payload';
                  }
                  return null;
                },
              ),
            ],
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
              : const Text('Verify & Check In'),
        ),
      ],
    );
  }
}

class QrPassDialog extends StatefulWidget {
  final ApiService apiService;
  final VisitorLogItem visitor;

  const QrPassDialog({
    super.key,
    required this.apiService,
    required this.visitor,
  });

  @override
  State<QrPassDialog> createState() => _QrPassDialogState();
}

class _QrPassDialogState extends State<QrPassDialog> {
  QrPassData? _qrPass;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadQr();
  }

  Future<void> _loadQr() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await widget.apiService.generateQrPass(widget.visitor.id);
      if (mounted) setState(() => _qrPass = data);
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text('Gate QR Pass • ${widget.visitor.visitorName}'),
      content: SizedBox(
        width: 340,
        child: _loading
            ? const SizedBox(
                height: 180,
                child: Center(child: CircularProgressIndicator()),
              )
            : _error != null
                ? AppErrorBanner(message: _error!, onRetry: _loadQr)
                : Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: VisoraColors.pureWhite,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: SizedBox(
                          width: 190,
                          height: 190,
                          child: QrImageView(
                            data: _qrPass!.qrData,
                            version: QrVersions.auto,
                            size: 190,
                          ),
                        ),
                      ),
                      const SizedBox(height: 14),
                      Text(
                        'Pass Code: ${_qrPass!.passCode}',
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Single-use • Expires: ${_qrPass!.qrExpiresAt}',
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 12),
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
      ),
      actions: [
        if (_qrPass != null)
          TextButton.icon(
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: _qrPass!.qrData));
              if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('QR pass payload copied')),
                );
              }
            },
            icon: const Icon(Icons.copy_rounded, size: 18),
            label: const Text('Copy Payload'),
          ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Done'),
        ),
      ],
    );
  }
}
