import 'dart:convert';
import 'package:material_ui/material_ui.dart';
import '../config/api_config.dart';
import '../models/dashboard_model.dart';
import '../models/guard_model.dart';
import '../models/incident_model.dart';
import '../models/sos_model.dart';
import '../models/user_model.dart';
import '../models/visitor_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/complaints_dialog.dart';
import '../widgets/directory_view.dart';
import '../widgets/global_search_dialog.dart';
import '../widgets/help_requests_dialog.dart';
import '../widgets/incident_dialog.dart';
import '../widgets/notifications_dialog.dart';
import '../widgets/parking_dialog.dart';
import '../widgets/profile_dialog.dart';
import '../widgets/reports_dialog.dart';
import '../widgets/sos_dialog.dart';
import '../widgets/stat_card.dart';
import '../widgets/state_views.dart';
import '../widgets/sync_queue_dialog.dart';
import '../widgets/visitor_card.dart';
import '../widgets/visitor_dialogs.dart';
import '../widgets/visitor_history_view.dart';
import '../widgets/visora_logo.dart';

class HomeScreen extends StatefulWidget {
  final VisoraUser user;
  final ApiService apiService;
  final VoidCallback onLogout;
  final ThemeMode themeMode;
  final VoidCallback onToggleTheme;
  final ValueChanged<VisoraUser>? onUserUpdated;

