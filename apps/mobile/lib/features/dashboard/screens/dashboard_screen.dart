import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../shared/theme/app_theme.dart';

class DashboardScreen extends ConsumerStatefulWidget {
  const DashboardScreen({super.key});

  @override
  ConsumerState<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends ConsumerState<DashboardScreen> {
  Map<String, dynamic>? _summary;
  bool _isLoading = true;
  String? _companyName;

  @override
  void initState() {
    super.initState();
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    final supabase = Supabase.instance.client;
    final userId = supabase.auth.currentUser?.id;
    if (userId == null) return;

    try {
      final partner = await supabase
        .from('partners')
        .select('company_id, companies(name)')
        .eq('user_id', userId)
        .single();

      final companyId = partner['company_id'] as String;
      _companyName = (partner['companies'] as Map?)?['name'] as String?;

      final summaryData = await supabase
        .rpc('get_dashboard_summary', params: {'p_company_id': companyId});

      if (mounted) {
        setState(() {
          _summary = summaryData as Map<String, dynamic>?;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_companyName ?? 'HR Industries'),
        actions: [
          IconButton(
            icon: const Icon(Icons.search_rounded),
            onPressed: () {},
          ),
          IconButton(
            icon: const Icon(Icons.notifications_outlined),
            onPressed: () => context.go('/notifications'),
          ),
        ],
      ),
      drawer: const _QuickIndustrySwitcher(),
      body: _isLoading
        ? const Center(child: CircularProgressIndicator())
        : RefreshIndicator(
            onRefresh: _loadDashboard,
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Welcome
                  Text(
                    'Financial Overview',
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Current financial year summary',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 20),

                  // Key Metrics Grid
                  _buildMetricsGrid(context),
                  const SizedBox(height: 20),

                  // Industry Quick Links
                  Text(
                    'Industries',
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 12),
                  _buildIndustryCards(context),
                  const SizedBox(height: 20),

                  // Pending Approvals alert
                  if ((_summary?['pending_approvals'] as int? ?? 0) > 0) ...[
                    _buildAlertCard(context),
                    const SizedBox(height: 20),
                  ],

                  // Quick actions
                  Text(
                    'Quick Actions',
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 12),
                  _buildQuickActions(context),
                ],
              ),
            ),
          ),
    );
  }

