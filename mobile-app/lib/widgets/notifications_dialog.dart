import 'package:material_ui/material_ui.dart';
import '../models/notification_model.dart';
import '../models/user_model.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'state_views.dart';

class NotificationsDialog extends StatefulWidget {
  final ApiService apiService;
  final VisoraUser user;
  final ValueChanged<VisoraUser>? onUserUpdated;

  const NotificationsDialog({
    super.key,
    required this.apiService,
    required this.user,
    this.onUserUpdated,
  });

  @override
  State<NotificationsDialog> createState() => _NotificationsDialogState();
}

class _NotificationsDialogState extends State<NotificationsDialog> {
  NotificationFeed _feed = const NotificationFeed();
  late NotificationPreferences _prefs;
  bool _loading = true;
  bool _showPrefs = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _prefs = widget.user.notificationPreferences;
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final feed = await widget.apiService.getNotifications();
      if (mounted) setState(() => _feed = feed);
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _markRead(NotificationItem item) async {
    if (item.isRead) return;
    await widget.apiService.markNotificationRead(item.id);
    await _load();
  }

  Future<void> _markAllRead() async {
    await widget.apiService.markAllNotificationsRead();
    await _load();
  }

  Future<void> _updatePref(NotificationPreferences next) async {
    setState(() => _prefs = next);
    try {
      final updatedUser = await widget.apiService.updateNotificationPreferences(next);
      widget.onUserUpdated?.call(updatedUser);
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(_showPrefs ? 'Notification Preferences' : 'Notifications (${_feed.unreadCount})'),
          IconButton(
            tooltip: _showPrefs ? 'Back to Notifications' : 'Notification Preferences',
            onPressed: () => setState(() => _showPrefs = !_showPrefs),
            icon: Icon(_showPrefs ? Icons.notifications_outlined : Icons.tune_rounded),
          ),
        ],
      ),
      content: SizedBox(
        width: 440,
        height: 380,
        child: _showPrefs
            ? ListView(
                children: [
                  SwitchListTile(
                    title: const Text('In-App Notifications'),
                    value: _prefs.inApp,
                    onChanged: (v) => _updatePref(_prefs.copyWith(inApp: v)),
                  ),
                  SwitchListTile(
                    title: const Text('Email Notifications'),
                    value: _prefs.email,
                    onChanged: (v) => _updatePref(_prefs.copyWith(email: v)),
                  ),
                  SwitchListTile(
                    title: const Text('Push Notifications'),
                    value: _prefs.push,
                    onChanged: (v) => _updatePref(_prefs.copyWith(push: v)),
                  ),
                  const Divider(),
                  SwitchListTile(
                    title: const Text('Visitor Approvals & Arrivals'),
                    value: _prefs.visitorUpdates,
                    onChanged: (v) => _updatePref(_prefs.copyWith(visitorUpdates: v)),
                  ),
                  SwitchListTile(
                    title: const Text('Emergency SOS Alerts'),
                    value: _prefs.emergencyAlerts,
                    onChanged: (v) => _updatePref(_prefs.copyWith(emergencyAlerts: v)),
                  ),
                  SwitchListTile(
                    title: const Text('Security Incidents'),
                    value: _prefs.securityIncidents,
                    onChanged: (v) => _updatePref(_prefs.copyWith(securityIncidents: v)),
                  ),
                ],
              )
            : _loading
                ? const AppLoadingState(message: 'Loading notifications...')
                : _error != null
                    ? AppErrorBanner(message: _error!, onRetry: _load)
                    : _feed.items.isEmpty
                        ? const AppEmptyState(
                            icon: Icons.notifications_none_rounded,
                            title: 'No notifications yet',
                            subtitle: 'Visitor arrivals, approvals, and alerts will appear here.',
                          )
                        : ListView.separated(
                            itemCount: _feed.items.length,
                            separatorBuilder: (_, _) => const Divider(height: 1),
                            itemBuilder: (context, index) {
                              final item = _feed.items[index];
                              return ListTile(
                                leading: Icon(
                                  item.isRead
                                      ? Icons.mark_email_read_outlined
                                      : Icons.notifications_active_rounded,
                                  color: item.isRead
                                      ? Colors.grey
                                      : VisoraColors.royalBlue,
                                ),
                                title: Text(
                                  item.title,
                                  style: TextStyle(
                                    fontWeight: item.isRead ? FontWeight.w500 : FontWeight.w700,
                                  ),
                                ),
                                subtitle: Text(item.message),
                                onTap: () => _markRead(item),
                              );
                            },
                          ),
      ),
      actions: [
        if (!_showPrefs && _feed.unreadCount > 0)
          TextButton(
            onPressed: _markAllRead,
            child: const Text('Mark All Read'),
          ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Close'),
        ),
      ],
    );
  }
}
