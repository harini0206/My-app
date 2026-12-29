class VisitorLogItem {
  final String id;
  final String visitorName;
  final String visitorPhone;
  final String purpose;
  final String vehicleNumber;
  final String unitNumber;
  final String hostName;
  final String passCode;
  final String status;
  final String entryType;
  final String notes;
  final String expectedAt;
  final String checkInAt;
  final String checkOutAt;
  final int? durationMinutes;

  const VisitorLogItem({
    required this.id,
    required this.visitorName,
    required this.visitorPhone,
    required this.purpose,
    required this.vehicleNumber,
    required this.unitNumber,
    this.hostName = '',
    required this.passCode,
    required this.status,
    required this.entryType,
    required this.notes,
    this.expectedAt = '',
    this.checkInAt = '',
    this.checkOutAt = '',
    this.durationMinutes,
  });

  String get formattedDuration {
    if (durationMinutes == null) return '';
    final mins = durationMinutes!;
    if (mins < 60) return '${mins}m';
    final hours = mins ~/ 60;
    final rem = mins % 60;
    return rem == 0 ? '${hours}h' : '${hours}h ${rem}m';
  }

  factory VisitorLogItem.fromJson(Map<String, dynamic> json) {
    return VisitorLogItem(
      id: (json['_id'] ?? '').toString(),
      visitorName: (json['visitorName'] ?? '').toString(),
      visitorPhone: (json['visitorPhone'] ?? '').toString(),
      purpose: (json['purpose'] ?? 'guest').toString(),
      vehicleNumber: (json['vehicleNumber'] ?? '').toString(),
      unitNumber: (json['unitNumber'] ?? '').toString(),
      hostName: (json['hostName'] ?? '').toString(),
      passCode: (json['passCode'] ?? '').toString(),
      status: (json['status'] ?? 'pending').toString(),
      entryType: (json['entryType'] ?? 'pre_approved').toString(),
      notes: (json['notes'] ?? '').toString(),
      expectedAt: (json['expectedAt'] ?? '').toString(),
      checkInAt: (json['checkInAt'] ?? '').toString(),
      checkOutAt: (json['checkOutAt'] ?? '').toString(),
      durationMinutes: (json['durationMinutes'] as num?)?.toInt(),
    );
  }
}

class VisitorPagination {
  final int total;
  final int page;
  final int limit;
  final int totalPages;
  final bool hasNextPage;
  final bool hasPrevPage;

  const VisitorPagination({
    this.total = 0,
    this.page = 1,
    this.limit = 10,
    this.totalPages = 1,
    this.hasNextPage = false,
    this.hasPrevPage = false,
  });

  factory VisitorPagination.fromJson(Map<String, dynamic> json) {
    return VisitorPagination(
      total: (json['total'] as num?)?.toInt() ?? 0,
      page: (json['page'] as num?)?.toInt() ?? 1,
      limit: (json['limit'] as num?)?.toInt() ?? 10,
      totalPages: (json['totalPages'] as num?)?.toInt() ?? 1,
      hasNextPage: json['hasNextPage'] == true,
      hasPrevPage: json['hasPrevPage'] == true,
    );
  }
}

class VisitorHistorySummary {
  final int total;
  final int insideNow;
  final int pending;
  final int approved;
  final int checkedOut;
  final int denied;
  final int avgDurationMinutes;

  const VisitorHistorySummary({
    this.total = 0,
    this.insideNow = 0,
    this.pending = 0,
    this.approved = 0,
    this.checkedOut = 0,
    this.denied = 0,
    this.avgDurationMinutes = 0,
  });

  factory VisitorHistorySummary.fromJson(Map<String, dynamic> json) {
    return VisitorHistorySummary(
      total: (json['total'] as num?)?.toInt() ?? 0,
      insideNow: (json['insideNow'] as num?)?.toInt() ?? 0,
      pending: (json['pending'] as num?)?.toInt() ?? 0,
      approved: (json['approved'] as num?)?.toInt() ?? 0,
      checkedOut: (json['checkedOut'] as num?)?.toInt() ?? 0,
      denied: (json['denied'] as num?)?.toInt() ?? 0,
      avgDurationMinutes: (json['avgDurationMinutes'] as num?)?.toInt() ?? 0,
    );
  }
}

class VisitorHistoryPage {
  final List<VisitorLogItem> items;
  final VisitorPagination pagination;
  final VisitorHistorySummary summary;

  const VisitorHistoryPage({
    required this.items,
    required this.pagination,
    required this.summary,
  });
}

class QrPassData {
  final String visitorId;
  final String passCode;
  final String qrToken;
  final String qrData;
  final String qrExpiresAt;

  const QrPassData({
    required this.visitorId,
    required this.passCode,
    required this.qrToken,
    required this.qrData,
    required this.qrExpiresAt,
  });

  factory QrPassData.fromJson(Map<String, dynamic> json) {
    return QrPassData(
      visitorId: (json['visitorId'] ?? '').toString(),
      passCode: (json['passCode'] ?? '').toString(),
      qrToken: (json['qrToken'] ?? '').toString(),
      qrData: (json['qrData'] ?? '').toString(),
      qrExpiresAt: (json['qrExpiresAt'] ?? '').toString(),
    );
  }
}
