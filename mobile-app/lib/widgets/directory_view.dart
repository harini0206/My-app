import 'package:material_ui/material_ui.dart';
import '../models/directory_model.dart';
import '../models/user_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class ResidentDirectoryView extends StatefulWidget {
  final ApiService apiService;
  final VisoraUser user;
  final ValueChanged<VisoraUser>? onUserUpdated;

  const ResidentDirectoryView({
    super.key,
    required this.apiService,
    required this.user,
    this.onUserUpdated,
  });

  @override
  State<ResidentDirectoryView> createState() => _ResidentDirectoryViewState();
}

class _ResidentDirectoryViewState extends State<ResidentDirectoryView> {
  final _searchCtrl = TextEditingController();
  int _page = 1;
  bool _loading = true;
  String? _error;
  DirectoryPage _directory = const DirectoryPage();

  @override
  void initState() {
    super.initState();
    _loadDirectory();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadDirectory({int? targetPage}) async {
    final pageToLoad = targetPage ?? _page;
    setState(() {
      _loading = true;
      _error = null;
      _page = pageToLoad;
    });
    try {
      final result = await widget.apiService.getResidentDirectory(
        search: _searchCtrl.text,
        page: pageToLoad,
        limit: 10,
      );
      if (mounted) {
        setState(() => _directory = result);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openPrivacySettings() async {
    DirectoryPrivacy prefs = widget.user.directoryPrivacy;
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Directory Privacy Settings'),
          content: SizedBox(
            width: 380,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                SwitchListTile(
                  title: const Text('List me in Neighbourhood Directory'),
                  value: prefs.listed,
                  onChanged: (v) => setDialogState(() => prefs = prefs.copyWith(listed: v)),
                ),
                SwitchListTile(
                  title: const Text('Show Block / Tower'),
                  value: prefs.showBlock,
                  onChanged: (v) => setDialogState(() => prefs = prefs.copyWith(showBlock: v)),
                ),
                SwitchListTile(
                  title: const Text('Share Phone Number'),
                  value: prefs.showPhone,
                  onChanged: (v) => setDialogState(() => prefs = prefs.copyWith(showPhone: v)),
                ),
                SwitchListTile(
                  title: const Text('Share Email Address'),
                  value: prefs.showEmail,
                  onChanged: (v) => setDialogState(() => prefs = prefs.copyWith(showEmail: v)),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              onPressed: () async {
                final updatedUser = await widget.apiService.updateDirectoryPrivacy(prefs);
                widget.onUserUpdated?.call(updatedUser);
                if (ctx.mounted) Navigator.pop(ctx);
                await _loadDirectory(targetPage: 1);
              },
              child: const Text('Save Privacy'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final pagination = _directory.pagination;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        'Neighbourhood Directory',
                        style: Theme.of(context).textTheme.titleLarge,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    OutlinedButton.icon(
                      onPressed: _openPrivacySettings,
                      icon: const Icon(Icons.lock_person_outlined, size: 18),
                      label: const Text('Privacy'),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _searchCtrl,
                        onSubmitted: (_) => _loadDirectory(targetPage: 1),
                        decoration: const InputDecoration(
                          hintText: 'Search resident name, apartment, or block...',
                          prefixIcon: Icon(Icons.search_rounded),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    FilledButton(
                      onPressed: () => _loadDirectory(targetPage: 1),
                      child: const Text('Search'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        if (_loading)
          const AppLoadingState(message: 'Loading resident directory...')
        else if (_error != null)
          AppErrorBanner(message: _error!, onRetry: () => _loadDirectory())
        else if (_directory.items.isEmpty)
          const AppEmptyState(
            icon: Icons.contacts_outlined,
            title: 'No residents found',
            subtitle: 'Try a different name, apartment number, or block search.',
          )
        else ...[
          for (final entry in _directory.items)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: VisoraColors.royalBlue.withValues(alpha: 0.14),
                    foregroundColor: VisoraColors.royalBlue,
                    child: Text(
                      entry.name.isNotEmpty ? entry.name[0].toUpperCase() : 'R',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                  title: Text(entry.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        entry.block.isNotEmpty
                            ? 'Unit ${entry.unitNumber} • ${entry.block}'
                            : 'Unit ${entry.unitNumber}',
                      ),
                      if (entry.phone != null && entry.phone!.isNotEmpty)
                        Text('Phone: ${entry.phone}'),
                      if (entry.email != null && entry.email!.isNotEmpty)
                        Text('Email: ${entry.email}'),
                      if (entry.phone == null && entry.email == null)
                        const Text('Contact details private'),
                    ],
                  ),
                ),
              ),
            ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Page ${pagination.page} of ${pagination.totalPages} (${pagination.total} residents)',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              Row(
                children: [
                  OutlinedButton(
                    onPressed: pagination.hasPrevPage
                        ? () => _loadDirectory(targetPage: pagination.page - 1)
                        : null,
                    child: const Text('Previous'),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: pagination.hasNextPage
                        ? () => _loadDirectory(targetPage: pagination.page + 1)
                        : null,
                    child: const Text('Next'),
                  ),
                ],
              ),
            ],
          ),
        ],
      ],
    );
  }
}
