import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class ApprovalsScreen extends ConsumerStatefulWidget {
  const ApprovalsScreen({super.key});

  @override
  ConsumerState<ApprovalsScreen> createState() => _ApprovalsScreenState();
}

class _ApprovalsScreenState extends ConsumerState<ApprovalsScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  List<Map<String, dynamic>> _pending = [];
  List<Map<String, dynamic>> _history = [];
  bool _loadingPending = true;
  bool _loadingHistory = true;
  String? _errorPending;
  String? _errorHistory;

  String _fmt(double v) {
    if (v.abs() >= 10000000) return '\u20b9${(v / 10000000).toStringAsFixed(2)} Cr';
    if (v.abs() >= 100000)   return '\u20b9${(v / 100000).toStringAsFixed(2)} L';
    return '\u20b9${v.toStringAsFixed(0)}';
  }

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _loadPending();
    _loadHistory();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadPending() async {
    setState(() { _loadingPending = true; _errorPending = null; });
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/finance/payments?status=pending_approval');
      if (mounted) setState(() => _pending = raw.cast<Map<String, dynamic>>());
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorPending = e.message);
    } catch (_) {
      if (mounted) setState(() => _errorPending = 'Failed to load pending approvals.');
    } finally {
      if (mounted) setState(() => _loadingPending = false);
    }
  }

  Future<void> _loadHistory() async {
    setState(() { _loadingHistory = true; _errorHistory = null; });
    try {
      final raw = await hrGroupsApi.getList('/api/v1/finance/payments');
      if (mounted) {
        setState(() {
          _history = raw
              .cast<Map<String, dynamic>>()
              .where((p) =>
                  (p['status'] as String?)?.toLowerCase() != 'pending_approval')
              .toList();
        });
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorHistory = e.message);
    } catch (_) {
      if (mounted) setState(() => _errorHistory = 'Failed to load history.');
    } finally {
      if (mounted) setState(() => _loadingHistory = false);
    }
  }

  void _openApprovalSheet(Map<String, dynamic> payment) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _ApprovalSheet(
        payment: payment,
        onDone: () {
          _loadPending();
          _loadHistory();
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Approvals'),
        bottom: TabBar(
          controller: _tabController,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white60,
          indicatorColor: Colors.white,
          tabs: [
            Tab(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text('Pending'),
                  if (_pending.isNotEmpty) ...[
                    const SizedBox(width: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: AppColors.warning,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        '${_pending.length}',
                        style: const TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            color: Colors.white),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const Tab(text: 'History'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildPendingTab(),
          _buildHistoryTab(),
        ],
      ),
    );
  }

  // ── Pending Tab ──────────────────────────────────────────────────────────────

  Widget _buildPendingTab() {
    if (_loadingPending) return const Center(child: CircularProgressIndicator());

    if (_errorPending != null) {
      return _errorView(_errorPending!, _loadPending);
    }

    if (_pending.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                color: const Color(0xFFDCFCE7),
                borderRadius: BorderRadius.circular(40),
              ),
              child: const Icon(Icons.check_circle_outline,
                  size: 40, color: AppColors.success),
            ),
            const SizedBox(height: 16),
            const Text('All caught up!',
                style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary)),
            const SizedBox(height: 6),
            const Text('No payments pending approval',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 14)),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadPending,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: _pending.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _pendingCard(_pending[i]),
      ),
    );
  }

  Widget _pendingCard(Map<String, dynamic> payment) {
    final paymentNumber = (payment['payment_number'] as String?) ?? '—';
    final amount        = double.tryParse(payment['amount']?.toString() ?? '0') ?? 0;
    final description   = (payment['description'] as String?) ?? '';
    final payeeType     = (payment['payee_type'] as String?) ?? '';

    return GestureDetector(
      onTap: () => _openApprovalSheet(payment),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: const Color(0xFFFFFBEB),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFFDE68A)),
        ),
        child: Row(children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(10)),
            child: const Icon(Icons.warning_amber_rounded,
                color: AppColors.warning, size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(paymentNumber,
                    style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: AppColors.textPrimary)),
                if (description.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(description,
                      style: const TextStyle(
                          fontSize: 12, color: AppColors.textSecondary),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis),
                ],
                if (payeeType.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(payeeType,
                      style: const TextStyle(
                          fontSize: 11, color: AppColors.textTertiary)),
                ],
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(_fmt(amount),
                  style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary)),
              const SizedBox(height: 4),
              const Text('Tap to review',
                  style: TextStyle(
                      fontSize: 11, color: AppColors.textSecondary)),
            ],
          ),
        ]),
      ),
    );
  }

  // ── History Tab ──────────────────────────────────────────────────────────────

  Widget _buildHistoryTab() {
    if (_loadingHistory) return const Center(child: CircularProgressIndicator());

    if (_errorHistory != null) {
      return _errorView(_errorHistory!, _loadHistory);
    }

    if (_history.isEmpty) {
      return const Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.history, size: 56, color: AppColors.textTertiary),
            SizedBox(height: 12),
            Text('No history yet',
                style: TextStyle(
                    fontSize: 16, color: AppColors.textSecondary)),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadHistory,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: _history.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _historyCard(_history[i]),
      ),
    );
  }

  Widget _historyCard(Map<String, dynamic> payment) {
    final paymentNumber = (payment['payment_number'] as String?) ?? '—';
    final amount        = double.tryParse(payment['amount']?.toString() ?? '0') ?? 0;
    final status        = (payment['status'] as String?) ?? '';
    final paymentDate   = payment['payment_date'] as String?;

    String formattedDate = '—';
    if (paymentDate != null && paymentDate.isNotEmpty) {
      try {
        formattedDate = DateFormat('dd MMM yyyy').format(DateTime.parse(paymentDate));
      } catch (_) {}
    }

    Color stFg;
    Color stBg;
    switch (status.toLowerCase()) {
      case 'approved':
        stFg = AppColors.info;
        stBg = const Color(0xFFDBEAFE);
        break;
      case 'paid':
        stFg = AppColors.success;
        stBg = const Color(0xFFDCFCE7);
        break;
      case 'rejected':
        stFg = AppColors.error;
        stBg = const Color(0xFFFEE2E2);
        break;
      default:
        stFg = AppColors.textSecondary;
        stBg = const Color(0xFFF3F4F6);
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(paymentNumber,
                    style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: AppColors.textPrimary)),
                const SizedBox(height: 2),
                Text(formattedDate,
                    style: const TextStyle(
                        fontSize: 12, color: AppColors.textSecondary)),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(_fmt(amount),
                  style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary)),
              const SizedBox(height: 4),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                    color: stBg, borderRadius: BorderRadius.circular(10)),
                child: Text(
                  status.isNotEmpty
                      ? status[0].toUpperCase() + status.substring(1)
                      : '—',
                  style: TextStyle(
                      color: stFg, fontSize: 10, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
        ]),
      ),
    );
  }

  Widget _errorView(String msg, VoidCallback retry) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.error_outline,
                  size: 52, color: AppColors.error.withOpacity(0.7)),
              const SizedBox(height: 12),
              Text(msg,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: AppColors.textSecondary)),
              const SizedBox(height: 16),
              ElevatedButton.icon(
                onPressed: retry,
                icon: const Icon(Icons.refresh, size: 18),
                label: const Text('Retry'),
              ),
            ],
          ),
        ),
      );
}

