import 'package:material_ui/material_ui.dart';
import '../models/complaint_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class ComplaintsDialog extends StatefulWidget {
  final ApiService apiService;

  const ComplaintsDialog({super.key, required this.apiService});

  @override
  State<ComplaintsDialog> createState() => _ComplaintsDialogState();
}

class _ComplaintsDialogState extends State<ComplaintsDialog> {
  final _formKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _imageCtrl = TextEditingController();

  String _type = 'complaint';
  String _category = 'maintenance';
  bool _showForm = false;
  bool _loading = true;
  bool _submitting = false;
  String? _error;
  List<ComplaintItem> _items = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _imageCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await widget.apiService.getComplaints();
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
      final created = await widget.apiService.submitComplaint(
        type: _type,
        title: _titleCtrl.text.trim(),
        description: _descCtrl.text.trim(),
        category: _category,
        imageUrl: _imageCtrl.text.trim(),
      );
      if (mounted) {
        _titleCtrl.clear();
        _descCtrl.clear();
        _imageCtrl.clear();
        setState(() {
          _showForm = false;
          _submitting = false;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Submitted ${created.referenceNumber}')),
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

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(_showForm ? 'Submit Complaint / Feedback' : 'Complaints & Feedback'),
          TextButton.icon(
            onPressed: () => setState(() {
              _showForm = !_showForm;
              _error = null;
            }),
            icon: Icon(_showForm ? Icons.list_alt_rounded : Icons.add_rounded, size: 18),
            label: Text(_showForm ? 'View List' : 'New'),
          ),
        ],
      ),
      content: SizedBox(
        width: 460,
        height: 400,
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
                              initialValue: _type,
                              isExpanded: true,
                              decoration: const InputDecoration(labelText: 'Type'),
                              items: const [
                                DropdownMenuItem(value: 'complaint', child: Text('Complaint')),
                                DropdownMenuItem(value: 'feedback', child: Text('Feedback')),
                              ],
                              onChanged: (v) => setState(() => _type = v ?? 'complaint'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: DropdownButtonFormField<String>(
                              initialValue: _category,
                              isExpanded: true,
                              decoration: const InputDecoration(labelText: 'Category'),
                              items: const [
                                DropdownMenuItem(value: 'maintenance', child: Text('Maintenance')),
                                DropdownMenuItem(value: 'security', child: Text('Security')),
                                DropdownMenuItem(value: 'noise', child: Text('Noise')),
                                DropdownMenuItem(value: 'parking', child: Text('Parking')),
                                DropdownMenuItem(value: 'cleanliness', child: Text('Cleanliness')),
                                DropdownMenuItem(value: 'billing', child: Text('Billing')),
                                DropdownMenuItem(value: 'suggestion', child: Text('Suggestion')),
                              ],
                              onChanged: (v) => setState(() => _category = v ?? 'maintenance'),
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
                        controller: _imageCtrl,
                        decoration: const InputDecoration(labelText: 'Image URL (Optional)'),
                      ),
                    ],
                  ),
                ),
              )
            : _loading
                ? const AppLoadingState(message: 'Loading complaints...')
                : _error != null
                    ? AppErrorBanner(message: _error!, onRetry: _load)
                    : _items.isEmpty
                        ? AppEmptyState(
                            icon: Icons.feedback_outlined,
                            title: 'No complaints or feedback yet',
                            subtitle: 'Submit a maintenance request or community suggestion.',
                            action: FilledButton.icon(
                              onPressed: () => setState(() => _showForm = true),
                              icon: const Icon(Icons.add_rounded),
                              label: const Text('Submit Now'),
                            ),
                          )
                        : ListView.separated(
                            itemCount: _items.length,
                            separatorBuilder: (_, _) => const Divider(height: 1),
                            itemBuilder: (context, index) {
                              final c = _items[index];
                              return ListTile(
                                title: Text('${c.referenceNumber} • ${c.title}'),
                                subtitle: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text('${c.category} • ${c.status.replaceAll('_', ' ').toUpperCase()}'),
                                    if (c.adminResponse.isNotEmpty)
                                      Text(
                                        'Admin: ${c.adminResponse}',
                                        style: const TextStyle(color: VisoraColors.royalBlue),
                                      ),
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
                : const Text('Submit'),
          ),
      ],
    );
  }
}
