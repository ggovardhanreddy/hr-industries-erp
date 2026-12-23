import 'package:hive_flutter/hive_flutter.dart';
import 'package:uuid/uuid.dart';

import '../supabase_client/supabase_client.dart';

/// Offline-first sync manager for operational drafts
/// Financial postings ALWAYS require online validation
class OfflineSyncManager {
  static const String _draftsBoxName = 'drafts';
  static const String _syncQueueBoxName = 'sync_queue';

  static late Box<Map> _draftsBox;
  static late Box<Map> _syncQueueBox;

  static const _uuid = Uuid();

  static Future<void> initialize() async {
    _draftsBox = await Hive.openBox<Map>(_draftsBoxName);
    _syncQueueBox = await Hive.openBox<Map>(_syncQueueBoxName);
  }

  // ============================================================
  // DRAFT OPERATIONS (offline-safe)
  // These can be saved locally and synced when online
  // ============================================================

  /// Save a milk record draft (can be done offline)
  static Future<String> saveMilkDraft({
    required String companyId,
    required String cowId,
    required String collectionDate,
    required double morningQty,
    required double eveningQty,
    double rejectedQty = 0,
    String? notes,
  }) async {
    final id = _uuid.v4();
    final draft = {
      'id': id,
      'type': 'milk_record',
      'company_id': companyId,
      'cow_id': cowId,
      'collection_date': collectionDate,
      'morning_qty': morningQty,
      'evening_qty': eveningQty,
      'rejected_qty': rejectedQty,
      'notes': notes,
      'created_at': DateTime.now().toIso8601String(),
      'synced': false,
    };
    await _draftsBox.put(id, draft);
    await _addToSyncQueue(id, 'milk_record', draft);
    return id;
  }

  /// Save a task completion draft (offline-safe)
  static Future<String> saveTaskCompletionDraft({
    required String taskId,
    required String companyId,
    String? notes,
    String? photoUrl,
  }) async {
    final id = _uuid.v4();
    final draft = {
      'id': id,
      'type': 'task_completion',
      'task_id': taskId,
      'company_id': companyId,
      'notes': notes,
      'photo_url': photoUrl,
      'completed_at': DateTime.now().toIso8601String(),
      'synced': false,
    };
    await _draftsBox.put(id, draft);
    await _addToSyncQueue(id, 'task_completion', draft);
    return id;
  }

  /// Save an egg collection draft (offline-safe)
  static Future<String> saveEggCollectionDraft({
    required String companyId,
    required String batchId,
    required String collectionDate,
    required int morningCount,
    required int eveningCount,
    int damagedEggs = 0,
    int rejectedEggs = 0,
    String? notes,
  }) async {
    final id = _uuid.v4();
    final draft = {
      'id': id,
      'type': 'egg_collection',
      'company_id': companyId,
      'batch_id': batchId,
      'collection_date': collectionDate,
      'morning_count': morningCount,
      'evening_count': eveningCount,
      'damaged_eggs': damagedEggs,
      'rejected_eggs': rejectedEggs,
      'notes': notes,
      'created_at': DateTime.now().toIso8601String(),
      'synced': false,
    };
    await _draftsBox.put(id, draft);
    await _addToSyncQueue(id, 'egg_collection', draft);
    return id;
  }

  // ============================================================
  // SYNC QUEUE MANAGEMENT
  // ============================================================

  static Future<void> _addToSyncQueue(
    String draftId,
    String type,
    Map<dynamic, dynamic> data,
  ) async {
    await _syncQueueBox.put(draftId, {
      'draft_id': draftId,
      'type': type,
      'data': Map<String, dynamic>.from(data),
      'attempts': 0,
      'last_attempt': null,
      'error': null,
      'queued_at': DateTime.now().toIso8601String(),
    });
  }

  /// Get all pending sync items
  static List<Map<String, dynamic>> getPendingSyncItems() {
    return _syncQueueBox.values
      .map((v) => Map<String, dynamic>.from(v))
      .where((item) => item['attempts'] as int < 5)
      .toList();
  }

  /// Sync all pending items to Supabase
  static Future<SyncResult> syncAll() async {
    final pending = getPendingSyncItems();
    int synced = 0, failed = 0;

    for (final item in pending) {
      final draftId = item['draft_id'] as String;
      try {
        await _syncItem(item);
        // Mark as synced
        await _syncQueueBox.delete(draftId);
        final draft = _draftsBox.get(draftId);
        if (draft != null) {
          await _draftsBox.put(draftId, {...Map<String, dynamic>.from(draft), 'synced': true});
        }
        synced++;
      } catch (e) {
        final attempts = (item['attempts'] as int) + 1;
        await _syncQueueBox.put(draftId, {
          ...item,
          'attempts': attempts,
          'last_attempt': DateTime.now().toIso8601String(),
          'error': e.toString(),
        });
        failed++;
      }
    }

    return SyncResult(synced: synced, failed: failed);
  }

  static Future<void> _syncItem(Map<String, dynamic> item) async {
    final type = item['type'] as String;
    final data = item['data'] as Map<String, dynamic>;

    switch (type) {
      case 'milk_record':
        await supabase.from('milk_records').upsert({
          'company_id': data['company_id'],
          'cow_id': data['cow_id'],
          'collection_date': data['collection_date'],
          'morning_qty': data['morning_qty'],
          'evening_qty': data['evening_qty'],
          'rejected_qty': data['rejected_qty'],
          'notes': data['notes'],
          'recorded_by': currentUserId,
        });
        break;

      case 'egg_collection':
        await supabase.from('egg_collections').upsert({
          'company_id': data['company_id'],
          'batch_id': data['batch_id'],
          'collection_date': data['collection_date'],
          'morning_count': data['morning_count'],
          'evening_count': data['evening_count'],
          'damaged_eggs': data['damaged_eggs'],
          'rejected_eggs': data['rejected_eggs'],
          'recorded_by': currentUserId,
        });
        break;

      case 'task_completion':
        await supabase.from('tasks').update({
          'status': 'completed',
          'completed_at': data['completed_at'],
          'notes': data['notes'],
        }).eq('id', data['task_id']);
        break;
    }
  }

  static int get pendingCount => getPendingSyncItems().length;
}

class SyncResult {
  final int synced;
  final int failed;
  const SyncResult({required this.synced, required this.failed});

  bool get hasErrors => failed > 0;

  @override
  String toString() => 'SyncResult(synced: $synced, failed: $failed)';
}
