class ComplaintItem {
  final String id;
  final String referenceNumber;
  final String type;
  final String title;
  final String description;
  final String category;
  final String status;
  final String adminResponse;
  final String unitNumber;
  final String imageUrl;

  const ComplaintItem({
    required this.id,
    required this.referenceNumber,
    this.type = 'complaint',
    required this.title,
    required this.description,
    this.category = 'maintenance',
    this.status = 'open',
    this.adminResponse = '',
    this.unitNumber = '',
    this.imageUrl = '',
  });

  factory ComplaintItem.fromJson(Map<String, dynamic> json) {
    return ComplaintItem(
      id: (json['_id'] ?? '').toString(),
      referenceNumber: (json['referenceNumber'] ?? '').toString(),
      type: (json['type'] ?? 'complaint').toString(),
      title: (json['title'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      category: (json['category'] ?? 'maintenance').toString(),
      status: (json['status'] ?? 'open').toString(),
      adminResponse: (json['adminResponse'] ?? '').toString(),
      unitNumber: (json['unitNumber'] ?? '').toString(),
      imageUrl: (json['imageUrl'] ?? '').toString(),
    );
  }
}
