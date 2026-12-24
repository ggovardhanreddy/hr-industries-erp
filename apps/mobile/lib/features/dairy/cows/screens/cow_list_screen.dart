import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class CowListScreen extends ConsumerStatefulWidget {
  const CowListScreen({super.key});

  @override
  ConsumerState<CowListScreen> createState() => _CowListScreenState();
}

class _CowListScreenState extends ConsumerState<CowListScreen> {
  List<Map<String, dynamic>> _cows = [];
  bool _isLoading = true;
  String? _error;
  String _filter = 'all';

  static const _filterOptions = [
    {'key': 'all', 'label': 'All'},
    {'key': 'active', 'label': 'Active'},
    {'key': 'dry', 'label': 'Dry'},
    {'key': 'pregnant', 'label': 'Pregnant'},
  ];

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
      final path = _filter == 'all'
          ? '/api/v1/dairy/cows'
          : '/api/v1/dairy/cows?status=$_filter';
      final raw = await hrGroupsApi.getList(path);
      if (mounted) {
        setState(() => _cows = raw.cast<Map<String, dynamic>>());
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Failed to load cows. Please try again.');
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  static Color _statusFg(String? s) {
    switch (s?.toLowerCase()) {
      case 'active':
        return AppColors.success;
      case 'dry':
        return AppColors.warning;
      case 'pregnant':
        return AppColors.info;
      case 'sold':
        return AppColors.textSecondary;
      case 'dead':
        return AppColors.error;
      default:
        return AppColors.textTertiary;
    }
  }

  static Color _statusBg(String? s) {
    switch (s?.toLowerCase()) {
      case 'active':
        return const Color(0xFFDCFCE7);
      case 'dry':
        return const Color(0xFFFEF3C7);
      case 'pregnant':
        return const Color(0xFFDBEAFE);
      case 'sold':
        return const Color(0xFFF3F4F6);
      case 'dead':
        return const Color(0xFFFEE2E2);
      default:
        return const Color(0xFFF3F4F6);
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
      builder: (_) => _AddCowSheet(onSaved: _load),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Cow Register'),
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
                      selectedColor: AppColors.dairyAmber,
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
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'cow_list_fab',
        onPressed: _openAddSheet,
        backgroundColor: AppColors.dairyAmber,
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text('Add Cow',
            style:
                TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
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
    if (_cows.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('🐄', style: TextStyle(fontSize: 60)),
            const SizedBox(height: 12),
            const Text('No cows found',
                style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary)),
            const SizedBox(height: 6),
            Text(
              _filter == 'all'
                  ? 'Add your first cow to get started'
                  : 'No ${_filter} cows right now',
              style: const TextStyle(
                  color: AppColors.textSecondary, fontSize: 13),
            ),
            if (_filter == 'all') ...[
              const SizedBox(height: 20),
              ElevatedButton.icon(
                onPressed: _openAddSheet,
                icon: const Icon(Icons.add, size: 18),
                label: const Text('Add Cow'),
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
        itemCount: _cows.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _cowCard(_cows[i]),
      ),
    );
  }

  Widget _cowCard(Map<String, dynamic> cow) {
    final cowId = (cow['cow_id'] as String?) ?? '';
    final name = (cow['name'] as String?) ?? 'Unnamed';
    final breed = (cow['breed'] as String?) ?? '—';
    final shed = (cow['shed'] as String?) ?? '—';
    final status = (cow['status'] as String?) ?? 'active';
    final avatarLabel = cowId.length >= 2
        ? cowId.substring(cowId.length - 2).toUpperCase()
        : cowId.toUpperCase();

    return Card(
      child: InkWell(
        onTap: () => context.go('/dairy/cows/${cow['id']}'),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding:
              const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            children: [
              CircleAvatar(
                radius: 24,
                backgroundColor: const Color(0xFFFEF3C7),
                child: Text(avatarLabel,
                    style: const TextStyle(
                        color: AppColors.dairyAmber,
                        fontSize: 13,
                        fontWeight: FontWeight.bold)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name,
                        style: const TextStyle(
                            fontWeight: FontWeight.w600,
                            fontSize: 15,
                            color: AppColors.textPrimary)),
                    const SizedBox(height: 2),
                    Text('$breed · Shed $shed',
                        style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary)),
                    const SizedBox(height: 2),
                    Text('ID: $cowId',
                        style: const TextStyle(
                            fontSize: 11,
                            color: AppColors.textTertiary)),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(
                    horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: _statusBg(status),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  status[0].toUpperCase() + status.substring(1),
                  style: TextStyle(
                      color: _statusFg(status),
                      fontSize: 11,
                      fontWeight: FontWeight.w600),
                ),
              ),
              const SizedBox(width: 4),
              const Icon(Icons.chevron_right,
                  color: AppColors.textTertiary, size: 20),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Add Cow Sheet ─────────────────────────────────────────────────────────────

class _AddCowSheet extends StatefulWidget {
  final VoidCallback onSaved;
  const _AddCowSheet({required this.onSaved});

  @override
  State<_AddCowSheet> createState() => _AddCowSheetState();
}

class _AddCowSheetState extends State<_AddCowSheet> {
  final _formKey = GlobalKey<FormState>();
  final _cowIdCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _breedCtrl = TextEditingController();
  final _shedCtrl = TextEditingController();
  final _sectionCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  String _status = 'active';
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _cowIdCtrl.dispose();
    _nameCtrl.dispose();
    _breedCtrl.dispose();
    _shedCtrl.dispose();
    _sectionCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await hrGroupsApi.post('/api/v1/dairy/cows', {
        'cow_id': _cowIdCtrl.text.trim(),
        if (_nameCtrl.text.trim().isNotEmpty) 'name': _nameCtrl.text.trim(),
        if (_breedCtrl.text.trim().isNotEmpty)
          'breed': _breedCtrl.text.trim(),
        if (_shedCtrl.text.trim().isNotEmpty) 'shed': _shedCtrl.text.trim(),
        if (_sectionCtrl.text.trim().isNotEmpty)
          'section': _sectionCtrl.text.trim(),
        'status': _status,
        if (_notesCtrl.text.trim().isNotEmpty)
          'notes': _notesCtrl.text.trim(),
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
                const Text('Add New Cow',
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
                controller: _cowIdCtrl,
                textCapitalization: TextCapitalization.characters,
                decoration: const InputDecoration(
                    labelText: 'Cow ID *', hintText: 'e.g. HR-001'),
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? 'Cow ID is required'
                    : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _nameCtrl,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                    labelText: 'Name', hintText: 'e.g. Lakshmi'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _breedCtrl,
                decoration: const InputDecoration(
                    labelText: 'Breed',
                    hintText: 'e.g. HF Cross, Gir, Sahiwal'),
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _shedCtrl,
                    decoration:
                        const InputDecoration(labelText: 'Shed', hintText: 'A'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _sectionCtrl,
                    decoration: const InputDecoration(
                        labelText: 'Section', hintText: '1'),
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _status,
                decoration: const InputDecoration(labelText: 'Status'),
                items: const [
                  DropdownMenuItem(value: 'active', child: Text('Active')),
                  DropdownMenuItem(value: 'dry', child: Text('Dry')),
                  DropdownMenuItem(
                      value: 'pregnant', child: Text('Pregnant')),
                  DropdownMenuItem(value: 'sold', child: Text('Sold')),
                  DropdownMenuItem(value: 'dead', child: Text('Dead')),
                ],
                onChanged: (v) => setState(() => _status = v!),
              ),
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
                      : const Text('Save Cow'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Shared error banner widget ────────────────────────────────────────────────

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
