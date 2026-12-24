import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../data/supabase_client/supabase_client.dart';
import '../../../../shared/theme/app_theme.dart';

class MilkListScreen extends ConsumerStatefulWidget {
  const MilkListScreen({super.key});

  @override
  ConsumerState<MilkListScreen> createState() => _MilkListScreenState();
}

class _MilkListScreenState extends ConsumerState<MilkListScreen> {
  Map<String, dynamic>? _today;
  List<Map<String, dynamic>> _summary = [];
  bool _loading = true;
  String? _error;

  final _dateFmt = DateFormat('dd MMM yyyy');
  final _numFmt = NumberFormat('#,##0.0');

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final todayRes =
          await hrGroupsApi.get('/api/v1/dairy/milk/today');
      final summaryRaw =
          await hrGroupsApi.getList('/api/v1/dairy/milk/summary');
      if (mounted) {
        setState(() {
          _today =
              todayRes['data'] as Map<String, dynamic>?;
          _summary = summaryRaw.cast<Map<String, dynamic>>();
        });
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) {
        setState(
            () => _error = 'Failed to load milk data. Please try again.');
      }
    } finally {
      if (mounted) setState(() => _loading = false);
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

  void _openRecordSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius:
            BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _RecordMilkSheet(onSaved: _load),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Milk Collection'),
        actions: [
          IconButton(
              icon: const Icon(Icons.refresh), onPressed: _load),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'milk_list_fab',
        onPressed: _openRecordSheet,
        backgroundColor: AppColors.dairyAmber,
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text('Record Milk',
            style: TextStyle(
                color: Colors.white, fontWeight: FontWeight.w600)),
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_loading) {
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

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        children: [
          _todaySummaryCard(),
          const SizedBox(height: 16),
          _summaryHeader(),
          const SizedBox(height: 8),
          _summaryList(),
          const SizedBox(height: 80), // FAB clearance
        ],
      ),
    );
  }

  Widget _todaySummaryCard() {
    final t = _today;
    final totalMilk =
        double.tryParse(t?['total_milk']?.toString() ?? '0') ?? 0.0;
    final morning =
        double.tryParse(t?['morning_total']?.toString() ?? '0') ?? 0.0;
    final evening =
        double.tryParse(t?['evening_total']?.toString() ?? '0') ?? 0.0;
    final cowsMilked =
        int.tryParse(t?['cows_milked']?.toString() ?? '0') ?? 0;
    final rejected =
        double.tryParse(t?['rejected_total']?.toString() ?? '0') ?? 0.0;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [AppColors.dairyAmber, Color(0xFFF59E0B)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: AppColors.dairyAmber.withOpacity(0.3),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            const Text("Today's Collection",
                style: TextStyle(
                    color: Colors.white,
                    fontSize: 14,
                    fontWeight: FontWeight.w600)),
            const Spacer(),
            Text(_fmtDate(DateTime.now().toIso8601String()),
                style: const TextStyle(
                    color: Colors.white70, fontSize: 11)),
          ]),
          const SizedBox(height: 12),
          Row(children: [
            const Text('🥛',
                style: TextStyle(fontSize: 36)),
            const SizedBox(width: 10),
            Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${_fmtNum(totalMilk)} Litres',
                  style: const TextStyle(
                      color: Colors.white,
                      fontSize: 28,
                      fontWeight: FontWeight.bold)),
              Text('$cowsMilked cows milked today',
                  style: const TextStyle(
                      color: Colors.white70, fontSize: 12)),
            ]),
          ]),
          const SizedBox(height: 14),
          Row(children: [
            Expanded(child: _summaryMetric('Morning', morning, 'L')),
            Expanded(child: _summaryMetric('Evening', evening, 'L')),
            Expanded(child: _summaryMetric('Rejected', rejected, 'L')),
          ]),
        ],
      ),
    );
  }

  Widget _summaryMetric(String label, double value, String unit) =>
      Column(children: [
        Text('${_fmtNum(value)} $unit',
            style: const TextStyle(
                color: Colors.white,
                fontSize: 16,
                fontWeight: FontWeight.w700)),
        Text(label,
            style: const TextStyle(
                color: Colors.white70, fontSize: 11)),
      ]);

  Widget _summaryHeader() => Row(children: [
        const Text('30-Day Summary',
            style: TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary)),
        const Spacer(),
        Text('${_summary.length} days',
            style: const TextStyle(
                fontSize: 12, color: AppColors.textSecondary)),
      ]);

  Widget _summaryList() {
    if (_summary.isEmpty) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 24),
        child: Center(
          child: Text('No summary data available',
              style: TextStyle(color: AppColors.textSecondary)),
        ),
      );
    }

    return Card(
      child: Column(
        children: [
          // Table header
          Container(
            padding:
                const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: const BoxDecoration(
              color: Color(0xFFF9FAFB),
              borderRadius: BorderRadius.vertical(top: Radius.circular(12)),
            ),
            child: Row(children: const [
              Expanded(
                  flex: 3,
                  child: Text('Date',
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textSecondary))),
              Expanded(
                  flex: 2,
                  child: Text('Cows',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textSecondary))),
              Expanded(
                  flex: 2,
                  child: Text('Total (L)',
                      textAlign: TextAlign.right,
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textSecondary))),
              Expanded(
                  flex: 2,
                  child: Text('Fat %',
                      textAlign: TextAlign.right,
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textSecondary))),
            ]),
          ),
          const Divider(height: 1),
          ListView.separated(
            physics: const NeverScrollableScrollPhysics(),
            shrinkWrap: true,
            itemCount: _summary.length,
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (_, i) {
              final r = _summary[i];
              final totalMilk =
                  double.tryParse(r['total_milk']?.toString() ?? '0') ??
                      0.0;
              final avgFat =
                  double.tryParse(r['avg_fat']?.toString() ?? '0') ?? 0.0;
              final cows =
                  int.tryParse(r['cows_milked']?.toString() ?? '0') ?? 0;
              return Container(
                padding: const EdgeInsets.symmetric(
                    horizontal: 12, vertical: 10),
                child: Row(children: [
                  Expanded(
                    flex: 3,
                    child: Text(
                        _fmtDate(r['collection_date'] as String?),
                        style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textPrimary)),
                  ),
                  Expanded(
                    flex: 2,
                    child: Text(cows.toString(),
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary)),
                  ),
                  Expanded(
                    flex: 2,
                    child: Text(_fmtNum(totalMilk),
                        textAlign: TextAlign.right,
                        style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textPrimary)),
                  ),
                  Expanded(
                    flex: 2,
                    child: Text(
                        avgFat > 0 ? '${_fmtNum(avgFat)}%' : '—',
                        textAlign: TextAlign.right,
                        style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary)),
                  ),
                ]),
              );
            },
          ),
        ],
      ),
    );
  }
}

