/// HR Industries ERP – App Configuration
/// Uses Cloudflare Workers API — no Supabase keys needed
class AppConfig {
  AppConfig._();

  /// Cloudflare Workers API base URL
  static const String apiUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev',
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
