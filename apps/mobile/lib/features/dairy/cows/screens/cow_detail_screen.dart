import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class CowDetailScreen extends ConsumerStatefulWidget {
  final String cowId;
  const CowDetailScreen({super.key, required this.cowId});

  @override
  ConsumerState<CowDetailScreen> createState() => _CowDetailScreenState();
}

class _CowDetailScreenState extends ConsumerState<CowDetailScreen>
    with TickerProviderStateMixin {
  late final TabController _tab;

  Map<String, dynamic>? _cow;
  bool _cowLoading = true;
  String? _cowError;

  List<Map<String, dynamic>> _milk = [];
  bool _milkLoading = true;
  String? _milkError;

  List<Map<String, dynamic>> _health = [];
  bool _healthLoading = true;
  String? _healthError;

  List<Map<String, dynamic>> _breeding = [];
  bool _breedingLoading = true;
  String? _breedingError;

  final _dateFmt = DateFormat('dd MMM yyyy');
  final _numFmt = NumberFormat('#,##0.0');

  @override
  void initState() {
    super.initState();
    _tab = TabController(length: 4, vsync: this);
    _tab.addListener(() {
      if (!_tab.indexIsChanging) setState(() {});
    });
    _loadCow();
    _loadMilk();
    _loadHealth();
    _loadBreeding();
  }

  @override
  void dispose() {
    _tab.dispose();
    super.dispose();
  }

  Future<void> _loadCow() async {
    setState(() {
      _cowLoading = true;
      _cowError = null;
    });
    try {
      final res = await hrGroupsApi.get('/api/v1/dairy/cows/${widget.cowId}');
      if (mounted) {
        setState(() => _cow = res['data'] as Map<String, dynamic>?);
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _cowError = e.message);
    } catch (_) {
      if (mounted) setState(() => _cowError = 'Failed to load cow details.');
    } finally {
      if (mounted) setState(() => _cowLoading = false);
    }
  }

  Future<void> _loadMilk() async {
    setState(() {
      _milkLoading = true;
      _milkError = null;
    });
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/dairy/cows/${widget.cowId}/milk');
      final list = raw.cast<Map<String, dynamic>>();
      list.sort((a, b) {
        final da = (a['collection_date'] as String?) ?? '';
        final db = (b['collection_date'] as String?) ?? '';
        return db.compareTo(da);
      });
      if (mounted) setState(() => _milk = list);
    } on ApiException catch (e) {
      if (mounted) setState(() => _milkError = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _milkError = 'Failed to load milk records.');
      }
    } finally {
      if (mounted) setState(() => _milkLoading = false);
    }
  }

  Future<void> _loadHealth() async {
    setState(() {
      _healthLoading = true;
      _healthError = null;
    });
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/dairy/cows/${widget.cowId}/health');
      final list = raw.cast<Map<String, dynamic>>();
      list.sort((a, b) {
        final da = (a['record_date'] as String?) ?? '';
        final db = (b['record_date'] as String?) ?? '';
        return db.compareTo(da);
      });
      if (mounted) setState(() => _health = list);
    } on ApiException catch (e) {
      if (mounted) setState(() => _healthError = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _healthError = 'Failed to load health records.');
      }
    } finally {
      if (mounted) setState(() => _healthLoading = false);
    }
  }

  Future<void> _loadBreeding() async {
    setState(() {
      _breedingLoading = true;
      _breedingError = null;
    });
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/dairy/cows/${widget.cowId}/breeding');
      final list = raw.cast<Map<String, dynamic>>();
      list.sort((a, b) {
        final da = (a['event_date'] as String?) ?? '';
        final db = (b['event_date'] as String?) ?? '';
        return db.compareTo(da);
      });
      if (mounted) setState(() => _breeding = list);
    } on ApiException catch (e) {
      if (mounted) setState(() => _breedingError = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _breedingError = 'Failed to load breeding records.');
      }
    } finally {
      if (mounted) setState(() => _breedingLoading = false);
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

  String _fmtNum(dynamic v) {
    if (v == null) return '—';
    final d = double.tryParse(v.toString()) ?? 0.0;
    return _numFmt.format(d);
  }

  Widget? _buildFab() {
    switch (_tab.index) {
      case 1:
        return FloatingActionButton(
          heroTag: 'milk_fab',
          onPressed: _openAddMilk,
          backgroundColor: AppColors.dairyAmber,
          child: const Icon(Icons.add, color: Colors.white),
        );
      case 2:
        return FloatingActionButton(
          heroTag: 'health_fab',
          onPressed: _openAddHealth,
          backgroundColor: AppColors.dairyAmber,
          child: const Icon(Icons.add, color: Colors.white),
        );
      case 3:
        return FloatingActionButton(
          heroTag: 'breeding_fab',
          onPressed: _openAddBreeding,
          backgroundColor: AppColors.dairyAmber,
          child: const Icon(Icons.add, color: Colors.white),
        );
      default:
        return null;
    }
  }

  void _openAddMilk() => showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.white,
        shape: const RoundedRectangleBorder(
            borderRadius:
                BorderRadius.vertical(top: Radius.circular(20))),
        builder: (_) =>
            _AddMilkSheet(cowId: widget.cowId, onSaved: _loadMilk),
      );

  void _openAddHealth() => showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.white,
        shape: const RoundedRectangleBorder(
            borderRadius:
                BorderRadius.vertical(top: Radius.circular(20))),
        builder: (_) =>
            _AddHealthSheet(cowId: widget.cowId, onSaved: _loadHealth),
      );

  void _openAddBreeding() => showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.white,
        shape: const RoundedRectangleBorder(
            borderRadius:
                BorderRadius.vertical(top: Radius.circular(20))),
        builder: (_) =>
            _AddBreedingSheet(cowId: widget.cowId, onSaved: _loadBreeding),
      );

  void _openEditCow() {
    if (_cow == null) return;
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) =>
          _EditCowSheet(cow: _cow!, cowId: widget.cowId, onSaved: _loadCow),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_cowLoading) {
      return Scaffold(
        appBar: AppBar(title: const Text('Cow Profile')),
        body: const Center(child: CircularProgressIndicator()),
      );
    }
    if (_cowError != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Cow Profile')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.error_outline,
                    size: 52, color: AppColors.error.withOpacity(0.7)),
                const SizedBox(height: 12),
                Text(_cowError!,
                    textAlign: TextAlign.center,
                    style:
                        const TextStyle(color: AppColors.textSecondary)),
                const SizedBox(height: 16),
                ElevatedButton.icon(
                  onPressed: _loadCow,
                  icon: const Icon(Icons.refresh),
                  label: const Text('Retry'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final cow = _cow!;
    final name = (cow['name'] as String?) ?? 'Unnamed';
    final cowId = (cow['cow_id'] as String?) ?? '';

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(name,
                style: const TextStyle(
                    fontSize: 16, fontWeight: FontWeight.w600)),
            Text(cowId,
                style: const TextStyle(
                    fontSize: 11, color: Colors.white70)),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.edit_outlined),
            tooltip: 'Edit cow',
            onPressed: _openEditCow,
          ),
        ],
        bottom: TabBar(
          controller: _tab,
          indicatorColor: AppColors.dairyAmber,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white60,
          labelStyle: const TextStyle(
              fontSize: 12, fontWeight: FontWeight.w600),
          tabs: const [
            Tab(text: 'Info'),
            Tab(text: 'Milk'),
            Tab(text: 'Health'),
            Tab(text: 'Breeding'),
          ],
        ),
      ),
      floatingActionButton: _buildFab(),
      body: TabBarView(
        controller: _tab,
        children: [
          _infoTab(cow),
          _milkTab(),
          _healthTab(),
          _breedingTab(),
        ],
      ),
    );
  }

  // ── Info Tab ────────────────────────────────────────────────────────────────

  Widget _infoTab(Map<String, dynamic> cow) {
    final status = (cow['status'] as String?) ?? 'active';
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(children: [
        // Status header
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: BoxDecoration(
            color: const Color(0xFFFEF3C7),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(children: [
            const Text('🐄', style: TextStyle(fontSize: 28)),
            const SizedBox(width: 12),
            Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text((cow['name'] as String?) ?? 'Unnamed',
                  style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary)),
              Text('Lactation #${cow['lactation_no'] ?? 1}',
                  style: const TextStyle(
                      fontSize: 12, color: AppColors.textSecondary)),
            ]),
            const Spacer(),
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: _statusBg(status),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(
                status[0].toUpperCase() + status.substring(1),
                style: TextStyle(
                    color: _statusFg(status),
                    fontSize: 12,
                    fontWeight: FontWeight.w600),
              ),
            ),
          ]),
        ),
        const SizedBox(height: 12),
        _infoCard('Basic Information', [
          _infoRow('Cow ID', cow['cow_id']),
          _infoRow('Name', cow['name']),
          _infoRow('Breed', cow['breed']),
          _infoRow('Lactation No.', cow['lactation_no']),
          _infoRow('Status', cow['status']),
        ]),
        const SizedBox(height: 12),
        _infoCard('Location', [
          _infoRow('Shed', cow['shed']),
          _infoRow('Section', cow['section']),
        ]),
        const SizedBox(height: 12),
        _infoCard('Purchase & Dates', [
          _infoRow('Date of Birth', _fmtDate(cow['birth_date'] as String?)),
          _infoRow(
              'Purchase Date', _fmtDate(cow['purchase_date'] as String?)),
          _infoRow(
              'Purchase Price',
              cow['purchase_price'] != null
                  ? '₹${_fmtNum(cow['purchase_price'])}'
                  : null),
        ]),
        if ((cow['notes'] as String?) != null &&
            (cow['notes'] as String).isNotEmpty) ...[
          const SizedBox(height: 12),
          _infoCard('Notes', [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
              child: Text(cow['notes'] as String,
                  style: const TextStyle(
                      color: AppColors.textSecondary, fontSize: 14)),
            ),
          ]),
        ],
      ]),
    );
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

  Widget _infoCard(String title, List<Widget> children) => Card(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
              child: Text(title,
                  style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textSecondary,
                      letterSpacing: 0.5)),
            ),
            const Divider(height: 1),
            ...children,
            const SizedBox(height: 4),
          ],
        ),
      );

  Widget _infoRow(String label, dynamic value) {
    final display = value?.toString() ?? '—';
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 7),
      child: Row(children: [
        SizedBox(
          width: 130,
          child: Text(label,
              style: const TextStyle(
                  fontSize: 13, color: AppColors.textSecondary)),
        ),
        Expanded(
          child: Text(display,
              style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: AppColors.textPrimary)),
        ),
      ]),
    );
  }

  // ── Milk Tab ────────────────────────────────────────────────────────────────

  Widget _milkTab() {
    if (_milkLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_milkError != null) {
      return _tabError(_milkError!, _loadMilk);
    }
    if (_milk.isEmpty) {
      return _emptyTab('No milk records yet',
          'Tap + below to record today\'s milk collection');
    }
    return RefreshIndicator(
      onRefresh: _loadMilk,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _milk.length,
        separatorBuilder: (_, __) => const SizedBox(height: 8),
        itemBuilder: (_, i) => _milkCard(_milk[i]),
      ),
    );
  }

  Widget _milkCard(Map<String, dynamic> r) {
    final total =
        double.tryParse(r['total_qty']?.toString() ?? '0') ?? 0.0;
    return Card(
      child: Padding(
        padding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Text(_fmtDate(r['collection_date'] as String?),
                style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary)),
            const Spacer(),
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text('${_fmtNum(total)} L Total',
                  style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: AppColors.dairyAmber)),
            ),
          ]),
          const SizedBox(height: 10),
          Row(children: [
            _milkStat('Morning', r['morning_qty'], 'L'),
            const SizedBox(width: 20),
            _milkStat('Evening', r['evening_qty'], 'L'),
            const SizedBox(width: 20),
            _milkStat('Rejected', r['rejected_qty'], 'L'),
          ]),
          if (r['fat_percent'] != null || r['snf_percent'] != null) ...[
            const SizedBox(height: 8),
            Row(children: [
              if (r['fat_percent'] != null)
                _milkStat('Fat', r['fat_percent'], '%'),
              if (r['fat_percent'] != null) const SizedBox(width: 20),
              if (r['snf_percent'] != null)
                _milkStat('SNF', r['snf_percent'], '%'),
            ]),
          ],
        ]),
      ),
    );
  }

  Widget _milkStat(String label, dynamic value, String unit) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label,
              style: const TextStyle(
                  fontSize: 10, color: AppColors.textTertiary)),
          Text('${_fmtNum(value)}$unit',
              style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: AppColors.textPrimary)),
        ],
      );

  // ── Health Tab ──────────────────────────────────────────────────────────────

  Widget _healthTab() {
    if (_healthLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_healthError != null) {
      return _tabError(_healthError!, _loadHealth);
    }
    if (_health.isEmpty) {
      return _emptyTab('No health records', 'Tap + to add a health event');
    }
    return RefreshIndicator(
      onRefresh: _loadHealth,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _health.length,
        separatorBuilder: (_, __) => const SizedBox(height: 8),
        itemBuilder: (_, i) => _healthCard(_health[i]),
      ),
    );
  }

  Widget _healthCard(Map<String, dynamic> r) {
    final type = (r['record_type'] as String?) ?? '—';
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                  color: const Color(0xFFFEE2E2),
                  borderRadius: BorderRadius.circular(8)),
              child: Text(type,
                  style: const TextStyle(
                      fontSize: 11,
                      color: AppColors.error,
                      fontWeight: FontWeight.w600)),
            ),
            const Spacer(),
            Text(_fmtDate(r['record_date'] as String?),
                style: const TextStyle(
                    fontSize: 12, color: AppColors.textSecondary)),
          ]),
          const SizedBox(height: 8),
          if ((r['diagnosis'] as String?) != null &&
              (r['diagnosis'] as String).isNotEmpty)
            Text(r['diagnosis'] as String,
                style: const TextStyle(
                    fontWeight: FontWeight.w500,
                    color: AppColors.textPrimary)),
          if ((r['symptoms'] as String?) != null &&
              (r['symptoms'] as String).isNotEmpty) ...[
            const SizedBox(height: 4),
            Text('Symptoms: ${r['symptoms']}',
                style: const TextStyle(
                    fontSize: 12, color: AppColors.textSecondary)),
          ],
          if ((r['treatment'] as String?) != null &&
              (r['treatment'] as String).isNotEmpty) ...[
            const SizedBox(height: 4),
            Text('Treatment: ${r['treatment']}',
                style: const TextStyle(
                    fontSize: 12, color: AppColors.textSecondary)),
          ],
          const SizedBox(height: 8),
          Row(children: [
            if ((r['vet_name'] as String?) != null) ...[
              const Icon(Icons.person_outline,
                  size: 14, color: AppColors.textTertiary),
              const SizedBox(width: 4),
              Text(r['vet_name'] as String,
                  style: const TextStyle(
                      fontSize: 12, color: AppColors.textSecondary)),
            ],
            const Spacer(),
            if (r['cost'] != null)
              Text('₹${_fmtNum(r['cost'])}',
                  style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textPrimary)),
          ]),
        ]),
      ),
    );
  }

  // ── Breeding Tab ────────────────────────────────────────────────────────────

  Widget _breedingTab() {
    if (_breedingLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_breedingError != null) {
      return _tabError(_breedingError!, _loadBreeding);
    }
    if (_breeding.isEmpty) {
      return _emptyTab('No breeding records',
          'Tap + to log a breeding event');
    }
    return RefreshIndicator(
      onRefresh: _loadBreeding,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _breeding.length,
        separatorBuilder: (_, __) => const SizedBox(height: 8),
        itemBuilder: (_, i) => _breedingCard(_breeding[i]),
      ),
    );
  }

  Widget _breedingCard(Map<String, dynamic> r) {
    final outcome = r['outcome'] as String?;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(children: [
          Expanded(
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text((r['event_type'] as String?) ?? '—',
                      style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14,
                          color: AppColors.textPrimary)),
                  if ((r['bull_name'] as String?) != null &&
                      (r['bull_name'] as String).isNotEmpty)
                    Text('Bull: ${r['bull_name']}',
                        style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary)),
                ]),
          ),
          Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(_fmtDate(r['event_date'] as String?),
                style: const TextStyle(
                    fontSize: 12, color: AppColors.textSecondary)),
            if (outcome != null && outcome.isNotEmpty) ...[
              const SizedBox(height: 4),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                    color: const Color(0xFFEDE9FE),
                    borderRadius: BorderRadius.circular(8)),
                child: Text(outcome,
                    style: const TextStyle(
                        fontSize: 11,
                        color: AppColors.poultryPurple)),
              ),
            ],
          ]),
        ]),
      ),
    );
  }

  // ── Shared helpers ──────────────────────────────────────────────────────────

  Widget _tabError(String msg, VoidCallback retry) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(Icons.error_outline,
                size: 44, color: AppColors.error.withOpacity(0.6)),
            const SizedBox(height: 10),
            Text(msg,
                textAlign: TextAlign.center,
                style:
                    const TextStyle(color: AppColors.textSecondary)),
            const SizedBox(height: 14),
            ElevatedButton.icon(
              onPressed: retry,
              icon: const Icon(Icons.refresh, size: 18),
              label: const Text('Retry'),
            ),
          ]),
        ),
      );

  Widget _emptyTab(String title, String sub) => Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Icon(Icons.inbox_outlined,
              size: 48, color: AppColors.textTertiary),
          const SizedBox(height: 12),
          Text(title,
              style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary)),
          const SizedBox(height: 4),
          Text(sub,
              style: const TextStyle(
                  color: AppColors.textSecondary, fontSize: 13)),
        ]),
      );
}

