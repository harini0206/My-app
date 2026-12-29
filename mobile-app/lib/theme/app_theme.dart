import 'package:material_ui/material_ui.dart';

class VisoraColors {
  static const Color royalBlue = Color(0xFF2563EB);
  static const Color deepBlue = Color(0xFF1D4ED8);
  static const Color electricPurple = Color(0xFF7C3AED);
  static const Color deepPurple = Color(0xFF5B21B6);

  static const Color pureWhite = Color(0xFFFFFFFF);
  static const Color lightBackground = Color(0xFFF5F7FF);
  static const Color lightSurface = Color(0xFFFFFFFF);
  static const Color lightBorder = Color(0xFFE2E8F0);
  static const Color lightTextPrimary = Color(0xFF0F172A);
  static const Color lightTextSecondary = Color(0xFF475569);

  static const Color darkBackground = Color(0xFF0B1020);
  static const Color darkSurface = Color(0xFF131A2E);
  static const Color darkSurfaceElevated = Color(0xFF1B2440);
  static const Color darkBorder = Color(0xFF293556);
  static const Color darkTextPrimary = Color(0xFFF8FAFC);
  static const Color darkTextSecondary = Color(0xFF94A3B8);

  static const Color success = Color(0xFF10B981);
  static const Color warning = Color(0xFFF59E0B);
  static const Color danger = Color(0xFFEF4444);
  static const Color info = Color(0xFF0EA5E9);

  static const LinearGradient brandGradient = LinearGradient(
    colors: [royalBlue, electricPurple],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );
}

class VisoraTheme {
  static TextTheme _buildTextTheme(Color primary, Color secondary) {
    return TextTheme(
      headlineMedium: TextStyle(
        fontSize: 26,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
        color: primary,
      ),
      titleLarge: TextStyle(
        fontSize: 20,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.2,
        color: primary,
      ),
      titleMedium: TextStyle(
        fontSize: 16,
        fontWeight: FontWeight.w600,
        color: primary,
      ),
      bodyLarge: TextStyle(
        fontSize: 15,
        fontWeight: FontWeight.w400,
        color: primary,
      ),
      bodyMedium: TextStyle(
        fontSize: 14,
        fontWeight: FontWeight.w400,
        color: secondary,
      ),
      labelLarge: TextStyle(
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: primary,
      ),
    );
  }

  static ThemeData light() {
    const colorScheme = ColorScheme.light(
      primary: VisoraColors.royalBlue,
      onPrimary: VisoraColors.pureWhite,
      secondary: VisoraColors.electricPurple,
      onSecondary: VisoraColors.pureWhite,
      surface: VisoraColors.lightSurface,
      onSurface: VisoraColors.lightTextPrimary,
      error: VisoraColors.danger,
      onError: VisoraColors.pureWhite,
      outline: VisoraColors.lightBorder,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: VisoraColors.lightBackground,
      textTheme: _buildTextTheme(
        VisoraColors.lightTextPrimary,
        VisoraColors.lightTextSecondary,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: VisoraColors.lightSurface,
        foregroundColor: VisoraColors.lightTextPrimary,
        elevation: 0,
        scrolledUnderElevation: 1,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardThemeData(
        color: VisoraColors.lightSurface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: VisoraColors.lightBorder),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: VisoraColors.lightBackground,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: VisoraColors.lightBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: VisoraColors.lightBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: VisoraColors.royalBlue, width: 1.8),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: VisoraColors.danger),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: VisoraColors.royalBlue,
          foregroundColor: VisoraColors.pureWhite,
          minimumSize: const Size(48, 48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(48, 44),
          side: const BorderSide(color: VisoraColors.lightBorder),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: VisoraColors.lightSurface,
        indicatorColor: VisoraColors.royalBlue.withValues(alpha: 0.14),
      ),
      navigationRailTheme: NavigationRailThemeData(
        backgroundColor: VisoraColors.lightSurface,
        indicatorColor: VisoraColors.royalBlue.withValues(alpha: 0.14),
        selectedIconTheme: const IconThemeData(color: VisoraColors.royalBlue),
        selectedLabelTextStyle: const TextStyle(
          color: VisoraColors.royalBlue,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }

  static ThemeData dark() {
    const colorScheme = ColorScheme.dark(
      primary: VisoraColors.royalBlue,
      onPrimary: VisoraColors.pureWhite,
      secondary: VisoraColors.electricPurple,
      onSecondary: VisoraColors.pureWhite,
      surface: VisoraColors.darkSurface,
      onSurface: VisoraColors.darkTextPrimary,
      error: VisoraColors.danger,
      onError: VisoraColors.pureWhite,
      outline: VisoraColors.darkBorder,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: VisoraColors.darkBackground,
      textTheme: _buildTextTheme(
        VisoraColors.darkTextPrimary,
        VisoraColors.darkTextSecondary,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: VisoraColors.darkSurface,
        foregroundColor: VisoraColors.darkTextPrimary,
        elevation: 0,
        scrolledUnderElevation: 1,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardThemeData(
        color: VisoraColors.darkSurface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: VisoraColors.darkBorder),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: VisoraColors.darkBackground,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: VisoraColors.darkBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: VisoraColors.darkBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: VisoraColors.electricPurple, width: 1.8),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: VisoraColors.danger),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: VisoraColors.royalBlue,
          foregroundColor: VisoraColors.pureWhite,
          minimumSize: const Size(48, 48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(48, 44),
          side: const BorderSide(color: VisoraColors.darkBorder),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: VisoraColors.darkSurface,
        indicatorColor: VisoraColors.electricPurple.withValues(alpha: 0.25),
      ),
      navigationRailTheme: NavigationRailThemeData(
        backgroundColor: VisoraColors.darkSurface,
        indicatorColor: VisoraColors.electricPurple.withValues(alpha: 0.25),
        selectedIconTheme: const IconThemeData(color: VisoraColors.pureWhite),
        selectedLabelTextStyle: const TextStyle(
          color: VisoraColors.pureWhite,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
