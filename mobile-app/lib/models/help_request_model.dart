class HelpResponseItem {
  final String responderName;
  final String unitNumber;
  final String message;

  const HelpResponseItem({
    required this.responderName,
    this.unitNumber = '',
    required this.message,
  });

  factory HelpResponseItem.fromJson(Map<String, dynamic> json) {
    return HelpResponseItem(
      responderName: (json['responderName'] ?? '').toString(),
      unitNumber: (json['unitNumber'] ?? '').toString(),
      message: (json['message'] ?? '').toString(),
    );
  }
}

class HelpRequestItem {
  final String id;
  final String referenceNumber;
  final String kind;
  final String title;
  final String description;
  final String category;
  final String unitNumber;
  final String availability;
  final String status;
  final String creatorId;
  final List<HelpResponseItem> responses;

  const HelpRequestItem({
    required this.id,
    required this.referenceNumber,
    this.kind = 'request',
    required this.title,
    required this.description,
    this.category = 'errands',
    this.unitNumber = '',
    this.availability = 'Flexible',
    this.status = 'open',
    this.creatorId = '',
    this.responses = const [],
  });

  factory HelpRequestItem.fromJson(Map<String, dynamic> json) {
    final createdBy = json['createdBy'];
    final creatorId = createdBy is Map<String, dynamic>
        ? (createdBy['_id'] ?? createdBy['id'] ?? '').toString()
        : (createdBy ?? '').toString();
    final rawResponses = json['responses'] as List<dynamic>? ?? const [];

    return HelpRequestItem(
      id: (json['_id'] ?? '').toString(),
      referenceNumber: (json['referenceNumber'] ?? '').toString(),
      kind: (json['kind'] ?? 'request').toString(),
      title: (json['title'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      category: (json['category'] ?? 'errands').toString(),
      unitNumber: (json['unitNumber'] ?? '').toString(),
      availability: (json['availability'] ?? 'Flexible').toString(),
      status: (json['status'] ?? 'open').toString(),
      creatorId: creatorId,
      responses: rawResponses
          .map((e) => HelpResponseItem.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}