// ── Record Milk Sheet ─────────────────────────────────────────────────────────

class _RecordMilkSheet extends StatefulWidget {
  final VoidCallback onSaved;
  const _RecordMilkSheet({required this.onSaved});

  @override
  State<_RecordMilkSheet> createState() => _RecordMilkSheetState();
}

class _RecordMilkSheetState extends State<_RecordMilkSheet> {
  final _formKey = GlobalKey<FormState>();
  final _morningCtrl = TextEditingController();
  final _eveningCtrl = TextEditingController();
  final _rejectedCtrl = TextEditingController();
  final _fatCtrl = TextEditingController();
  final _snfCtrl = TextEditingController();

  List<Map<String, dynamic>> _cows = [];
  bool _cowsLoading = true;
  String? _cowsError;
  Map<String, dynamic>? _selectedCow;

  DateTime _date = DateTime.now();
  bool _saving = false;
  String? _err;
  final _dateFmt = DateFormat('dd MMM yyyy');

  @override
  void initState() {
    super.initState();
    _loadCows();
  }

  @override
  void dispose() {
    _morningCtrl.dispose();
    _eveningCtrl.dispose();
    _rejectedCtrl.dispose();
    _fatCtrl.dispose();
    _snfCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCows() async {
    setState(() {
      _cowsLoading = true;
      _cowsError = null;
    });
    try {
      final raw = await hrGroupsApi
          .getList('/api/v1/dairy/cows?status=active');
      if (mounted) {
        final list = raw.cast<Map<String, dynamic>>();
        setState(() {
          _cows = list;
          _selectedCow = list.isNotEmpty ? list.first : null;
        });
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _cowsError = e.message);
    } catch (_) {
      if (mounted)
        setState(() => _cowsError = 'Failed to load cows.');
    } finally {
      if (mounted) setState(() => _cowsLoading = false);
    }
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
    if (_selectedCow == null) {
      setState(() => _err = 'Please select a cow');
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      final cowId = _selectedCow!['id'] as String;
      await hrGroupsApi.post('/api/v1/dairy/cows/$cowId/milk', {
        'collection_date': DateFormat('yyyy-MM-dd').format(_date),
        'morning_qty':
            double.tryParse(_morningCtrl.text.trim()) ?? 0.0,
        'evening_qty':
            double.tryParse(_eveningCtrl.text.trim()) ?? 0.0,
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

              // Cow selector
              if (_cowsLoading)
                const Center(
                    child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: CircularProgressIndicator(),
                ))
              else if (_cowsError != null)
                _ErrBanner(msg: _cowsError!)
              else if (_cows.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: Text('No active cows found.',
                      style: TextStyle(color: AppColors.textSecondary)),
                )
              else
                DropdownButtonFormField<Map<String, dynamic>>(
                  value: _selectedCow,
                  decoration:
                      const InputDecoration(labelText: 'Select Cow *'),
                  isExpanded: true,
                  items: _cows.map((c) {
                    final display =
                        '${(c['name'] as String?) ?? 'Unnamed'} (${(c['cow_id'] as String?) ?? ''})';
                    return DropdownMenuItem<Map<String, dynamic>>(
                      value: c,
                      child: Text(display,
                          overflow: TextOverflow.ellipsis),
                    );
                  }).toList(),
                  onChanged: (v) => setState(() => _selectedCow = v),
                  validator: (_) => _selectedCow == null
                      ? 'Please select a cow'
                      : null,
                ),

              const SizedBox(height: 12),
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
                        labelText: 'Morning (L) *',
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
                    controller: _eveningCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Evening (L) *',
                        hintText: '0.0'),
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
                  onPressed:
                      (_saving || _cowsLoading) ? null : _save,
                  child: _saving
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white))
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
