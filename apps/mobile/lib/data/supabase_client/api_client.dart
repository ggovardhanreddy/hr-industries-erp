/// HRGroups API Client — Cloudflare Workers backend
library;

import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

const String _apiBase = String.fromEnvironment(
  'API_URL',
  defaultValue: 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev',
);

class HRGroupsApiClient {
  static final HRGroupsApiClient _instance = HRGroupsApiClient._internal();
  factory HRGroupsApiClient() => _instance;
  HRGroupsApiClient._internal();

  String? _token;

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString('hrg_token');
  }

  Future<void> setToken(String token) async {
    _token = token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('hrg_token', token);
  }

  Future<void> clearToken() async {
    _token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('hrg_token');
  }

  bool get isAuthenticated => _token != null;
  String? get token => _token;

  Map<String, String> get _headers => {
    'Content-Type': 'application/json',
    if (_token != null) 'Authorization': 'Bearer $_token',
  };

  Future<Map<String, dynamic>> get(String path) async {
    final res = await http.get(Uri.parse('$_apiBase$path'), headers: _headers);
    return _parse(res.statusCode, res.body);
  }

  Future<List<dynamic>> getList(String path) async {
    final res = await http.get(Uri.parse('$_apiBase$path'), headers: _headers);
    _checkAuth(res.statusCode);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      final d = jsonDecode(res.body);
      throw ApiException(
        (d is Map ? d['error'] as String? : null) ?? 'API error',
        res.statusCode,
      );
    }
    final body = jsonDecode(res.body);
    if (body is List) return body;
    if (body is Map && body['data'] is List) return body['data'] as List;
    return [];
  }

  Future<Map<String, dynamic>> post(String path, Map<String, dynamic> body) async {
    final res = await http.post(
      Uri.parse('$_apiBase$path'),
      headers: _headers,
      body: jsonEncode(body),
    );
    return _parse(res.statusCode, res.body);
  }

  Future<Map<String, dynamic>> patch(String path, Map<String, dynamic> body) async {
    final res = await http.patch(
      Uri.parse('$_apiBase$path'),
      headers: _headers,
      body: jsonEncode(body),
    );
    return _parse(res.statusCode, res.body);
  }

  Future<Map<String, dynamic>> put(String path, Map<String, dynamic> body) async {
    final res = await http.put(
      Uri.parse('$_apiBase$path'),
      headers: _headers,
      body: jsonEncode(body),
    );
    return _parse(res.statusCode, res.body);
  }

  Future<void> delete(String path) async {
    final res = await http.delete(Uri.parse('$_apiBase$path'), headers: _headers);
    _checkAuth(res.statusCode);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      final d = jsonDecode(res.body);
      throw ApiException(
        (d is Map ? d['error'] as String? : null) ?? 'Delete failed',
        res.statusCode,
      );
    }
  }

  void _checkAuth(int statusCode) {
    if (statusCode == 401) {
      // Reads are public; a 401 means an administrator session is required (or has expired).
      final hadSession = _token != null;
      clearToken();
      throw ApiException(
        hadSession
            ? 'Session expired. Please sign in again as administrator.'
            : 'Administrator sign-in required. Sign in from Settings to make changes.',
        401,
      );
    }
  }

  Map<String, dynamic> _parse(int statusCode, String body) {
    _checkAuth(statusCode);
    final data = jsonDecode(body) as Map<String, dynamic>;
    if (statusCode < 200 || statusCode >= 300) {
      throw ApiException(data['error'] as String? ?? 'API error', statusCode);
    }
    return data;
  }
}

class ApiException implements Exception {
  final String message;
  final int statusCode;
  const ApiException(this.message, this.statusCode);
  @override
  String toString() => 'ApiException($statusCode): $message';
}

// Global instance
final hrGroupsApi = HRGroupsApiClient();
