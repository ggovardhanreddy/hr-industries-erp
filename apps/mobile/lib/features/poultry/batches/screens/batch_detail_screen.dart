import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class BatchDetailScreen extends ConsumerStatefulWidget {
  final String batchId;
  const BatchDetailScreen({super.key, required this.batchId});

  @override
  ConsumerState<BatchDetailScreen> createState() =>
      _BatchDetailScreenState();
}

class _BatchDetailScreenState extends ConsumerState<BatchDetailScreen>
    with TickerProviderStateMixin {
  late final TabController _tab;

  Map<String, dynamic>? _batch;
  bool _batchLoading = true;
  String? _batchError;

  List<Map<String, dynamic>> _birds = [];
  bool _birdsLoading = true;
  String? _birdsError;

  List<Map<String, dynamic>> _eggs = [];
  bool _eggsLoading = true;
  String? _eggsError;

  List<Map<String, dynamic>> _feed = [];
  bool _feedLoading = true;
  String? _feedError;

  final _dateFmt = DateFormat('dd MMM yyyy');
  final _numFmt = NumberFormat('#,##0.0');
  final _intFmt = NumberFormat('#,##0');

  @override
  void initState() {
    super.initState();
    _tab = TabController(length: 3, vsync: this);
    _tab.addListener(() {
      if (!_tab.indexIsChanging) setState(() {});
    });
    _loadBatch();
    _loadBirds();
    _loadEggs();
    _loadFeed();
  }

  @override
  void dispose() {
    _tab.dispose();
    super.dispose();
  }

  Future<void> _loadBatch() async {
    setState(() {
      _batchLoading = true;
      _batchError = null;
    });
    try {
      final res = await hrGroupsApi
          .get('/api/v1/poultry/batches/${widget.batchId}');
      if (mounted) {
        setState(
            () => _batch = res['data'] as Map<String, dynamic>?);
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _batchError = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _batchError = 'Failed to load batch details.');
      }
    } finally {
      if (mounted) setState(() => _batchLoading = false);
    }
  }

  Future<void> _loadBirds() async {
    setState(() {
      _birdsLoading = true;
      _birdsError = null;
    });
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/poultry/batches/${widget.batchId}/birds');
      final list = raw.cast<Map<String, dynamic>>();
      list.sort((a, b) {
        final da = (a['record_date'] as String?) ?? '';
        final db = (b['record_date'] as String?) ?? '';
        return db.compareTo(da);
      });
      if (mounted) setState(() => _birds = list);
    } on ApiException catch (e) {
      if (mounted) setState(() => _birdsError = e.message);
    } catch (_) {
      if (mounted) {
        setState(
            () => _birdsError = 'Failed to load bird count records.');
      }
    } finally {
      if (mounted) setState(() => _birdsLoading = false);
    }
  }

  Future<void> _loadEggs() async {
    setState(() {
      _eggsLoading = true;
      _eggsError = null;
    });
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/poultry/batches/${widget.batchId}/eggs');
      final list = raw.cast<Map<String, dynamic>>();
      list.sort((a, b) {
        final da = (a['collection_date'] as String?) ?? '';
        final db = (b['collection_date'] as String?) ?? '';
        return db.compareTo(da);
      });
      if (mounted) setState(() => _eggs = list);
    } on ApiException catch (e) {
      if (mounted) setState(() => _eggsError = e.message);
    } catch (_) {
      if (mounted) {
        setState(
            () => _eggsError = 'Failed to load egg collection records.');
      }
    } finally {
      if (mounted) setState(() => _eggsLoading = false);
    }
  }

  Future<void> _loadFeed() async {
    setState(() {
      _feedLoading = true;
      _feedError = null;
    });
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/poultry/batches/${widget.batchId}/feed');
      final list = raw.cast<Map<String, dynamic>>();
      list.sort((a, b) {
        final da = (a['feed_date'] as String?) ?? '';
        final db = (b['feed_date'] as String?) ?? '';
        return db.compareTo(da);
      });
      if (mounted) setState(() => _feed = list);
    } on ApiException catch (e) {
      if (mounted) setState(() => _feedError = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _feedError = 'Failed to load feed records.');
      }
    } finally {
      if (mounted) setState(() => _feedLoading = false);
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
    return _numFmt.format(double.tryParse(v.toString()) ?? 0.0);
  }

  String _fmtInt(dynamic v) {
    if (v == null) return '—';
    return _intFmt.format(int.tryParse(v.toString()) ?? 0);
  }

  Widget? _buildFab() {
    switch (_tab.index) {
      case 0:
        return FloatingActionButton(
          heroTag: 'birds_fab',
          onPressed: _openAddBirds,
          backgroundColor: AppColors.poultryPurple,
          child: const Icon(Icons.add, color: Colors.white),
        );
      case 1:
        return FloatingActionButton(
          heroTag: 'eggs_fab',
          onPressed: _openAddEggs,
          backgroundColor: AppColors.poultryPurple,
          child: const Icon(Icons.add, color: Colors.white),
        );
      case 2:
        return FloatingActionButton(
          heroTag: 'feed_fab',
          onPressed: _openAddFeed,
          backgroundColor: AppColors.poultryPurple,
          child: const Icon(Icons.add, color: Colors.white),
        );
      default:
        return null;
    }
  }

  void _openAddBirds() => showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.white,
        shape: const RoundedRectangleBorder(
            borderRadius:
                BorderRadius.vertical(top: Radius.circular(20))),
        builder: (_) => _AddBirdCountSheet(
            batchId: widget.batchId, onSaved: _loadBirds),
      );

  void _openAddEggs() => showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.white,
        shape: const RoundedRectangleBorder(
            borderRadius:
                BorderRadius.vertical(top: Radius.circular(20))),
        builder: (_) => _AddEggsSheet(
            batchId: widget.batchId, onSaved: _loadEggs),
      );

  void _openAddFeed() => showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.white,
        shape: const RoundedRectangleBorder(
            borderRadius:
                BorderRadius.vertical(top: Radius.circular(20))),
        builder: (_) => _AddFeedSheet(
            batchId: widget.batchId, onSaved: _loadFeed),
      );

  @override
  Widget build(BuildContext context) {
    if (_batchLoading) {
      return Scaffold(
        appBar: AppBar(title: const Text('Batch Details')),
        body: const Center(child: CircularProgressIndicator()),
      );
    }
    if (_batchError != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Batch Details')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.error_outline,
                    size: 52, color: AppColors.error.withOpacity(0.7)),
                const SizedBox(height: 12),
                Text(_batchError!,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                        color: AppColors.textSecondary)),
                const SizedBox(height: 16),
                ElevatedButton.icon(
                  onPressed: _loadBatch,
                  icon: const Icon(Icons.refresh),
                  label: const Text('Retry'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final batch = _batch!;
    final batchName =
        (batch['batch_name'] as String?) ?? 'Unnamed Batch';
    final status = (batch['status'] as String?) ?? 'active';

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(batchName,
                style: const TextStyle(
                    fontSize: 16, fontWeight: FontWeight.w600)),
            Text((batch['batch_id'] as String?) ?? '',
                style: const TextStyle(
                    fontSize: 11, color: Colors.white70)),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Container(
              padding: const EdgeInsets.symmetric(
                  horizontal: 10, vertical: 4),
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
          ),
        ],
        bottom: TabBar(
          controller: _tab,
          indicatorColor: AppColors.poultryPurple,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white60,
          labelStyle: const TextStyle(
              fontSize: 12, fontWeight: FontWeight.w600),
          tabs: const [
            Tab(text: 'Bird Count'),
            Tab(text: 'Eggs'),
            Tab(text: 'Feed'),
          ],
        ),
      ),
      floatingActionButton: _buildFab(),
      body: Column(children: [
        _summaryCard(batch),
        const Divider(height: 1),
        Expanded(
          child: TabBarView(
            controller: _tab,
            children: [
              _birdsTab(),
              _eggsTab(),
              _feedTab(),
            ],
          ),
        ),
      ]),
    );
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

  Widget _summaryCard(Map<String, dynamic> b) {
    final quantity =
        int.tryParse(b['initial_quantity']?.toString() ?? '0') ?? 0;
    final birdType = (b['bird_type'] as String?) ?? '—';
    final arrival = _fmtDate(b['arrival_date'] as String?);
    final location = (b['house_location'] as String?) ?? '—';
    final breed = (b['breed'] as String?) ?? '—';

    return Container(
      color: const Color(0xFFF9FAFB),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(children: [
        Container(
          width: 52,
          height: 52,
          decoration: BoxDecoration(
            color: const Color(0xFFEDE9FE),
            borderRadius: BorderRadius.circular(12),
          ),
          child: const Center(
            child: Text('🐓', style: TextStyle(fontSize: 28)),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('$breed · $birdType',
                  style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                      color: AppColors.textPrimary)),
              const SizedBox(height: 4),
              Wrap(spacing: 12, children: [
                _metaChip(Icons.egg_outlined,
                    '${_intFmt.format(quantity)} birds'),
                _metaChip(Icons.calendar_today_outlined, arrival),
                _metaChip(Icons.home_outlined, location),
              ]),
            ],
          ),
        ),
      ]),
    );
  }

  Widget _metaChip(IconData icon, String label) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: AppColors.textTertiary),
          const SizedBox(width: 4),
          Text(label,
              style: const TextStyle(
                  fontSize: 11, color: AppColors.textSecondary)),
        ],
      );

  // ── Birds Tab ───────────────────────────────────────────────────────────────

  Widget _birdsTab() {
    if (_birdsLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_birdsError != null) {
      return _tabError(_birdsError!, _loadBirds);
    }
    if (_birds.isEmpty) {
      return _emptyTab('No bird count records',
          'Tap + to log today\'s bird count');
    }
    return RefreshIndicator(
      onRefresh: _loadBirds,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _birds.length,
        separatorBuilder: (_, __) => const SizedBox(height: 8),
        itemBuilder: (_, i) => _birdCard(_birds[i]),
      ),
    );
  }

  Widget _birdCard(Map<String, dynamic> r) {
    final opening =
        int.tryParse(r['opening_count']?.toString() ?? '0') ?? 0;
    final mortality =
        int.tryParse(r['mortality']?.toString() ?? '0') ?? 0;
    final sold = int.tryParse(r['birds_sold']?.toString() ?? '0') ?? 0;
    final transferred =
        int.tryParse(r['birds_transferred']?.toString() ?? '0') ?? 0;

    return Card(
      child: Padding(
        padding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Text(_fmtDate(r['record_date'] as String?),
                style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary)),
            const Spacer(),
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                  color: const Color(0xFFEDE9FE),
                  borderRadius: BorderRadius.circular(10)),
              child: Text('${_intFmt.format(opening)} Opening',
                  style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: AppColors.poultryPurple)),
            ),
          ]),
          const SizedBox(height: 10),
          Row(children: [
            _birdStat('Mortality', mortality, AppColors.error),
            const SizedBox(width: 20),
            _birdStat('Sold', sold, AppColors.secondaryGreen),
            const SizedBox(width: 20),
            _birdStat('Transferred', transferred, AppColors.info),
          ]),
        ]),
      ),
    );
  }

  Widget _birdStat(String label, int value, Color color) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label,
              style: const TextStyle(
                  fontSize: 10, color: AppColors.textTertiary)),
          Text(_intFmt.format(value),
              style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: color)),
        ],
      );

  // ── Eggs Tab ────────────────────────────────────────────────────────────────

  Widget _eggsTab() {
    if (_eggsLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_eggsError != null) {
      return _tabError(_eggsError!, _loadEggs);
    }
    if (_eggs.isEmpty) {
      return _emptyTab('No egg records', 'Tap + to record egg collection');
    }
    return RefreshIndicator(
      onRefresh: _loadEggs,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _eggs.length,
        separatorBuilder: (_, __) => const SizedBox(height: 8),
        itemBuilder: (_, i) => _eggCard(_eggs[i]),
      ),
    );
  }

  Widget _eggCard(Map<String, dynamic> r) {
    final morning =
        int.tryParse(r['morning_count']?.toString() ?? '0') ?? 0;
    final evening =
        int.tryParse(r['evening_count']?.toString() ?? '0') ?? 0;
    final total = morning + evening;
    final damaged =
        int.tryParse(r['damaged_eggs']?.toString() ?? '0') ?? 0;
    final rejected =
        int.tryParse(r['rejected_eggs']?.toString() ?? '0') ?? 0;
    final dispatched =
        int.tryParse(r['dispatched_eggs']?.toString() ?? '0') ?? 0;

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
                  borderRadius: BorderRadius.circular(10)),
              child: Text('${_intFmt.format(total)} Total',
                  style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: AppColors.dairyAmber)),
            ),
          ]),
          const SizedBox(height: 10),
          Row(children: [
            _eggStat('Morning', morning),
            const SizedBox(width: 16),
            _eggStat('Evening', evening),
            const SizedBox(width: 16),
            _eggStat('Dispatched', dispatched),
            const SizedBox(width: 16),
            _eggStat('Damaged', damaged),
            const SizedBox(width: 16),
            _eggStat('Rejected', rejected),
          ]),
        ]),
      ),
    );
  }

  Widget _eggStat(String label, int value) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label,
              style: const TextStyle(
                  fontSize: 10, color: AppColors.textTertiary)),
          Text(_intFmt.format(value),
              style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: AppColors.textPrimary)),
        ],
      );

  // ── Feed Tab ────────────────────────────────────────────────────────────────

  Widget _feedTab() {
    if (_feedLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_feedError != null) {
      return _tabError(_feedError!, _loadFeed);
    }
    if (_feed.isEmpty) {
      return _emptyTab('No feed records', 'Tap + to log a feed entry');
    }

    // Calculate total feed consumption
    double totalFeed = 0;
    for (final r in _feed) {
      totalFeed += double.tryParse(r['quantity_kg']?.toString() ?? '0') ?? 0;
    }

    return RefreshIndicator(
      onRefresh: _loadFeed,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _feed.length + 1, // +1 for summary header
        separatorBuilder: (_, i) =>
            i == 0 ? const SizedBox(height: 12) : const SizedBox(height: 8),
        itemBuilder: (_, i) {
          if (i == 0) {
            // Total summary row
            return Container(
              padding: const EdgeInsets.symmetric(
                  horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: const Color(0xFFF3F4F6),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Row(children: [
                const Icon(Icons.inventory_2_outlined,
                    size: 16, color: AppColors.textSecondary),
                const SizedBox(width: 8),
                Text('Total Feed Consumed: ${_fmtNum(totalFeed)} kg',
                    style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: AppColors.textPrimary)),
              ]),
            );
          }
          return _feedCard(_feed[i - 1]);
        },
      ),
    );
  }

  Widget _feedCard(Map<String, dynamic> r) {
    final feedType = (r['feed_type'] as String?) ?? '—';
    final qty =
        double.tryParse(r['quantity_kg']?.toString() ?? '0') ?? 0.0;
    final unitCost =
        double.tryParse(r['unit_cost']?.toString() ?? '0') ?? 0.0;
    final totalCost = qty * unitCost;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: const Color(0xFFEDE9FE),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(Icons.grass,
                color: AppColors.poultryPurple, size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(feedType,
                      style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14,
                          color: AppColors.textPrimary)),
                  Text('${_fmtNum(qty)} kg',
                      style: const TextStyle(
                          fontSize: 12, color: AppColors.textSecondary)),
                ]),
          ),
          Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(_fmtDate(r['feed_date'] as String?),
                style: const TextStyle(
                    fontSize: 11, color: AppColors.textSecondary)),
            if (unitCost > 0) ...[
              const SizedBox(height: 2),
              Text('₹${_fmtNum(totalCost)}',
                  style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textPrimary)),
              Text('₹${_fmtNum(unitCost)}/kg',
                  style: const TextStyle(
                      fontSize: 10, color: AppColors.textTertiary)),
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
                style: const TextStyle(
                    color: AppColors.textSecondary)),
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

