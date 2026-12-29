import 'package:material_ui/material_ui.dart';
import '../models/user_model.dart';
import '../services/api_service.dart';
import 'state_views.dart';

class EditProfileDialog extends StatefulWidget {
  final ApiService apiService;
  final VisoraUser user;

  const EditProfileDialog({
    super.key,
    required this.apiService,
    required this.user,
  });

  @override
  State<EditProfileDialog> createState() => _EditProfileDialogState();
}

class _EditProfileDialogState extends State<EditProfileDialog> {
  static final _phoneRegex = RegExp(r'^\+?[0-9\s\-()]{7,20}$');

  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _unitCtrl;
  late final TextEditingController _blockCtrl;
  late final TextEditingController _emergencyCtrl;
  late final TextEditingController _badgeCtrl;
  late final TextEditingController _avatarCtrl;

  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.user.name);
    _phoneCtrl = TextEditingController(text: widget.user.phone);
    _unitCtrl = TextEditingController(text: widget.user.unitNumber);
    _blockCtrl = TextEditingController(text: widget.user.block);
    _emergencyCtrl = TextEditingController(text: widget.user.emergencyContact);
    _badgeCtrl = TextEditingController(text: widget.user.badgeNumber);
    _avatarCtrl = TextEditingController(text: widget.user.avatarUrl);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _unitCtrl.dispose();
    _blockCtrl.dispose();
    _emergencyCtrl.dispose();
    _badgeCtrl.dispose();
    _avatarCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final updated = await widget.apiService.updateProfile(
        name: _nameCtrl.text.trim(),
        phone: _phoneCtrl.text.trim(),
        unitNumber: _unitCtrl.text.trim(),
        block: _blockCtrl.text.trim(),
        emergencyContact: _emergencyCtrl.text.trim(),
        badgeNumber: _badgeCtrl.text.trim(),
        avatarUrl: _avatarCtrl.text.trim(),
      );
      if (mounted) Navigator.of(context).pop(updated);
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString().replaceFirst('Exception: ', '');
          _saving = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isResident = widget.user.role == 'resident';
    final isGuard = widget.user.role == 'guard';

    return AlertDialog(
      title: const Text('Edit Profile'),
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
                    labelText: 'Full Name',
                    prefixIcon: Icon(Icons.person_outline_rounded),
                  ),
                  validator: (v) {
                    if (v == null || v.trim().length < 2) {
                      return 'Name must be at least 2 characters';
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
                  validator: (v) {
                    final t = v?.trim() ?? '';
                    if (t.isNotEmpty && !_phoneRegex.hasMatch(t)) {
                      return 'Enter a valid phone number (7-20 digits)';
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
                        decoration: InputDecoration(
                          labelText: isResident ? 'Apartment / Unit' : 'Unit / Gate ID',
                        ),
                        validator: (v) {
                          if (isResident && (v == null || v.trim().isEmpty)) {
                            return 'Apartment number is required';
                          }
                          return null;
                        },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _blockCtrl,
                        decoration: const InputDecoration(labelText: 'Block / Zone'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _emergencyCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'Emergency Contact (Optional)',
                    prefixIcon: Icon(Icons.emergency_outlined),
                  ),
                  validator: (v) {
                    final t = v?.trim() ?? '';
                    if (t.isNotEmpty && !_phoneRegex.hasMatch(t)) {
                      return 'Enter a valid emergency contact number';
                    }
                    return null;
                  },
                ),
                if (isGuard) ...[
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _badgeCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Guard Badge Number',
                      prefixIcon: Icon(Icons.badge_outlined),
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                TextFormField(
                  controller: _avatarCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Profile Photo URL (Optional)',
                    prefixIcon: Icon(Icons.image_outlined),
                  ),
                  validator: (v) {
                    final t = v?.trim() ?? '';
                    if (t.isNotEmpty &&
                        !t.startsWith('https://') &&
                        !t.startsWith('http://') &&
                        !t.startsWith('data:image/')) {
                      return 'Enter a valid http(s) image URL';
                    }
                    return null;
                  },
                ),
              ],
            ),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _saving ? null : () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _saving ? null : _save,
          child: _saving
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : const Text('Save Changes'),
        ),
      ],
    );
  }
}
