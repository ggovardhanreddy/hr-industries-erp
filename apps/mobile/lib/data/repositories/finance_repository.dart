import '../supabase_client/supabase_client.dart';

/// Repository for Finance, Bills, Payments and Approvals
class FinanceRepository {
  // ============================================================
  // BILLS
  // ============================================================

  Future<List<Map<String, dynamic>>> getBills({
    required String companyId,
    String? status,
    String? industry,
    String? search,
    int limit = 50,
    int offset = 0,
  }) async {
    var query = supabase
      .from('bills')
      .select('*, suppliers(name)')
      .eq('company_id', companyId)
      .order('bill_date', ascending: false);

    if (status != null) query = query.eq('status', status);
    if (industry != null) query = query.eq('industry', industry);
    if (search != null) {
      query = query.or('bill_number.ilike.%$search%,description.ilike.%$search%');
    }

    final data = await query.range(offset, offset + limit - 1);
    return List<Map<String, dynamic>>.from(data as List);
  }

  Future<Map<String, dynamic>> getBill(String billId) async {
    final data = await supabase
      .from('bills')
      .select('*, suppliers(*), invoice_lines(*)')
      .eq('id', billId)
      .single();
    return data as Map<String, dynamic>;
  }

  // ============================================================
  // PAYMENTS
  // ============================================================

  Future<List<Map<String, dynamic>>> getPayments({
    required String companyId,
    String? status,
    int limit = 50,
  }) async {
    var query = supabase
      .from('payments')
      .select('''
        id, payment_number, amount, description, status, created_at,
        industry, payment_type, payment_method,
        bank_accounts(name),
        approval_requests(id, status, required_approvals, current_approvals,
          approval_votes(id, vote, voted_at,
            partners(id, name)
          )
        )
      ''')
      .eq('company_id', companyId)
      .order('created_at', ascending: false);

    if (status != null) query = query.eq('status', status);

    final data = await query.limit(limit);
    return List<Map<String, dynamic>>.from(data as List);
  }

  /// Initiate a new payment (triggers approval workflow)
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
    return await callEdgeFunction('initiate-payment', {
      'company_id': companyId,
      'amount': amount,
      'bank_account_id': bankAccountId,
      'payee_type': payeeType,
      'payee_id': payeeId,
      'payment_method': paymentMethod,
      'bill_ids': billIds,
      'description': description,
      'industry': industry ?? 'shared',
      'idempotency_key': idempotencyKey,
    });
  }

  /// Vote on a payment approval
  Future<Map<String, dynamic>> approvePayment({
    required String paymentId,
    required String vote, // 'approved' | 'rejected'
    String? comment,
  }) async {
    return await callEdgeFunction('approve-payment', {
      'payment_id': paymentId,
      'vote': vote,
      'comment': comment,
    });
  }

  // ============================================================
  // BANK ACCOUNTS
  // ============================================================

  Future<List<Map<String, dynamic>>> getBankAccounts(String companyId) async {
    final data = await supabase
      .from('bank_accounts')
      .select()
      .eq('company_id', companyId)
      .eq('is_active', true)
      .order('name');
    return List<Map<String, dynamic>>.from(data as List);
  }

  // ============================================================
  // DASHBOARD
  // ============================================================

  Future<Map<String, dynamic>> getDashboardSummary(String companyId) async {
    final data = await supabase.rpc('get_dashboard_summary', params: {
      'p_company_id': companyId,
    });
    return (data as Map<String, dynamic>?) ?? {};
  }

  Future<Map<String, dynamic>> getIndustrySummary(
    String companyId,
    String industry,
  ) async {
    final data = await supabase.rpc('get_industry_summary', params: {
      'p_company_id': companyId,
      'p_industry': industry,
    });
    return (data as Map<String, dynamic>?) ?? {};
  }
}
