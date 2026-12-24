import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../data/supabase_client/supabase_client.dart';
import '../../../shared/theme/app_theme.dart';

// ── Currency formatter ─────────────────────────────────────────────────────────

String _fmt(double v) {
  final f = NumberFormat.currency(
    locale: 'en_IN',
    symbol: '₹',
    decimalDigits: 0,
  );
  return f.format(v);
}

// ── Industry / type helpers ───────────────────────────────────────────────────

({Color fg, Color bg, String label}) _industryStyle(String? industry) {
  switch (industry?.toLowerCase()) {
    case 'dairy':
      return (fg: const Color(0xFF92400E), bg: const Color(0xFFFEF3C7), label: 'Dairy');
    case 'poultry':
      return (fg: const Color(0xFF5B21B6), bg: const Color(0xFFEDE9FE), label: 'Poultry');
    case 'paper':
      return (fg: const Color(0xFF065F46), bg: const Color(0xFFD1FAE5), label: 'Paper');
    case 'shared':
      return (fg: const Color(0xFF1E40AF), bg: const Color(0xFFDBEAFE), label: 'Shared');
    default:
      return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: industry ?? '—');
  }
}

({Color fg, Color bg, String label}) _empTypeStyle(String? type) {
  switch (type?.toLowerCase()) {
    case 'permanent':
      return (fg: const Color(0xFF1E40AF), bg: const Color(0xFFDBEAFE), label: 'Permanent');
    case 'contract':
      return (fg: const Color(0xFF92400E), bg: const Color(0xFFFEF3C7), label: 'Contract');
    case 'daily_wage':
      return (fg: const Color(0xFF9A3412), bg: const Color(0xFFFFEDD5), label: 'Daily Wage');
    case 'casual':
      return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: 'Casual');
    default:
      return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: type ?? '—');
  }
}

// ── Main Screen ───────────────────────────────────────────────────────────────

class EmployeesScreen extends ConsumerStatefulWidget {
  const EmployeesScreen({super.key});

  @override
  ConsumerState<EmployeesScreen> createState() => _EmployeesScreenState();
}

class _EmployeesScreenState extends ConsumerState<EmployeesScreen> {
  List<Map<String, dynamic>> _employees = [];
  bool _isLoading = true;
  String? _error;
  String _industryFilter = 'all';

