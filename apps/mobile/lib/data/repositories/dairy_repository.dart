import 'package:supabase_flutter/supabase_flutter.dart';

import '../supabase_client/supabase_client.dart';

/// Repository for Dairy (HR Farms) data operations
class DairyRepository {
  // ============================================================
  // COWS
  // ============================================================

  Future<List<Map<String, dynamic>>> getCows({
    required String companyId,
    String? status,
    String? search,
    int limit = 50,
    int offset = 0,
  }) async {
    var query = supabase
      .from('cows')
      .select('*, suppliers(name)')
      .eq('company_id', companyId)
      .is_('deleted_at', null)
      .order('cow_id');

    if (status != null) query = query.eq('status', status);
    if (search != null) {
      query = query.or('cow_id.ilike.%$search%,name.ilike.%$search%,ear_tag.ilike.%$search%');
    }

    final data = await query.range(offset, offset + limit - 1);
    return List<Map<String, dynamic>>.from(data as List);
  }

  Future<Map<String, dynamic>> getCow(String cowId) async {
    final data = await supabase
      .from('cows')
      .select('*, suppliers(name)')
      .eq('id', cowId)
      .single();
    return data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> createCow({
    required String companyId,
    required String cowId,
    String? earTag,
    String? name,
    String? breed,
    DateTime? birthDate,
    DateTime? purchaseDate,
    double? purchasePrice,
    String? sellerId,
    String? shed,
    String? section,
    int lactationNo = 0,
    String status = 'active',
    String? notes,
  }) async {
    final data = await supabase.from('cows').insert({
      'company_id': companyId,
      'cow_id': cowId,
      'ear_tag': earTag,
      'name': name,
      'breed': breed,
      'birth_date': birthDate?.toIso8601String().split('T')[0],
      'purchase_date': purchaseDate?.toIso8601String().split('T')[0],
      'purchase_price': purchasePrice,
      'seller_id': sellerId,
      'shed': shed,
      'section': section,
      'lactation_no': lactationNo,
      'status': status,
      'notes': notes,
    }).select().single();
    return data as Map<String, dynamic>;
  }

  Future<void> updateCowStatus(String cowId, String status) async {
    await supabase.from('cows').update({'status': status}).eq('id', cowId);
  }

  // ============================================================
  // MILK RECORDS
  // ============================================================

  Future<List<Map<String, dynamic>>> getMilkRecords({
    required String companyId,
    String? cowId,
    DateTime? startDate,
    DateTime? endDate,
    int limit = 50,
  }) async {
    var query = supabase
      .from('milk_records')
      .select('*, cows(cow_id, name)')
      .eq('company_id', companyId)
      .order('collection_date', ascending: false);

    if (cowId != null) query = query.eq('cow_id', cowId);
    if (startDate != null) {
      query = query.gte('collection_date', startDate.toIso8601String().split('T')[0]);
    }
    if (endDate != null) {
      query = query.lte('collection_date', endDate.toIso8601String().split('T')[0]);
    }

    final data = await query.limit(limit);
    return List<Map<String, dynamic>>.from(data as List);
  }

  Future<Map<String, dynamic>> recordMilk({
    required String companyId,
    required String cowId,
    required DateTime collectionDate,
    required double morningQty,
    required double eveningQty,
    double rejectedQty = 0,
    double? fatPercent,
    double? snfPercent,
    String? notes,
  }) async {
    final data = await supabase.from('milk_records').upsert({
      'company_id': companyId,
      'cow_id': cowId,
      'collection_date': collectionDate.toIso8601String().split('T')[0],
      'morning_qty': morningQty,
      'evening_qty': eveningQty,
      'rejected_qty': rejectedQty,
      'fat_percent': fatPercent,
      'snf_percent': snfPercent,
      'notes': notes,
      'recorded_by': currentUserId,
    }).select().single();
    return data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> getDailyMilkSummary({
    required String companyId,
    required DateTime date,
  }) async {
    final dateStr = date.toIso8601String().split('T')[0];
    final data = await supabase
      .from('milk_records')
      .select('morning_qty, evening_qty, rejected_qty')
      .eq('company_id', companyId)
      .eq('collection_date', dateStr);

    final records = List<Map<String, dynamic>>.from(data as List);
    double totalMorning = 0, totalEvening = 0, totalRejected = 0;
    for (final r in records) {
      totalMorning += (r['morning_qty'] as num?)?.toDouble() ?? 0;
      totalEvening += (r['evening_qty'] as num?)?.toDouble() ?? 0;
      totalRejected += (r['rejected_qty'] as num?)?.toDouble() ?? 0;
    }

    return {
      'date': dateStr,
      'cow_count': records.length,
      'total_morning': totalMorning,
      'total_evening': totalEvening,
      'total_milk': totalMorning + totalEvening,
      'total_rejected': totalRejected,
    };
  }

  // ============================================================
  // COW HEALTH
  // ============================================================

  Future<List<Map<String, dynamic>>> getCowHealthRecords(String cowId) async {
    final data = await supabase
      .from('cow_health_records')
      .select()
      .eq('cow_id', cowId)
      .order('record_date', ascending: false);
    return List<Map<String, dynamic>>.from(data as List);
  }

  Future<Map<String, dynamic>> addHealthRecord({
    required String companyId,
    required String cowId,
    required String recordType,
    required DateTime recordDate,
    String? symptoms,
    String? diagnosis,
    String? treatment,
    List<Map<String, dynamic>> medicines = const [],
    String? vetName,
    DateTime? nextVisitDate,
    double cost = 0,
    String? notes,
  }) async {
    final data = await supabase.from('cow_health_records').insert({
      'company_id': companyId,
      'cow_id': cowId,
      'record_type': recordType,
      'record_date': recordDate.toIso8601String().split('T')[0],
      'symptoms': symptoms,
      'diagnosis': diagnosis,
      'treatment': treatment,
      'medicines': medicines,
      'vet_name': vetName,
      'next_visit_date': nextVisitDate?.toIso8601String().split('T')[0],
      'cost': cost,
      'notes': notes,
    }).select().single();
    return data as Map<String, dynamic>;
  }
}