// ── Add Bird Count Sheet ──────────────────────────────────────────────────────

class _AddBirdCountSheet extends StatefulWidget {
  final String batchId;
  final VoidCallback onSaved;
  const _AddBirdCountSheet(
      {required this.batchId, required this.onSaved});

  @override
  State<_AddBirdCountSheet> createState() => _AddBirdCountSheetState();
}

class _AddBirdCountSheetState extends State<_AddBirdCountSheet> {
  final _formKey = GlobalKey<FormState>();
  final _openingCtrl = TextEditingController();
  final _receivedCtrl = TextEditingController();
  final _mortalityCtrl = TextEditingController();
  final _mortalityReasonCtrl = TextEditingController();
  final _soldCtrl = TextEditingController();
  final _transferredCtrl = TextEditingController();
  DateTime _date = DateTime.now();
  bool _saving = false;
  String? _err;
  final _dateFmt = DateFormat('dd MMM yyyy');

  @override
  void dispose() {
    _openingCtrl.dispose();
    _receivedCtrl.dispose();
    _mortalityCtrl.dispose();
    _mortalityReasonCtrl.dispose();
    _soldCtrl.dispose();
    _transferredCtrl.dispose();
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
          '/api/v1/poultry/batches/${widget.batchId}/birds', {
        'record_date': DateFormat('yyyy-MM-dd').format(_date),
        'opening_count':
            int.tryParse(_openingCtrl.text.trim()) ?? 0,
        if (_receivedCtrl.text.trim().isNotEmpty)
          'birds_received':
              int.tryParse(_receivedCtrl.text.trim()) ?? 0,
        if (_mortalityCtrl.text.trim().isNotEmpty)
          'mortality':
              int.tryParse(_mortalityCtrl.text.trim()) ?? 0,
        if (_mortalityReasonCtrl.text.trim().isNotEmpty)
          'mortality_reason': _mortalityReasonCtrl.text.trim(),
        if (_soldCtrl.text.trim().isNotEmpty)
          'birds_sold': int.tryParse(_soldCtrl.text.trim()) ?? 0,
        if (_transferredCtrl.text.trim().isNotEmpty)
          'birds_transferred':
              int.tryParse(_transferredCtrl.text.trim()) ?? 0,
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
                const Text('Daily Bird Count',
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
                      const InputDecoration(labelText: 'Record Date'),
                  child: Text(_dateFmt.format(_date),
                      style: const TextStyle(
                          fontSize: 14,
                          color: AppColors.textPrimary)),
                ),
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _openingCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Opening Count *',
                        hintText: '0'),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty)
                            ? 'Required'
                            : null,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _receivedCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Birds Received',
                        hintText: '0'),
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _mortalityCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Mortality',
                        hintText: '0'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _mortalityReasonCtrl,
                    decoration: const InputDecoration(
                        labelText: 'Mortality Reason'),
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _soldCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Birds Sold',
                        hintText: '0'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _transferredCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Transferred',
                        hintText: '0'),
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

