import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class BillsListScreen extends ConsumerStatefulWidget {
  const BillsListScreen({super.key});

  @override
  ConsumerState<BillsListScreen> createState() => _BillsListScreenState();
}

class _BillsListScreenState extends ConsumerState<BillsListScreen> {
  List<Map<String, dynamic>> _bills = [];
  bool _isLoading = true;
  String? _error;
  String _filter = 'all';

  static const _filterOptions = [
    {'key': 'all', 'label': 'All'},
    {'key': 'draft', 'label': 'Draft'},
    {'key': 'pending', 'label': 'Pending'},
    {'key': 'paid', 'label': 'Paid'},
    {'key': 'overdue', 'label': 'Overdue'},
  ];

  String _fmt(double v) {
    if (v.abs() >= 10000000) return '\u20b9${(v / 10000000).toStringAsFixed(2)} Cr';
    if (v.abs() >= 100000) return '\u20b9${(v / 100000).toStringAsFixed(2)} L';
    return '\u20b9${v.toStringAsFixed(0)}';
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final raw = await hrGroupsApi.getList('/api/v1/finance/bills');
      if (mounted) setState(() => _bills = raw.cast<Map<String, dynamic>>());
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load bills. Please try again.');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  List<Map<String, dynamic>> get _filtered {
    if (_filter == 'all') return _bills;
    return _bills.where((b) => (b['status'] as String?)?.toLowerCase() == _filter).toList();
  }

  Color _industryFg(String? industry) {
    switch (industry?.toLowerCase()) {
      case 'dairy':   return AppColors.dairyAmber;
      case 'poultry': return AppColors.poultryPurple;
      case 'paper':   return AppColors.paperEmerald;
      default:        return AppColors.primaryNavy;
    }
  }

  Color _industryBg(String? industry) {
    switch (industry?.toLowerCase()) {
      case 'dairy':   return const Color(0xFFFEF3C7);
      case 'poultry': return const Color(0xFFEDE9FE);
      case 'paper':   return const Color(0xFFD1FAE5);
      default:        return const Color(0xFFE0E7FF);
    }
  }

  ({Color fg, Color bg, String label}) _statusStyle(String? status) {
    switch (status?.toLowerCase()) {
      case 'draft':    return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: 'Draft');
      case 'pending':  return (fg: const Color(0xFF92400E), bg: const Color(0xFFFEF3C7), label: 'Pending');
      case 'approved': return (fg: AppColors.info, bg: const Color(0xFFDBEAFE), label: 'Approved');
      case 'paid':     return (fg: AppColors.success, bg: const Color(0xFFDCFCE7), label: 'Paid');
      case 'overdue':  return (fg: AppColors.error, bg: const Color(0xFFFEE2E2), label: 'Overdue');
      default:         return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: status ?? '—');
    }
  }

  void _openAddSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _AddBillSheet(onSaved: _load),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Bills & Invoices'),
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
                      onSelected: (_) => setState(() => _filter = f['key']!),
                    ),
                  );
                }).toList(),
              ),
            ),
          ),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'bills_fab',
        onPressed: _openAddSheet,
        backgroundColor: AppColors.secondaryGreen,
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text('New Bill',
            style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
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

    final bills = _filtered;
    if (bills.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.receipt_long_outlined,
                size: 56, color: AppColors.textTertiary),
            const SizedBox(height: 12),
            Text(
              _filter == 'all' ? 'No bills found' : 'No ${_filter} bills',
              style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary),
            ),
            const SizedBox(height: 6),
            const Text('Bills and invoices will appear here',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 13)),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: bills.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _billCard(bills[i]),
      ),
    );
  }

  Widget _billCard(Map<String, dynamic> bill) {
    final billNumber = (bill['bill_number'] as String?) ?? '—';
    final supplier   = (bill['supplier_name'] as String?) ?? '—';
    final industry   = (bill['industry'] as String?) ?? '';
    final billDate   = bill['bill_date'] as String?;
    final total      = double.tryParse(bill['total_amount']?.toString() ?? '0') ?? 0;
    final status     = (bill['status'] as String?) ?? 'draft';
    final st         = _statusStyle(status);

    String formattedDate = '—';
    if (billDate != null && billDate.isNotEmpty) {
      try {
        formattedDate = DateFormat('dd MMM yyyy').format(DateTime.parse(billDate));
      } catch (_) {}
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Expanded(
                child: Text(billNumber,
                    style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                        color: AppColors.textPrimary)),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                    color: st.bg,
                    borderRadius: BorderRadius.circular(20)),
                child: Text(st.label,
                    style: TextStyle(
                        color: st.fg,
                        fontSize: 11,
                        fontWeight: FontWeight.w600)),
              ),
            ]),
            const SizedBox(height: 6),
            Text(supplier,
                style: const TextStyle(
                    fontSize: 13, color: AppColors.textSecondary)),
            const SizedBox(height: 8),
            Row(children: [
              if (industry.isNotEmpty)
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: _industryBg(industry),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    industry[0].toUpperCase() + industry.substring(1),
                    style: TextStyle(
                        color: _industryFg(industry),
                        fontSize: 11,
                        fontWeight: FontWeight.w600),
                  ),
                ),
              const Spacer(),
              Text(formattedDate,
                  style: const TextStyle(
                      fontSize: 12, color: AppColors.textSecondary)),
              const SizedBox(width: 12),
              Text(_fmt(total),
                  style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary)),
            ]),
          ],
        ),
      ),
    );
  }
}

