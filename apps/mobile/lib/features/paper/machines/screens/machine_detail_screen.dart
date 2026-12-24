import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class MachineDetailScreen extends ConsumerStatefulWidget {
  final String machineId;
  const MachineDetailScreen({super.key, required this.machineId});

  @override
  ConsumerState<MachineDetailScreen> createState() =>
      _MachineDetailScreenState();
}

class _MachineDetailScreenState extends ConsumerState<MachineDetailScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  int _currentTab = 0;

  Map<String, dynamic>? _machine;
  List<Map<String, dynamic>> _production  = [];
  List<Map<String, dynamic>> _maintenance = [];
  bool _loadingMachine     = true;
  bool _loadingProduction  = false;
  bool _loadingMaintenance = false;
  String? _errorMachine;

  String _fmt(double v) {
    if (v.abs() >= 10000000) return '\u20b9${(v / 10000000).toStringAsFixed(2)} Cr';
    if (v.abs() >= 100000)   return '\u20b9${(v / 100000).toStringAsFixed(2)} L';
    return '\u20b9${v.toStringAsFixed(0)}';
  }

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _tabController.addListener(() {
      if (!_tabController.indexIsChanging) {
        setState(() => _currentTab = _tabController.index);
        if (_tabController.index == 0 && _production.isEmpty) {
          _loadProduction();
        } else if (_tabController.index == 1 && _maintenance.isEmpty) {
          _loadMaintenance();
        }
      }
    });
    _loadMachine();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadMachine() async {
    setState(() { _loadingMachine = true; _errorMachine = null; });
    try {
      final res = await hrGroupsApi.get('/api/v1/paper/machines/${widget.machineId}');
      final machine = res['data'] as Map<String, dynamic>?;
      if (mounted) {
        setState(() => _machine = machine);
        _loadProduction();
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMachine = e.message);
    } catch (_) {
      if (mounted) setState(() => _errorMachine = 'Failed to load machine.');
    } finally {
      if (mounted) setState(() => _loadingMachine = false);
    }
  }

  Future<void> _loadProduction() async {
    setState(() => _loadingProduction = true);
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/paper/machines/${widget.machineId}/production');
      if (mounted) setState(() => _production = raw.cast<Map<String, dynamic>>());
    } catch (_) {}
    finally {
      if (mounted) setState(() => _loadingProduction = false);
    }
  }

  Future<void> _loadMaintenance() async {
    setState(() => _loadingMaintenance = true);
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/paper/machines/${widget.machineId}/maintenance');
      if (mounted) setState(() => _maintenance = raw.cast<Map<String, dynamic>>());
    } catch (_) {}
    finally {
      if (mounted) setState(() => _loadingMaintenance = false);
    }
  }

  ({Color fg, Color bg, String label}) _statusStyle(String? status) {
    switch (status?.toLowerCase()) {
      case 'active':      return (fg: AppColors.success, bg: const Color(0xFFDCFCE7), label: 'Active');
      case 'idle':        return (fg: AppColors.warning, bg: const Color(0xFFFEF3C7), label: 'Idle');
      case 'maintenance': return (fg: const Color(0xFFEA580C), bg: const Color(0xFFFFF7ED), label: 'Maintenance');
      case 'breakdown':   return (fg: AppColors.error, bg: const Color(0xFFFEE2E2), label: 'Breakdown');
      default:            return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: status ?? '—');
    }
  }

  void _openAddProductionSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => _AddProductionSheet(
          machineId: widget.machineId, onSaved: _loadProduction),
    );
  }

  void _openAddMaintenanceSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => _AddMaintenanceSheet(
          machineId: widget.machineId, onSaved: _loadMaintenance),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loadingMachine) {
      return Scaffold(
        appBar: AppBar(title: const Text('Machine')),
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    if (_errorMachine != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Machine')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.error_outline,
                    size: 52, color: AppColors.error.withOpacity(0.7)),
                const SizedBox(height: 12),
                Text(_errorMachine!,
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: AppColors.textSecondary)),
                const SizedBox(height: 16),
                ElevatedButton.icon(
                    onPressed: _loadMachine,
                    icon: const Icon(Icons.refresh, size: 18),
                    label: const Text('Retry')),
              ],
            ),
          ),
        ),
      );
    }

    final machine     = _machine ?? {};
    final machineName = (machine['machine_name'] as String?) ?? 'Machine';
    final st          = _statusStyle(machine['status'] as String?);

    return Scaffold(
      appBar: AppBar(
        title: Text(machineName),
        bottom: TabBar(
          controller: _tabController,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white60,
          indicatorColor: Colors.white,
          tabs: const [
            Tab(text: 'Production'),
            Tab(text: 'Maintenance'),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton(
        heroTag: 'machine_detail_fab',
        onPressed: _currentTab == 0
            ? _openAddProductionSheet
            : _openAddMaintenanceSheet,
        backgroundColor: AppColors.paperEmerald,
        child: const Icon(Icons.add, color: Colors.white),
      ),
      body: Column(
        children: [
          _summaryCard(machine, st),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              children: [
                _buildProductionTab(),
                _buildMaintenanceTab(),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ── Summary Card ─────────────────────────────────────────────────────────────

  Widget _summaryCard(Map<String, dynamic> machine,
      ({Color fg, Color bg, String label}) st) {
    final machineId    = (machine['machine_id'] as String?) ?? '—';
    final manufacturer = (machine['manufacturer'] as String?) ?? '—';
    final model        = (machine['model'] as String?) ?? '—';
    final serialNumber = (machine['serial_number'] as String?) ?? '';
    final location     = (machine['location'] as String?) ?? '—';
    final operatorName = (machine['operator_name'] as String?) ?? '—';

    return Container(
      margin: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.grey.shade200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(machineId,
                      style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: AppColors.paperEmerald)),
                  Text('$manufacturer · $model',
                      style: const TextStyle(
                          fontSize: 12, color: AppColors.textSecondary)),
                ],
              ),
            ),
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                  color: st.bg, borderRadius: BorderRadius.circular(20)),
              child: Text(st.label,
                  style: TextStyle(
                      color: st.fg,
                      fontSize: 12,
                      fontWeight: FontWeight.w600)),
            ),
          ]),
          const Divider(height: 20),
          _infoRow(Icons.location_on_outlined, 'Location', location),
          const SizedBox(height: 6),
          _infoRow(Icons.person_outline, 'Operator', operatorName),
          if (serialNumber.isNotEmpty) ...[
            const SizedBox(height: 6),
            _infoRow(Icons.qr_code_outlined, 'Serial No.', serialNumber),
          ],
        ],
      ),
    );
  }

  Widget _infoRow(IconData icon, String label, String value) => Row(
        children: [
          Icon(icon, size: 15, color: AppColors.textTertiary),
          const SizedBox(width: 6),
          Text('$label: ',
              style: const TextStyle(
                  fontSize: 12, color: AppColors.textSecondary)),
          Expanded(
            child: Text(value,
                style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: AppColors.textPrimary)),
          ),
        ],
      );

  // ── Production Tab ───────────────────────────────────────────────────────────

  Widget _buildProductionTab() {
    if (_loadingProduction) return const Center(child: CircularProgressIndicator());

    if (_production.isEmpty) {
      return const Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.factory_outlined,
                size: 48, color: AppColors.textTertiary),
            SizedBox(height: 12),
            Text('No production records',
                style: TextStyle(color: AppColors.textSecondary)),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadProduction,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: _production.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _productionCard(_production[i]),
      ),
    );
  }

  Widget _productionCard(Map<String, dynamic> record) {
    final date   = record['production_date'] as String?;
    final shift  = (record['shift'] as String?) ?? '—';
    final target = record['target_output']?.toString() ?? '—';
    final actual = record['actual_output']?.toString() ?? '—';
    final unit   = (record['unit'] as String?) ?? '';
    final cost   = double.tryParse(record['production_cost']?.toString() ?? '0') ?? 0;
    final qr     = (record['quality_result'] as String?) ?? '';

    String formattedDate = '—';
    if (date != null && date.isNotEmpty) {
      try {
        formattedDate = DateFormat('dd MMM yyyy').format(DateTime.parse(date));
      } catch (_) {}
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Text(formattedDate,
                  style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: 14,
                      color: AppColors.textPrimary)),
              const SizedBox(width: 8),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                    color: const Color(0xFFD1FAE5),
                    borderRadius: BorderRadius.circular(10)),
                child: Text('Shift: $shift',
                    style: const TextStyle(
                        color: AppColors.paperEmerald,
                        fontSize: 11,
                        fontWeight: FontWeight.w600)),
              ),
              if (qr.isNotEmpty) ...[
                const SizedBox(width: 6),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: qr == 'pass'
                        ? const Color(0xFFDCFCE7)
                        : const Color(0xFFFEE2E2),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(qr[0].toUpperCase() + qr.substring(1),
                      style: TextStyle(
                          color: qr == 'pass' ? AppColors.success : AppColors.error,
                          fontSize: 11,
                          fontWeight: FontWeight.w600)),
                ),
              ],
              const Spacer(),
              if (cost > 0)
                Text(_fmt(cost),
                    style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: AppColors.textPrimary)),
            ]),
            const SizedBox(height: 10),
            Row(children: [
              _outputChip('Target', '$target $unit'.trim()),
              const SizedBox(width: 8),
              _outputChip('Actual', '$actual $unit'.trim()),
            ]),
          ],
        ),
      ),
    );
  }

  Widget _outputChip(String label, String value) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: const Color(0xFFF9FAFB),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: Colors.grey.shade200),
        ),
        child: Column(children: [
          Text(label,
              style: const TextStyle(
                  fontSize: 10, color: AppColors.textSecondary)),
          const SizedBox(height: 2),
          Text(value,
              style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary)),
        ]),
      );

  // ── Maintenance Tab ──────────────────────────────────────────────────────────

  Widget _buildMaintenanceTab() {
    if (_loadingMaintenance) return const Center(child: CircularProgressIndicator());

    if (_maintenance.isEmpty) {
      return const Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.build_outlined, size: 48, color: AppColors.textTertiary),
            SizedBox(height: 12),
            Text('No maintenance records',
                style: TextStyle(color: AppColors.textSecondary)),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadMaintenance,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: _maintenance.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _maintenanceCard(_maintenance[i]),
      ),
    );
  }

  Widget _maintenanceCard(Map<String, dynamic> record) {
    final eventType  = (record['event_type'] as String?) ?? '—';
    final startTime  = record['start_time'] as String?;
    final technician = (record['technician_name'] as String?) ?? '—';
    final cost       = double.tryParse(record['cost']?.toString() ?? '0') ?? 0;
    final status     = (record['status'] as String?) ?? '';

    String formattedDate = '—';
    if (startTime != null && startTime.isNotEmpty) {
      try {
        formattedDate = DateFormat('dd MMM yyyy').format(DateTime.parse(startTime));
      } catch (_) {}
    }

    Color stFg;
    Color stBg;
    switch (status.toLowerCase()) {
      case 'completed':
        stFg = AppColors.success;
        stBg = const Color(0xFFDCFCE7);
        break;
      case 'in_progress':
        stFg = AppColors.info;
        stBg = const Color(0xFFDBEAFE);
        break;
      case 'scheduled':
        stFg = AppColors.warning;
        stBg = const Color(0xFFFEF3C7);
        break;
      default:
        stFg = AppColors.textSecondary;
        stBg = const Color(0xFFF3F4F6);
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Expanded(
                child: Text(eventType,
                    style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: AppColors.textPrimary)),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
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
            ]),
            const SizedBox(height: 8),
            Row(children: [
              const Icon(Icons.calendar_today_outlined,
                  size: 13, color: AppColors.textTertiary),
              const SizedBox(width: 4),
              Text(formattedDate,
                  style: const TextStyle(
                      fontSize: 12, color: AppColors.textSecondary)),
              const SizedBox(width: 12),
              const Icon(Icons.person_outline,
                  size: 13, color: AppColors.textTertiary),
              const SizedBox(width: 4),
              Expanded(
                child: Text(technician,
                    style: const TextStyle(
                        fontSize: 12, color: AppColors.textSecondary)),
              ),
              if (cost > 0)
                Text(_fmt(cost),
                    style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: AppColors.textPrimary)),
            ]),
          ],
        ),
      ),
    );
  }
}