// ── Edit Cow Sheet ────────────────────────────────────────────────────────────

class _EditCowSheet extends StatefulWidget {
  final Map<String, dynamic> cow;
  final String cowId;
  final VoidCallback onSaved;
  const _EditCowSheet(
      {required this.cow, required this.cowId, required this.onSaved});

  @override
  State<_EditCowSheet> createState() => _EditCowSheetState();
}

class _EditCowSheetState extends State<_EditCowSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _shedCtrl;
  late final TextEditingController _sectionCtrl;
  late final TextEditingController _lactCtrl;
  late final TextEditingController _notesCtrl;
  late String _status;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    final c = widget.cow;
    _shedCtrl =
        TextEditingController(text: (c['shed'] as String?) ?? '');
    _sectionCtrl =
        TextEditingController(text: (c['section'] as String?) ?? '');
    _lactCtrl = TextEditingController(
        text: c['lactation_no']?.toString() ?? '');
    _notesCtrl =
        TextEditingController(text: (c['notes'] as String?) ?? '');
    _status = (c['status'] as String?) ?? 'active';
  }

  @override
  void dispose() {
    _shedCtrl.dispose();
    _sectionCtrl.dispose();
    _lactCtrl.dispose();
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
      await hrGroupsApi.patch(
          '/api/v1/dairy/cows/${widget.cowId}', {
        'status': _status,
        if (_shedCtrl.text.trim().isNotEmpty)
          'shed': _shedCtrl.text.trim(),
        if (_sectionCtrl.text.trim().isNotEmpty)
          'section': _sectionCtrl.text.trim(),
        if (_lactCtrl.text.trim().isNotEmpty)
          'lactation_no': int.tryParse(_lactCtrl.text.trim()) ?? 1,
        'notes': _notesCtrl.text.trim(),
      });
      if (mounted) Navigator.pop(context);
      widget.onSaved();
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } catch (_) {
      if (mounted) setState(() => _err = 'Failed to update. Try again.');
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
                const Text('Edit Cow',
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
              TextFormField(
                controller: _lactCtrl,
                keyboardType: TextInputType.number,
                decoration:
                    const InputDecoration(labelText: 'Lactation Number'),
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
                      : const Text('Save Changes'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Add Milk Sheet ────────────────────────────────────────────────────────────

class _AddMilkSheet extends StatefulWidget {
  final String cowId;
  final VoidCallback onSaved;
  const _AddMilkSheet({required this.cowId, required this.onSaved});

  @override
  State<_AddMilkSheet> createState() => _AddMilkSheetState();
}

class _AddMilkSheetState extends State<_AddMilkSheet> {
  final _formKey = GlobalKey<FormState>();
  final _morningCtrl = TextEditingController();
  final _eveningCtrl = TextEditingController();
  final _rejectedCtrl = TextEditingController();
  final _fatCtrl = TextEditingController();
  final _snfCtrl = TextEditingController();
  DateTime _date = DateTime.now();
  bool _saving = false;
  String? _err;
  final _dateFmt = DateFormat('dd MMM yyyy');

  @override
  void dispose() {
    _morningCtrl.dispose();
    _eveningCtrl.dispose();
    _rejectedCtrl.dispose();
    _fatCtrl.dispose();
    _snfCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final d = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
    );
    if (d != null && mounted) setState(() => _date = d);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      final morning = double.tryParse(_morningCtrl.text.trim()) ?? 0.0;
      final evening = double.tryParse(_eveningCtrl.text.trim()) ?? 0.0;
      await hrGroupsApi.post(
          '/api/v1/dairy/cows/${widget.cowId}/milk', {
        'collection_date': DateFormat('yyyy-MM-dd').format(_date),
        'morning_qty': morning,
        'evening_qty': evening,
        if (_rejectedCtrl.text.trim().isNotEmpty)
          'rejected_qty':
              double.tryParse(_rejectedCtrl.text.trim()) ?? 0.0,
        if (_fatCtrl.text.trim().isNotEmpty)
          'fat_percent': double.tryParse(_fatCtrl.text.trim()) ?? 0.0,
        if (_snfCtrl.text.trim().isNotEmpty)
          'snf_percent': double.tryParse(_snfCtrl.text.trim()) ?? 0.0,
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
                const Text('Record Milk',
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
              InkWell(
                onTap: _pickDate,
                child: InputDecorator(
                  decoration:
                      const InputDecoration(labelText: 'Collection Date'),
                  child: Text(_dateFmt.format(_date),
                      style: const TextStyle(
                          fontSize: 14, color: AppColors.textPrimary)),
                ),
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _morningCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Morning (L) *', hintText: '0.0'),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty)
                            ? 'Required'
                            : null,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _eveningCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Evening (L) *', hintText: '0.0'),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty)
                            ? 'Required'
                            : null,
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              TextFormField(
                controller: _rejectedCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                    labelText: 'Rejected (L)', hintText: '0.0'),
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _fatCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Fat %', hintText: '3.5'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _snfCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'SNF %', hintText: '8.5'),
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

// ── Add Health Sheet ──────────────────────────────────────────────────────────

class _AddHealthSheet extends StatefulWidget {
  final String cowId;
  final VoidCallback onSaved;
  const _AddHealthSheet({required this.cowId, required this.onSaved});

  @override
  State<_AddHealthSheet> createState() => _AddHealthSheetState();
}

class _AddHealthSheetState extends State<_AddHealthSheet> {
  final _formKey = GlobalKey<FormState>();
  final _symptomsCtrl = TextEditingController();
  final _diagnosisCtrl = TextEditingController();
  final _treatmentCtrl = TextEditingController();
  final _vetCtrl = TextEditingController();
  final _costCtrl = TextEditingController();
  String _recordType = 'treatment';
  DateTime _date = DateTime.now();
  bool _saving = false;
  String? _err;
  final _dateFmt = DateFormat('dd MMM yyyy');

  @override
  void dispose() {
    _symptomsCtrl.dispose();
    _diagnosisCtrl.dispose();
    _treatmentCtrl.dispose();
    _vetCtrl.dispose();
    _costCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final d = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
    );
    if (d != null && mounted) setState(() => _date = d);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await hrGroupsApi.post(
          '/api/v1/dairy/cows/${widget.cowId}/health', {
        'record_type': _recordType,
        'record_date': DateFormat('yyyy-MM-dd').format(_date),
        if (_symptomsCtrl.text.trim().isNotEmpty)
          'symptoms': _symptomsCtrl.text.trim(),
        if (_diagnosisCtrl.text.trim().isNotEmpty)
          'diagnosis': _diagnosisCtrl.text.trim(),
        if (_treatmentCtrl.text.trim().isNotEmpty)
          'treatment': _treatmentCtrl.text.trim(),
        if (_vetCtrl.text.trim().isNotEmpty)
          'vet_name': _vetCtrl.text.trim(),
        if (_costCtrl.text.trim().isNotEmpty)
          'cost': double.tryParse(_costCtrl.text.trim()) ?? 0.0,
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
                const Text('Add Health Record',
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
              DropdownButtonFormField<String>(
                value: _recordType,
                decoration: const InputDecoration(labelText: 'Record Type *'),
                items: const [
                  DropdownMenuItem(
                      value: 'treatment', child: Text('Treatment')),
                  DropdownMenuItem(
                      value: 'vaccination', child: Text('Vaccination')),
                  DropdownMenuItem(
                      value: 'deworming', child: Text('Deworming')),
                  DropdownMenuItem(
                      value: 'examination', child: Text('Examination')),
                  DropdownMenuItem(value: 'injury', child: Text('Injury')),
                  DropdownMenuItem(value: 'other', child: Text('Other')),
                ],
                onChanged: (v) => setState(() => _recordType = v!),
              ),
              const SizedBox(height: 12),
              InkWell(
                onTap: _pickDate,
                child: InputDecorator(
                  decoration:
                      const InputDecoration(labelText: 'Date'),
                  child: Text(_dateFmt.format(_date),
                      style: const TextStyle(
                          fontSize: 14, color: AppColors.textPrimary)),
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _symptomsCtrl,
                decoration: const InputDecoration(
                    labelText: 'Symptoms', hintText: 'Describe symptoms'),
                maxLines: 2,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _diagnosisCtrl,
                decoration: const InputDecoration(labelText: 'Diagnosis'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _treatmentCtrl,
                decoration: const InputDecoration(labelText: 'Treatment'),
                maxLines: 2,
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _vetCtrl,
                    textCapitalization: TextCapitalization.words,
                    decoration:
                        const InputDecoration(labelText: 'Veterinarian'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _costCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Cost (₹)', hintText: '0'),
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

// ── Add Breeding Sheet ────────────────────────────────────────────────────────

class _AddBreedingSheet extends StatefulWidget {
  final String cowId;
  final VoidCallback onSaved;
  const _AddBreedingSheet({required this.cowId, required this.onSaved});

  @override
  State<_AddBreedingSheet> createState() => _AddBreedingSheetState();
}

class _AddBreedingSheetState extends State<_AddBreedingSheet> {
  final _formKey = GlobalKey<FormState>();
  final _bullCtrl = TextEditingController();
  final _outcomeCtrl = TextEditingController();
  String _eventType = 'AI';
  DateTime _date = DateTime.now();
  bool _saving = false;
  String? _err;
  final _dateFmt = DateFormat('dd MMM yyyy');

  @override
  void dispose() {
    _bullCtrl.dispose();
    _outcomeCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final d = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2020),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (d != null && mounted) setState(() => _date = d);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await hrGroupsApi.post(
          '/api/v1/dairy/cows/${widget.cowId}/breeding', {
        'event_type': _eventType,
        'event_date': DateFormat('yyyy-MM-dd').format(_date),
        if (_bullCtrl.text.trim().isNotEmpty)
          'bull_name': _bullCtrl.text.trim(),
        if (_outcomeCtrl.text.trim().isNotEmpty)
          'outcome': _outcomeCtrl.text.trim(),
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
                const Text('Add Breeding Event',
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
              DropdownButtonFormField<String>(
                value: _eventType,
                decoration:
                    const InputDecoration(labelText: 'Event Type *'),
                items: const [
                  DropdownMenuItem(
                      value: 'AI',
                      child: Text('AI (Artificial Insemination)')),
                  DropdownMenuItem(
                      value: 'Natural', child: Text('Natural Service')),
                  DropdownMenuItem(
                      value: 'Calving', child: Text('Calving')),
                  DropdownMenuItem(
                      value: 'Pregnancy Check',
                      child: Text('Pregnancy Check')),
                  DropdownMenuItem(
                      value: 'Heat Detection',
                      child: Text('Heat Detection')),
                ],
                onChanged: (v) => setState(() => _eventType = v!),
              ),
              const SizedBox(height: 12),
              InkWell(
                onTap: _pickDate,
                child: InputDecorator(
                  decoration:
                      const InputDecoration(labelText: 'Event Date'),
                  child: Text(_dateFmt.format(_date),
                      style: const TextStyle(
                          fontSize: 14, color: AppColors.textPrimary)),
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _bullCtrl,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                    labelText: 'Bull Name / Semen Code'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _outcomeCtrl,
                decoration: const InputDecoration(
                    labelText: 'Outcome',
                    hintText: 'e.g. Pregnant, Not Pregnant, Calved'),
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
                      : const Text('Save Event'),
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
