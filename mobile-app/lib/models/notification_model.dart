class NotificationItem {
  final String id;
  final String type;
  final String title;
  final String message;
  final bool isRead;
  final String createdAt;
  final String emailStatus;
  final String pushStatus;

  const NotificationItem({
    required this.id,
    required this.type,
    required this.title,
    required this.message,
    this.isRead = false,
    this.createdAt = '',
    this.emailStatus = 'skipped',
    this.pushStatus = 'skipped',
  });

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    final channels = (json['channels'] as Map<String, dynamic>?) ?? const {};
    final email = (channels['email'] as Map<String, dynamic>?) ?? const {};
    final push = (channels['push'] as Map<String, dynamic>?) ?? const {};
    return NotificationItem(
      id: (json['_id'] ?? '').toString(),
      type: (json['type'] ?? 'system').toString(),
      title: (json['title'] ?? '').toString(),
      message: (json['message'] ?? '').toString(),
      isRead: json['isRead'] == true,
      createdAt: (json['createdAt'] ?? '').toString(),
      emailStatus: (email['status'] ?? 'skipped').toString(),
      pushStatus: (push['status'] ?? 'skipped').toString(),
    );
  }
}

class NotificationFeed {
  final List<NotificationItem> items;
  final int unreadCount;

  const NotificationFeed({
    this.items = const [],
    this.unreadCount = 0,
  });
}

class NotificationPreferences {
  final bool inApp;
  final bool email;
  final bool push;
  final bool visitorUpdates;
  final bool emergencyAlerts;
  final bool securityIncidents;

  const NotificationPreferences({
    this.inApp = true,
    this.email = true,
    this.push = false,
    this.visitorUpdates = true,
    this.emergencyAlerts = true,
    this.securityIncidents = true,
  });

  factory NotificationPreferences.fromJson(Map<String, dynamic> json) {
    return NotificationPreferences(
      inApp: json['inApp'] != false,
      email: json['email'] != false,
      push: json['push'] == true,
      visitorUpdates: json['visitorUpdates'] != false,
      emergencyAlerts: json['emergencyAlerts'] != false,
      securityIncidents: json['securityIncidents'] != false,
    );
  }

  NotificationPreferences copyWith({
    bool? inApp,
    bool? email,
    bool? push,
    bool? visitorUpdates,
    bool? emergencyAlerts,
    bool? securityIncidents,
  }) {
    return NotificationPreferences(
      inApp: inApp ?? this.inApp,
      email: email ?? this.email,
      push: push ?? this.push,
      visitorUpdates: visitorUpdates ?? this.visitorUpdates,
      emergencyAlerts: emergencyAlerts ?? this.emergencyAlerts,
      securityIncidents: securityIncidents ?? this.securityIncidents,
    );
  }
}
