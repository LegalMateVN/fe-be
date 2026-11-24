import 'dart:typed_data';

import 'package:dio/dio.dart';

import 'core/api_exception.dart';

// The VAT invoices (as frontend/services/invoice.service.ts). The PDF is
// public by its lookup code — the code printed on it — so it works the same
// signed in or not.
class InvoiceService {
  InvoiceService(this._dio);

  final Dio _dio;

  Future<Uint8List> pdf(String lookupCode) => guardApi(() async {
    final response = await _dio.get<List<int>>(
      '/invoices/lookup/${Uri.encodeComponent(lookupCode)}/pdf',
      options: Options(responseType: ResponseType.bytes),
    );
    return Uint8List.fromList(response.data!);
  });
}