  const HomeScreen({
    super.key,
    required this.user,
    required this.apiService,
    required this.onLogout,
    required this.themeMode,
    required this.onToggleTheme,
    this.onUserUpdated,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _selectedIndex = 0;
  DashboardData _dashboard = const DashboardData(stats: DashboardStats());
  List<GuardShiftItem> _guardShifts = [];
  int _unreadNotifications = 0;
  bool _loading = true;
  String? _error;
  String _searchQuery = '';
  String _statusFilter = 'all';
  String _announcementSearch = '';
  String _announcementCategory = 'all';

  bool get _isResident => widget.user.role == 'resident';
  bool get _isGuard => widget.user.role == 'guard';
  bool get _isAdmin => widget.user.role == 'admin';
  bool get _isGuardOrAdmin => _isGuard || _isAdmin;

  @override
  void initState() {
    super.initState();
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await widget.apiService.getDashboard();
      List<GuardShiftItem> shifts = [];
      if (_isGuard) {
        shifts = await widget.apiService.getGuardShifts();
      }
      int unread = 0;
      try {
        final notifFeed = await widget.apiService.getNotifications();
        unread = notifFeed.unreadCount;
      } catch (_) {}
      if (mounted) {
        setState(() {
          _dashboard = data;
          _guardShifts = shifts;
          _unreadNotifications = unread;
        });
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

  Future<void> _openCreateDialog() async {
    final created = await showDialog<VisitorLogItem>(
      context: context,
      builder: (_) => CreateVisitorDialog(
        apiService: widget.apiService,
        isResident: _isResident,
        defaultUnit: widget.user.unitNumber,
        defaultHost: _isResident ? widget.user.name : '',
      ),
    );
    if (created != null) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Pass ${created.passCode} created for ${created.visitorName}')),
        );
      }
      await _loadDashboard();
    }
  }

  Future<void> _openNotificationsDialog() async {
    await showDialog<void>(
      context: context,
      builder: (_) => NotificationsDialog(
        apiService: widget.apiService,
        user: widget.user,
        onUserUpdated: widget.onUserUpdated,
      ),
    );
    await _loadDashboard();
  }

  Future<void> _openReportIncidentDialog() async {
    final created = await showDialog<IncidentItem>(
      context: context,
      builder: (_) => ReportIncidentDialog(
        apiService: widget.apiService,
        defaultLocation: widget.user.unitNumber.isNotEmpty
            ? widget.user.unitNumber
            : widget.user.assignedGate,
      ),
    );
    if (created != null) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Incident "${created.title}" reported')),
        );
      }
      await _loadDashboard();
    }
  }

  Future<void> _openVerifyDialog() async {
    final verified = await showDialog<VisitorLogItem>(
      context: context,
      builder: (_) => VerifyPassDialog(apiService: widget.apiService),
    );
    if (verified != null) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Checked in ${verified.visitorName} (${verified.unitNumber})')),
        );
      }
      await _loadDashboard();
    }
  }

  void _openQrPassDialog(VisitorLogItem visitor) {
    showDialog<void>(
      context: context,
      builder: (_) => QrPassDialog(
        apiService: widget.apiService,
        visitor: visitor,
      ),
    );
  }

  Future<void> _openSosDialog() async {
    final triggered = await showDialog<SosAlertItem>(
      context: context,
      builder: (_) => SosDialog(
        apiService: widget.apiService,
        defaultLocationLabel: widget.user.unitNumber.isNotEmpty
            ? widget.user.unitNumber
            : widget.user.assignedGate,
      ),
    );
    if (triggered != null) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: VisoraColors.danger,
            content: Text(
              'SOS (${triggered.emergencyType.toUpperCase()}) sent to ${triggered.recipientCount} responder(s)',
            ),
          ),
        );
      }
      await _loadDashboard();
    }
  }

  Future<void> _openAnnouncementDialog() async {
    final titleCtrl = TextEditingController();
    final bodyCtrl = TextEditingController();
    final formKey = GlobalKey<FormState>();

    final published = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Publish Announcement'),
        content: Form(
          key: formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: titleCtrl,
                decoration: const InputDecoration(labelText: 'Title'),
                validator: (v) => (v == null || v.trim().isEmpty) ? 'Title is required' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: bodyCtrl,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Message'),
                validator: (v) => (v == null || v.trim().isEmpty) ? 'Message is required' : null,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              if (!(formKey.currentState?.validate() ?? false)) return;
              await widget.apiService.createAnnouncement(
                title: titleCtrl.text.trim(),
                body: bodyCtrl.text.trim(),
                pinned: true,
              );
              if (ctx.mounted) Navigator.pop(ctx, true);
            },
            child: const Text('Publish'),
          ),
        ],
      ),
    );

    if (published == true) {
      await _loadDashboard();
    }
  }

  Future<void> _updateStatus(String id, String status) async {
    try {
      await widget.apiService.updateVisitorStatus(id, status);
      await _loadDashboard();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    }
  }

  Future<void> _resolveAlert(String id) async {
    try {
      await widget.apiService.resolveAlert(id);
      await _loadDashboard();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    }
  }

  List<VisitorLogItem> get _filteredRecent {
    final q = _searchQuery.trim().toLowerCase();
    return _dashboard.recentActivity.where((v) {
      final matchesStatus = _statusFilter == 'all' || v.status == _statusFilter;
      final matchesQuery = q.isEmpty ||
          v.visitorName.toLowerCase().contains(q) ||
          v.unitNumber.toLowerCase().contains(q) ||
          v.passCode.toLowerCase().contains(q) ||
          v.vehicleNumber.toLowerCase().contains(q);
      return matchesStatus && matchesQuery;
    }).toList();
  }

  String get _primaryTabLabel => _isResident
      ? 'My Home'
      : _isAdmin
          ? 'Command'
          : 'Gate Desk';

  String get _secondaryTabLabel => _isResident ? 'Pre-Approve' : 'Alerts';

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        final isPhone = width < 600;
        final isDesktop = width >= 1024;

        final destinations = [
          NavigationDestination(
            icon: const Icon(Icons.dashboard_outlined),
            selectedIcon: const Icon(Icons.dashboard_rounded),
            label: _primaryTabLabel,
          ),
          NavigationDestination(
            icon: Icon(_isResident ? Icons.qr_code_2_outlined : Icons.warning_amber_outlined),
            selectedIcon: Icon(_isResident ? Icons.qr_code_2_rounded : Icons.warning_amber_rounded),
            label: _secondaryTabLabel,
          ),
          const NavigationDestination(
            icon: Icon(Icons.history_outlined),
            selectedIcon: Icon(Icons.history_rounded),
            label: 'History',
          ),
          if (_isResident || _isAdmin)
            const NavigationDestination(
              icon: Icon(Icons.contacts_outlined),
              selectedIcon: Icon(Icons.contacts_rounded),
              label: 'Directory',
            ),
          const NavigationDestination(
            icon: Icon(Icons.person_outline_rounded),
            selectedIcon: Icon(Icons.person_rounded),
            label: 'Account',
          ),
        ];

        return Scaffold(
          appBar: AppBar(
            title: Row(
              children: [
                if (isPhone) ...[
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      gradient: VisoraColors.brandGradient,
                      borderRadius: BorderRadius.circular(9),
                    ),
                    child: const Icon(
                      Icons.shield_rounded,
                      color: VisoraColors.pureWhite,
                      size: 18,
                    ),
                  ),
                  const SizedBox(width: 10),
                ],
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _selectedIndex == 0
                            ? _primaryTabLabel
                            : _selectedIndex == 1
                                ? _secondaryTabLabel
                                : _selectedIndex == 2
                                    ? 'Visitor History'
                                    : (_isResident || _isAdmin) && _selectedIndex == 3
                                        ? 'Directory'
                                        : 'Account & Theme',
                        style: Theme.of(context).textTheme.titleMedium,
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(
                        '${widget.user.name} • ${widget.user.unitNumber}',
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 12),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
              ],
            ),
            actions: [
              if (!isPhone)
                IconButton(
                  tooltip: 'Global Search',
                  onPressed: _openGlobalSearchDialog,
                  icon: const Icon(Icons.manage_search_rounded),
                ),
              IconButton(
                tooltip: 'Notifications',
                onPressed: _openNotificationsDialog,
                icon: Badge(
                  isLabelVisible: _unreadNotifications > 0,
                  label: Text('$_unreadNotifications'),
                  child: const Icon(Icons.notifications_outlined),
                ),
              ),
              IconButton(
                tooltip: 'Emergency SOS',
                onPressed: _openSosDialog,
                icon: const Icon(Icons.sos_rounded, color: VisoraColors.danger),
              ),
              IconButton(
                tooltip: 'Report Incident',
                onPressed: _openReportIncidentDialog,
                icon: const Icon(Icons.report_problem_outlined),
              ),
              if (_isGuardOrAdmin)
                IconButton(
                  tooltip: 'Verify Gate Pass',
                  onPressed: _openVerifyDialog,
                  icon: const Icon(Icons.qr_code_scanner_rounded),
                ),
              IconButton(
                tooltip: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
                onPressed: widget.onToggleTheme,
                icon: Icon(isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded),
              ),
              IconButton(
                tooltip: 'Refresh Dashboard',
                onPressed: _loadDashboard,
                icon: const Icon(Icons.refresh_rounded),
              ),
            ],
          ),
          bottomNavigationBar: isPhone
              ? NavigationBar(
                  selectedIndex: _selectedIndex,
                  onDestinationSelected: (i) => setState(() => _selectedIndex = i),
                  destinations: destinations,
                )
              : null,
          floatingActionButton: _selectedIndex < 2
              ? FloatingActionButton.extended(
                  onPressed: _openCreateDialog,
                  backgroundColor: VisoraColors.royalBlue,
                  foregroundColor: VisoraColors.pureWhite,
                  icon: const Icon(Icons.person_add_alt_1_rounded),
                  label: Text(_isResident ? 'Invite Visitor' : 'Log Walk-In'),
                )
              : null,
          body: Row(
            children: [
              if (!isPhone)
                NavigationRail(
                  extended: isDesktop,
                  selectedIndex: _selectedIndex,
                  onDestinationSelected: (i) => setState(() => _selectedIndex = i),
                  leading: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 12),
                    child: VisoraLogo(size: 36, showSubtitle: isDesktop),
                  ),
                  destinations: [
                    NavigationRailDestination(
                      icon: const Icon(Icons.dashboard_outlined),
                      selectedIcon: const Icon(Icons.dashboard_rounded),
                      label: Text(_primaryTabLabel),
                    ),
                    NavigationRailDestination(
                      icon: Icon(_isResident ? Icons.qr_code_2_outlined : Icons.warning_amber_outlined),
                      selectedIcon:
                          Icon(_isResident ? Icons.qr_code_2_rounded : Icons.warning_amber_rounded),
                      label: Text(_secondaryTabLabel),
                    ),
                    const NavigationRailDestination(
                      icon: Icon(Icons.history_outlined),
                      selectedIcon: Icon(Icons.history_rounded),
                      label: Text('History'),
                    ),
                    if (_isResident || _isAdmin)
                      const NavigationRailDestination(
                        icon: Icon(Icons.contacts_outlined),
                        selectedIcon: Icon(Icons.contacts_rounded),
                        label: Text('Directory'),
                      ),
                    const NavigationRailDestination(
                      icon: Icon(Icons.person_outline_rounded),
                      selectedIcon: Icon(Icons.person_rounded),
                      label: Text('Account'),
                    ),
                  ],
                ),
              if (!isPhone) const VerticalDivider(width: 1),
              Expanded(
                child: Align(
                  alignment: Alignment.topCenter,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 1200),
                    child: _buildBody(width),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildBody(double viewportWidth) {
    if (_selectedIndex == 1) {
      return _isResident ? _buildGatePassView() : _buildAlertsView();
    }
    if (_selectedIndex == 2) {
      return VisitorHistoryView(
        apiService: widget.apiService,
        isGuardOrAdmin: _isGuardOrAdmin,
        onStatusUpdate: _updateStatus,
      );
    }
    if (_isResident || _isAdmin) {
      if (_selectedIndex == 3) {
        return ResidentDirectoryView(
          apiService: widget.apiService,
          user: widget.user,
          onUserUpdated: widget.onUserUpdated,
        );
      }
      if (_selectedIndex == 4) return _buildAccountView();
    } else if (_selectedIndex == 3) {
      return _buildAccountView();
    }
    return _buildDashboardView(viewportWidth);
  }

  Widget _buildDashboardView(double viewportWidth) {
    if (_loading) return const AppLoadingState(message: 'Loading your dashboard...');
    if (_error != null) {
      return Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            AppErrorBanner(message: _error!, onRetry: _loadDashboard),
          ],
        ),
      );
    }

    final stats = _dashboard.stats;
    final filtered = _filteredRecent;
    final statColumns = viewportWidth >= 900 ? 4 : 2;
    final cardColumns = viewportWidth >= 1080
        ? 3
        : viewportWidth >= 680
            ? 2
            : 1;

    return RefreshIndicator(
      onRefresh: _loadDashboard,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
        children: [
          _ResponsiveCardRows(
            columns: statColumns,
            children: [
              StatCard(
                label: 'Inside Now',
                value: stats.insideNow,
                icon: Icons.login_rounded,
                accentColor: VisoraColors.success,
              ),
              StatCard(
                label: 'Pending',
                value: stats.pendingApproval,
                icon: Icons.hourglass_top_rounded,
                accentColor: VisoraColors.warning,
              ),
              StatCard(
                label: "Today's Total",
                value: stats.todayTotal,
                icon: Icons.people_alt_outlined,
                accentColor: VisoraColors.royalBlue,
              ),
              StatCard(
                label: 'Checked Out',
                value: stats.checkedOut,
                icon: Icons.logout_rounded,
                accentColor: VisoraColors.electricPurple,
              ),
            ],
          ),
          if (_isGuard) ...[
            const SizedBox(height: 16),
            _buildGuardDutyCard(),
          ],
          if (_dashboard.alerts.isNotEmpty) ...[
            const SizedBox(height: 16),
            _SectionHeader(title: 'Important Alerts', count: _dashboard.alerts.length),
            const SizedBox(height: 8),
            for (final alert in _dashboard.alerts)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Card(
                  child: ListTile(
                    leading: const Icon(Icons.warning_amber_rounded, color: VisoraColors.warning),
                    title: Text(alert.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('${alert.gateLocation} • ${alert.description}'),
                    trailing: _isGuardOrAdmin
                        ? TextButton(
                            onPressed: () => _resolveAlert(alert.id),
                            child: const Text('Resolve'),
                          )
                        : null,
                  ),
                ),
              ),
          ],
          if (_dashboard.pendingApprovals.isNotEmpty) ...[
            const SizedBox(height: 16),
            _SectionHeader(
              title: 'Pending Approvals',
              count: _dashboard.pendingApprovals.length,
            ),
            const SizedBox(height: 8),
            for (final v in _dashboard.pendingApprovals)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: VisitorCard(
                  visitor: v,
                  isGuardOrAdmin: _isGuardOrAdmin,
                  onStatusUpdate: (s) => _updateStatus(v.id, s),
                  onShowQr: () => _openQrPassDialog(v),
                ),
              ),
          ],
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _SectionHeader(
                title: 'Announcements',
                count: _dashboard.announcements.length,
              ),
              if (_isAdmin)
                TextButton.icon(
                  onPressed: _openAnnouncementDialog,
                  icon: const Icon(Icons.campaign_outlined, size: 18),
                  label: const Text('Publish'),
                ),
            ],
          ),
          const SizedBox(height: 8),
          TextField(
            onChanged: (v) => setState(() => _announcementSearch = v),
            decoration: const InputDecoration(
              hintText: 'Search announcements...',
              prefixIcon: Icon(Icons.search_rounded),
            ),
          ),
          const SizedBox(height: 8),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final entry in const {
                  'all': 'All',
                  'general': 'General',
                  'maintenance': 'Maintenance',
                  'security': 'Security',
                  'event': 'Events',
                  'billing': 'Billing',
                }.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: FilterChip(
                      selected: _announcementCategory == entry.key,
                      label: Text(entry.value),
                      onSelected: (_) => setState(() => _announcementCategory = entry.key),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Builder(
            builder: (context) {
              final q = _announcementSearch.trim().toLowerCase();
              final filteredAnn = _dashboard.announcements.where((a) {
                final matchesCat =
                    _announcementCategory == 'all' || a.category == _announcementCategory;
                final matchesSearch =
                    q.isEmpty || a.title.toLowerCase().contains(q) || a.body.toLowerCase().contains(q);
                return matchesCat && matchesSearch;
              }).toList();

              if (filteredAnn.isEmpty) {
                return const Card(
                  child: Padding(
                    padding: EdgeInsets.all(16),
                    child: Text('No matching neighbourhood announcements.'),
                  ),
                );
              }
              return Column(
                children: [
                  for (final a in filteredAnn)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Card(
                        child: ListTile(
                          leading: Icon(
                            a.pinned ? Icons.push_pin_rounded : Icons.campaign_outlined,
                            color: VisoraColors.electricPurple,
                          ),
                          title: Text(a.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                          subtitle: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(a.body),
                              if (a.attachments.isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(top: 4),
                                  child: Text(
                                    'Attachments: ${a.attachments.map((att) => att.name).join(', ')}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: VisoraColors.royalBlue,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
          const SizedBox(height: 16),
          _SectionHeader(title: 'Recent Activity', count: filtered.length),
          const SizedBox(height: 10),
          TextField(
            onChanged: (value) => setState(() => _searchQuery = value),
            decoration: const InputDecoration(
              hintText: 'Search visitor, unit, vehicle, or pass code...',
              prefixIcon: Icon(Icons.search_rounded),
            ),
          ),
          const SizedBox(height: 10),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final entry in const {
                  'all': 'All',
                  'pending': 'Pending',
                  'approved': 'Approved',
                  'checked_in': 'Checked In',
                  'checked_out': 'Checked Out',
                }.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: FilterChip(
                      selected: _statusFilter == entry.key,
                      label: Text(entry.value),
                      onSelected: (_) => setState(() => _statusFilter = entry.key),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (filtered.isEmpty)
            AppEmptyState(
              icon: Icons.badge_outlined,
              title: 'No recent visitor activity',
              subtitle: 'Visitors and pre-approved passes will appear here.',
              action: FilledButton.icon(
                onPressed: _openCreateDialog,
                icon: const Icon(Icons.add_rounded),
                label: const Text('Create Visitor Pass'),
              ),
            )
          else if (cardColumns == 1)
            for (final v in filtered)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: VisitorCard(
                  visitor: v,
                  isGuardOrAdmin: _isGuardOrAdmin,
                  onStatusUpdate: (s) => _updateStatus(v.id, s),
                  onShowQr: () => _openQrPassDialog(v),
                ),
              )
          else
            _ResponsiveCardRows(
              columns: cardColumns,
              children: [
                for (final v in filtered)
                  VisitorCard(
                    visitor: v,
                    isGuardOrAdmin: _isGuardOrAdmin,
                    onStatusUpdate: (s) => _updateStatus(v.id, s),
                    onShowQr: () => _openQrPassDialog(v),
                  ),
              ],
            ),
        ],
      ),
    );
  }

  Widget _buildGuardDutyCard() {
    return Card(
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
                    'Guard Duty • ${widget.user.assignedGate}',
                    style: Theme.of(context).textTheme.titleMedium,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const SizedBox(width: 8),
                Chip(
                  label: Text(widget.user.dutyStatus.replaceAll('_', ' ').toUpperCase()),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final entry in const {
                  'on_duty': 'On Duty',
                  'on_break': 'On Break',
                  'off_duty': 'Off Duty',
                }.entries)
                  ChoiceChip(
                    label: Text(entry.value),
                    selected: widget.user.dutyStatus == entry.key,
                    onSelected: (_) async {
                      final updated = await widget.apiService.updateMyDutyStatus(entry.key);
                      widget.onUserUpdated?.call(updated);
                    },
                  ),
              ],
            ),
            if (_guardShifts.isNotEmpty) ...[
              const SizedBox(height: 12),
              for (final shift in _guardShifts.take(2))
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.schedule_rounded, color: VisoraColors.royalBlue),
                  title: Text('${shift.gateLocation} (${shift.shiftType})'),
                  subtitle: Text('Status: ${shift.status.toUpperCase()}'),
                  trailing: shift.status == 'scheduled'
                      ? FilledButton.tonal(
                          onPressed: () async {
                            await widget.apiService.updateGuardShiftStatus(shift.id, 'active');
                            await _loadDashboard();
                          },
                          child: const Text('Start Shift'),
                        )
                      : shift.status == 'active'
                          ? OutlinedButton(
                              onPressed: () async {
                                await widget.apiService.updateGuardShiftStatus(shift.id, 'completed');
                                await _loadDashboard();
                              },
                              child: const Text('End Shift'),
                            )
                          : null,
                ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildGatePassView() {
    final activePasses = _dashboard.activeVisitors;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Pre-Approve Guests', style: Theme.of(context).textTheme.titleLarge),
                const SizedBox(height: 6),
                Text(
                  'Generate an instant 6-character pass code for guests, deliveries, and cabs.',
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: _openCreateDialog,
                  icon: const Icon(Icons.add_circle_outline_rounded),
                  label: const Text('Pre-Approve Visitor'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 18),
        Text('Active Passes', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 10),
        if (activePasses.isEmpty)
          const AppEmptyState(
            icon: Icons.qr_code_2_rounded,
            title: 'No active passes',
            subtitle: 'Create a visitor pass to share a 6-character code with your guest.',
          )
        else
            for (final v in activePasses)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: VisitorCard(
                  visitor: v,
                  isGuardOrAdmin: _isGuardOrAdmin,
                  onStatusUpdate: (s) => _updateStatus(v.id, s),
                  onShowQr: () => _openQrPassDialog(v),
                ),
              ),
      ],
    );
  }

  Widget _buildAlertsView() {
    if (_loading) return const AppLoadingState(message: 'Loading alerts...');
    if (_dashboard.alerts.isEmpty) {
      return const AppEmptyState(
        icon: Icons.verified_user_outlined,
        title: 'All clear at the gates',
        subtitle: 'No active security alerts reported right now.',
      );
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
      children: [
        for (final alert in _dashboard.alerts)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: ListTile(
                leading: const Icon(Icons.warning_amber_rounded, color: VisoraColors.warning),
                title: Text(alert.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text('${alert.gateLocation} • ${alert.description}'),
                trailing: FilledButton.tonal(
                  onPressed: () => _resolveAlert(alert.id),
                  child: const Text('Resolve'),
                ),
              ),
            ),
          ),
      ],
    );
  }

  Future<void> _openComplaintsDialog() async {
    await showDialog<void>(
      context: context,
      builder: (_) => ComplaintsDialog(apiService: widget.apiService),
    );
  }

  Future<void> _openHelpRequestsDialog() async {
    await showDialog<void>(
      context: context,
      builder: (_) => HelpRequestsDialog(
        apiService: widget.apiService,
        user: widget.user,
      ),
    );
  }

  Future<void> _openParkingDialog() async {
    await showDialog<void>(
      context: context,
      builder: (_) => ParkingDialog(
        apiService: widget.apiService,
        user: widget.user,
      ),
    );
  }

  Future<void> _openReportsDialog() async {
    await showDialog<void>(
      context: context,
      builder: (_) => ReportsDialog(apiService: widget.apiService),
    );
  }

  Future<void> _openGlobalSearchDialog() async {
    await showDialog<void>(
      context: context,
      builder: (_) => GlobalSearchDialog(
        apiService: widget.apiService,
        user: widget.user,
      ),
    );
  }

  Future<void> _openSyncQueueDialog() async {
    await showDialog<void>(
      context: context,
      builder: (_) => SyncQueueDialog(apiService: widget.apiService),
    );
    await _loadDashboard();
  }

  Future<void> _openEditProfileDialog() async {
    final updated = await showDialog<VisoraUser>(
      context: context,
      builder: (_) => EditProfileDialog(
        apiService: widget.apiService,
        user: widget.user,
      ),
    );
    if (updated != null) {
      widget.onUserUpdated?.call(updated);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Profile updated successfully')),
        );
      }
    }
  }

  Widget _buildAvatar() {
    final url = widget.user.avatarUrl;
    if (url.startsWith('data:image/') && url.contains(';base64,')) {
      try {
        final bytes = base64Decode(url.split(';base64,').last);
        return CircleAvatar(radius: 28, backgroundImage: MemoryImage(bytes));
      } catch (_) {}
    } else if (url.startsWith('http://') || url.startsWith('https://')) {
      return CircleAvatar(radius: 28, backgroundImage: NetworkImage(url));
    }
    return Container(
      width: 56,
      height: 56,
      decoration: const BoxDecoration(
        gradient: VisoraColors.brandGradient,
        shape: BoxShape.circle,
      ),
      alignment: Alignment.center,
      child: Text(
        widget.user.name.isNotEmpty ? widget.user.name[0].toUpperCase() : 'V',
        style: const TextStyle(
          color: VisoraColors.pureWhite,
          fontSize: 22,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  Widget _buildAccountView() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    _buildAvatar(),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(widget.user.name, style: Theme.of(context).textTheme.titleLarge),
                          Text(widget.user.email, style: Theme.of(context).textTheme.bodyMedium),
                          const SizedBox(height: 4),
                          Text(
                            'Role: ${widget.user.role.toUpperCase()} • Unit: ${widget.user.unitNumber}',
                            style: const TextStyle(
                              color: VisoraColors.royalBlue,
                              fontWeight: FontWeight.w600,
                              fontSize: 13,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Wrap(
                  spacing: 12,
                  runSpacing: 8,
                  children: [
                    if (widget.user.phone.isNotEmpty)
                      Chip(label: Text('Phone: ${widget.user.phone}')),
                    if (widget.user.block.isNotEmpty)
                      Chip(label: Text('Block: ${widget.user.block}')),
                    if (widget.user.emergencyContact.isNotEmpty)
                      Chip(label: Text('Emergency: ${widget.user.emergencyContact}')),
                    if (widget.user.badgeNumber.isNotEmpty)
                      Chip(label: Text('Badge: ${widget.user.badgeNumber}')),
                  ],
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: [
                    FilledButton.icon(
                      onPressed: _openEditProfileDialog,
                      icon: const Icon(Icons.edit_outlined, size: 18),
                      label: const Text('Edit Profile'),
                    ),
                    OutlinedButton.icon(
                      onPressed: _openComplaintsDialog,
                      icon: const Icon(Icons.feedback_outlined, size: 18),
                      label: const Text('Complaints & Feedback'),
                    ),
                    if (_isResident || _isAdmin)
                      OutlinedButton.icon(
                        onPressed: _openHelpRequestsDialog,
                        icon: const Icon(Icons.volunteer_activism_outlined, size: 18),
                        label: const Text('Community Help'),
                      ),
                    OutlinedButton.icon(
                      onPressed: _openParkingDialog,
                      icon: const Icon(Icons.local_parking_outlined, size: 18),
                      label: const Text('Parking'),
                    ),
                    OutlinedButton.icon(
                      onPressed: _openReportsDialog,
                      icon: const Icon(Icons.bar_chart_rounded, size: 18),
                      label: const Text('Reports'),
                    ),
                    OutlinedButton.icon(
                      onPressed: _openGlobalSearchDialog,
                      icon: const Icon(Icons.manage_search_rounded, size: 18),
                      label: const Text('Global Search'),
                    ),
                    OutlinedButton.icon(
                      onPressed: _openSyncQueueDialog,
                      icon: const Icon(Icons.sync_rounded, size: 18),
                      label: const Text('Offline Sync'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Column(
            children: [
              SwitchListTile(
                title: const Text('Dark Mode'),
                subtitle: const Text('Toggle between Blue/White Light and Indigo Dark themes'),
                secondary: Icon(isDark ? Icons.dark_mode_rounded : Icons.light_mode_rounded),
                value: isDark,
                onChanged: (_) => widget.onToggleTheme(),
              ),
              const Divider(height: 1),
              ListTile(
                leading: const Icon(Icons.cloud_done_outlined),
                title: const Text('API Endpoint'),
                subtitle: Text(ApiConfig.baseUrl),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        OutlinedButton.icon(
          onPressed: widget.onLogout,
          icon: const Icon(Icons.logout_rounded, color: VisoraColors.danger),
          label: const Text('Sign Out', style: TextStyle(color: VisoraColors.danger)),
        ),
      ],
    );
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  final int count;

  const _SectionHeader({required this.title, required this.count});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Text(title, style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(width: 8),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
          decoration: BoxDecoration(
            color: VisoraColors.royalBlue.withValues(alpha: 0.14),
            borderRadius: BorderRadius.circular(999),
          ),
          child: Text(
            '$count',
            style: const TextStyle(
              color: VisoraColors.royalBlue,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    );
  }
}

class _ResponsiveCardRows extends StatelessWidget {
  final int columns;
  final List<Widget> children;

  const _ResponsiveCardRows({required this.columns, required this.children});

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < children.length; i += columns) {
      final slice = children.skip(i).take(columns).toList();
      rows.add(
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var j = 0; j < columns; j++) ...[
                Expanded(
                  child: j < slice.length ? slice[j] : const SizedBox.shrink(),
                ),
                if (j < columns - 1) const SizedBox(width: 12),
              ],
            ],
          ),
        ),
      );
    }
    return Column(children: rows);
  }
}
