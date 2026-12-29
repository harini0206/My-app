import 'visitor_model.dart';

class DirectoryPrivacy {
  final bool listed;
  final bool showPhone;
  final bool showEmail;
  final bool showBlock;

  const DirectoryPrivacy({
    this.listed = true,
    this.showPhone = false,
    this.showEmail = false,
    this.showBlock = true,
  });

  factory DirectoryPrivacy.fromJson(Map<String, dynamic> json) {
    return DirectoryPrivacy(
      listed: json['listed'] != false,
      showPhone: json['showPhone'] == true,
      showEmail: json['showEmail'] == true,
      showBlock: json['showBlock'] != false,
    );
  }

  DirectoryPrivacy copyWith({
    bool? listed,
    bool? showPhone,
    bool? showEmail,
    bool? showBlock,
  }) {
    return DirectoryPrivacy(
      listed: listed ?? this.listed,
      showPhone: showPhone ?? this.showPhone,
      showEmail: showEmail ?? this.showEmail,
      showBlock: showBlock ?? this.showBlock,
    );
  }
}

class DirectoryEntry {
  final String id;
  final String name;
  final String unitNumber;
  final String block;
  final String? phone;
  final String? email;

  const DirectoryEntry({
    required this.id,
    required this.name,
    required this.unitNumber,
    this.block = '',
    this.phone,
    this.email,
  });

  factory DirectoryEntry.fromJson(Map<String, dynamic> json) {
    return DirectoryEntry(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      unitNumber: (json['unitNumber'] ?? '').toString(),
      block: (json['block'] ?? '').toString(),
      phone: json['phone'] as String?,
      email: json['email'] as String?,
    );
  }
}

class DirectoryPage {
  final List<DirectoryEntry> items;
  final VisitorPagination pagination;

  const DirectoryPage({
    this.items = const [],
    this.pagination = const VisitorPagination(),
  });
}
