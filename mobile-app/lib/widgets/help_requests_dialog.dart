import 'package:material_ui/material_ui.dart';
import '../models/help_request_model.dart';
import '../models/user_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class HelpRequestsDialog extends StatefulWidget {
  final ApiService apiService;
  final VisoraUser user;

  const HelpRequestsDialog({
    super.key,
    required this.apiService,
    required this.user,
  });

  @override
  State<HelpRequestsDialog> createState() => _HelpRequestsDialogState();
}

class _HelpRequestsDialogState extends State<HelpRequestsDialog> {
  final _formKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _availCtrl = TextEditingController(text: 'Weekdays after 6 PM');

  String _kind = 'request';
  String _category = 'errands';
  bool _showForm = false;
  bool _loading = true;
  bool _submitting = false;
  String? _error;
  List<HelpRequestItem> _items = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _availCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await widget.apiService.getHelpRequests();
      if (mounted) setState(() => _items = list);
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final created = await widget.apiService.createHelpRequest(
        kind: _kind,
        title: _titleCtrl.text.trim(),
        description: _descCtrl.text.trim(),
        category: _category,
        availability: _availCtrl.text.trim(),
      );
      if (mounted) {
        _titleCtrl.clear();
        _descCtrl.clear();
        setState(() {
          _showForm = false;
          _submitting = false;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Posted ${created.referenceNumber}')),
        );
      }
      await _load();
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString().replaceFirst('Exception: ', '');
          _submitting = false;
        });
      }
    }
  }

  Future<void> _respond(HelpRequestItem item) async {
    final msgCtrl = TextEditingController();
    final sent = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Respond to ${item.title}'),
        content: TextField(
          controller: msgCtrl,
          maxLines: 2,
          decoration: const InputDecoration(labelText: 'Your message'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              if (msgCtrl.text.trim().length < 2) return;
              await widget.apiService.respondToHelpRequest(item.id, msgCtrl.text.trim());
              if (ctx.mounted) Navigator.pop(ctx, true);
            },
            child: const Text('Send'),
          ),
        ],
      ),
    );
    if (sent == true) {
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(_showForm ? 'Post Help Request / Offer' : 'Community Help Board'),
          TextButton.icon(
            onPressed: () => setState(() {
              _showForm = !_showForm;
              _error = null;
            }),
            icon: Icon(_showForm ? Icons.list_alt_rounded : Icons.add_rounded, size: 18),
            label: Text(_showForm ? 'View Board' : 'New Post'),
          ),
        ],
      ),
      content: SizedBox(
        width: 480,
        height: 410,
        child: _showForm
            ? SingleChildScrollView(
                child: Form(
                  key: _formKey,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (_error != null) ...[
                        AppErrorBanner(message: _error!),
                        const SizedBox(height: 12),
                      ],
                      Row(
                        children: [
                          Expanded(
                            child: DropdownButtonFormField<String>(
                              initialValue: _kind,
                              isExpanded: true,
                              decoration: const InputDecoration(labelText: 'Type'),
                              items: const [
                                DropdownMenuItem(value: 'request', child: Text('Request Help')),
                                DropdownMenuItem(value: 'offer', child: Text('Offer Help')),
                              ],
                              onChanged: (v) => setState(() => _kind = v ?? 'request'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: DropdownButtonFormField<String>(
                              initialValue: _category,
                              isExpanded: true,
                              decoration: const InputDecoration(labelText: 'Category'),
                              items: const [
                                DropdownMenuItem(value: 'errands', child: Text('Errands')),
                                DropdownMenuItem(value: 'elderly_care', child: Text('Elderly Care')),
                                DropdownMenuItem(value: 'pet_care', child: Text('Pet Care')),
                                DropdownMenuItem(value: 'tutoring', child: Text('Tutoring')),
                                DropdownMenuItem(value: 'tools_lending', child: Text('Tools Lending')),
                                DropdownMenuItem(value: 'medical_aid', child: Text('Medical Aid')),
                                DropdownMenuItem(value: 'transport', child: Text('Transport')),
                              ],
                              onChanged: (v) => setState(() => _category = v ?? 'errands'),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _titleCtrl,
                        decoration: const InputDecoration(labelText: 'Title'),
                        validator: (v) {
                          if (v == null || v.trim().length < 3) {
                            return 'Title must be at least 3 characters';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _descCtrl,
                        maxLines: 3,
                        decoration: const InputDecoration(labelText: 'Description'),
                        validator: (v) {
                          if (v == null || v.trim().length < 5) {
                            return 'Description must be at least 5 characters';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _availCtrl,
                        decoration: const InputDecoration(labelText: 'Availability'),
                      ),
                    ],
                  ),
                ),
              )
            : _loading
                ? const AppLoadingState(message: 'Loading community help board...')
                : _error != null
                    ? AppErrorBanner(message: _error!, onRetry: _load)
                    : _items.isEmpty
                        ? AppEmptyState(
                            icon: Icons.volunteer_activism_outlined,
                            title: 'No help requests yet',
                            subtitle: 'Request assistance or offer help to your neighbours.',
                            action: FilledButton.icon(
                              onPressed: () => setState(() => _showForm = true),
                              icon: const Icon(Icons.add_rounded),
                              label: const Text('Post Now'),
                            ),
                          )
                        : ListView.separated(
                            itemCount: _items.length,
                            separatorBuilder: (_, _) => const Divider(height: 1),
                            itemBuilder: (context, index) {
                              final item = _items[index];
                              final isOwner = item.creatorId == widget.user.id ||
                                  widget.user.role == 'admin';
                              final isOpen = item.status == 'open' || item.status == 'in_progress';
                              return Padding(
                                padding: const EdgeInsets.symmetric(vertical: 8),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '${item.referenceNumber} • ${item.title}',
                                      style: const TextStyle(fontWeight: FontWeight.w600),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      '${item.kind.toUpperCase()} • Unit ${item.unitNumber} • ${item.availability} • ${item.status.toUpperCase()}',
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: VisoraColors.royalBlue,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(item.description),
                                    if (item.responses.isNotEmpty)
                                      Padding(
                                        padding: const EdgeInsets.only(top: 4),
                                        child: Text(
                                          'Latest response (${item.responses.last.responderName}): ${item.responses.last.message}',
                                          style: const TextStyle(
                                            fontSize: 12.5,
                                            color: VisoraColors.electricPurple,
                                          ),
                                        ),
                                      ),
                                    if (isOpen) ...[
                                      const SizedBox(height: 6),
                                      Wrap(
                                        spacing: 8,
                                        children: [
                                          OutlinedButton(
                                            onPressed: () => _respond(item),
                                            child: const Text('Respond'),
                                          ),
                                          if (isOwner)
                                            FilledButton.tonal(
                                              onPressed: () async {
                                                await widget.apiService
                                                    .updateHelpRequestStatus(item.id, 'completed');
                                                await _load();
                                              },
                                              child: const Text('Mark Completed'),
                                            ),
                                        ],
                                      ),
                                    ],
                                  ],
                                ),
                              );
                            },
                          ),
      ),
      actions: [
        TextButton(
          onPressed: _submitting ? null : () => Navigator.of(context).pop(),
          child: const Text('Close'),
        ),
        if (_showForm)
          FilledButton(
            onPressed: _submitting ? null : _submit,
            child: _submitting
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Text('Post'),
          ),
      ],
    );
  }
}
