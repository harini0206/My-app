import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'models/user_model.dart';
import 'screens/home_screen.dart';
import 'screens/login_screen.dart';
import 'services/api_service.dart';
import 'theme/app_theme.dart';
import 'widgets/state_views.dart';

void main() {
  runApp(const VisoraApp());
}

class VisoraApp extends StatefulWidget {
  final ApiService? apiService;

  const VisoraApp({super.key, this.apiService});

  @override
  State<VisoraApp> createState() => _VisoraAppState();
}

class _VisoraAppState extends State<VisoraApp> {
  static const _themeKey = 'visora_theme_mode';

  late final ApiService _apiService = widget.apiService ?? ApiService();
  VisoraUser? _user;
  bool _checkingSession = true;
  ThemeMode _themeMode = ThemeMode.light;

  @override
  void initState() {
    super.initState();
    _initApp();
  }

  Future<void> _initApp() async {
    final prefs = await SharedPreferences.getInstance();
    final savedTheme = prefs.getString(_themeKey);
    if (savedTheme == 'dark') {
      _themeMode = ThemeMode.dark;
    }

    final token = await _apiService.getToken();
    if (token != null) {
      try {
        final user = await _apiService.getMe();
        if (mounted) _user = user;
      } catch (_) {
        await _apiService.clearToken();
      }
    }
    if (mounted) {
      setState(() => _checkingSession = false);
    }
  }

  Future<void> _toggleTheme() async {
    final next = _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    setState(() => _themeMode = next);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_themeKey, next == ThemeMode.dark ? 'dark' : 'light');
  }

  Future<void> _logout() async {
    await _apiService.logout();
    if (mounted) {
      setState(() => _user = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Visora',
      debugShowCheckedModeBanner: false,
      theme: VisoraTheme.light(),
      darkTheme: VisoraTheme.dark(),
      themeMode: _themeMode,
      home: _checkingSession
          ? const Scaffold(
              body: AppLoadingState(message: 'Starting Visora...'),
            )
          : _user == null
              ? LoginScreen(
                  apiService: _apiService,
                  themeMode: _themeMode,
                  onToggleTheme: _toggleTheme,
                  onAuthenticated: (user) => setState(() => _user = user),
                )
              : HomeScreen(
                  user: _user!,
                  apiService: _apiService,
                  themeMode: _themeMode,
                  onToggleTheme: _toggleTheme,
                  onUserUpdated: (updated) => setState(() => _user = updated),
                  onLogout: _logout,
                ),
    );
  }
}
