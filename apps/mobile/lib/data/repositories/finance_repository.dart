import '../supabase_client/api_client.dart';

/// Repository for Finance, Bills, Payments and Approvals. Same API as the web app; the backend
/// scopes every request to the signed-in user's company.
class FinanceRepository {
  // ── BILLS ─────────────────────────────────────────────────────────────────

  Future<List<Map<String, dynamic>>> getBills({
    required String companyId,
    String? status,
    String? industry,
    String? search,
    int limit = 50,
    int offset = 0,
  }) async {
    final q = <String>[
      if (status != null) 'status=${Uri.encodeQueryComponent(status)}',
      if (industry != null) 'industry=${Uri.encodeQueryComponent(industry)}',
    ];
    final rows = await hrGroupsApi.getList('/api/v1/finance/bills${q.isEmpty ? '' : '?${q.join('&')}'}');
    var list = rows.cast<Map<String, dynamic>>();
    if (search != null && search.trim().isNotEmpty) {
      final s = search.trim().toLowerCase();
      list = list.where((b) => ['bill_number', 'description', 'supplier_name'].any((k) => (b[k] ?? '').toString().toLowerCase().contains(s))).toList();
    }
    if (offset >= list.length) return [];
    final end = offset + limit > list.length ? list.length : offset + limit;
    return list.sublist(offset, end);
  }

  Future<Map<String, dynamic>> getBill(String billId) async {
    final rows = await getBills(companyId: '', limit: 200);
    return rows.firstWhere((b) => b['id'] == billId, orElse: () => <String, dynamic>{});
  }

  Future<Map<String, dynamic>> approveBill(String billId) async {
    final res = await hrGroupsApi.patch('/api/v1/finance/bills/$billId/approve', {});
    return (res['data'] as Map<String, dynamic>?) ?? res;
  }

  // ── PAYMENTS ──────────────────────────────────────────────────────────────

  Future<List<Map<String, dynamic>>> getPayments({
    required String companyId,
    String? status,
    int limit = 50,
  }) async {
    final path = '/api/v1/finance/payments${status != null ? '?status=${Uri.encodeQueryComponent(status)}' : ''}';
    final rows = (await hrGroupsApi.getList(path)).cast<Map<String, dynamic>>();
    return rows.length > limit ? rows.sublist(0, limit) : rows;
  }

  /// Initiate a payment. The idempotency key makes a retry (or the same payment submitted from web)
  /// return the original record instead of creating a duplicate.
  Future<Map<String, dynamic>> initiatePayment({
    required String companyId,
    required double amount,
    required String bankAccountId,
    String? payeeType,
    String? payeeId,
    String? paymentMethod,
    List<String> billIds = const [],
    String? description,
    String? industry,
    required String idempotencyKey,
  }) async {
    return hrGroupsApi.post('/api/v1/finance/payments', {
      'payment_number': 'PAY-${DateTime.now().millisecondsSinceEpoch}',
      'payment_type': 'outgoing',
      'amount': amount,
      'bank_account_id': bankAccountId,
      'industry': industry ?? 'shared',
      if (payeeType != null) 'payee_type': payeeType,
      if (payeeId != null) 'payee_id': payeeId,
      if (paymentMethod != null) 'payment_method': paymentMethod,
      if (description != null) 'description': description,
      'idempotency_key': idempotencyKey,
    });
  }

  /// Vote on a payment approval.
  Future<Map<String, dynamic>> approvePayment({
    required String paymentId,
    required String vote, // 'approved' | 'rejected'
    String? comment,
  }) async {
    return hrGroupsApi.post('/api/v1/finance/payments/$paymentId/approve', {
      'vote': vote,
      if (comment != null) 'comment': comment,
    });
  }

  // ── BANK ACCOUNTS ─────────────────────────────────────────────────────────

  Future<List<Map<String, dynamic>>> getBankAccounts(String companyId) async {
    final rows = await hrGroupsApi.getList('/api/v1/finance/bank-accounts');
    return rows.cast<Map<String, dynamic>>();
  }

  // ── DASHBOARD ─────────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> getDashboardSummary(String companyId) async {
    final res = await hrGroupsApi.get('/api/v1/dashboard/summary');
    return (res['data'] as Map<String, dynamic>?) ?? res;
  }

  Future<Map<String, dynamic>> getIndustrySummary(String companyId, String industry) async {
    final res = await hrGroupsApi.get('/api/v1/dashboard/industry/$industry');
    return (res['data'] as Map<String, dynamic>?) ?? res;
  }
}