// ── Add Production Sheet ───────────────────────────────────────────────────────

class _AddProductionSheet extends StatefulWidget {
  final String machineId;
  final VoidCallback onSaved;
  const _AddProductionSheet({required this.machineId, required this.onSaved});

  @override
  State<_AddProductionSheet> createState() => _AddProductionSheetState();
}

class _AddProductionSheetState extends State<_AddProductionSheet> {
  final _formKey     = GlobalKey<FormState>();
  final _targetCtrl  = TextEditingController();
  final _actualCtrl  = TextEditingController();
  final _unitCtrl    = TextEditingController();
  final _costCtrl    = TextEditingController();
  final _wastageCtrl = TextEditingController();
  DateTime? _productionDate;
  String _shift         = 'morning';
  String _qualityResult = 'pass';
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _targetCtrl.dispose();
    _actualCtrl.dispose();
    _unitCtrl.dispose();
    _costCtrl.dispose();
    _wastageCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() { _saving = true; _err = null; });
    try {
      await hrGroupsApi.post(
          '/api/v1/paper/machines/${widget.machineId}/production', {
        'production_date':
            (_productionDate ?? DateTime.now()).toIso8601String().substring(0, 10),
        'shift': _shift,
        if (_targetCtrl.text.trim().isNotEmpty)
          'target_output': double.tryParse(_targetCtrl.text.trim()),
        if (_actualCtrl.text.trim().isNotEmpty)
          'actual_output': double.tryParse(_actualCtrl.text.trim()),
        if (_unitCtrl.text.trim().isNotEmpty) 'unit': _unitCtrl.text.trim(),
        if (_wastageCtrl.text.trim().isNotEmpty)
          'wastage': double.tryParse(_wastageCtrl.text.trim()),
        'quality_result': _qualityResult,
        if (_costCtrl.text.trim().isNotEmpty)
          'production_cost': double.tryParse(_costCtrl.text.trim()),
      });
      if (mounted) Navigator.pop(context);
      widget.onSaved();
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } catch (_) {
      if (mounted) setState(() => _err = 'Failed to save.');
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
                const Text('Add Production Record',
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
              if (_err != null) ...[_ErrBanner(msg: _err!), const SizedBox(height: 10)],
              GestureDetector(
                onTap: () async {
                  final d = await showDatePicker(
                    context: context,
                    initialDate: DateTime.now(),
                    firstDate: DateTime(2020),
                    lastDate: DateTime(2030),
                  );
                  if (d != null) setState(() => _productionDate = d);
                },
                child: InputDecorator(
                  decoration: const InputDecoration(labelText: 'Production Date'),
                  child: Text(
                    _productionDate != null
                        ? DateFormat('dd MMM yyyy').format(_productionDate!)
                        : 'Select date',
                    style: TextStyle(
                        color: _productionDate != null
                            ? AppColors.textPrimary
                            : AppColors.textTertiary,
                        fontSize: 14),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _shift,
                    decoration: const InputDecoration(labelText: 'Shift'),
                    items: const [
                      DropdownMenuItem(value: 'morning',   child: Text('Morning')),
                      DropdownMenuItem(value: 'afternoon', child: Text('Afternoon')),
                      DropdownMenuItem(value: 'night',     child: Text('Night')),
                    ],
                    onChanged: (v) => setState(() => _shift = v!),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _qualityResult,
                    decoration: const InputDecoration(labelText: 'Quality'),
                    items: const [
                      DropdownMenuItem(value: 'pass', child: Text('Pass')),
                      DropdownMenuItem(value: 'fail', child: Text('Fail')),
                    ],
                    onChanged: (v) => setState(() => _qualityResult = v!),
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                      controller: _targetCtrl,
                      keyboardType: TextInputType.number,
                      decoration:
                          const InputDecoration(labelText: 'Target Output')),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                      controller: _actualCtrl,
                      keyboardType: TextInputType.number,
                      decoration:
                          const InputDecoration(labelText: 'Actual Output')),
                ),
              ]),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                      controller: _unitCtrl,
                      decoration: const InputDecoration(
                          labelText: 'Unit', hintText: 'kg, tons')),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                      controller: _wastageCtrl,
                      keyboardType: TextInputType.number,
                      decoration:
                          const InputDecoration(labelText: 'Wastage')),
                ),
              ]),
              const SizedBox(height: 12),
              TextFormField(
                  controller: _costCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                      labelText: 'Production Cost (\u20b9)')),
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
                      : const Text('Save Record'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Add Maintenance Sheet ──────────────────────────────────────────────────────

class _AddMaintenanceSheet extends StatefulWidget {
  final String machineId;
  final VoidCallback onSaved;
  const _AddMaintenanceSheet({required this.machineId, required this.onSaved});

  @override
  State<_AddMaintenanceSheet> createState() => _AddMaintenanceSheetState();
}

class _AddMaintenanceSheetState extends State<_AddMaintenanceSheet> {
  final _formKey       = GlobalKey<FormState>();
  final _eventTypeCtrl = TextEditingController();
  final _reasonCtrl    = TextEditingController();
  final _technicianCtrl = TextEditingController();
  final _repairCtrl    = TextEditingController();
  final _costCtrl      = TextEditingController();
  DateTime? _startTime;
  DateTime? _endTime;
  String _status = 'scheduled';
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _eventTypeCtrl.dispose();
    _reasonCtrl.dispose();
    _technicianCtrl.dispose();
    _repairCtrl.dispose();
    _costCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() { _saving = true; _err = null; });
    try {
      await hrGroupsApi.post(
          '/api/v1/paper/machines/${widget.machineId}/maintenance', {
        'event_type': _eventTypeCtrl.text.trim(),
        'start_time': (_startTime ?? DateTime.now()).toIso8601String(),
        if (_endTime != null) 'end_time': _endTime!.toIso8601String(),
        if (_reasonCtrl.text.trim().isNotEmpty)
          'reason': _reasonCtrl.text.trim(),
        if (_technicianCtrl.text.trim().isNotEmpty)
          'technician_name': _technicianCtrl.text.trim(),
        if (_repairCtrl.text.trim().isNotEmpty)
          'repair_details': _repairCtrl.text.trim(),
        if (_costCtrl.text.trim().isNotEmpty)
          'cost': double.tryParse(_costCtrl.text.trim()),
        'status': _status,
      });
      if (mounted) Navigator.pop(context);
      widget.onSaved();
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } catch (_) {
      if (mounted) setState(() => _err = 'Failed to save.');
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
                const Text('Add Maintenance',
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
              if (_err != null) ...[_ErrBanner(msg: _err!), const SizedBox(height: 10)],
              TextFormField(
                controller: _eventTypeCtrl,
                decoration: const InputDecoration(
                    labelText: 'Event Type *',
                    hintText: 'Preventive, Breakdown, etc.'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Event type is required' : null,
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: GestureDetector(
                    onTap: () async {
                      final d = await showDatePicker(
                        context: context,
                        initialDate: DateTime.now(),
                        firstDate: DateTime(2020),
                        lastDate: DateTime(2030),
                      );
                      if (d != null) setState(() => _startTime = d);
                    },
                    child: InputDecorator(
                      decoration: const InputDecoration(labelText: 'Start Date'),
                      child: Text(
                        _startTime != null
                            ? DateFormat('dd MMM yyyy').format(_startTime!)
                            : 'Select',
                        style: TextStyle(
                            color: _startTime != null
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
                    onTap: () async {
                      final d = await showDatePicker(
                        context: context,
                        initialDate: DateTime.now(),
                        firstDate: DateTime(2020),
                        lastDate: DateTime(2030),
                      );
                      if (d != null) setState(() => _endTime = d);
                    },
                    child: InputDecorator(
                      decoration: const InputDecoration(labelText: 'End Date'),
                      child: Text(
                        _endTime != null
                            ? DateFormat('dd MMM yyyy').format(_endTime!)
                            : 'Select',
                        style: TextStyle(
                            color: _endTime != null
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
                  controller: _reasonCtrl,
                  decoration: const InputDecoration(labelText: 'Reason')),
              const SizedBox(height: 12),
              TextFormField(
                  controller: _technicianCtrl,
                  decoration:
                      const InputDecoration(labelText: 'Technician Name')),
              const SizedBox(height: 12),
              TextFormField(
                controller: _repairCtrl,
                decoration:
                    const InputDecoration(labelText: 'Repair Details'),
                maxLines: 2,
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                      controller: _costCtrl,
                      keyboardType: TextInputType.number,
                      decoration:
                          const InputDecoration(labelText: 'Cost (\u20b9)')),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _status,
                    decoration: const InputDecoration(labelText: 'Status'),
                    items: const [
                      DropdownMenuItem(value: 'scheduled',   child: Text('Scheduled')),
                      DropdownMenuItem(value: 'in_progress', child: Text('In Progress')),
                      DropdownMenuItem(value: 'completed',   child: Text('Completed')),
                    ],
                    onChanged: (v) => setState(() => _status = v!),
                  ),
                ),
              ]),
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
                      : const Text('Save'),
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
