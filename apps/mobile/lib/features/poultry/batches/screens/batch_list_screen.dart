import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class BatchListScreen extends ConsumerStatefulWidget {
  const BatchListScreen({super.key});

  @override
  ConsumerState<BatchListScreen> createState() => _BatchListScreenState();
}

class _BatchListScreenState extends ConsumerState<BatchListScreen> {
  List<Map<String, dynamic>> _batches = [];
  bool _isLoading = true;
  String? _error;
  String _filter = 'all';

  static const _filterOptions = [
    {'key': 'all', 'label': 'All'},
    {'key': 'active', 'label': 'Active'},
    {'key': 'closed', 'label': 'Closed'},
  ];

  final _dateFmt = DateFormat('dd MMM yyyy');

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
      final raw =
          await hrGroupsApi.getList('/api/v1/poultry/batches');
      List<Map<String, dynamic>> list =
          raw.cast<Map<String, dynamic>>();
      if (_filter != 'all') {
        list = list
            .where((b) =>
                (b['status'] as String?)?.toLowerCase() == _filter)
            .toList();
      }
      if (mounted) setState(() => _batches = list);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) {
        setState(
            () => _error = 'Failed to load batches. Please try again.');
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  static Color _statusFg(String? s) {
    switch (s?.toLowerCase()) {
      case 'active':
        return AppColors.success;
      case 'closed':
        return AppColors.textSecondary;
      case 'sold':
        return AppColors.info;
      default:
        return AppColors.textTertiary;
    }
  }

  static Color _statusBg(String? s) {
    switch (s?.toLowerCase()) {
      case 'active':
        return const Color(0xFFDCFCE7);
      case 'closed':
        return const Color(0xFFF3F4F6);
      case 'sold':
        return const Color(0xFFDBEAFE);
      default:
        return const Color(0xFFF3F4F6);
    }
  }

  static Color _birdTypeFg(String? t) {
    switch (t?.toLowerCase()) {
      case 'broiler':
        return AppColors.poultryPurple;
      case 'layer':
        return AppColors.secondaryGreen;
      case 'breeder':
        return AppColors.dairyAmber;
      default:
        return AppColors.textSecondary;
    }
  }

  static Color _birdTypeBg(String? t) {
    switch (t?.toLowerCase()) {
      case 'broiler':
        return const Color(0xFFEDE9FE);
      case 'layer':
        return const Color(0xFFD1FAE5);
      case 'breeder':
        return const Color(0xFFFEF3C7);
      default:
        return const Color(0xFFF3F4F6);
    }
  }

  String _fmtDate(String? s) {
    if (s == null || s.isEmpty) return '—';
    try {
      return _dateFmt.format(DateTime.parse(s));
    } catch (_) {
      return s;
    }
  }

  void _openAddSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius:
            BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _AddBatchSheet(onSaved: _load),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Poultry Batches'),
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
                      label: Text(
                        f['label']!,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: sel ? Colors.white : Colors.white70,
                        ),
                      ),
                      selected: sel,
                      showCheckmark: false,
                      selectedColor: AppColors.poultryPurple,
                      backgroundColor:
                          Colors.white.withOpacity(0.12),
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
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'batch_list_fab',
        onPressed: _openAddSheet,
        backgroundColor: AppColors.poultryPurple,
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text('Add Batch',
            style: TextStyle(
                color: Colors.white, fontWeight: FontWeight.w600)),
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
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
                  style:
                      const TextStyle(color: AppColors.textSecondary)),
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
    if (_batches.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('🐓', style: TextStyle(fontSize: 60)),
            const SizedBox(height: 12),
            const Text('No batches found',
                style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary)),
            const SizedBox(height: 6),
            Text(
              _filter == 'all'
                  ? 'Add your first poultry batch to get started'
                  : 'No ${_filter} batches right now',
              style: const TextStyle(
                  color: AppColors.textSecondary, fontSize: 13),
            ),
            if (_filter == 'all') ...[
              const SizedBox(height: 20),
              ElevatedButton.icon(
                onPressed: _openAddSheet,
                icon: const Icon(Icons.add, size: 18),
                label: const Text('Add Batch'),
              ),
            ],
          ],
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: _batches.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _batchCard(_batches[i]),
      ),
    );
  }

  Widget _batchCard(Map<String, dynamic> b) {
    final batchName =
        (b['batch_name'] as String?) ?? 'Unnamed Batch';
    final birdType = (b['bird_type'] as String?) ?? 'other';
    final arrivalDate = _fmtDate(b['arrival_date'] as String?);
    final quantity =
        int.tryParse(b['initial_quantity']?.toString() ?? '0') ?? 0;
    final location = (b['house_location'] as String?) ?? '—';
    final status = (b['status'] as String?) ?? 'active';

    return Card(
      child: InkWell(
        onTap: () => context.go('/poultry/batches/${b['id']}'),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding:
              const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                Expanded(
                  child: Text(batchName,
                      style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 15,
                          color: AppColors.textPrimary)),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: _birdTypeBg(birdType),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    birdType[0].toUpperCase() +
                        birdType.substring(1),
                    style: TextStyle(
                        color: _birdTypeFg(birdType),
                        fontSize: 11,
                        fontWeight: FontWeight.w600),
                  ),
                ),
                const SizedBox(width: 6),
                Container(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: _statusBg(status),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    status[0].toUpperCase() + status.substring(1),
                    style: TextStyle(
                        color: _statusFg(status),
                        fontSize: 11,
                        fontWeight: FontWeight.w600),
                  ),
                ),
              ]),
              const SizedBox(height: 8),
              Row(children: [
                _infoChip(Icons.calendar_today_outlined, arrivalDate),
                const SizedBox(width: 12),
                _infoChip(Icons.egg_outlined,
                    '${NumberFormat('#,##0').format(quantity)} birds'),
                const SizedBox(width: 12),
                _infoChip(Icons.home_outlined, location),
              ]),
            ],
          ),
        ),
      ),
    );
  }

  Widget _infoChip(IconData icon, String label) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13, color: AppColors.textTertiary),
          const SizedBox(width: 4),
          Text(label,
              style: const TextStyle(
                  fontSize: 11, color: AppColors.textSecondary)),
        ],
      );
}

