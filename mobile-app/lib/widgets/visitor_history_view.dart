import 'package:material_ui/material_ui.dart';
import '../models/visitor_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'stat_card.dart';
import 'state_views.dart';
import 'visitor_card.dart';

class VisitorHistoryView extends StatefulWidget {
  final ApiService apiService;
  final bool isGuardOrAdmin;
  final void Function(String id, String status) onStatusUpdate;

  const VisitorHistoryView({
    super.key,
    required this.apiService,
    required this.isGuardOrAdmin,
    required this.onStatusUpdate,
  });

  @override
  State<VisitorHistoryView> createState() => _VisitorHistoryViewState();
}

class _VisitorHistoryViewState extends State<VisitorHistoryView> {
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _unitCtrl = TextEditingController();

  String _status = 'all';
  String _purpose = 'all';
  String _datePreset = 'all';
  String _sortBy = 'createdAt';
  String _sortOrder = 'desc';
  int _page = 1;

  bool _loading = true;
  String? _error;
  VisitorHistoryPage _history = const VisitorHistoryPage(
    items: [],
    pagination: VisitorPagination(),
    summary: VisitorHistorySummary(),
  );

  @override
  void initState() {
    super.initState();
    _fetchHistory();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _unitCtrl.dispose();
    super.dispose();
  }

  (String?, String?) _resolveDateRange() {
    final now = DateTime.now();
    String fmt(DateTime d) => d.toIso8601String().split('T').first;
    return switch (_datePreset) {
      'today' => (fmt(now), fmt(now)),
      '7d' => (fmt(now.subtract(const Duration(days: 7))), fmt(now)),
      '30d' => (fmt(now.subtract(const Duration(days: 30))), fmt(now)),
      _ => (null, null),
    };
  }

