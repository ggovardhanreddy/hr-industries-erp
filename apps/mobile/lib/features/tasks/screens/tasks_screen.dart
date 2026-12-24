import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../data/supabase_client/supabase_client.dart';
import '../../../shared/theme/app_theme.dart';

class TasksScreen extends ConsumerStatefulWidget {
  const TasksScreen({super.key});

  @override
  ConsumerState<TasksScreen> createState() => _TasksScreenState();
}

class _TasksScreenState extends ConsumerState<TasksScreen> {
  List<Map<String, dynamic>> _tasks = [];
  bool _isLoading = true;
  String? _error;
  String _filter = 'all';

  static const _filterOptions = [
    {'key': 'all',         'label': 'All'},
    {'key': 'pending',     'label': 'Pending'},
    {'key': 'in_progress', 'label': 'In Progress'},
    {'key': 'completed',   'label': 'Completed'},
  ];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _isLoading = true; _error = null; });
    try {
      final raw = await hrGroupsApi.getList('/api/v1/tasks');
      if (mounted) setState(() => _tasks = raw.cast<Map<String, dynamic>>());
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load tasks. Please try again.');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  List<Map<String, dynamic>> get _filtered {
    if (_filter == 'all') return _tasks;
    return _tasks
        .where((t) => (t['status'] as String?)?.toLowerCase() == _filter)
        .toList();
  }

  ({Color fg, Color bg, String label}) _priorityStyle(String? priority) {
    switch (priority?.toLowerCase()) {
      case 'high':   return (fg: AppColors.error, bg: const Color(0xFFFEE2E2), label: 'High');
      case 'medium': return (fg: AppColors.warning, bg: const Color(0xFFFEF3C7), label: 'Medium');
      case 'low':    return (fg: AppColors.success, bg: const Color(0xFFDCFCE7), label: 'Low');
      default:       return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: priority ?? '—');
    }
  }

  ({Color fg, Color bg, String label}) _statusStyle(String? status) {
    switch (status?.toLowerCase()) {
      case 'pending':     return (fg: const Color(0xFF92400E), bg: const Color(0xFFFEF3C7), label: 'Pending');
      case 'in_progress': return (fg: AppColors.info, bg: const Color(0xFFDBEAFE), label: 'In Progress');
      case 'completed':   return (fg: AppColors.success, bg: const Color(0xFFDCFCE7), label: 'Completed');
      case 'cancelled':   return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: 'Cancelled');
      default:            return (fg: AppColors.textSecondary, bg: const Color(0xFFF3F4F6), label: status ?? '—');
    }
  }

  Future<void> _updateStatus(String taskId, String newStatus) async {
    try {
      await hrGroupsApi.patch('/api/v1/tasks/$taskId', {'status': newStatus});
      await _load();
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(e.message), backgroundColor: AppColors.error));
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
                content: Text('Failed to update task.'),
                backgroundColor: AppColors.error));
      }
    }
  }

  void _openTaskDetail(Map<String, dynamic> task) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => _TaskDetailSheet(
        task: task,
        onStatusChange: (newStatus) {
          final id = task['id']?.toString() ?? '';
          _updateStatus(id, newStatus);
        },
      ),
    );
  }

  void _openAddSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => _AddTaskSheet(onSaved: _load),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Pending Works'),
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
        heroTag: 'tasks_fab',
        onPressed: _openAddSheet,
        backgroundColor: AppColors.secondaryGreen,
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text('New Task',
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

    final tasks = _filtered;
    if (tasks.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.task_alt_outlined,
                size: 56, color: AppColors.textTertiary),
            const SizedBox(height: 12),
            Text(
              _filter == 'all' ? 'No tasks found' : 'No ${_filter.replaceAll('_', ' ')} tasks',
              style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary),
            ),
            const SizedBox(height: 6),
            const Text('Tasks and work items will appear here',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 13)),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: tasks.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _taskCard(tasks[i]),
      ),
    );
  }

  Widget _taskCard(Map<String, dynamic> task) {
    final title      = (task['title'] as String?) ?? '—';
    final assignedTo = (task['assigned_to'] as String?) ?? '—';
    final priority   = (task['priority'] as String?) ?? 'low';
    final status     = (task['status'] as String?) ?? 'pending';
    final dueTime    = task['due_time'] as String?;
    final pr         = _priorityStyle(priority);
    final st         = _statusStyle(status);

    String formattedDue = '';
    if (dueTime != null && dueTime.isNotEmpty) {
      try {
        formattedDue = DateFormat('dd MMM yyyy').format(DateTime.parse(dueTime));
      } catch (_) {}
    }

    return Card(
      child: InkWell(
        onTap: () => _openTaskDetail(task),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                    color: pr.bg,
                    borderRadius: BorderRadius.circular(8)),
                child: Text(pr.label,
                    style: TextStyle(
                        color: pr.fg,
                        fontSize: 11,
                        fontWeight: FontWeight.w700)),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: const TextStyle(
                            fontWeight: FontWeight.w600,
                            fontSize: 14,
                            color: AppColors.textPrimary)),
                    const SizedBox(height: 4),
                    Row(children: [
                      const Icon(Icons.person_outline,
                          size: 13, color: AppColors.textTertiary),
                      const SizedBox(width: 3),
                      Text(assignedTo,
                          style: const TextStyle(
                              fontSize: 12, color: AppColors.textSecondary)),
                    ]),
                    if (formattedDue.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Row(children: [
                        const Icon(Icons.schedule_outlined,
                            size: 13, color: AppColors.textTertiary),
                        const SizedBox(width: 3),
                        Text(formattedDue,
                            style: const TextStyle(
                                fontSize: 12, color: AppColors.textSecondary)),
                      ]),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                    color: st.bg,
                    borderRadius: BorderRadius.circular(10)),
                child: Text(st.label,
                    style: TextStyle(
                        color: st.fg,
                        fontSize: 11,
                        fontWeight: FontWeight.w600)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Task Detail Sheet ──────────────────────────────────────────────────────────

class _TaskDetailSheet extends StatelessWidget {
  final Map<String, dynamic> task;
  final void Function(String status) onStatusChange;
  const _TaskDetailSheet({required this.task, required this.onStatusChange});

  @override
  Widget build(BuildContext context) {
    final title       = (task['title'] as String?) ?? '—';
    final description = (task['description'] as String?) ?? '';
    final assignedTo  = (task['assigned_to'] as String?) ?? '—';
    final priority    = (task['priority'] as String?) ?? 'low';
    final status      = (task['status'] as String?) ?? 'pending';
    final dueTime     = task['due_time'] as String?;
    final industry    = (task['industry'] as String?) ?? '';

    String formattedDue = '';
    if (dueTime != null && dueTime.isNotEmpty) {
      try {
        formattedDue = DateFormat('dd MMM yyyy').format(DateTime.parse(dueTime));
      } catch (_) {}
    }

    final canMarkInProgress = status == 'pending';
    final canMarkComplete   = status == 'pending' || status == 'in_progress';

    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            const Text('Task Details',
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
          Text(title,
              style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary)),
          if (description.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(description,
                style: const TextStyle(
                    fontSize: 14, color: AppColors.textSecondary, height: 1.5)),
          ],
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _pill(label: 'Priority: $priority', fg: _priorityFg(priority), bg: _priorityBg(priority)),
              _pill(label: 'Status: ${status.replaceAll('_', ' ')}', fg: _statusFg(status), bg: _statusBg(status)),
              if (industry.isNotEmpty)
                _pill(label: industry, fg: AppColors.primaryNavy, bg: const Color(0xFFE0E7FF)),
            ],
          ),
          const SizedBox(height: 12),
          _detailRow(Icons.person_outline, 'Assigned to', assignedTo),
          if (formattedDue.isNotEmpty) ...[
            const SizedBox(height: 6),
            _detailRow(Icons.schedule_outlined, 'Due', formattedDue),
          ],
          const SizedBox(height: 20),
          Row(children: [
            if (canMarkInProgress)
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () {
                    Navigator.pop(context);
                    onStatusChange('in_progress');
                  },
                  icon: const Icon(Icons.play_arrow_rounded, size: 18),
                  label: const Text('Mark In Progress'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.info,
                    side: const BorderSide(color: AppColors.info),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
              ),
            if (canMarkInProgress && canMarkComplete)
              const SizedBox(width: 10),
            if (canMarkComplete)
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: () {
                    Navigator.pop(context);
                    onStatusChange('completed');
                  },
                  icon: const Icon(Icons.check_rounded, size: 18),
                  label: const Text('Mark Complete'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.success,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
              ),
          ]),
        ],
      ),
    );
  }

  Widget _pill({required String label, required Color fg, required Color bg}) =>
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration:
            BoxDecoration(color: bg, borderRadius: BorderRadius.circular(20)),
        child: Text(label,
            style: TextStyle(
                color: fg, fontSize: 12, fontWeight: FontWeight.w600)),
      );

  Widget _detailRow(IconData icon, String label, String value) => Row(
        children: [
          Icon(icon, size: 16, color: AppColors.textTertiary),
          const SizedBox(width: 6),
          Text('$label: ',
              style: const TextStyle(
                  fontSize: 13, color: AppColors.textSecondary)),
          Expanded(
            child: Text(value,
                style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                    color: AppColors.textPrimary)),
          ),
        ],
      );

  static Color _priorityFg(String? p) {
    switch (p?.toLowerCase()) {
      case 'high':   return AppColors.error;
      case 'medium': return AppColors.warning;
      case 'low':    return AppColors.success;
      default:       return AppColors.textSecondary;
    }
  }

  static Color _priorityBg(String? p) {
    switch (p?.toLowerCase()) {
      case 'high':   return const Color(0xFFFEE2E2);
      case 'medium': return const Color(0xFFFEF3C7);
      case 'low':    return const Color(0xFFDCFCE7);
      default:       return const Color(0xFFF3F4F6);
    }
  }

  static Color _statusFg(String? s) {
    switch (s?.toLowerCase()) {
      case 'pending':     return const Color(0xFF92400E);
      case 'in_progress': return AppColors.info;
      case 'completed':   return AppColors.success;
      default:            return AppColors.textSecondary;
    }
  }

  static Color _statusBg(String? s) {
    switch (s?.toLowerCase()) {
      case 'pending':     return const Color(0xFFFEF3C7);
      case 'in_progress': return const Color(0xFFDBEAFE);
      case 'completed':   return const Color(0xFFDCFCE7);
      default:            return const Color(0xFFF3F4F6);
    }
  }
}

