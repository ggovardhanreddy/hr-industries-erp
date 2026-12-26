import '../supabase_client/api_client.dart';

String _d(DateTime d) => d.toIso8601String().split('T')[0];

/// Repository for Dairy (HR Farms) data. Uses the same Cloudflare Workers API as the web app;
/// the backend scopes every request to the signed-in user's company (companyId args are kept for
/// source compatibility and are not sent).
class DairyRepository {
  // ── COWS ──────────────────────────────────────────────────────────────────

  Future<List<Map<String, dynamic>>> getCows({
    required String companyId,
    String? status,
    String? search,
    int limit = 50,
    int offset = 0,
  }) async {
    final q = <String>[if (status != null) 'status=${Uri.encodeQueryComponent(status)}'];
    final rows = await hrGroupsApi.getList('/api/v1/dairy/cows${q.isEmpty ? '' : '?${q.join('&')}'}');
    var list = rows.cast<Map<String, dynamic>>();
    if (search != null && search.trim().isNotEmpty) {
      final s = search.trim().toLowerCase();
      list = list.where((c) => ['cow_id', 'name', 'ear_tag'].any((k) => (c[k] ?? '').toString().toLowerCase().contains(s))).toList();
    }
    final end = offset + limit > list.length ? list.length : offset + limit;
    return offset >= list.length ? [] : list.sublist(offset, end);
  }

  Future<Map<String, dynamic>> getCow(String cowId) async {
    final res = await hrGroupsApi.get('/api/v1/dairy/cows/$cowId');
    return (res['data'] as Map<String, dynamic>?) ?? res;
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
    final body = <String, dynamic>{
      'cow_id': cowId,
      'status': status,
      'lactation_no': lactationNo,
      if (earTag != null) 'ear_tag': earTag,
      if (name != null) 'name': name,
      if (breed != null) 'breed': breed,
      if (birthDate != null) 'birth_date': _d(birthDate),
      if (purchaseDate != null) 'purchase_date': _d(purchaseDate),
      if (purchasePrice != null) 'purchase_price': purchasePrice,
      if (sellerId != null) 'seller_id': sellerId,
      if (shed != null) 'shed': shed,
      if (section != null) 'section': section,
      if (notes != null) 'notes': notes,
    };
    final res = await hrGroupsApi.post('/api/v1/dairy/cows', body);
    return (res['data'] as Map<String, dynamic>?) ?? res;
  }

  Future<void> updateCowStatus(String cowId, String status) async {
    await hrGroupsApi.patch('/api/v1/dairy/cows/$cowId', {'status': status});
  }

  Future<Map<String, dynamic>> updateCow(String cowId, Map<String, dynamic> changes) async {
    final res = await hrGroupsApi.patch('/api/v1/dairy/cows/$cowId', changes);
    return (res['data'] as Map<String, dynamic>?) ?? res;
  }

  // ── MILK ──────────────────────────────────────────────────────────────────

  Future<List<Map<String, dynamic>>> getMilkRecords({
    required String companyId,
    String? cowId,
    DateTime? startDate,
    DateTime? endDate,
    int limit = 50,
  }) async {
    if (cowId == null) {
      final rows = await hrGroupsApi.getList('/api/v1/dairy/milk/today');
      return rows.cast<Map<String, dynamic>>();
    }
    final rows = await hrGroupsApi.getList('/api/v1/dairy/cows/$cowId/milk');
    var list = rows.cast<Map<String, dynamic>>();
    if (startDate != null) list = list.where((r) => (r['collection_date'] ?? '').toString().compareTo(_d(startDate)) >= 0).toList();
    if (endDate != null) list = list.where((r) => (r['collection_date'] ?? '').toString().compareTo(_d(endDate)) <= 0).toList();
    return list.length > limit ? list.sublist(0, limit) : list;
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
    final res = await hrGroupsApi.post('/api/v1/dairy/cows/$cowId/milk', {
      'collection_date': _d(collectionDate),
      'morning_qty': morningQty,
      'evening_qty': eveningQty,
      'rejected_qty': rejectedQty,
      if (fatPercent != null) 'fat_percent': fatPercent,
      if (snfPercent != null) 'snf_percent': snfPercent,
      if (notes != null) 'notes': notes,
    });
    return (res['data'] as Map<String, dynamic>?) ?? res;
  }

  Future<Map<String, dynamic>> getDailyMilkSummary({
    required String companyId,
    required DateTime date,
  }) async {
    final res = await hrGroupsApi.get('/api/v1/dairy/milk/summary?date=${_d(date)}');
    return (res['data'] as Map<String, dynamic>?) ?? res;
  }

  // ── HEALTH ────────────────────────────────────────────────────────────────

  Future<List<Map<String, dynamic>>> getCowHealthRecords(String cowId) async {
    final rows = await hrGroupsApi.getList('/api/v1/dairy/cows/$cowId/health');
    return rows.cast<Map<String, dynamic>>();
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
    final res = await hrGroupsApi.post('/api/v1/dairy/cows/$cowId/health', {
      'record_type': recordType,
      'record_date': _d(recordDate),
      'cost': cost,
      if (symptoms != null) 'symptoms': symptoms,
      if (diagnosis != null) 'diagnosis': diagnosis,
      if (treatment != null) 'treatment': treatment,
      if (medicines.isNotEmpty) 'medicines': medicines,
      if (vetName != null) 'vet_name': vetName,
      if (nextVisitDate != null) 'next_visit_date': _d(nextVisitDate),
      if (notes != null) 'notes': notes,
    });
    return (res['data'] as Map<String, dynamic>?) ?? res;
  }
}