  Future<void> _fetchHistory({int? targetPage}) async {
    final pageToLoad = targetPage ?? _page;
    setState(() {
      _loading = true;
      _error = null;
      _page = pageToLoad;
    });

    try {
      final (startDate, endDate) = _resolveDateRange();
      final result = await widget.apiService.getVisitorHistory(
        visitorName: _nameCtrl.text,
        visitorPhone: _phoneCtrl.text,
        unitNumber: _unitCtrl.text,
        status: _status,
        purpose: _purpose,
        startDate: startDate,
        endDate: endDate,
        sortBy: _sortBy,
        sortOrder: _sortOrder,
        page: pageToLoad,
        limit: 10,
      );
      if (mounted) {
        setState(() => _history = result);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  void _clearFilters() {
    _nameCtrl.clear();
    _phoneCtrl.clear();
    _unitCtrl.clear();
    setState(() {
      _status = 'all';
      _purpose = 'all';
      _datePreset = 'all';
      _sortBy = 'createdAt';
      _sortOrder = 'desc';
    });
    _fetchHistory(targetPage: 1);
  }

  void _showVisitDetails(VisitorLogItem v) {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(v.visitorName),
        content: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _DetailRow(label: 'Phone', value: v.visitorPhone),
              _DetailRow(label: 'Apartment', value: v.unitNumber),
              if (v.hostName.isNotEmpty) _DetailRow(label: 'Host', value: v.hostName),
              _DetailRow(label: 'Purpose', value: v.purpose.toUpperCase()),
              _DetailRow(label: 'Pass Code', value: v.passCode),
              _DetailRow(label: 'Status', value: v.status.replaceAll('_', ' ').toUpperCase()),
              if (v.vehicleNumber.isNotEmpty) _DetailRow(label: 'Vehicle', value: v.vehicleNumber),
              if (v.formattedDuration.isNotEmpty)
                _DetailRow(label: 'Visit Duration', value: v.formattedDuration),
              if (v.checkInAt.isNotEmpty) _DetailRow(label: 'Checked In', value: v.checkInAt),
              if (v.checkOutAt.isNotEmpty) _DetailRow(label: 'Checked Out', value: v.checkOutAt),
              if (v.notes.isNotEmpty) _DetailRow(label: 'Notes', value: v.notes),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final summary = _history.summary;
    final pagination = _history.pagination;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
      children: [
        Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            SizedBox(
              width: 170,
              child: StatCard(
                label: 'Matching Logs',
                value: summary.total,
                icon: Icons.history_rounded,
                accentColor: VisoraColors.royalBlue,
              ),
            ),
            SizedBox(
              width: 170,
              child: StatCard(
                label: 'Checked Out',
                value: summary.checkedOut,
                icon: Icons.logout_rounded,
                accentColor: VisoraColors.electricPurple,
              ),
            ),
            SizedBox(
              width: 170,
              child: StatCard(
                label: 'Avg Stay (min)',
                value: summary.avgDurationMinutes,
                icon: Icons.timer_outlined,
                accentColor: VisoraColors.success,
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('History Filters', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: [
                    SizedBox(
                      width: 200,
                      child: TextField(
                        controller: _nameCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Visitor Name',
                          prefixIcon: Icon(Icons.person_search_outlined),
                        ),
                      ),
                    ),
                    SizedBox(
                      width: 180,
                      child: TextField(
                        controller: _phoneCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Phone',
                          prefixIcon: Icon(Icons.phone_outlined),
                        ),
                      ),
                    ),
                    SizedBox(
                      width: 160,
                      child: TextField(
                        controller: _unitCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Apartment',
                          prefixIcon: Icon(Icons.home_outlined),
                        ),
                      ),
                    ),
                    SizedBox(
                      width: 160,
                      child: DropdownButtonFormField<String>(
                        initialValue: _datePreset,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Date'),
                        items: const [
                          DropdownMenuItem(value: 'all', child: Text('All Dates')),
                          DropdownMenuItem(value: 'today', child: Text('Today')),
                          DropdownMenuItem(value: '7d', child: Text('Last 7 Days')),
                          DropdownMenuItem(value: '30d', child: Text('Last 30 Days')),
                        ],
                        onChanged: (v) => setState(() => _datePreset = v ?? 'all'),
                      ),
                    ),
                    SizedBox(
                      width: 160,
                      child: DropdownButtonFormField<String>(
                        initialValue: _status,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Status'),
                        items: const [
                          DropdownMenuItem(value: 'all', child: Text('All Statuses')),
                          DropdownMenuItem(value: 'pending', child: Text('Pending')),
                          DropdownMenuItem(value: 'approved', child: Text('Approved')),
                          DropdownMenuItem(value: 'checked_in', child: Text('Checked In')),
                          DropdownMenuItem(value: 'checked_out', child: Text('Checked Out')),
                          DropdownMenuItem(value: 'denied', child: Text('Denied')),
                        ],
                        onChanged: (v) => setState(() => _status = v ?? 'all'),
                      ),
                    ),
                    SizedBox(
                      width: 160,
                      child: DropdownButtonFormField<String>(
                        initialValue: _purpose,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Purpose'),
                        items: const [
                          DropdownMenuItem(value: 'all', child: Text('All Purposes')),
                          DropdownMenuItem(value: 'guest', child: Text('Guest')),
                          DropdownMenuItem(value: 'delivery', child: Text('Delivery')),
                          DropdownMenuItem(value: 'maintenance', child: Text('Maintenance')),
                          DropdownMenuItem(value: 'cab', child: Text('Cab / Taxi')),
                          DropdownMenuItem(value: 'other', child: Text('Other')),
                        ],
                        onChanged: (v) => setState(() => _purpose = v ?? 'all'),
                      ),
                    ),
                    SizedBox(
                      width: 170,
                      child: DropdownButtonFormField<String>(
                        initialValue: '$_sortBy:$_sortOrder',
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Sort By'),
                        items: const [
                          DropdownMenuItem(value: 'createdAt:desc', child: Text('Newest First')),
                          DropdownMenuItem(value: 'createdAt:asc', child: Text('Oldest First')),
                          DropdownMenuItem(value: 'visitorName:asc', child: Text('Name (A-Z)')),
                          DropdownMenuItem(value: 'unitNumber:asc', child: Text('Apartment (A-Z)')),
                        ],
                        onChanged: (v) {
                          if (v == null) return;
                          final parts = v.split(':');
                          setState(() {
                            _sortBy = parts[0];
                            _sortOrder = parts[1];
                          });
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 10,
                  children: [
                    FilledButton.icon(
                      onPressed: () => _fetchHistory(targetPage: 1),
                      icon: const Icon(Icons.filter_alt_outlined, size: 18),
                      label: const Text('Apply Filters'),
                    ),
                    OutlinedButton(
                      onPressed: _clearFilters,
                      child: const Text('Reset'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        if (_loading)
          const AppLoadingState(message: 'Loading visitor history...')
        else if (_error != null)
          AppErrorBanner(message: _error!, onRetry: () => _fetchHistory())
        else if (_history.items.isEmpty)
          AppEmptyState(
            icon: Icons.history_toggle_off_rounded,
            title: 'No visitor history found',
            subtitle: 'Try adjusting your date, name, phone, apartment, or status filters.',
            action: OutlinedButton(
              onPressed: _clearFilters,
              child: const Text('Clear Filters'),
            ),
          )
        else ...[
          for (final v in _history.items)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: InkWell(
                borderRadius: BorderRadius.circular(16),
                onTap: () => _showVisitDetails(v),
                child: VisitorCard(
                  visitor: v,
                  isGuardOrAdmin: widget.isGuardOrAdmin,
                  onStatusUpdate: (s) async {
                    widget.onStatusUpdate(v.id, s);
                    await _fetchHistory();
                  },
                ),
              ),
            ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Page ${pagination.page} of ${pagination.totalPages} (${pagination.total} total)',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              Row(
                children: [
                  OutlinedButton(
                    onPressed: pagination.hasPrevPage
                        ? () => _fetchHistory(targetPage: pagination.page - 1)
                        : null,
                    child: const Text('Previous'),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: pagination.hasNextPage
                        ? () => _fetchHistory(targetPage: pagination.page + 1)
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

class _DetailRow extends StatelessWidget {
  final String label;
  final String value;

  const _DetailRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 110,
            child: Text(
              label,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
            ),
          ),
          Expanded(child: Text(value)),
        ],
      ),
    );
  }
}