// ── Add Eggs Sheet ────────────────────────────────────────────────────────────

class _AddEggsSheet extends StatefulWidget {
  final String batchId;
  final VoidCallback onSaved;
  const _AddEggsSheet({required this.batchId, required this.onSaved});

  @override
  State<_AddEggsSheet> createState() => _AddEggsSheetState();
}

class _AddEggsSheetState extends State<_AddEggsSheet> {
  final _formKey = GlobalKey<FormState>();
  final _morningCtrl = TextEditingController();
  final _eveningCtrl = TextEditingController();
  final _damagedCtrl = TextEditingController();
  final _rejectedCtrl = TextEditingController();
  final _dispatchedCtrl = TextEditingController();
  DateTime _date = DateTime.now();
  bool _saving = false;
  String? _err;
  final _dateFmt = DateFormat('dd MMM yyyy');

  @override
  void dispose() {
    _morningCtrl.dispose();
    _eveningCtrl.dispose();
    _damagedCtrl.dispose();
    _rejectedCtrl.dispose();
    _dispatchedCtrl.dispose();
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
          '/api/v1/poultry/batches/${widget.batchId}/eggs', {
        'collection_date': DateFormat('yyyy-MM-dd').format(_date),
        'morning_count':
            int.tryParse(_morningCtrl.text.trim()) ?? 0,
        'evening_count':
            int.tryParse(_eveningCtrl.text.trim()) ?? 0,
        if (_damagedCtrl.text.trim().isNotEmpty)
          'damaged_eggs': int.tryParse(_damagedCtrl.text.trim()) ?? 0,
        if (_rejectedCtrl.text.trim().isNotEmpty)
          'rejected_eggs':
              int.tryParse(_rejectedCtrl.text.trim()) ?? 0,
        if (_dispatchedCtrl.text.trim().isNotEmpty)
          'dispatched_eggs':
              int.tryParse(_dispatchedCtrl.text.trim()) ?? 0,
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
                const Text('Egg Collection',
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
                          fontSize: 14,
                          color: AppColors.textPrimary)),
                ),
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _morningCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Morning Count *',
                        hintText: '0'),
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
                        labelText: 'Evening Count *',
                        hintText: '0'),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty)
                            ? 'Required'
                            : null,
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _damagedCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Damaged',
                        hintText: '0'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _rejectedCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Rejected',
                        hintText: '0'),
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              TextFormField(
                controller: _dispatchedCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                    labelText: 'Dispatched',
                    hintText: '0'),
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
                      : const Text('Save Collection'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Add Feed Sheet ────────────────────────────────────────────────────────────

class _AddFeedSheet extends StatefulWidget {
  final String batchId;
  final VoidCallback onSaved;
  const _AddFeedSheet({required this.batchId, required this.onSaved});

  @override
  State<_AddFeedSheet> createState() => _AddFeedSheetState();
}

class _AddFeedSheetState extends State<_AddFeedSheet> {
  final _formKey = GlobalKey<FormState>();
  final _feedTypeCtrl = TextEditingController();
  final _quantityCtrl = TextEditingController();
  final _unitCostCtrl = TextEditingController();
  DateTime _date = DateTime.now();
  bool _saving = false;
  String? _err;
  final _dateFmt = DateFormat('dd MMM yyyy');

  @override
  void dispose() {
    _feedTypeCtrl.dispose();
    _quantityCtrl.dispose();
    _unitCostCtrl.dispose();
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
          '/api/v1/poultry/batches/${widget.batchId}/feed', {
        'feed_date': DateFormat('yyyy-MM-dd').format(_date),
        'feed_type': _feedTypeCtrl.text.trim(),
        'quantity_kg':
            double.tryParse(_quantityCtrl.text.trim()) ?? 0.0,
        if (_unitCostCtrl.text.trim().isNotEmpty)
          'unit_cost':
              double.tryParse(_unitCostCtrl.text.trim()) ?? 0.0,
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
                const Text('Add Feed Record',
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
                      const InputDecoration(labelText: 'Feed Date'),
                  child: Text(_dateFmt.format(_date),
                      style: const TextStyle(
                          fontSize: 14,
                          color: AppColors.textPrimary)),
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _feedTypeCtrl,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                  labelText: 'Feed Type *',
                  hintText: 'e.g. Starter, Grower, Finisher, Layer',
                ),
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? 'Feed type is required'
                    : null,
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _quantityCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Quantity (kg) *',
                        hintText: '0.0'),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty)
                            ? 'Required'
                            : null,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _unitCostCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Rate (₹/kg)',
                        hintText: '0.00'),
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
                      : const Text('Save Feed Record'),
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