// ── Approval Bottom Sheet ──────────────────────────────────────────────────────

class _ApprovalSheet extends StatefulWidget {
  final Map<String, dynamic> payment;
  final VoidCallback onDone;
  const _ApprovalSheet({required this.payment, required this.onDone});

  @override
  State<_ApprovalSheet> createState() => _ApprovalSheetState();
}

class _ApprovalSheetState extends State<_ApprovalSheet> {
  final _commentCtrl = TextEditingController();
  bool _processing = false;
  String? _err;

  String _fmt(double v) {
    if (v.abs() >= 10000000) return '\u20b9${(v / 10000000).toStringAsFixed(2)} Cr';
    if (v.abs() >= 100000)   return '\u20b9${(v / 100000).toStringAsFixed(2)} L';
    return '\u20b9${v.toStringAsFixed(0)}';
  }

  @override
  void dispose() {
    _commentCtrl.dispose();
    super.dispose();
  }

  Future<void> _vote(String vote) async {
    setState(() { _processing = true; _err = null; });
    try {
      final id = widget.payment['id']?.toString() ?? '';
      final body = <String, dynamic>{'vote': vote};
      if (vote == 'reject' && _commentCtrl.text.trim().isNotEmpty) {
        body['comment'] = _commentCtrl.text.trim();
      }
      await hrGroupsApi.post('/api/v1/finance/payments/$id/approve', body);
      if (mounted) Navigator.pop(context);
      widget.onDone();
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } catch (_) {
      if (mounted) setState(() => _err = 'Action failed. Please try again.');
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bp   = MediaQuery.of(context).viewInsets.bottom;
    final p    = widget.payment;
    final num  = (p['payment_number'] as String?) ?? '—';
    final amt  = double.tryParse(p['amount']?.toString() ?? '0') ?? 0;
    final desc = (p['description'] as String?) ?? '';
    final pt   = (p['payee_type'] as String?) ?? '';

    return Padding(
      padding: EdgeInsets.fromLTRB(20, 16, 20, bp + 24),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              const Text('Review Payment',
                  style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary)),
              const Spacer(),
              IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.pop(context)),
            ]),
            const Divider(),
            const SizedBox(height: 12),
            // Payment summary card
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFFF9FAFB),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.grey.shade200),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(num,
                      style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textPrimary)),
                  const SizedBox(height: 4),
                  Text(_fmt(amt),
                      style: const TextStyle(
                          fontSize: 32,
                          fontWeight: FontWeight.w800,
                          color: AppColors.primaryNavy)),
                  if (desc.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(desc,
                        style: const TextStyle(
                            color: AppColors.textSecondary, fontSize: 13)),
                  ],
                  if (pt.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text('Payee: $pt',
                        style: const TextStyle(
                            color: AppColors.textTertiary, fontSize: 12)),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 16),
            if (_err != null) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.error.withOpacity(0.08),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.error.withOpacity(0.3)),
                ),
                child: Text(_err!,
                    style:
                        const TextStyle(color: AppColors.error, fontSize: 13)),
              ),
              const SizedBox(height: 12),
            ],
            TextFormField(
              controller: _commentCtrl,
              decoration: const InputDecoration(
                labelText: 'Comment (optional for rejection)',
                hintText: 'Add a note...',
              ),
              maxLines: 2,
            ),
            const SizedBox(height: 20),
            Row(children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _processing ? null : () => _vote('reject'),
                  icon: const Icon(Icons.close_rounded, size: 18),
                  label: const Text('Reject'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.error,
                    side: const BorderSide(color: AppColors.error),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: _processing ? null : () => _vote('approve'),
                  icon: _processing
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.white))
                      : const Icon(Icons.check_rounded, size: 18),
                  label: const Text('Approve'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.success,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                ),
              ),
            ]),
          ],
        ),
      ),
    );
  }
}
