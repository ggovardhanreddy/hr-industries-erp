import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../data/supabase_client/supabase_client.dart';
import '../../../shared/theme/app_theme.dart';

class ReportsScreen extends ConsumerStatefulWidget {
  const ReportsScreen({super.key});

  @override
  ConsumerState<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends ConsumerState<ReportsScreen> {
  Map<String, dynamic>? _summary;
  Map<String, dynamic>? _dairyIndustry;
  Map<String, dynamic>? _poultryIndustry;
  Map<String, dynamic>? _paperIndustry;
  bool _isLoading = true;
  String? _error;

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
      final results = await Future.wait([
        hrGroupsApi.get('/api/v1/dashboard/summary'),
        _fetchIndustry('dairy'),
        _fetchIndustry('poultry'),
        _fetchIndustry('paper'),
      ]);
      if (mounted) {
        setState(() {
          _summary        = (results[0] as Map<String, dynamic>)['data'] as Map<String, dynamic>?;
          _dairyIndustry   = results[1] as Map<String, dynamic>?;
          _poultryIndustry = results[2] as Map<String, dynamic>?;
          _paperIndustry   = results[3] as Map<String, dynamic>?;
        });
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load reports. Please try again.');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<Map<String, dynamic>?> _fetchIndustry(String industry) async {
    try {
      final res = await hrGroupsApi.get('/api/v1/dashboard/industry/$industry');
      return (res['data'] as Map<String, dynamic>?) ?? {};
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Reports'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            onPressed: _isLoading ? null : _load,
          ),
        ],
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
                  label: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    final s = _summary ?? {};
    final revenue  = double.tryParse(s['total_revenue']?.toString() ?? '0') ?? 0;
    final expenses = double.tryParse(s['total_expenses']?.toString() ?? '0') ?? 0;
    final cashBal  = double.tryParse(s['cash_balance']?.toString() ?? '0') ?? 0;
    final pendingApprovals = s['pending_approvals'] as int? ?? 0;
    final overdueTasks     = s['overdue_tasks'] as int? ?? 0;
    final netProfit        = revenue - expenses;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // ── P&L Summary ────────────────────────────────────────────────────
          _sectionHeader('P&L Summary'),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: Colors.grey.shade200),
            ),
            child: Column(
              children: [
                _plRow('Total Revenue', revenue, AppColors.success),
                const Divider(height: 20),
                _plRow('Total Expenses', expenses, AppColors.error),
                const Divider(height: 20),
                _plRow(
                  'Net Profit',
                  netProfit,
                  netProfit >= 0 ? AppColors.success : AppColors.error,
                  isTotal: true,
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // ── Cash & Bank ────────────────────────────────────────────────────
          _sectionHeader('Cash & Bank'),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [AppColors.primaryNavy, AppColors.primaryNavyLight],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Cash Balance',
                    style: TextStyle(color: Colors.white70, fontSize: 13)),
                const SizedBox(height: 6),
                Text(_fmt(cashBal),
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 32,
                        fontWeight: FontWeight.w800)),
                const SizedBox(height: 16),
                Row(children: [
                  _quickStat('\u231B Pending',
                      '$pendingApprovals approvals', AppColors.warning),
                  const SizedBox(width: 16),
                  _quickStat('\u26A0 Overdue',
                      '$overdueTasks tasks', AppColors.error),
                ]),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // ── Industry Performance ───────────────────────────────────────────
          _sectionHeader('Industry Performance'),
          const SizedBox(height: 10),
          _industryCard(
            'Dairy – HR Farms',
            AppColors.dairyAmber,
            const Color(0xFFFEF3C7),
            Icons.water_drop_outlined,
            _dairyIndustry,
          ),
          const SizedBox(height: 10),
          _industryCard(
            'Poultry Farm',
            AppColors.poultryPurple,
            const Color(0xFFEDE9FE),
            Icons.egg_outlined,
            _poultryIndustry,
          ),
          const SizedBox(height: 10),
          _industryCard(
            'Paper Industry',
            AppColors.paperEmerald,
            const Color(0xFFD1FAE5),
            Icons.description_outlined,
            _paperIndustry,
          ),
          const SizedBox(height: 20),

          // ── Revenue vs Expenses Bar Chart ──────────────────────────────────
          _sectionHeader('Revenue vs Expenses'),
          const SizedBox(height: 10),
          _barChartCard([
            _IndustryBarData(
              'Dairy',
              AppColors.dairyAmber,
              double.tryParse(_dairyIndustry?['revenue']?.toString() ?? '0') ?? 0,
              double.tryParse(_dairyIndustry?['expenses']?.toString() ?? '0') ?? 0,
            ),
            _IndustryBarData(
              'Poultry',
              AppColors.poultryPurple,
              double.tryParse(_poultryIndustry?['revenue']?.toString() ?? '0') ?? 0,
              double.tryParse(_poultryIndustry?['expenses']?.toString() ?? '0') ?? 0,
            ),
            _IndustryBarData(
              'Paper',
              AppColors.paperEmerald,
              double.tryParse(_paperIndustry?['revenue']?.toString() ?? '0') ?? 0,
              double.tryParse(_paperIndustry?['expenses']?.toString() ?? '0') ?? 0,
            ),
          ]),
          const SizedBox(height: 24),
        ],
      ),
    );
  }

  Widget _sectionHeader(String title) => Text(title,
      style: const TextStyle(
          fontSize: 16,
          fontWeight: FontWeight.w700,
          color: AppColors.textPrimary));

  Widget _plRow(String label, double value, Color color,
      {bool isTotal = false}) =>
      Row(children: [
        Expanded(
          child: Text(label,
              style: TextStyle(
                  fontSize: isTotal ? 15 : 14,
                  fontWeight:
                      isTotal ? FontWeight.w700 : FontWeight.w500,
                  color: AppColors.textPrimary)),
        ),
        Row(children: [
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(_fmt(value),
              style: TextStyle(
                  fontSize: isTotal ? 17 : 15,
                  fontWeight: FontWeight.w700,
                  color: color)),
        ]),
      ]);

  Widget _quickStat(String label, String value, Color color) => Container(
        padding:
            const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white.withOpacity(0.1),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label,
                style: TextStyle(
                    color: Colors.white.withOpacity(0.7), fontSize: 11)),
            const SizedBox(height: 2),
            Text(value,
                style: const TextStyle(
                    color: Colors.white,
                    fontSize: 14,
                    fontWeight: FontWeight.w600)),
          ],
        ),
      );

  Widget _industryCard(
    String name,
    Color color,
    Color bg,
    IconData icon,
    Map<String, dynamic>? data,
  ) {
    final rev      = double.tryParse(data?['revenue']?.toString() ?? '0') ?? 0;
    final exp      = double.tryParse(data?['expenses']?.toString() ?? '0') ?? 0;
    final profit   = rev - exp;
    final hasData  = data != null;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.grey.shade200),
      ),
      child: Row(children: [
        Container(
          width: 44,
          height: 44,
          decoration:
              BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
          child: Icon(icon, color: color, size: 22),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(name,
                  style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: 14,
                      color: AppColors.textPrimary)),
              if (hasData) ...[
                const SizedBox(height: 4),
                Row(children: [
                  _miniStat('Rev', _fmt(rev), AppColors.success),
                  const SizedBox(width: 10),
                  _miniStat('Exp', _fmt(exp), AppColors.error),
                ]),
              ] else
                const Text('No data available',
                    style: TextStyle(
                        fontSize: 12, color: AppColors.textTertiary)),
            ],
          ),
        ),
        if (hasData)
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              const Text('Profit',
                  style: TextStyle(
                      fontSize: 11, color: AppColors.textSecondary)),
              Text(_fmt(profit),
                  style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: profit >= 0 ? AppColors.success : AppColors.error)),
            ],
          ),
      ]),
    );
  }

  Widget _miniStat(String label, String value, Color color) => Row(
        children: [
          Text('$label: ',
              style: const TextStyle(
                  fontSize: 11, color: AppColors.textSecondary)),
          Text(value,
              style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: color)),
        ],
      );

  Widget _barChartCard(List<_IndustryBarData> industries) {
    final maxVal = industries.fold<double>(
        1,
        (max, d) =>
            [max, d.revenue, d.expenses].reduce((a, b) => a > b ? a : b));

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.grey.shade200),
      ),
      child: Column(
        children: [
          // Legend
          Row(children: [
            _legendDot(AppColors.success, 'Revenue'),
            const SizedBox(width: 16),
            _legendDot(AppColors.error, 'Expenses'),
          ]),
          const SizedBox(height: 16),
          ...industries.map((d) => _barRow(d, maxVal)),
        ],
      ),
    );
  }

  Widget _legendDot(Color color, String label) => Row(children: [
        Container(
            width: 10,
            height: 10,
            decoration:
                BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 6),
        Text(label,
            style: const TextStyle(
                fontSize: 12, color: AppColors.textSecondary)),
      ]);

  Widget _barRow(_IndustryBarData d, double maxVal) {
    final revFraction = maxVal > 0 ? (d.revenue / maxVal).clamp(0.0, 1.0) : 0.0;
    final expFraction = maxVal > 0 ? (d.expenses / maxVal).clamp(0.0, 1.0) : 0.0;

    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            Container(
              width: 10,
              height: 10,
              decoration: BoxDecoration(
                  color: d.color, borderRadius: BorderRadius.circular(2)),
            ),
            const SizedBox(width: 6),
            Text(d.name,
                style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary)),
          ]),
          const SizedBox(height: 6),
          _barLine('Rev', revFraction, AppColors.success, _fmt(d.revenue)),
          const SizedBox(height: 4),
          _barLine('Exp', expFraction, AppColors.error, _fmt(d.expenses)),
        ],
      ),
    );
  }

  Widget _barLine(
      String label, double fraction, Color color, String valueLabel) =>
      Row(children: [
        SizedBox(
            width: 28,
            child: Text(label,
                style: const TextStyle(
                    fontSize: 10, color: AppColors.textSecondary))),
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: fraction,
              backgroundColor: color.withOpacity(0.12),
              valueColor: AlwaysStoppedAnimation<Color>(color),
              minHeight: 10,
            ),
          ),
        ),
        const SizedBox(width: 8),
        Text(valueLabel,
            style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: color)),
      ]);
}

class _IndustryBarData {
  final String name;
  final Color color;
  final double revenue;
  final double expenses;
  const _IndustryBarData(this.name, this.color, this.revenue, this.expenses);
}