  static const _industryOptions = [
    {'key': 'all',     'label': 'All'},
    {'key': 'dairy',   'label': 'Dairy'},
    {'key': 'poultry', 'label': 'Poultry'},
    {'key': 'paper',   'label': 'Paper'},
    {'key': 'shared',  'label': 'Shared'},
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
      final raw = await hrGroupsApi.getList('/api/v1/employees');
      if (mounted) {
        setState(() => _employees = raw.cast<Map<String, dynamic>>());
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load employees. Please try again.');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  List<Map<String, dynamic>> get _filtered {
    if (_industryFilter == 'all') return _employees;
    return _employees
        .where((e) => (e['industry'] as String?)?.toLowerCase() == _industryFilter)
        .toList();
  }

  int get _totalCount => _employees.length;
  int get _activeCount =>
      _employees.where((e) => (e['status'] as String?) == 'active').length;

  void _openDetail(Map<String, dynamic> emp) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _EmployeeDetailSheet(employee: emp),
    );
  }

  void _openAddSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _AddEmployeeSheet(onSaved: _load),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Employees'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(44),
          child: Container(
            color: AppColors.primaryNavy,
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: _industryOptions.map((f) {
                  final sel = _industryFilter == f['key'];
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
                      selectedColor: AppColors.secondaryGreen,
                      backgroundColor: Colors.white.withOpacity(0.12),
                      side: BorderSide.none,
                      onSelected: (_) =>
                          setState(() => _industryFilter = f['key']!),
                    ),
                  );
                }).toList(),
              ),
            ),
          ),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'employees_fab',
        onPressed: _openAddSheet,
        backgroundColor: AppColors.secondaryGreen,
        icon: const Icon(Icons.person_add_rounded, color: Colors.white),
        label: const Text(
          'Add Employee',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
        ),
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

    final employees = _filtered;

    return RefreshIndicator(
      onRefresh: _load,
      child: CustomScrollView(
        slivers: [
          // Summary row
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
              child: Row(
                children: [
                  Expanded(
                    child: _SummaryChip(
                      label: 'Total',
                      count: _totalCount,
                      color: AppColors.primaryNavy,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _SummaryChip(
                      label: 'Active',
                      count: _activeCount,
                      color: AppColors.success,
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Employee list
          if (employees.isEmpty)
            SliverFillRemaining(
              child: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.people_outline,
                        size: 56, color: AppColors.textTertiary),
                    const SizedBox(height: 12),
                    const Text(
                      'No employees found',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w600,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      _industryFilter == 'all'
                          ? 'Add your first employee to get started'
                          : 'No employees in this industry',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
              ),
            )
          else
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 100),
              sliver: SliverList.separated(
                itemCount: employees.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (_, i) => _employeeCard(employees[i]),
              ),
            ),
        ],
      ),
    );
  }

  Widget _employeeCard(Map<String, dynamic> emp) {
    final fullName = (emp['full_name'] as String?) ?? '—';
    final designation = (emp['designation'] as String?) ?? '';
    final department = (emp['department'] as String?) ?? '';
    final industry = (emp['industry'] as String?);
    final empType = (emp['employment_type'] as String?);
    final baseSalary = (emp['base_salary'] as num?)?.toDouble();

    // Avatar initials
    final parts = fullName.trim().split(' ');
    final initials = parts.length >= 2
        ? '${parts.first[0]}${parts.last[0]}'.toUpperCase()
        : fullName.substring(0, fullName.length.clamp(0, 2)).toUpperCase();

    final indStyle = _industryStyle(industry);
    final typeStyle = _empTypeStyle(empType);

    return Card(
      child: InkWell(
        onTap: () => _openDetail(emp),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              // Avatar
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: AppColors.primaryNavy,
                  borderRadius: BorderRadius.circular(22),
                ),
                alignment: Alignment.center,
                child: Text(
                  initials,
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    fontSize: 15,
                  ),
                ),
              ),
              const SizedBox(width: 12),

              // Info
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      fullName,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    if (designation.isNotEmpty || department.isNotEmpty)
                      Text(
                        [designation, department]
                            .where((s) => s.isNotEmpty)
                            .join(' · '),
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      children: [
                        if (industry != null)
                          _BadgeChip(
                              label: indStyle.label,
                              fg: indStyle.fg,
                              bg: indStyle.bg),
                        if (empType != null)
                          _BadgeChip(
                              label: typeStyle.label,
                              fg: typeStyle.fg,
                              bg: typeStyle.bg),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),

              // Salary
              if (baseSalary != null)
                Text(
                  _fmt(baseSalary),
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                    color: AppColors.textPrimary,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Summary chip ──────────────────────────────────────────────────────────────

class _SummaryChip extends StatelessWidget {
  final String label;
  final int count;
  final Color color;
  const _SummaryChip({required this.label, required this.count, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 14),
      decoration: BoxDecoration(
        color: color.withOpacity(0.08),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: color.withOpacity(0.2)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: color)),
          Text(
            count.toString(),
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

// ── Badge chip ────────────────────────────────────────────────────────────────

class _BadgeChip extends StatelessWidget {
  final String label;
  final Color fg;
  final Color bg;
  const _BadgeChip({required this.label, required this.fg, required this.bg});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: fg,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

// ── Employee Detail Sheet ─────────────────────────────────────────────────────

class _EmployeeDetailSheet extends StatelessWidget {
  final Map<String, dynamic> employee;
  const _EmployeeDetailSheet({required this.employee});

  @override
  Widget build(BuildContext context) {
    final fullName = (employee['full_name'] as String?) ?? '—';
    final empCode = (employee['employee_code'] as String?) ?? '—';
    final phone = (employee['phone'] as String?) ?? '—';
    final email = (employee['email'] as String?) ?? '—';
    final department = (employee['department'] as String?) ?? '—';
    final designation = (employee['designation'] as String?) ?? '—';
    final industry = (employee['industry'] as String?) ?? '—';
    final empType = (employee['employment_type'] as String?) ?? '—';
    final salaryType = (employee['salary_type'] as String?) ?? '—';
    final baseSalary = (employee['base_salary'] as num?)?.toDouble();
    final status = (employee['status'] as String?) ?? 'active';
    final joiningDate = (employee['joining_date'] as String?) ?? '';

    String formattedJoining = '';
    if (joiningDate.isNotEmpty) {
      try {
        formattedJoining =
            DateFormat('dd MMM yyyy').format(DateTime.parse(joiningDate));
      } catch (_) {}
    }

    final indStyle = _industryStyle(industry);

    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 36),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            Expanded(
              child: Text(
                'Employee Details',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary,
                ),
              ),
            ),
            IconButton(
              icon: const Icon(Icons.close),
              onPressed: () => Navigator.pop(context),
            ),
          ]),
          const Divider(),
          const SizedBox(height: 10),

          // Avatar + name row
          Row(children: [
            Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                color: AppColors.primaryNavy,
                borderRadius: BorderRadius.circular(26),
              ),
              alignment: Alignment.center,
              child: Text(
                fullName.split(' ').take(2).map((s) => s[0]).join().toUpperCase(),
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.bold,
                  fontSize: 18,
                ),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(fullName,
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                      )),
                  Text(empCode,
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppColors.textSecondary,
                      )),
                ],
              ),
            ),
            _BadgeChip(
              label: status,
              fg: status == 'active' ? AppColors.success : AppColors.error,
              bg: status == 'active'
                  ? const Color(0xFFDCFCE7)
                  : const Color(0xFFFEE2E2),
            ),
          ]),

          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              _BadgeChip(
                  label: indStyle.label, fg: indStyle.fg, bg: indStyle.bg),
              _BadgeChip(
                  label: empType,
                  fg: _empTypeStyle(empType).fg,
                  bg: _empTypeStyle(empType).bg),
            ],
          ),

          const SizedBox(height: 14),
          _detailRow(Icons.phone_outlined, 'Phone', phone),
          const SizedBox(height: 8),
          _detailRow(Icons.email_outlined, 'Email', email),
          const SizedBox(height: 8),
          _detailRow(Icons.business_center_outlined, 'Department', department),
          const SizedBox(height: 8),
          _detailRow(Icons.work_outline_rounded, 'Designation', designation),
          const SizedBox(height: 8),
          _detailRow(Icons.calendar_today_outlined, 'Joined', formattedJoining.isNotEmpty ? formattedJoining : joiningDate),
          if (baseSalary != null) ...[
            const SizedBox(height: 8),
            _detailRow(Icons.currency_rupee_rounded, 'Base Salary',
                '${_fmt(baseSalary)} / $salaryType'),
          ],
        ],
      ),
    );
  }

  Widget _detailRow(IconData icon, String label, String value) => Row(
        children: [
          Icon(icon, size: 16, color: AppColors.textTertiary),
          const SizedBox(width: 8),
          Text('$label: ',
              style: const TextStyle(
                  fontSize: 13, color: AppColors.textSecondary)),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w500,
                color: AppColors.textPrimary,
              ),
            ),
          ),
        ],
      );
}

