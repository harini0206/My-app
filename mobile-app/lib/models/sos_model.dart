class SosAlertItem {
  final String id;
  final String reporterName;
  final String reporterRole;
  final String unitNumber;
  final String emergencyType;
  final String notes;
  final String status;
  final String triggeredAt;
  final bool locationGranted;
  final String addressLabel;
  final int recipientCount;

  const SosAlertItem({
    required this.id,
    required this.reporterName,
    required this.reporterRole,
    required this.unitNumber,
    required this.emergencyType,
    this.notes = '',
    this.status = 'active',
    this.triggeredAt = '',
    this.locationGranted = false,
    this.addressLabel = '',
    this.recipientCount = 0,
  });

  factory SosAlertItem.fromJson(Map<String, dynamic> json) {
    final loc = (json['location'] as Map<String, dynamic>?) ?? const {};
    final recipients = json['notifiedRecipients'] as List<dynamic>? ?? const [];
    return SosAlertItem(
      id: (json['_id'] ?? '').toString(),
      reporterName: (json['reporterName'] ?? '').toString(),
      reporterRole: (json['reporterRole'] ?? '').toString(),
      unitNumber: (json['unitNumber'] ?? '').toString(),
      emergencyType: (json['emergencyType'] ?? 'security').toString(),
      notes: (json['notes'] ?? '').toString(),
      status: (json['status'] ?? 'active').toString(),
      triggeredAt: (json['triggeredAt'] ?? json['createdAt'] ?? '').toString(),
      locationGranted: loc['permissionGranted'] == true,
      addressLabel: (loc['addressLabel'] ?? '').toString(),
      recipientCount: recipients.length,
    );
  }
}
