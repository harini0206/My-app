import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class SyncQueueItem {
  final String id;
  final String operationType; // create_visitor, update_visitor_status, submit_complaint, create_help_request, create_incident
  final Map<String, dynamic> payload;
  final String idempotencyKey;
  final int attempts;
  final String status; // pending, failed, conflict
  final String lastError;
  final String createdAt;

  const SyncQueueItem({
    required this.id,
    required this.operationType,
    required this.payload,
    required this.idempotencyKey,
    this.attempts = 0,
    this.status = 'pending',
    this.lastError = '',
    required this.createdAt,
  });

  SyncQueueItem copyWith({
    int? attempts,
    String? status,
    String? lastError,
  }) {
    return SyncQueueItem(
      id: id,
      operationType: operationType,
      payload: payload,
      idempotencyKey: idempotencyKey,
      attempts: attempts ?? this.attempts,
      status: status ?? this.status,
      lastError: lastError ?? this.lastError,
      createdAt: createdAt,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'operationType': operationType,
        'payload': payload,
        'idempotencyKey': idempotencyKey,
        'attempts': attempts,
        'status': status,
        'lastError': lastError,
        'createdAt': createdAt,
      };

  factory SyncQueueItem.fromJson(Map<String, dynamic> json) {
    return SyncQueueItem(
      id: (json['id'] ?? '').toString(),
      operationType: (json['operationType'] ?? '').toString(),
      payload: Map<String, dynamic>.from((json['payload'] as Map?) ?? const {}),
      idempotencyKey: (json['idempotencyKey'] ?? '').toString(),
      attempts: (json['attempts'] as num?)?.toInt() ?? 0,
      status: (json['status'] ?? 'pending').toString(),
      lastError: (json['lastError'] ?? '').toString(),
      createdAt: (json['createdAt'] ?? '').toString(),
    );
  }
}

class SyncRunSummary {
  final int syncedCount;
  final int conflictCount;
  final int failedCount;

  const SyncRunSummary({
    this.syncedCount = 0,
    this.conflictCount = 0,
    this.failedCount = 0,
  });
}

class OfflineStorageService {
  static const _queueKey = 'visora_sync_queue_v1';
  static const _dashboardCacheKey = 'visora_dashboard_cache_v1';

  Future<void> cacheDashboardJson(Map<String, dynamic> json) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_dashboardCacheKey, jsonEncode(json));
  }

  Future<Map<String, dynamic>?> getCachedDashboardJson() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_dashboardCacheKey);
    if (raw == null || raw.isEmpty) return null;
    try {
      return jsonDecode(raw) as Map<String, dynamic>;
    } catch (_) {
      return null;
    }
  }

  Future<List<SyncQueueItem>> getQueue() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_queueKey);
    if (raw == null || raw.isEmpty) return [];
    try {
      final list = jsonDecode(raw) as List<dynamic>;
      return list
          .map((e) => SyncQueueItem.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
    } catch (_) {
      return [];
    }
  }

  Future<void> saveQueue(List<SyncQueueItem> items) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _queueKey,
      jsonEncode(items.map((e) => e.toJson()).toList()),
    );
  }

  Future<SyncQueueItem> enqueue({
    required String operationType,
    required Map<String, dynamic> payload,
    String? customKey,
  }) async {
    final queue = await getQueue();
    final key = customKey ??
        '${operationType}_${DateTime.now().microsecondsSinceEpoch}_${queue.length}';

    // Prevent duplicate queuing with the same idempotencyKey
    final existingIdx = queue.indexWhere((item) => item.idempotencyKey == key);
    if (existingIdx != -1) {
      return queue[existingIdx];
    }

    final item = SyncQueueItem(
      id: key,
      operationType: operationType,
      payload: payload,
      idempotencyKey: key,
      createdAt: DateTime.now().toUtc().toIso8601String(),
    );
    queue.add(item);
    await saveQueue(queue);
    return item;
  }

  Future<void> removeItem(String id) async {
    final queue = await getQueue();
    queue.removeWhere((item) => item.id == id);
    await saveQueue(queue);
  }

  Future<void> updateItem(SyncQueueItem updated) async {
    final queue = await getQueue();
    final idx = queue.indexWhere((item) => item.id == updated.id);
    if (idx != -1) {
      queue[idx] = updated;
      await saveQueue(queue);
    }
  }
}
