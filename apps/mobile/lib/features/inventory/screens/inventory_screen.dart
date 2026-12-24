import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../data/supabase_client/supabase_client.dart';
import '../../../shared/theme/app_theme.dart';

class InventoryScreen extends ConsumerStatefulWidget {
  const InventoryScreen({super.key});

  @override
  ConsumerState<InventoryScreen> createState() => _InventoryScreenState();
}

class _InventoryScreenState extends ConsumerState<InventoryScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _isLoading = true;
  String? _error;
  String _searchQuery = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _isLoading = true; _error = null; });
    try {
      final raw = await hrGroupsApi.getList('/api/v1/inventory/items');
      if (mounted) setState(() => _items = raw.cast<Map<String, dynamic>>());
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load inventory. Please try again.');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  List<Map<String, dynamic>> get _filtered {
    if (_searchQuery.isEmpty) return _items;
    final q = _searchQuery.toLowerCase();
    return _items
        .where((item) =>
            ((item['item_name'] as String?) ?? '').toLowerCase().contains(q) ||
            ((item['item_code'] as String?) ?? '').toLowerCase().contains(q) ||
            ((item['category'] as String?) ?? '').toLowerCase().contains(q))
        .toList();
  }

  Color _categoryColor(String? cat) {
    switch (cat?.toLowerCase()) {
      case 'raw material':  return AppColors.info;
      case 'finished good': return AppColors.success;
      case 'packaging':     return AppColors.warning;
      case 'spare parts':   return AppColors.poultryPurple;
      case 'feed':          return AppColors.dairyAmber;
      default:              return AppColors.primaryNavy;
    }
  }

  Color _categoryBg(String? cat) {
    switch (cat?.toLowerCase()) {
      case 'raw material':  return const Color(0xFFDBEAFE);
      case 'finished good': return const Color(0xFFDCFCE7);
      case 'packaging':     return const Color(0xFFFEF3C7);
      case 'spare parts':   return const Color(0xFFEDE9FE);
      case 'feed':          return const Color(0xFFFEF3C7);
      default:              return const Color(0xFFE0E7FF);
    }
  }

  int get _lowStockCount =>
      _items.where((item) {
        final current = double.tryParse(item['current_stock']?.toString() ?? '0') ?? 0;
        final min     = double.tryParse(item['min_stock_level']?.toString() ?? '0') ?? 0;
        return current <= min;
      }).length;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Inventory'),
        actions: [
          if (!_isLoading && _lowStockCount > 0)
            Padding(
              padding: const EdgeInsets.only(right: 12),
              child: Center(
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.warning,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(Icons.warning_amber_rounded,
                        color: Colors.white, size: 14),
                    const SizedBox(width: 4),
                    Text('$_lowStockCount low',
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 12,
                            fontWeight: FontWeight.w600)),
                  ]),
                ),
              ),
            ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              onChanged: (v) => setState(() => _searchQuery = v),
              decoration: InputDecoration(
                hintText: 'Search items...',
                prefixIcon:
                    const Icon(Icons.search_rounded, size: 20),
                suffixIcon: _searchQuery.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear, size: 18),
                        onPressed: () => setState(() => _searchQuery = ''),
                      )
                    : null,
              ),
            ),
          ),
          Expanded(child: _buildBody()),
        ],
      ),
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

    final items = _filtered;
    if (items.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.inventory_2_outlined,
                size: 56, color: AppColors.textTertiary),
            const SizedBox(height: 12),
            Text(
              _searchQuery.isNotEmpty
                  ? 'No items match "$_searchQuery"'
                  : 'No inventory items',
              style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        itemCount: items.length,
        separatorBuilder: (_, __) => const SizedBox(height: 8),
        itemBuilder: (_, i) => _itemCard(items[i]),
      ),
    );
  }

  Widget _itemCard(Map<String, dynamic> item) {
    final itemCode    = (item['item_code'] as String?) ?? '—';
    final itemName    = (item['item_name'] as String?) ?? '—';
    final category    = (item['category'] as String?) ?? '';
    final unit        = (item['unit'] as String?) ?? '';
    final current     = double.tryParse(item['current_stock']?.toString() ?? '0') ?? 0;
    final minLevel    = double.tryParse(item['min_stock_level']?.toString() ?? '0') ?? 0;
    final unitCost    = double.tryParse(item['unit_cost']?.toString() ?? '0') ?? 0;
    final isLowStock  = current <= minLevel;

    return Container(
      decoration: BoxDecoration(
        color: isLowStock
            ? const Color(0xFFFFFBEB)
            : Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isLowStock
              ? const Color(0xFFFDE68A)
              : Colors.grey.shade200,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: isLowStock
                  ? const Color(0xFFFEF3C7)
                  : const Color(0xFFF3F4F6),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(
              isLowStock
                  ? Icons.warning_amber_rounded
                  : Icons.inventory_2_outlined,
              color: isLowStock ? AppColors.warning : AppColors.textSecondary,
              size: 22,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(itemName,
                    style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: AppColors.textPrimary)),
                const SizedBox(height: 2),
                Row(children: [
                  Text(itemCode,
                      style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                          color: AppColors.textSecondary)),
                  if (category.isNotEmpty) ...[
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: _categoryBg(category),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(category,
                          style: TextStyle(
                              color: _categoryColor(category),
                              fontSize: 10,
                              fontWeight: FontWeight.w600)),
                    ),
                  ],
                ]),
                if (unitCost > 0) ...[
                  const SizedBox(height: 2),
                  Text('\u20b9${unitCost.toStringAsFixed(2)} / $unit',
                      style: const TextStyle(
                          fontSize: 11, color: AppColors.textTertiary)),
                ],
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text('${current.toStringAsFixed(current.truncateToDouble() == current ? 0 : 1)} $unit',
                  style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: isLowStock ? AppColors.warning : AppColors.textPrimary)),
              const SizedBox(height: 2),
              Text('Min: ${minLevel.toStringAsFixed(0)} $unit',
                  style: TextStyle(
                      fontSize: 11,
                      color: isLowStock
                          ? AppColors.warning
                          : AppColors.textTertiary)),
              if (isLowStock) ...[
                const SizedBox(height: 2),
                const Text('Low Stock',
                    style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        color: AppColors.warning)),
              ],
            ],
          ),
        ]),
      ),
    );
  }
}