// ── Add Bill Sheet ─────────────────────────────────────────────────────────────

class _AddBillSheet extends StatefulWidget {
  final VoidCallback onSaved;
  const _AddBillSheet({required this.onSaved});

  @override
  State<_AddBillSheet> createState() => _AddBillSheetState();
}

class _AddBillSheetState extends State<_AddBillSheet> {
  final _formKey  = GlobalKey<FormState>();
  final _billNumCtrl  = TextEditingController();
  final _supplierCtrl = TextEditingController();
  final _amountCtrl   = TextEditingController();
  DateTime? _billDate;
  DateTime? _dueDate;
  String _industry = 'dairy';
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _billNumCtrl.dispose();
    _supplierCtrl.dispose();
    _amountCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate(bool isBillDate) async {
    final d = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2020),
      lastDate: DateTime(2030),
    );
    if (d != null) setState(() => isBillDate ? _billDate = d : _dueDate = d);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() { _saving = true; _err = null; });
    try {
      await hrGroupsApi.post('/api/v1/finance/bills', {
        'bill_number': _billNumCtrl.text.trim(),
        'supplier_name': _supplierCtrl.text.trim(),
        'industry': _industry,
        if (_billDate != null)
          'bill_date': _billDate!.toIso8601String().substring(0, 10),
        if (_dueDate != null)
          'due_date': _dueDate!.toIso8601String().substring(0, 10),
        if (_amountCtrl.text.trim().isNotEmpty)
          'total_amount': double.tryParse(_amountCtrl.text.trim()) ?? 0,
      });
      if (mounted) Navigator.pop(context);
      widget.onSaved();
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } catch (_) {
      if (mounted) setState(() => _err = 'Failed to save bill.');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bp = MediaQuery.of(context).viewInsets.bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 16, 20, bp + 24),
      child: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                const Text('New Bill',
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
              const SizedBox(height: 8),
              if (_err != null) ...[
                _ErrBanner(msg: _err!),
                const SizedBox(height: 10),
              ],
              TextFormField(
                controller: _billNumCtrl,
                decoration: const InputDecoration(
                    labelText: 'Bill Number *', hintText: 'INV-001'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Bill Number is required' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _supplierCtrl,
                decoration: const InputDecoration(
                    labelText: 'Supplier *', hintText: 'Supplier name'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Supplier is required' : null,
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _industry,
                decoration: const InputDecoration(labelText: 'Industry'),
                items: const [
                  DropdownMenuItem(value: 'dairy',   child: Text('Dairy')),
                  DropdownMenuItem(value: 'poultry', child: Text('Poultry')),
                  DropdownMenuItem(value: 'paper',   child: Text('Paper')),
                ],
                onChanged: (v) => setState(() => _industry = v!),
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: GestureDetector(
                    onTap: () => _pickDate(true),
                    child: InputDecorator(
                      decoration: const InputDecoration(labelText: 'Bill Date'),
                      child: Text(
                        _billDate != null
                            ? DateFormat('dd MMM yyyy').format(_billDate!)
                            : 'Select date',
                        style: TextStyle(
                            color: _billDate != null
                                ? AppColors.textPrimary
                                : AppColors.textTertiary,
                            fontSize: 14),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: GestureDetector(
                    onTap: () => _pickDate(false),
                    child: InputDecorator(
                      decoration: const InputDecoration(labelText: 'Due Date'),
                      child: Text(
                        _dueDate != null
                            ? DateFormat('dd MMM yyyy').format(_dueDate!)
                            : 'Select date',
                        style: TextStyle(
                            color: _dueDate != null
                                ? AppColors.textPrimary
                                : AppColors.textTertiary,
                            fontSize: 14),
                      ),
                    ),
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              TextFormField(
                controller: _amountCtrl,
                keyboardType:
                    const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(
                    labelText: 'Total Amount (\u20b9)', hintText: '0.00'),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton(
                  onPressed: _saving ? null : _save,
                  child: _saving
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.white))
                      : const Text('Save Bill'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Shared error banner ────────────────────────────────────────────────────────

class _ErrBanner extends StatelessWidget {
  final String msg;
  const _ErrBanner({required this.msg});

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: AppColors.error.withOpacity(0.08),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: AppColors.error.withOpacity(0.3)),
        ),
        child: Text(msg,
            style: const TextStyle(color: AppColors.error, fontSize: 13)),
      );
}
