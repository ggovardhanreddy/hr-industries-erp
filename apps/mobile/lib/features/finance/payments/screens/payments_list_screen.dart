import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class PaymentsListScreen extends ConsumerStatefulWidget {
  const PaymentsListScreen({super.key});

  @override
  ConsumerState<PaymentsListScreen> createState() =>
      _PaymentsListScreenState();
}

class _PaymentsListScreenState extends ConsumerState<PaymentsListScreen> {
  List<Map<String, dynamic>> _payments = [];
  bool _isLoading = true;
  String? _error;
  String _filter = 'all';

  static const _filterOptions = [
    {'key': 'all',              'label': 'All'},
    {'key': 'pending_approval', 'label': 'Pending Approval'},
    {'key': 'approved',         'label': 'Approved'},
    {'key': 'paid',             'label': 'Paid'},
  ];

  String _fmt(double v) {
    if (v.abs() >= 10000000) return '\u20b9${(v / 10000000).toStringAsFixed(2)} Cr';
    if (v.abs() >= 100000)   return '\u20b9${(v / 100000).toStringAsFixed(2)} L';
    return '\u20b9${v.toStringAsFixed(0)}';
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _isLoading = true; _error = null; });
    try {
      final path = _filter == 'all'
          ? '/api/v1/finance/payments'
          : '/api/v1/finance/payments?status=$_filter';
      final raw = await hrGroupsApi.getList(path);
      if (mounted) setState(() => _payments = raw.cast<Map<String, dynamic>>());
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load payments. Please try again.');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  ({Color fg, Color bg, String label}) _statusStyle(String? status) {
    switch (status?.toLowerCase()) {
      case 'pending_approval':
        return (fg: const Color(0xFF92400E), bg: const Color(0xFFFEF3C7), label: 'Pending Approval');
      case 'approved':
        return (fg: AppColors.info, bg: const Color(0xFFDBEAFE), label: 'Approved');
      case 'paid':
        return (fg: AppColors.success, bg: const Color(0xFFDCFCE7), label: 'Paid');
      case 'rejected':
        return (fg: AppColors.error, bg: const Color(0xFFFEE2E2), label: 'Rejected');
      default:
        return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: status ?? '—');
    }
  }

  ({Color fg, Color bg, IconData icon}) _typeStyle(String? type) {
    switch (type?.toLowerCase()) {
      case 'outgoing':
        return (fg: AppColors.error, bg: const Color(0xFFFEE2E2), icon: Icons.arrow_upward_rounded);
      case 'incoming':
        return (fg: AppColors.success, bg: const Color(0xFFDCFCE7), icon: Icons.arrow_downward_rounded);
      default:
        return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), icon: Icons.swap_horiz_rounded);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Payments'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(44),
          child: Container(
            color: AppColors.primaryNavy,
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: _filterOptions.map((f) {
                  final sel = _filter == f['key'];
                  return Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(f['label']!,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                            color: sel ? Colors.white : Colors.white70,
                          )),
                      selected: sel,
                      showCheckmark: false,
                      selectedColor: AppColors.secondaryGreen,
                      backgroundColor: Colors.white.withOpacity(0.12),
                      side: BorderSide.none,
                      onSelected: (_) {
                        setState(() => _filter = f['key']!);
                        _load();
                      },
                    ),
                  );
                }).toList(),
              ),
            ),
          ),
        ),
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_isLoading) return const Center(child: CircularProgressIndicator());

    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.error_outline,
                  size: 52, color: AppColors.error.withOpacity(0.7)),
              const SizedBox(height: 12),
              Text(_error!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: AppColors.textSecondary)),
              const SizedBox(height: 16),
              ElevatedButton.icon(
                onPressed: _load,
                icon: const Icon(Icons.refresh, size: 18),
                label: const Text('Retry'),
              ),
            ],
          ),
        ),
      );
    }

    if (_payments.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.payments_outlined,
                size: 56, color: AppColors.textTertiary),
            const SizedBox(height: 12),
            const Text('No payments found',
                style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary)),
            const SizedBox(height: 6),
            const Text('Payment records will appear here',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 13)),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: _payments.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _paymentCard(_payments[i]),
      ),
    );
  }

  Widget _paymentCard(Map<String, dynamic> payment) {
    final paymentNumber = (payment['payment_number'] as String?) ?? '—';
    final paymentType   = (payment['payment_type'] as String?) ?? '';
    final amount        = double.tryParse(payment['amount']?.toString() ?? '0') ?? 0;
    final paymentDate   = payment['payment_date'] as String?;
    final status        = (payment['status'] as String?) ?? '';
    final st = _statusStyle(status);
    final ty = _typeStyle(paymentType);

    String formattedDate = '—';
    if (paymentDate != null && paymentDate.isNotEmpty) {
      try {
        formattedDate = DateFormat('dd MMM yyyy').format(DateTime.parse(paymentDate));
      } catch (_) {}
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
                color: ty.bg, borderRadius: BorderRadius.circular(10)),
            child: Icon(ty.icon, color: ty.fg, size: 22),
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
                const SizedBox(height: 3),
                Row(children: [
                  if (paymentType.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                          color: ty.bg,
                          borderRadius: BorderRadius.circular(10)),
                      child: Text(
                        paymentType[0].toUpperCase() +
                            paymentType.substring(1),
                        style: TextStyle(
                            color: ty.fg,
                            fontSize: 10,
                            fontWeight: FontWeight.w600),
                      ),
                    ),
                  if (paymentType.isNotEmpty) const SizedBox(width: 6),
                  Text(formattedDate,
                      style: const TextStyle(
                          fontSize: 12, color: AppColors.textSecondary)),
                ]),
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
                padding:
                    const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                    color: st.bg, borderRadius: BorderRadius.circular(10)),
                child: Text(st.label,
                    style: TextStyle(
                        color: st.fg,
                        fontSize: 10,
                        fontWeight: FontWeight.w600)),
              ),
            ],
          ),
        ]),
      ),
    );
  }
}