  Widget _buildMetricsGrid(BuildContext context) {
    final revenue = (_summary?['total_revenue'] as num?)?.toDouble() ?? 0;
    final expenses = (_summary?['total_expenses'] as num?)?.toDouble() ?? 0;
    final netProfit = revenue - expenses;
    final cashBalance = (_summary?['cash_balance'] as num?)?.toDouble() ?? 0;

    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisSpacing: 12,
      mainAxisSpacing: 12,
      childAspectRatio: 1.5,
      children: [
        _MetricCard(
          label: 'Total Revenue',
          value: _formatCurrency(revenue),
          icon: Icons.trending_up_rounded,
          color: AppColors.success,
        ),
        _MetricCard(
          label: 'Total Expenses',
          value: _formatCurrency(expenses),
          icon: Icons.trending_down_rounded,
          color: AppColors.error,
        ),
        _MetricCard(
          label: 'Net Profit',
          value: _formatCurrency(netProfit),
          icon: Icons.balance_rounded,
          color: netProfit >= 0 ? AppColors.success : AppColors.error,
        ),
        _MetricCard(
          label: 'Cash & Bank',
          value: _formatCurrency(cashBalance),
          icon: Icons.account_balance_wallet_rounded,
          color: AppColors.primaryNavy,
        ),
      ],
    );
  }

  Widget _buildIndustryCards(BuildContext context) {
    return Column(
      children: [
        _IndustryCard(
          industry: 'dairy',
          emoji: '🐄',
          label: 'Dairy – HR Farms',
          onTap: () => context.go('/dairy'),
        ),
        const SizedBox(height: 8),
        _IndustryCard(
          industry: 'poultry',
          emoji: '🐓',
          label: 'Poultry Farm',
          onTap: () => context.go('/poultry'),
        ),
        const SizedBox(height: 8),
        _IndustryCard(
          industry: 'paper',
          emoji: '📄',
          label: 'Paper Industry',
          onTap: () => context.go('/paper'),
        ),
      ],
    );
  }

  Widget _buildAlertCard(BuildContext context) {
    final count = _summary?['pending_approvals'] as int? ?? 0;
    return Card(
      color: const Color(0xFFFFFBEB),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: Color(0xFFFCD34D)),
      ),
      child: InkWell(
        onTap: () => context.go('/approvals'),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Icon(Icons.pending_actions_rounded, color: Color(0xFFD97706), size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$count Payment${count > 1 ? 's' : ''} Pending Approval',
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF92400E),
                        fontSize: 14,
                      ),
                    ),
                    const Text(
                      'Tap to review and approve',
                      style: TextStyle(color: Color(0xFFD97706), fontSize: 12),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right_rounded, color: Color(0xFFD97706)),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildQuickActions(BuildContext context) {
    final actions = [
      _QuickAction(icon: Icons.water_drop_rounded, label: 'Record Milk', route: '/dairy/milk', color: AppColors.dairyAmber),
      _QuickAction(icon: Icons.egg_rounded, label: 'Egg Collection', route: '/poultry/eggs', color: AppColors.poultryPurple),
      _QuickAction(icon: Icons.receipt_long_rounded, label: 'New Bill', route: '/bills/new', color: AppColors.primaryNavy),
      _QuickAction(icon: Icons.payment_rounded, label: 'New Payment', route: '/payments/new', color: AppColors.paperEmerald),
      _QuickAction(icon: Icons.task_alt_rounded, label: 'Add Task', route: '/tasks/new', color: AppColors.warning),
      _QuickAction(icon: Icons.bar_chart_rounded, label: 'Reports', route: '/reports', color: AppColors.info),
    ];

    return GridView.count(
      crossAxisCount: 3,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisSpacing: 10,
      mainAxisSpacing: 10,
      childAspectRatio: 1.1,
      children: actions.map((action) => _QuickActionButton(action: action, context: context)).toList(),
    );
  }

  String _formatCurrency(double amount) {
    if (amount.abs() >= 10000000) return '₹${(amount / 10000000).toStringAsFixed(2)} Cr';
    if (amount.abs() >= 100000) return '₹${(amount / 100000).toStringAsFixed(2)} L';
    if (amount.abs() >= 1000) return '₹${(amount / 1000).toStringAsFixed(1)} K';
    return '₹${amount.toStringAsFixed(0)}';
  }
}

class _MetricCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color color;

  const _MetricCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: [
                Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(
                    color: color.withOpacity(0.12),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Icon(icon, color: color, size: 18),
                ),
              ],
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 11,
                    color: AppColors.textSecondary,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: color == AppColors.error
                      ? AppColors.error
                      : color == AppColors.success
                        ? AppColors.success
                        : AppColors.textPrimary,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _IndustryCard extends StatelessWidget {
  final String industry;
  final String emoji;
  final String label;
  final VoidCallback onTap;

  const _IndustryCard({
    required this.industry,
    required this.emoji,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color = IndustryTheme.getColor(industry);
    final lightColor = IndustryTheme.getLightColor(industry);

    return Card(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: lightColor,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Center(child: Text(emoji, style: const TextStyle(fontSize: 22))),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  label,
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                    color: AppColors.textPrimary,
                  ),
                ),
              ),
              Icon(Icons.chevron_right_rounded, color: color, size: 20),
            ],
          ),
        ),
      ),
    );
  }
}

class _QuickAction {
  final IconData icon;
  final String label;
  final String route;
  final Color color;
  const _QuickAction({required this.icon, required this.label, required this.route, required this.color});
}

class _QuickActionButton extends StatelessWidget {
  final _QuickAction action;
  final BuildContext context;

  const _QuickActionButton({required this.action, required this.context});

  @override
  Widget build(BuildContext _) {
    return Card(
      child: InkWell(
        onTap: () => context.go(action.route),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: action.color.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(action.icon, color: action.color, size: 18),
              ),
              const SizedBox(height: 6),
              Text(
                action.label,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w500,
                  color: AppColors.textPrimary,
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _QuickIndustrySwitcher extends StatelessWidget {
  const _QuickIndustrySwitcher();

  @override
  Widget build(BuildContext context) {
    return const SizedBox.shrink();
  }
}
