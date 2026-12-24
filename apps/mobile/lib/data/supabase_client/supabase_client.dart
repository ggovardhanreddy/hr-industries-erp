/// HRGroups API Client — Cloudflare Workers backend
/// Replaces Supabase client with direct REST API calls
library;

import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

const String _apiBase =
    String.fromEnvironment('API_URL', defaultValue: 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev');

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
    final uri = Uri.parse('$_apiBase$path');
    final response = await _httpGet(uri);
    return _parseResponse(response);
  }

  Future<Map<String, dynamic>> post(String path, Map<String, dynamic> body) async {
    final uri = Uri.parse('$_apiBase$path');
    final response = await _httpPost(uri, body);
    return _parseResponse(response);
  }

  Future<Map<String, dynamic>> patch(String path, Map<String, dynamic> body) async {
    final uri = Uri.parse('$_apiBase$path');
    final response = await _httpPatch(uri, body);
    return _parseResponse(response);
  }

  // Platform-compatible HTTP methods
  Future<_Response> _httpGet(Uri uri) async {
    // Using dart:io HttpClient via http package
    throw UnimplementedError('Use http package in pubspec.yaml');
  }

  Future<_Response> _httpPost(Uri uri, Map<String, dynamic> body) async {
    throw UnimplementedError('Use http package in pubspec.yaml');
  }

  Future<_Response> _httpPatch(Uri uri, Map<String, dynamic> body) async {
    throw UnimplementedError('Use http package in pubspec.yaml');
  }

  Map<String, dynamic> _parseResponse(_Response response) {
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode == 401) {
      clearToken();
      throw ApiException('Session expired. Please login again.', 401);
    }
    if (!response.ok) {
      throw ApiException(data['error'] as String? ?? 'API error', response.statusCode);
    }
    return data;
  }
}

class _Response {
  final int statusCode;
  final String body;
  bool get ok => statusCode >= 200 && statusCode < 300;
  const _Response(this.statusCode, this.body);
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
