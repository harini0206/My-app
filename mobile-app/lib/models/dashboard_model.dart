import 'visitor_model.dart';

class DashboardStats {
  final int insideNow;
  final int pendingApproval;
  final int todayTotal;
  final int checkedOut;

  const DashboardStats({
    this.insideNow = 0,
    this.pendingApproval = 0,
    this.todayTotal = 0,
    this.checkedOut = 0,
  });

  factory DashboardStats.fromJson(Map<String, dynamic> json) {
    return DashboardStats(
      insideNow: (json['insideNow'] as num?)?.toInt() ?? 0,
      pendingApproval: (json['pendingApproval'] as num?)?.toInt() ?? 0,
      todayTotal: (json['todayTotal'] as num?)?.toInt() ?? 0,
      checkedOut: (json['checkedOut'] as num?)?.toInt() ?? 0,
    );
  }
}

class AnnouncementAttachment {
  final String name;
  final String url;

  const AnnouncementAttachment({required this.name, required this.url});

  factory AnnouncementAttachment.fromJson(Map<String, dynamic> json) {
    return AnnouncementAttachment(
      name: (json['name'] ?? 'Attachment').toString(),
      url: (json['url'] ?? '').toString(),
    );
  }
}

class AnnouncementItem {
  final String id;
  final String title;
  final String body;
  final String category;
  final String status;
  final String publishedAt;
  final bool pinned;
  final List<AnnouncementAttachment> attachments;

  const AnnouncementItem({
    required this.id,
    required this.title,
    required this.body,
    this.category = 'general',
    this.status = 'active',
    this.publishedAt = '',
    this.pinned = false,
    this.attachments = const [],
  });

  factory AnnouncementItem.fromJson(Map<String, dynamic> json) {
    final rawAttachments = json['attachments'] as List<dynamic>? ?? const [];
    return AnnouncementItem(
      id: (json['_id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      body: (json['body'] ?? '').toString(),
      category: (json['category'] ?? 'general').toString(),
      status: (json['status'] ?? 'active').toString(),
      publishedAt: (json['publishedAt'] ?? json['createdAt'] ?? '').toString(),
      pinned: json['pinned'] == true,
      attachments: rawAttachments
          .map((e) => AnnouncementAttachment.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class AlertItem {
  final String id;
  final String title;
  final String description;
  final String severity;
  final String gateLocation;
  final String status;

  const AlertItem({
    required this.id,
    required this.title,
    required this.description,
    this.severity = 'medium',
    this.gateLocation = 'Main Gate',
    this.status = 'active',
  });

  factory AlertItem.fromJson(Map<String, dynamic> json) {
    return AlertItem(
      id: (json['_id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      severity: (json['severity'] ?? 'medium').toString(),
      gateLocation: (json['gateLocation'] ?? 'Main Gate').toString(),
      status: (json['status'] ?? 'active').toString(),
    );
  }
}

class DashboardData {
  final DashboardStats stats;
  final List<VisitorLogItem> pendingApprovals;
  final List<VisitorLogItem> activeVisitors;
  final List<VisitorLogItem> recentActivity;
  final List<AnnouncementItem> announcements;
  final List<AlertItem> alerts;

  const DashboardData({
    required this.stats,
    this.pendingApprovals = const [],
    this.activeVisitors = const [],
    this.recentActivity = const [],
    this.announcements = const [],
    this.alerts = const [],
  });

  factory DashboardData.fromJson(Map<String, dynamic> json) {
    List<T> parseList<T>(String key, T Function(Map<String, dynamic>) mapper) {
      final raw = json[key] as List<dynamic>? ?? const [];
      return raw.map((e) => mapper(e as Map<String, dynamic>)).toList();
    }

    return DashboardData(
      stats: DashboardStats.fromJson(
        (json['stats'] as Map<String, dynamic>?) ?? const {},
      ),
      pendingApprovals: parseList('pendingApprovals', VisitorLogItem.fromJson),
      activeVisitors: parseList('activeVisitors', VisitorLogItem.fromJson),
      recentActivity: parseList('recentActivity', VisitorLogItem.fromJson),
      announcements: parseList('announcements', AnnouncementItem.fromJson),
      alerts: parseList('alerts', AlertItem.fromJson),
    );
  }
}
