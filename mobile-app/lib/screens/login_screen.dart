import 'package:material_ui/material_ui.dart';
import '../models/user_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/auth_dialogs.dart';
import '../widgets/state_views.dart';
import '../widgets/visora_logo.dart';

class LoginScreen extends StatefulWidget {
  final ApiService apiService;
  final ValueChanged<VisoraUser> onAuthenticated;
  final ThemeMode themeMode;
  final VoidCallback onToggleTheme;

  const LoginScreen({
    super.key,
    required this.apiService,
    required this.onAuthenticated,
    required this.themeMode,
    required this.onToggleTheme,
  });

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  static final _emailRegex = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController(text: 'resident@visora.app');
  final _passwordController = TextEditingController(text: 'Visora@123');
  final _confirmPasswordController = TextEditingController();
  final _unitController = TextEditingController();

  bool _isRegisterMode = false;
  String _selectedRole = 'resident';
  bool _loading = false;
  bool _obscurePassword = true;
  String? _error;

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _unitController.dispose();
    super.dispose();
  }

  String? _validatePassword(String? value) {
    final pwd = value ?? '';
    if (!_isRegisterMode) {
      if (pwd.length < 6) return 'Password must be at least 6 characters';
      return null;
    }
    if (pwd.length < 8) return 'Password must be at least 8 characters';
    if (!RegExp(r'[A-Z]').hasMatch(pwd)) return 'Include at least one uppercase letter';
    if (!RegExp(r'[a-z]').hasMatch(pwd)) return 'Include at least one lowercase letter';
    if (!RegExp(r'[0-9]').hasMatch(pwd)) return 'Include at least one number';
    if (!RegExp(r'[!@#$%^&*(),.?":{}|<>_\-+=~`\[\]\\/;]').hasMatch(pwd)) {
      return 'Include at least one special character';
    }
    return null;
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final VisoraUser user;
      if (_isRegisterMode) {
        user = await widget.apiService.register(
          name: _nameController.text.trim(),
          email: _emailController.text.trim(),
          password: _passwordController.text,
          role: _selectedRole,
          unitNumber: _unitController.text.trim(),
        );
      } else {
        user = await widget.apiService.login(
          _emailController.text.trim(),
          _passwordController.text,
        );
      }
      widget.onAuthenticated(user);
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  void _switchMode(bool registerMode) {
    setState(() {
      _isRegisterMode = registerMode;
      _error = null;
      _formKey.currentState?.reset();
      if (registerMode) {
        _emailController.clear();
        _passwordController.clear();
        _confirmPasswordController.clear();
      } else {
        _emailController.text = 'resident@visora.app';
        _passwordController.text = 'Visora@123';
      }
    });
  }

  void _fillDemo(String email) {
    setState(() {
      _isRegisterMode = false;
      _emailController.text = email;
      _passwordController.text = 'Visora@123';
      _error = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final isWide = constraints.maxWidth >= 860;
            return Stack(
              children: [
                Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(24),
                    child: ConstrainedBox(
                      constraints: BoxConstraints(maxWidth: isWide ? 940 : 440),
                      child: isWide
                          ? Row(
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                Expanded(child: _HeroPanel()),
                                const SizedBox(width: 28),
                                Expanded(child: _buildFormCard(context)),
                              ],
                            )
                          : _buildFormCard(context),
                    ),
                  ),
                ),
                Positioned(
                  top: 12,
                  right: 12,
                  child: IconButton.filledTonal(
                    tooltip: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
                    onPressed: widget.onToggleTheme,
                    icon: Icon(isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildFormCard(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const VisoraLogo(),
              const SizedBox(height: 20),
              SegmentedButton<bool>(
                segments: const [
                  ButtonSegment<bool>(value: false, label: Text('Sign In')),
                  ButtonSegment<bool>(value: true, label: Text('Create Account')),
                ],
                selected: {_isRegisterMode},
                onSelectionChanged: (selection) => _switchMode(selection.first),
              ),
              const SizedBox(height: 18),
              Text(
                _isRegisterMode ? 'Join your neighbourhood' : 'Welcome back',
                style: textTheme.titleLarge,
              ),
              const SizedBox(height: 4),
              Text(
                _isRegisterMode
                    ? 'Create a secure resident or guard account.'
                    : 'Sign in to manage neighbourhood passes and gate logs.',
                style: textTheme.bodyMedium,
              ),
              const SizedBox(height: 18),
              if (_error != null) ...[
                AppErrorBanner(message: _error!),
                const SizedBox(height: 14),
              ],
              if (_isRegisterMode) ...[
                TextFormField(
                  controller: _nameController,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    labelText: 'Full Name',
                    prefixIcon: Icon(Icons.person_outline_rounded),
                  ),
                  validator: (v) {
                    if (v == null || v.trim().length < 2) {
                      return 'Enter your full name';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
              ],
              TextFormField(
                controller: _emailController,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(
                  labelText: 'Email Address',
                  prefixIcon: Icon(Icons.email_outlined),
                ),
                validator: (value) {
                  final text = value?.trim() ?? '';
                  if (!_emailRegex.hasMatch(text)) {
                    return 'Enter a valid email address';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),
              if (_isRegisterMode) ...[
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _selectedRole,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Role'),
                        items: const [
                          DropdownMenuItem(value: 'resident', child: Text('Resident')),
                          DropdownMenuItem(value: 'guard', child: Text('Guard')),
                        ],
                        onChanged: (v) => setState(() => _selectedRole = v ?? 'resident'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _unitController,
                        decoration: InputDecoration(
                          labelText: _selectedRole == 'resident' ? 'Unit (e.g. A-402)' : 'Gate ID',
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
              ],
              TextFormField(
                controller: _passwordController,
                obscureText: _obscurePassword,
                textInputAction: _isRegisterMode ? TextInputAction.next : TextInputAction.done,
                onFieldSubmitted: _isRegisterMode ? null : (_) => _submit(),
                decoration: InputDecoration(
                  labelText: 'Password',
                  prefixIcon: const Icon(Icons.lock_outline_rounded),
                  suffixIcon: IconButton(
                    tooltip: _obscurePassword ? 'Show password' : 'Hide password',
                    onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                    icon: Icon(
                      _obscurePassword ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                    ),
                  ),
                ),
                validator: _validatePassword,
              ),
              if (_isRegisterMode) ...[
                const SizedBox(height: 12),
                TextFormField(
                  controller: _confirmPasswordController,
                  obscureText: _obscurePassword,
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: (_) => _submit(),
                  decoration: const InputDecoration(
                    labelText: 'Confirm Password',
                    prefixIcon: Icon(Icons.lock_reset_rounded),
                  ),
                  validator: (value) {
                    if (value != _passwordController.text) {
                      return 'Passwords do not match';
                    }
                    return null;
                  },
                ),
              ],
              const SizedBox(height: 8),
              if (!_isRegisterMode)
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(
                    onPressed: _loading
                        ? null
                        : () async {
                            final msg = await showDialog<String>(
                              context: context,
                              builder: (_) => ForgotPasswordDialog(
                                apiService: widget.apiService,
                                initialEmail: _emailController.text.trim(),
                              ),
                            );
                            if (msg != null && context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text(msg)),
                              );
                            }
                          },
                    child: const Text('Forgot Password?'),
                  ),
                ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: _loading ? null : _submit,
                child: _loading
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : Text(_isRegisterMode ? 'Register Account' : 'Sign In'),
              ),
              if (!_isRegisterMode) ...[
                const SizedBox(height: 18),
                Text(
                  'Quick Demo Accounts',
                  textAlign: TextAlign.center,
                  style: textTheme.bodyMedium?.copyWith(fontSize: 12),
                ),
                const SizedBox(height: 10),
                Wrap(
                  alignment: WrapAlignment.center,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    OutlinedButton.icon(
                      onPressed: () => _fillDemo('resident@visora.app'),
                      icon: const Icon(Icons.home_outlined, size: 17),
                      label: const Text('Resident'),
                    ),
                    OutlinedButton.icon(
                      onPressed: () => _fillDemo('guard@visora.app'),
                      icon: const Icon(Icons.security_outlined, size: 17),
                      label: const Text('Guard'),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _HeroPanel extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(32),
      decoration: BoxDecoration(
        gradient: VisoraColors.brandGradient,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: VisoraColors.royalBlue.withValues(alpha: 0.25),
            blurRadius: 24,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.verified_user_rounded, color: VisoraColors.pureWhite, size: 42),
          SizedBox(height: 20),
          Text(
            'Smart Gate Security for Modern Communities',
            style: TextStyle(
              color: VisoraColors.pureWhite,
              fontSize: 26,
              fontWeight: FontWeight.w800,
              height: 1.2,
            ),
          ),
          SizedBox(height: 14),
          Text(
            'Pre-approve guests in seconds, verify 6-character passes at the gate, and keep every resident informed in real time.',
            style: TextStyle(
              color: Color(0xFFE0E7FF),
              fontSize: 15,
              height: 1.5,
            ),
          ),
          SizedBox(height: 24),
          _HeroFeature(icon: Icons.qr_code_2_rounded, text: 'Instant 6-character visitor pass codes'),
          SizedBox(height: 10),
          _HeroFeature(icon: Icons.bolt_rounded, text: 'One-tap walk-in approvals for residents'),
          SizedBox(height: 10),
          _HeroFeature(icon: Icons.devices_rounded, text: 'Seamless across Android, tablet, and web'),
        ],
      ),
    );
  }
}

class _HeroFeature extends StatelessWidget {
  final IconData icon;
  final String text;

  const _HeroFeature({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, color: VisoraColors.pureWhite, size: 18),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(color: VisoraColors.pureWhite, fontWeight: FontWeight.w500),
          ),
        ),
      ],
    );
  }
}
