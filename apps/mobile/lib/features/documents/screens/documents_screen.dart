import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../data/supabase_client/supabase_client.dart';
import '../../../shared/theme/app_theme.dart';

class DocumentsScreen extends ConsumerStatefulWidget {
  const DocumentsScreen({super.key});

  @override
  ConsumerState<DocumentsScreen> createState() => _DocumentsScreenState();
}

class _DocumentsScreenState extends ConsumerState<DocumentsScreen> {
  List<Map<String, dynamic>> _documents = [];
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
      final raw = await hrGroupsApi.getList('/api/v1/documents');
      if (mounted) setState(() => _documents = raw.cast<Map<String, dynamic>>());
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      // Documents endpoint may not be implemented yet — treat as empty
      if (mounted) setState(() => _documents = []);
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  String _formatFileSize(dynamic bytes) {
    final b = int.tryParse(bytes?.toString() ?? '0') ?? 0;
    if (b <= 0) return '—';
    if (b >= 1024 * 1024) return '${(b / (1024 * 1024)).toStringAsFixed(1)} MB';
    if (b >= 1024)        return '${(b / 1024).toStringAsFixed(1)} KB';
    return '$b B';
  }

  IconData _fileIcon(String? fileType) {
    switch (fileType?.toLowerCase()) {
      case 'pdf':              return Icons.picture_as_pdf_rounded;
      case 'doc':
      case 'docx':             return Icons.description_rounded;
      case 'xls':
      case 'xlsx':             return Icons.table_chart_rounded;
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
      case 'webp':             return Icons.image_rounded;
      case 'zip':
      case 'rar':              return Icons.folder_zip_rounded;
      case 'txt':              return Icons.text_snippet_rounded;
      default:                 return Icons.insert_drive_file_rounded;
    }
  }

  Color _fileColor(String? fileType) {
    switch (fileType?.toLowerCase()) {
      case 'pdf':              return AppColors.error;
      case 'doc':
      case 'docx':             return AppColors.info;
      case 'xls':
      case 'xlsx':             return AppColors.success;
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
      case 'webp':             return AppColors.poultryPurple;
      case 'zip':
      case 'rar':              return AppColors.warning;
      default:                 return AppColors.textSecondary;
    }
  }

  Color _fileBg(String? fileType) {
    switch (fileType?.toLowerCase()) {
      case 'pdf':              return const Color(0xFFFEE2E2);
      case 'doc':
      case 'docx':             return const Color(0xFFDBEAFE);
      case 'xls':
      case 'xlsx':             return const Color(0xFFDCFCE7);
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
      case 'webp':             return const Color(0xFFEDE9FE);
      default:                 return const Color(0xFFF3F4F6);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Documents'),
        actions: [
          if (!_isLoading)
            IconButton(
              icon: const Icon(Icons.refresh_rounded),
              onPressed: _load,
            ),
        ],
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

    if (_documents.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                color: const Color(0xFFF3F4F6),
                borderRadius: BorderRadius.circular(40),
              ),
              child: const Icon(Icons.folder_open_rounded,
                  size: 40, color: AppColors.textTertiary),
            ),
            const SizedBox(height: 16),
            const Text('No Documents',
                style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary)),
            const SizedBox(height: 8),
            const Text(
              'Uploaded documents and files\nwill appear here.',
              textAlign: TextAlign.center,
              style: TextStyle(
                  fontSize: 14,
                  color: AppColors.textSecondary,
                  height: 1.5),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        itemCount: _documents.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => _documentCard(_documents[i]),
      ),
    );
  }

  Widget _documentCard(Map<String, dynamic> doc) {
    final fileName   = (doc['file_name'] as String?) ?? 'Unknown File';
    final fileType   = (doc['file_type'] as String?) ?? '';
    final fileSize   = doc['file_size'];
    final createdAt  = doc['created_at'] as String?;
    final description = (doc['description'] as String?) ?? '';

    String formattedDate = '—';
    if (createdAt != null && createdAt.isNotEmpty) {
      try {
        formattedDate = DateFormat('dd MMM yyyy').format(DateTime.parse(createdAt));
      } catch (_) {}
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: _fileBg(fileType),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(_fileIcon(fileType),
                color: _fileColor(fileType), size: 24),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(fileName,
                    style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: AppColors.textPrimary),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis),
                if (description.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(description,
                      style: const TextStyle(
                          fontSize: 12, color: AppColors.textSecondary),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis),
                ],
                const SizedBox(height: 4),
                Row(children: [
                  if (fileType.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: _fileBg(fileType),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(fileType.toUpperCase(),
                          style: TextStyle(
                              color: _fileColor(fileType),
                              fontSize: 10,
                              fontWeight: FontWeight.w700)),
                    ),
                  if (fileType.isNotEmpty) const SizedBox(width: 6),
                  Text(_formatFileSize(fileSize),
                      style: const TextStyle(
                          fontSize: 11, color: AppColors.textSecondary)),
                  const SizedBox(width: 6),
                  const Text('·',
                      style: TextStyle(color: AppColors.textTertiary)),
                  const SizedBox(width: 6),
                  Text(formattedDate,
                      style: const TextStyle(
                          fontSize: 11, color: AppColors.textSecondary)),
                ]),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(Icons.more_vert_rounded,
                color: AppColors.textTertiary, size: 20),
            onPressed: () {},
          ),
        ]),
      ),
    );
  }
}
