class IncidentItem {
  final String id;
  final String title;
  final String description;
  final String category;
  final String severity;
  final String location;
  final String status;
  final String resolutionNotes;
  final String createdAt;

  const IncidentItem({
    required this.id,
    required this.title,
    required this.description,
    this.category = 'suspicious_activity',
    this.severity = 'medium',
    this.location = 'Main Gate',
    this.status = 'open',
    this.resolutionNotes = '',
    this.createdAt = '',
  });

  factory IncidentItem.fromJson(Map<String, dynamic> json) {
    return IncidentItem(
      id: (json['_id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      category: (json['category'] ?? 'suspicious_activity').toString(),
      severity: (json['severity'] ?? 'medium').toString(),
      location: (json['location'] ?? 'Main Gate').toString(),
      status: (json['status'] ?? 'open').toString(),
      resolutionNotes: (json['resolutionNotes'] ?? '').toString(),
      createdAt: (json['createdAt'] ?? '').toString(),
    );
  }
}
