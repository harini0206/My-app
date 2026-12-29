import 'package:material_ui/material_ui.dart';
import '../models/search_model.dart';
import '../models/user_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class GlobalSearchDialog extends StatefulWidget {
  final ApiService apiService;
  final VisoraUser user;

  const GlobalSearchDialog({
    super.key,
    required this.apiService,
    required this.user,
  });

  @override
  State<GlobalSearchDialog> createState() => _GlobalSearchDialogState();
}

class _GlobalSearchDialogState extends State<GlobalSearchDialog> {
  final _queryCtrl = TextEditingController();
  String _module = 'all';
  String _sortBy = 'relevance';
  int _page = 1;
  bool _loading = false;
  String? _error;
  GlobalSearchPage _result = const GlobalSearchPage(
    suggestions: ['guest', 'A-402', 'maintenance'],
  );

  @override
  void initState() {
    super.initState();
    _runSearch(targetPage: 1);
  }

  @override
  void dispose() {
    _queryCtrl.dispose();
    super.dispose();
  }

  Future<void> _runSearch({int? targetPage}) async {
    final pageToLoad = targetPage ?? _page;
    setState(() {
      _loading = true;
      _error = null;
      _page = pageToLoad;
    });
    try {
      final page = await widget.apiService.globalSearch(
        query: _queryCtrl.text,
        module: _module,
        sortBy: _sortBy,
        page: pageToLoad,
        limit: 10,
      );
      if (mounted) {
        setState(() => _result = page);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Map<String, String> get _allowedModules {
    final role = widget.user.role;
    return {
      'all': 'All Authorized',
      'visitors': 'Visitors',
      if (role == 'resident' || role == 'admin') 'residents': 'Residents',
      'announcements': 'Announcements',
      if (role == 'resident' || role == 'admin') 'complaints': 'Complaints',
      if (role == 'guard' || role == 'admin') 'incidents': 'Incidents',
    };
  }

  @override
  Widget build(BuildContext context) {
    final pagination = _result.pagination;

    return AlertDialog(
      title: const Text('Global Search'),
      content: SizedBox(
        width: 480,
        height: 430,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _queryCtrl,
                    onSubmitted: (_) => _runSearch(targetPage: 1),
                    decoration: const InputDecoration(
                      hintText: 'Search visitors, notices, complaints...',
                      prefixIcon: Icon(Icons.search_rounded),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                FilledButton(
                  onPressed: () => _runSearch(targetPage: 1),
                  child: const Text('Go'),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _module,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Module'),
                    items: [
                      for (final e in _allowedModules.entries)
                        DropdownMenuItem(value: e.key, child: Text(e.value)),
                    ],
                    onChanged: (v) {
                      setState(() => _module = v ?? 'all');
                      _runSearch(targetPage: 1);
                    },
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _sortBy,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Sort'),
                    items: const [
                      DropdownMenuItem(value: 'relevance', child: Text('Relevance')),
                      DropdownMenuItem(value: 'newest', child: Text('Newest')),
                      DropdownMenuItem(value: 'oldest', child: Text('Oldest')),
                      DropdownMenuItem(value: 'title', child: Text('Title (A-Z)')),
                    ],
                    onChanged: (v) {
                      setState(() => _sortBy = v ?? 'relevance');
                      _runSearch(targetPage: 1);
                    },
                  ),
                ),
              ],
            ),
            if (_result.suggestions.isNotEmpty && _queryCtrl.text.trim().isEmpty) ...[
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final s in _result.suggestions)
                    ActionChip(
                      label: Text(s),
                      onPressed: () {
                        _queryCtrl.text = s;
                        _runSearch(targetPage: 1);
                      },
                    ),
                ],
              ),
            ],
            const SizedBox(height: 10),
            Expanded(
              child: _loading
                  ? const AppLoadingState(message: 'Searching...')
                  : _error != null
                      ? AppErrorBanner(message: _error!, onRetry: () => _runSearch())
                      : _result.items.isEmpty
                          ? const AppEmptyState(
                              icon: Icons.search_off_rounded,
                              title: 'No matching records',
                              subtitle: 'Try a different keyword or select a search suggestion.',
                            )
                          : ListView.separated(
                              itemCount: _result.items.length,
                              separatorBuilder: (_, _) => const Divider(height: 1),
                              itemBuilder: (context, index) {
                                final item = _result.items[index];
                                return ListTile(
                                  title: Text(
                                    item.title,
                                    style: const TextStyle(fontWeight: FontWeight.w600),
                                  ),
                                  subtitle: Text(item.subtitle),
                                  trailing: Chip(
                                    label: Text(
                                      item.module.toUpperCase(),
                                      style: const TextStyle(fontSize: 10),
                                    ),
                                    backgroundColor:
                                        VisoraColors.royalBlue.withValues(alpha: 0.12),
                                  ),
                                );
                              },
                            ),
            ),
            if (pagination.total > 0) ...[
              const SizedBox(height: 6),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Page ${pagination.page} of ${pagination.totalPages} (${pagination.total})'),
                  Row(
                    children: [
                      TextButton(
                        onPressed: pagination.hasPrevPage
                            ? () => _runSearch(targetPage: pagination.page - 1)
                            : null,
                        child: const Text('Prev'),
                      ),
                      TextButton(
                        onPressed: pagination.hasNextPage
                            ? () => _runSearch(targetPage: pagination.page + 1)
                            : null,
                        child: const Text('Next'),
                      ),
                    ],
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
      actions: [
        FilledButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Close'),
        ),
      ],
    );
  }
}
