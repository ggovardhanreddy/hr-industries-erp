import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class MachineListScreen extends ConsumerStatefulWidget {
  const MachineListScreen({super.key});

  @override
  ConsumerState<MachineListScreen> createState() => _MachineListScreenState();
}

class _MachineListScreenState extends ConsumerState<MachineListScreen> {
  List<Map<String, dynamic>> _machines = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _isLoading = true; _error = null; });
    try {
      final raw = await hrGroupsApi.getList('/api/v1/paper/machines');
      if (mounted) setState(() => _machines = raw.cast<Map<String, dynamic>>());
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load machines. Please try again.');
    } finally {
      if (mounted) setState(() => _isLoading = false);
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

  void _openAddSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _AddMachineSheet(onSaved: _load),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Paper Machines')),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'machine_list_fab',
        onPressed: _openAddSheet,
        backgroundColor: AppColors.paperEmerald,
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text('Add Machine',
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
                  label: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    if (_machines.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.precision_manufacturing_outlined,
                size: 56, color: AppColors.textTertiary),
            const SizedBox(height: 12),
            const Text('No machines found',
                style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary)),
            const SizedBox(height: 6),
            const Text('Add your first machine to get started',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 13)),
            const SizedBox(height: 20),
            ElevatedButton.icon(
                onPressed: _openAddSheet,
                icon: const Icon(Icons.add, size: 18),
                label: const Text('Add Machine')),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: _machines.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _machineCard(_machines[i]),
      ),
    );
  }

  Widget _machineCard(Map<String, dynamic> machine) {
    final machineName  = (machine['machine_name'] as String?) ?? '—';
    final machineId    = (machine['machine_id'] as String?) ?? '—';
    final manufacturer = (machine['manufacturer'] as String?) ?? '—';
    final location     = (machine['location'] as String?) ?? '';
    final department   = (machine['department'] as String?) ?? '';
    final status       = (machine['status'] as String?) ?? '';
    final st           = _statusStyle(status);
    final locationStr  = [location, department].where((s) => s.isNotEmpty).join(' · ');

    return Card(
      child: InkWell(
        onTap: () => context.go('/paper/machines/${machine['id']}'),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: const Color(0xFFD1FAE5),
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(Icons.precision_manufacturing_rounded,
                  color: AppColors.paperEmerald, size: 24),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(machineName,
                      style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 15,
                          color: AppColors.textPrimary)),
                  const SizedBox(height: 2),
                  Text(machineId,
                      style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: AppColors.paperEmerald)),
                  const SizedBox(height: 2),
                  Text(
                    '$manufacturer${locationStr.isNotEmpty ? ' · $locationStr' : ''}',
                    style: const TextStyle(
                        fontSize: 12, color: AppColors.textSecondary),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                      color: st.bg,
                      borderRadius: BorderRadius.circular(20)),
                  child: Text(st.label,
                      style: TextStyle(
                          color: st.fg,
                          fontSize: 11,
                          fontWeight: FontWeight.w600)),
                ),
                const SizedBox(height: 4),
                const Icon(Icons.chevron_right,
                    color: AppColors.textTertiary, size: 20),
              ],
            ),
          ]),
        ),
      ),
    );
  }
}

// ── Add Machine Sheet ──────────────────────────────────────────────────────────

class _AddMachineSheet extends StatefulWidget {
  final VoidCallback onSaved;
  const _AddMachineSheet({required this.onSaved});

  @override
  State<_AddMachineSheet> createState() => _AddMachineSheetState();
}

class _AddMachineSheetState extends State<_AddMachineSheet> {
  final _formKey         = GlobalKey<FormState>();
  final _machineIdCtrl   = TextEditingController();
  final _machineNameCtrl = TextEditingController();
  final _manufacturerCtrl = TextEditingController();
  final _modelCtrl       = TextEditingController();
  final _locationCtrl    = TextEditingController();
  final _departmentCtrl  = TextEditingController();
  final _operatorCtrl    = TextEditingController();
  String _status = 'active';
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _machineIdCtrl.dispose();
    _machineNameCtrl.dispose();
    _manufacturerCtrl.dispose();
    _modelCtrl.dispose();
    _locationCtrl.dispose();
    _departmentCtrl.dispose();
    _operatorCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() { _saving = true; _err = null; });
    try {
      await hrGroupsApi.post('/api/v1/paper/machines', {
        'machine_id': _machineIdCtrl.text.trim(),
        'machine_name': _machineNameCtrl.text.trim(),
        if (_manufacturerCtrl.text.trim().isNotEmpty)
          'manufacturer': _manufacturerCtrl.text.trim(),
        if (_modelCtrl.text.trim().isNotEmpty)
          'model': _modelCtrl.text.trim(),
        if (_locationCtrl.text.trim().isNotEmpty)
          'location': _locationCtrl.text.trim(),
        if (_departmentCtrl.text.trim().isNotEmpty)
          'department': _departmentCtrl.text.trim(),
        if (_operatorCtrl.text.trim().isNotEmpty)
          'operator_name': _operatorCtrl.text.trim(),
        'status': _status,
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
                const Text('Add Machine',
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
                controller: _machineIdCtrl,
                textCapitalization: TextCapitalization.characters,
                decoration: const InputDecoration(
                    labelText: 'Machine ID *', hintText: 'PM-001'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Machine ID is required' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _machineNameCtrl,
                decoration: const InputDecoration(
                    labelText: 'Machine Name *',
                    hintText: 'Paper Cutting Machine'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Machine Name is required' : null,
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                      controller: _manufacturerCtrl,
                      decoration:
                          const InputDecoration(labelText: 'Manufacturer')),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                      controller: _modelCtrl,
                      decoration: const InputDecoration(labelText: 'Model')),
                ),
              ]),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                      controller: _locationCtrl,
                      decoration: const InputDecoration(labelText: 'Location')),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                      controller: _departmentCtrl,
                      decoration:
                          const InputDecoration(labelText: 'Department')),
                ),
              ]),
              const SizedBox(height: 12),
              TextFormField(
                controller: _operatorCtrl,
                decoration:
                    const InputDecoration(labelText: 'Operator Name'),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _status,
                decoration: const InputDecoration(labelText: 'Status'),
                items: const [
                  DropdownMenuItem(value: 'active',      child: Text('Active')),
                  DropdownMenuItem(value: 'idle',        child: Text('Idle')),
                  DropdownMenuItem(value: 'maintenance', child: Text('Maintenance')),
                  DropdownMenuItem(value: 'breakdown',   child: Text('Breakdown')),
                ],
                onChanged: (v) => setState(() => _status = v!),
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
                      : const Text('Save Machine'),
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
