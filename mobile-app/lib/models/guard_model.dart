class GuardShiftItem {
  final String id;
  final String gateLocation;
  final String shiftType;
  final String status;
  final String startTime;
  final String endTime;
  final String notes;

  const GuardShiftItem({
    required this.id,
    required this.gateLocation,
    required this.shiftType,
    required this.status,
    required this.startTime,
    required this.endTime,
    this.notes = '',
  });

  factory GuardShiftItem.fromJson(Map<String, dynamic> json) {
    return GuardShiftItem(
      id: (json['_id'] ?? '').toString(),
      gateLocation: (json['gateLocation'] ?? 'Main Gate').toString(),
      shiftType: (json['shiftType'] ?? 'morning').toString(),
      status: (json['status'] ?? 'scheduled').toString(),
      startTime: (json['startTime'] ?? '').toString(),
      endTime: (json['endTime'] ?? '').toString(),
      notes: (json['notes'] ?? '').toString(),
    );
  }
}

class GuardActivityItem {
  final String id;
  final String action;
  final String details;
  final String gateLocation;
  final String createdAt;

  const GuardActivityItem({
    required this.id,
    required this.action,
    required this.details,
    this.gateLocation = 'Main Gate',
    this.createdAt = '',
  });

  factory GuardActivityItem.fromJson(Map<String, dynamic> json) {
    return GuardActivityItem(
      id: (json['_id'] ?? '').toString(),
      action: (json['action'] ?? '').toString(),
      details: (json['details'] ?? '').toString(),
      gateLocation: (json['gateLocation'] ?? 'Main Gate').toString(),
      createdAt: (json['createdAt'] ?? '').toString(),
    );
  }
}
