import 'visitor_model.dart';

class SearchResultItem {
  final String id;
  final String module;
  final String title;
  final String subtitle;
  final String status;

  const SearchResultItem({
    required this.id,
    required this.module,
    required this.title,
    required this.subtitle,
    this.status = '',
  });

  factory SearchResultItem.fromJson(Map<String, dynamic> json) {
    return SearchResultItem(
      id: (json['id'] ?? '').toString(),
      module: (json['module'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      subtitle: (json['subtitle'] ?? '').toString(),
      status: (json['status'] ?? '').toString(),
    );
  }
}

class GlobalSearchPage {
  final List<SearchResultItem> items;
  final VisitorPagination pagination;
  final List<String> suggestions;

  const GlobalSearchPage({
    this.items = const [],
    this.pagination = const VisitorPagination(),
    this.suggestions = const [],
  });
}