// ── Add Batch Sheet ───────────────────────────────────────────────────────────

class _AddBatchSheet extends StatefulWidget {
  final VoidCallback onSaved;
  const _AddBatchSheet({required this.onSaved});

  @override
  State<_AddBatchSheet> createState() => _AddBatchSheetState();
}

class _AddBatchSheetState extends State<_AddBatchSheet> {
  final _formKey = GlobalKey<FormState>();
  final _batchIdCtrl = TextEditingController();
  final _batchNameCtrl = TextEditingController();
  final _breedCtrl = TextEditingController();
  final _quantityCtrl = TextEditingController();
  final _locationCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  String _birdType = 'broiler';
  DateTime _arrivalDate = DateTime.now();
  bool _saving = false;
  String? _err;
  final _dateFmt = DateFormat('dd MMM yyyy');

  @override
  void dispose() {
    _batchIdCtrl.dispose();
    _batchNameCtrl.dispose();
    _breedCtrl.dispose();
    _quantityCtrl.dispose();
    _locationCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final d = await showDatePicker(
      context: context,
      initialDate: _arrivalDate,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
    );
    if (d != null && mounted) setState(() => _arrivalDate = d);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await hrGroupsApi.post('/api/v1/poultry/batches', {
        'batch_id': _batchIdCtrl.text.trim(),
        'batch_name': _batchNameCtrl.text.trim(),
        if (_breedCtrl.text.trim().isNotEmpty)
          'breed': _breedCtrl.text.trim(),
        'bird_type': _birdType,
        'arrival_date': DateFormat('yyyy-MM-dd').format(_arrivalDate),
        'initial_quantity':
            int.tryParse(_quantityCtrl.text.trim()) ?? 0,
        if (_locationCtrl.text.trim().isNotEmpty)
          'house_location': _locationCtrl.text.trim(),
        'status': 'active',
      });
      if (mounted) Navigator.pop(context);
      widget.onSaved();
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } catch (_) {
      if (mounted) setState(() => _err = 'Failed to save. Please try again.');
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
                const Text('Add New Batch',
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
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _batchIdCtrl,
                    textCapitalization: TextCapitalization.characters,
                    decoration: const InputDecoration(
                        labelText: 'Batch ID *',
                        hintText: 'e.g. PB-001'),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty)
                            ? 'Batch ID required'
                            : null,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _batchNameCtrl,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(
                        labelText: 'Batch Name *',
                        hintText: 'e.g. Summer 2024'),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty)
                            ? 'Name required'
                            : null,
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              TextFormField(
                controller: _breedCtrl,
                decoration: const InputDecoration(
                    labelText: 'Breed',
                    hintText: 'e.g. Cobb 500, BV-300'),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _birdType,
                decoration:
                    const InputDecoration(labelText: 'Bird Type *'),
                items: const [
                  DropdownMenuItem(
                      value: 'broiler', child: Text('Broiler')),
                  DropdownMenuItem(
                      value: 'layer', child: Text('Layer')),
                  DropdownMenuItem(
                      value: 'breeder', child: Text('Breeder')),
                  DropdownMenuItem(
                      value: 'other', child: Text('Other')),
                ],
                onChanged: (v) => setState(() => _birdType = v!),
              ),
              const SizedBox(height: 12),
              InkWell(
                onTap: _pickDate,
                child: InputDecorator(
                  decoration:
                      const InputDecoration(labelText: 'Arrival Date *'),
                  child: Text(_dateFmt.format(_arrivalDate),
                      style: const TextStyle(
                          fontSize: 14,
                          color: AppColors.textPrimary)),
                ),
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _quantityCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Initial Quantity *',
                        hintText: '1000'),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty)
                            ? 'Quantity required'
                            : null,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _locationCtrl,
                    decoration: const InputDecoration(
                        labelText: 'House / Location',
                        hintText: 'Shed A'),
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              TextFormField(
                controller: _notesCtrl,
                decoration: const InputDecoration(labelText: 'Notes'),
                maxLines: 2,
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
                      : const Text('Save Batch'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Shared error banner ───────────────────────────────────────────────────────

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
            style:
                const TextStyle(color: AppColors.error, fontSize: 13)),
      );
}
