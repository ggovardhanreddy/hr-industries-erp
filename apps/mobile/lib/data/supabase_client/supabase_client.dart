import 'package:supabase_flutter/supabase_flutter.dart';

/// Global Supabase client accessor
SupabaseClient get supabase => Supabase.instance.client;

/// Current authenticated user ID
String? get currentUserId => supabase.auth.currentUser?.id;

/// Helper to call Supabase Edge Functions
Future<Map<String, dynamic>> callEdgeFunction(
  String functionName,
  Map<String, dynamic> body,
) async {
  final session = supabase.auth.currentSession;
  if (session == null) throw Exception('Not authenticated');

  final response = await supabase.functions.invoke(
    functionName,
    body: body,
  );

  if (response.status != 200) {
    final error = (response.data as Map?)?['error'] as String? ?? 'Unknown error';
    throw Exception(error);
  }

  return response.data as Map<String, dynamic>;
}
