import 'package:material_ui/material_ui.dart';
import '../services/api_service.dart';
import '../services/offline_sync_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class SyncQueueDialog extends StatefulWidget {
  final ApiService apiService;

  const SyncQueueDialog({super.key, required this.apiService});

  @override
  State<SyncQueueDialog> createState() => _SyncQueueDialogState();
}

class _SyncQueueDialogState extends State<SyncQueueDialog> {
  List<SyncQueueItem> _items = [];
  bool _loading = true;
  bool _syncing = false;
  String? _statusMessage;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final list = await widget.apiService.getSyncQueue();
    if (mounted) {
      setState(() {
        _items = list;
        _loading = false;
      });
    }
  }

  Future<void> _syncNow() async {
    setState(() {
      _syncing = true;
      _statusMessage = null;
    });
    final summary = await widget.apiService.syncPendingQueue();
    await _load();
    if (mounted) {
      setState(() {
        _syncing = false;
        _statusMessage =
            'Synced: ${summary.syncedCount} • Conflicts: ${summary.conflictCount} • Failed: ${summary.failedCount}';
      });
    }
  }

  Future<void> _dismiss(String id) async {
    await widget.apiService.dismissSyncItem(id);
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text('Offline Sync Queue (${_items.length})'),
      content: SizedBox(
        width: 440,
        height: 360,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (_statusMessage != null) ...[
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: VisoraColors.royalBlue.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  _statusMessage!,
                  style: const TextStyle(
                    color: VisoraColors.royalBlue,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const SizedBox(height: 10),
            ],
            Expanded(
              child: _loading
                  ? const AppLoadingState(message: 'Loading sync queue...')
                  : _items.isEmpty
                      ? const AppEmptyState(
                          icon: Icons.cloud_done_outlined,
                          title: 'All data synchronized',
                          subtitle: 'No pending offline operations in queue.',
                        )
                      : ListView.separated(
                          itemCount: _items.length,
                          separatorBuilder: (_, _) => const Divider(height: 1),
                          itemBuilder: (context, index) {
                            final item = _items[index];
                            final isConflict = item.status == 'conflict';
                            final isFailed = item.status == 'failed';
                            return ListTile(
                              leading: Icon(
                                isConflict
                                    ? Icons.warning_amber_rounded
                                    : isFailed
                                        ? Icons.sync_problem_rounded
                                        : Icons.cloud_upload_outlined,
                                color: isConflict
                                    ? VisoraColors.warning
                                    : isFailed
                                        ? VisoraColors.danger
                                        : VisoraColors.royalBlue,
                              ),
                              title: Text(
                                '${item.operationType} (${item.status.toUpperCase()})',
                                style: const TextStyle(fontWeight: FontWeight.w600),
                              ),
                              subtitle: Text(
                                item.lastError.isNotEmpty
                                    ? '${item.lastError} • Attempts: ${item.attempts}'
                                    : 'Pending sync • Attempts: ${item.attempts}',
                              ),
                              trailing: IconButton(
                                tooltip: 'Dismiss',
                                icon: const Icon(Icons.delete_outline_rounded),
                                onPressed: () => _dismiss(item.id),
                              ),
                            );
                          },
                        ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _syncing ? null : () => Navigator.of(context).pop(),
          child: const Text('Close'),
        ),
        FilledButton.icon(
          onPressed: _syncing || _items.isEmpty ? null : _syncNow,
          icon: _syncing
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : const Icon(Icons.sync_rounded, size: 18),
          label: const Text('Sync Now'),
        ),
      ],
    );
  }
}