// ── Add Task Sheet ─────────────────────────────────────────────────────────────

class _AddTaskSheet extends StatefulWidget {
  final VoidCallback onSaved;
  const _AddTaskSheet({required this.onSaved});

  @override
  State<_AddTaskSheet> createState() => _AddTaskSheetState();
}

class _AddTaskSheetState extends State<_AddTaskSheet> {
  final _formKey     = GlobalKey<FormState>();
  final _titleCtrl   = TextEditingController();
  final _descCtrl    = TextEditingController();
  final _assignedCtrl = TextEditingController();
  DateTime? _dueDate;
  String _priority = 'medium';
  String _industry = 'dairy';
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _assignedCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() { _saving = true; _err = null; });
    try {
      await hrGroupsApi.post('/api/v1/tasks', {
        'title': _titleCtrl.text.trim(),
        if (_descCtrl.text.trim().isNotEmpty) 'description': _descCtrl.text.trim(),
        if (_assignedCtrl.text.trim().isNotEmpty)
          'assigned_to': _assignedCtrl.text.trim(),
        'priority': _priority,
        'industry': _industry,
        if (_dueDate != null) 'due_time': _dueDate!.toIso8601String(),
        'status': 'pending',
      });
      if (mounted) Navigator.pop(context);
      widget.onSaved();
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } catch (_) {
      if (mounted) setState(() => _err = 'Failed to create task.');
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
                const Text('New Task',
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
                controller: _titleCtrl,
                decoration: const InputDecoration(
                    labelText: 'Title *', hintText: 'Task title'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Title is required' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _descCtrl,
                decoration: const InputDecoration(labelText: 'Description'),
                maxLines: 2,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _assignedCtrl,
                decoration: const InputDecoration(labelText: 'Assigned To'),
              ),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _priority,
                    decoration: const InputDecoration(labelText: 'Priority'),
                    items: const [
                      DropdownMenuItem(value: 'high',   child: Text('High')),
                      DropdownMenuItem(value: 'medium', child: Text('Medium')),
                      DropdownMenuItem(value: 'low',    child: Text('Low')),
                    ],
                    onChanged: (v) => setState(() => _priority = v!),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _industry,
                    decoration: const InputDecoration(labelText: 'Industry'),
                    items: const [
                      DropdownMenuItem(value: 'dairy',   child: Text('Dairy')),
                      DropdownMenuItem(value: 'poultry', child: Text('Poultry')),
                      DropdownMenuItem(value: 'paper',   child: Text('Paper')),
                    ],
                    onChanged: (v) => setState(() => _industry = v!),
                  ),
                ),
              ]),
              const SizedBox(height: 12),
              GestureDetector(
                onTap: () async {
                  final d = await showDatePicker(
                    context: context,
                    initialDate: DateTime.now(),
                    firstDate: DateTime.now(),
                    lastDate: DateTime(2030),
                  );
                  if (d != null) setState(() => _dueDate = d);
                },
                child: InputDecorator(
                  decoration: const InputDecoration(labelText: 'Due Date'),
                  child: Text(
                    _dueDate != null
                        ? DateFormat('dd MMM yyyy').format(_dueDate!)
                        : 'Select due date',
                    style: TextStyle(
                        color: _dueDate != null
                            ? AppColors.textPrimary
                            : AppColors.textTertiary,
                        fontSize: 14),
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
                              strokeWidth: 2, color: Colors.white))
                      : const Text('Create Task'),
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
