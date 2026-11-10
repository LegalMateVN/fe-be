// A page of a list endpoint: `data` is the items, `meta` the paging
// (frontend/types/pagination.ts).
class Paged<T> {
  const Paged({
    required this.items,
    required this.page,
    required this.totalPages,
    required this.total,
  });

  final List<T> items;
  final int page;
  final int totalPages;
  final int total;

  bool get hasMore => page < totalPages;

  factory Paged.fromEnvelope(
    Map<String, dynamic> body,
    T Function(Map<String, dynamic>) item,
  ) {
    final meta = body['meta'] as Map<String, dynamic>? ?? const {};
    final items = (body['data'] as List? ?? const [])
        .map((json) => item(json as Map<String, dynamic>))
        .toList();
    return Paged(
      items: items,
      page: (meta['page'] as num?)?.toInt() ?? 1,
      totalPages: (meta['totalPages'] as num?)?.toInt() ?? 1,
      total: (meta['total'] as num?)?.toInt() ?? items.length,
    );
  }
}