// ── Add Employee Sheet ────────────────────────────────────────────────────────

class _AddEmployeeSheet extends StatefulWidget {
  final VoidCallback onSaved;
  const _AddEmployeeSheet({required this.onSaved});

  @override
  State<_AddEmployeeSheet> createState() => _AddEmployeeSheetState();
}

class _AddEmployeeSheetState extends State<_AddEmployeeSheet> {
  final _formKey = GlobalKey<FormState>();
  final _codeCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _deptCtrl = TextEditingController();
  final _desigCtrl = TextEditingController();
  final _salaryCtrl = TextEditingController();

  String _industry = 'dairy';
  String _empType = 'permanent';
  DateTime? _joiningDate;
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _codeCtrl.dispose();
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _deptCtrl.dispose();
    _desigCtrl.dispose();
    _salaryCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    if (_joiningDate == null) {
      setState(() => _err = 'Joining date is required');
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await hrGroupsApi.post('/api/v1/employees', {
        'employee_code': _codeCtrl.text.trim(),
        'full_name': _nameCtrl.text.trim(),
        if (_phoneCtrl.text.trim().isNotEmpty) 'phone': _phoneCtrl.text.trim(),
        if (_deptCtrl.text.trim().isNotEmpty) 'department': _deptCtrl.text.trim(),
        if (_desigCtrl.text.trim().isNotEmpty) 'designation': _desigCtrl.text.trim(),
        'industry': _industry,
        'employment_type': _empType,
        'joining_date': DateFormat('yyyy-MM-dd').format(_joiningDate!),
        if (_salaryCtrl.text.trim().isNotEmpty)
          'base_salary': double.tryParse(_salaryCtrl.text.trim()) ?? 0,
        'status': 'active',
      });
      if (mounted) Navigator.pop(context);
      widget.onSaved();
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } catch (_) {
      if (mounted) setState(() => _err = 'Failed to create employee.');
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
                const Text(
                  'Add Employee',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary,
                  ),
                ),
                const Spacer(),
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.pop(context),
                ),
              ]),
              const Divider(),
              const SizedBox(height: 8),

              if (_err != null) ...[
                _ErrBanner(msg: _err!),
                const SizedBox(height: 10),
              ],

              // Employee Code
              TextFormField(
                controller: _codeCtrl,
                decoration: const InputDecoration(
                  labelText: 'Employee Code *',
                  hintText: 'EMP001',
                ),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Required' : null,
              ),
              const SizedBox(height: 12),

              // Full Name
              TextFormField(
                controller: _nameCtrl,
                decoration: const InputDecoration(
                  labelText: 'Full Name *',
                  hintText: 'Full legal name',
                ),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Required' : null,
              ),
              const SizedBox(height: 12),

              // Phone
              TextFormField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Phone'),
              ),
              const SizedBox(height: 12),

              // Department + Designation
              Row(children: [
                Expanded(
                  child: TextFormField(
                    controller: _deptCtrl,
                    decoration: const InputDecoration(labelText: 'Department'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _desigCtrl,
                    decoration: const InputDecoration(labelText: 'Designation'),
                  ),
                ),
              ]),
              const SizedBox(height: 12),

              // Industry + Employment Type
              Row(children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _industry,
                    decoration: const InputDecoration(labelText: 'Industry'),
                    items: const [
                      DropdownMenuItem(value: 'dairy',   child: Text('Dairy')),
                      DropdownMenuItem(value: 'poultry', child: Text('Poultry')),
                      DropdownMenuItem(value: 'paper',   child: Text('Paper')),
                      DropdownMenuItem(value: 'shared',  child: Text('Shared')),
                    ],
                    onChanged: (v) => setState(() => _industry = v!),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _empType,
                    decoration: const InputDecoration(labelText: 'Emp. Type'),
                    items: const [
                      DropdownMenuItem(value: 'permanent',  child: Text('Permanent')),
                      DropdownMenuItem(value: 'contract',   child: Text('Contract')),
                      DropdownMenuItem(value: 'daily_wage', child: Text('Daily Wage')),
                      DropdownMenuItem(value: 'casual',     child: Text('Casual')),
                    ],
                    onChanged: (v) => setState(() => _empType = v!),
                  ),
                ),
              ]),
              const SizedBox(height: 12),

              // Base Salary
              TextFormField(
                controller: _salaryCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(
                  labelText: 'Base Salary (₹)',
                  hintText: '0',
                ),
              ),
              const SizedBox(height: 12),

              // Joining Date
              GestureDetector(
                onTap: () async {
                  final d = await showDatePicker(
                    context: context,
                    initialDate: DateTime.now(),
                    firstDate: DateTime(2000),
                    lastDate: DateTime(2100),
                  );
                  if (d != null) setState(() => _joiningDate = d);
                },
                child: InputDecorator(
                  decoration: const InputDecoration(labelText: 'Joining Date *'),
                  child: Text(
                    _joiningDate != null
                        ? DateFormat('dd MMM yyyy').format(_joiningDate!)
                        : 'Select joining date',
                    style: TextStyle(
                      color: _joiningDate != null
                          ? AppColors.textPrimary
                          : AppColors.textTertiary,
                      fontSize: 14,
                    ),
                  ),
                ),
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
                              strokeWidth: 2, color: Colors.white),
                        )
                      : const Text('Add Employee'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Error banner ──────────────────────────────────────────────────────────────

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
        child: Text(
          msg,
          style: const TextStyle(color: AppColors.error, fontSize: 13),
        ),
      );
}
