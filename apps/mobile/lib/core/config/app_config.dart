/// HR Industries ERP – App Configuration
/// Set your Supabase credentials here (or use --dart-define at build time)
class AppConfig {
  AppConfig._();

  static const String supabaseUrl = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: 'https://your-project.supabase.co',
  );

  static const String supabaseAnonKey = String.fromEnvironment(
    'SUPABASE_ANON_KEY',
    defaultValue: 'your-anon-key',
  );

  static const bool isDebug = bool.fromEnvironment(
    'DEBUG',
    defaultValue: true,
  );

  static const String appName = 'HR Industries ERP';
  static const String appVersion = '1.0.0';

  // Industries
  static const List<String> industries = ['dairy', 'poultry', 'paper', 'shared'];
}
