import 'package:material_ui/material_ui.dart';
import '../models/report_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class ReportsDialog extends StatefulWidget {
  final ApiService apiService;

  const ReportsDialog({super.key, required this.apiService});

  @override
  State<ReportsDialog> createState() => _ReportsDialogState();
}

class _ReportsDialogState extends State<ReportsDialog> {
  String _datePreset = 'all';
  ReportSummary _summary = const ReportSummary();
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  (String?, String?) _resolveRange() {
    final now = DateTime.now();
    String fmt(DateTime d) => d.toIso8601String().split('T').first;
    return switch (_datePreset) {
      'today' => (fmt(now), fmt(now)),
      '7d' => (fmt(now.subtract(const Duration(days: 7))), fmt(now)),
      '30d' => (fmt(now.subtract(const Duration(days: 30))), fmt(now)),
      _ => (null, null),
    };
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final (start, end) = _resolveRange();
      final data = await widget.apiService.getReportSummary(
        startDate: start,
        endDate: end,
      );
      if (mounted) setState(() => _summary = data);
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _export(String module, String format) async {
    try {
      final (start, end) = _resolveRange();
      final msg = await widget.apiService.exportReport(
        module: module,
        format: format,
        startDate: start,
        endDate: end,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Reports & Analytics'),
      content: SizedBox(
        width: 460,
        height: 410,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            DropdownButtonFormField<String>(
              initialValue: _datePreset,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Date Range'),
              items: const [
                DropdownMenuItem(value: 'all', child: Text('All Time')),
                DropdownMenuItem(value: 'today', child: Text('Today')),
                DropdownMenuItem(value: '7d', child: Text('Last 7 Days')),
                DropdownMenuItem(value: '30d', child: Text('Last 30 Days')),
              ],
              onChanged: (v) {
                setState(() => _datePreset = v ?? 'all');
                _load();
              },
            ),
            const SizedBox(height: 12),
            Expanded(
              child: _loading
                  ? const AppLoadingState(message: 'Generating report...')
                  : _error != null
                      ? AppErrorBanner(message: _error!, onRetry: _load)
                      : ListView(
                          children: [
                            _ReportTile(
                              title: 'Visitor Activity & Approvals',
                              subtitle:
                                  'Total: ${_summary.visitors.total} • In: ${_summary.visitors.checkedIn} • Out: ${_summary.visitors.checkedOut} • Avg Stay: ${_summary.visitors.avgDurationMinutes}m',
                              onCsv: () => _export('visitors', 'csv'),
                              onPdf: () => _export('visitors', 'pdf'),
                            ),
                            if (_summary.incidents != null)
                              _ReportTile(
                                title: 'Security Incidents',
                                subtitle:
                                    'Total: ${_summary.incidents!.total} • Open: ${_summary.incidents!.open} • Resolved: ${_summary.incidents!.resolved}',
                                onCsv: () => _export('incidents', 'csv'),
                                onPdf: () => _export('incidents', 'pdf'),
                              ),
                            if (_summary.complaints != null)
                              _ReportTile(
                                title: 'Complaints & Feedback',
                                subtitle:
                                    'Total: ${_summary.complaints!.total} • Open: ${_summary.complaints!.open} • Resolved: ${_summary.complaints!.resolved}',
                                onCsv: () => _export('complaints', 'csv'),
                                onPdf: () => _export('complaints', 'pdf'),
                              ),
                            _ReportTile(
                              title: 'Parking Allocations',
                              subtitle:
                                  'Total: ${_summary.parking.total} • Active: ${_summary.parking.active} • Released: ${_summary.parking.released}',
                              onCsv: () => _export('parking', 'csv'),
                              onPdf: () => _export('parking', 'pdf'),
                            ),
                          ],
                        ),
            ),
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

class _ReportTile extends StatelessWidget {
  final String title;
  final String subtitle;
  final VoidCallback onCsv;
  final VoidCallback onPdf;

  const _ReportTile({
    required this.title,
    required this.subtitle,
    required this.onCsv,
    required this.onPdf,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text(subtitle, style: Theme.of(context).textTheme.bodyMedium),
            const SizedBox(height: 10),
            Row(
              children: [
                OutlinedButton.icon(
                  onPressed: onCsv,
                  icon: const Icon(Icons.download_rounded, size: 16, color: VisoraColors.royalBlue),
                  label: const Text('Export CSV'),
                ),
                const SizedBox(width: 8),
                OutlinedButton.icon(
                  onPressed: onPdf,
                  icon: const Icon(Icons.picture_as_pdf_outlined, size: 16, color: VisoraColors.electricPurple),
                  label: const Text('Export PDF'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
