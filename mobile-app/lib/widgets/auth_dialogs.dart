import 'package:material_ui/material_ui.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class ForgotPasswordDialog extends StatefulWidget {
  final ApiService apiService;
  final String initialEmail;

  const ForgotPasswordDialog({
    super.key,
    required this.apiService,
    this.initialEmail = '',
  });

  @override
  State<ForgotPasswordDialog> createState() => _ForgotPasswordDialogState();
}

class _ForgotPasswordDialogState extends State<ForgotPasswordDialog> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _emailCtrl;
  final _tokenCtrl = TextEditingController();
  final _newPwdCtrl = TextEditingController();

  bool _resetStep = false;
  bool _submitting = false;
  String? _error;
  String? _success;

  @override
  void initState() {
    super.initState();
    _emailCtrl = TextEditingController(text: widget.initialEmail);
  }

  @override
  void dispose() {
    _emailCtrl.dispose();
    _tokenCtrl.dispose();
    _newPwdCtrl.dispose();
    super.dispose();
  }

  Future<void> _requestReset() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
      _success = null;
    });
    try {
      final msg = await widget.apiService.forgotPassword(_emailCtrl.text.trim());
      if (mounted) {
        setState(() {
          _success = msg;
          _resetStep = true;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _submitReset() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
      _success = null;
    });
    try {
      final msg = await widget.apiService.resetPassword(
        token: _tokenCtrl.text.trim(),
        password: _newPwdCtrl.text,
      );
      if (mounted) {
        Navigator.of(context).pop(msg);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(_resetStep ? 'Enter Reset Token' : 'Forgot Password'),
      content: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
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
                if (_success != null) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: VisoraColors.success.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      _success!,
                      style: const TextStyle(color: VisoraColors.success, fontWeight: FontWeight.w500),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (!_resetStep)
                  TextFormField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(
                      labelText: 'Registered Email',
                      prefixIcon: Icon(Icons.email_outlined),
                    ),
                    validator: (v) {
                      final t = v?.trim() ?? '';
                      if (t.isEmpty || !t.contains('@')) return 'Enter a valid email address';
                      return null;
                    },
                  )
                else ...[
                  TextFormField(
                    controller: _tokenCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Reset Token from Email',
                      prefixIcon: Icon(Icons.vpn_key_outlined),
                    ),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty) ? 'Enter your reset token' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _newPwdCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(
                      labelText: 'New Strong Password',
                      prefixIcon: Icon(Icons.lock_reset_rounded),
                    ),
                    validator: (v) {
                      final p = v ?? '';
                      if (p.length < 8) return 'Password must be at least 8 characters';
                      if (!RegExp(r'[A-Z]').hasMatch(p)) return 'Include an uppercase letter';
                      if (!RegExp(r'[0-9]').hasMatch(p)) return 'Include a number';
                      if (!RegExp(r'[!@#$%^&*(),.?":{}|<>_\-+=~`\[\]\\/;]').hasMatch(p)) {
                        return 'Include a special character';
                      }
                      return null;
                    },
                  ),
                ],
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
        if (!_resetStep)
          TextButton(
            onPressed: _submitting ? null : () => setState(() => _resetStep = true),
            child: const Text('Have a token?'),
          ),
        FilledButton(
          onPressed: _submitting ? null : (_resetStep ? _submitReset : _requestReset),
          child: _submitting
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : Text(_resetStep ? 'Reset Password' : 'Send Reset Link'),
        ),
      ],
    );
  }
}
