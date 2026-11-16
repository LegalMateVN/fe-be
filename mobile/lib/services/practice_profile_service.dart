import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../models/lawyer.dart';
import '../models/practice_profile.dart';
import 'core/api_exception.dart';

// A file picked for upload, named as on the phone.
typedef PracticeFile = ({String name, Uint8List bytes});

// The lawyer's practice profile, as the profile part of
// frontend/services/lawyer.service.ts (backend LawyerMeController). Every
// change answers the whole profile, except the plain document upload and
// delete: the caller loads the profile again after those.
class PracticeProfileService {
  PracticeProfileService(this._dio);

  final Dio _dio;

  static const _path = '/lawyers/me';
  static const _update = '$_path/credential-update';

  static MyPracticeProfile _profile(Response<Map<String, dynamic>> response) =>
      MyPracticeProfile.fromJson(
        response.data!['data'] as Map<String, dynamic>,
      );

  Future<MyPracticeProfile> profile() => guardApi(() async {
    return _profile(await _dio.get<Map<String, dynamic>>(_path));
  });

  Future<MyPracticeProfile> updateInfo(PracticeInfoInput input) =>
      guardApi(() async {
        return _profile(
          await _dio.patch<Map<String, dynamic>>(_path, data: input.toJson()),
        );
      });

  Future<MyPracticeProfile> addExperience(ExperienceInput input) =>
      guardApi(() async {
        return _profile(
          await _dio.post<Map<String, dynamic>>(
            '$_path/experiences',
            data: input.toJson(),
          ),
        );
      });

  Future<MyPracticeProfile> updateExperience(int id, ExperienceInput input) =>
      guardApi(() async {
        return _profile(
          await _dio.patch<Map<String, dynamic>>(
            '$_path/experiences/$id',
            data: input.toJson(),
          ),
        );
      });

  Future<MyPracticeProfile> deleteExperience(int id) => guardApi(() async {
    return _profile(
      await _dio.delete<Map<String, dynamic>>('$_path/experiences/$id'),
    );
  });

  Future<void> uploadDocument(LawyerDocumentType type, PracticeFile file) =>
      guardApi(() async {
        await _dio.post<Map<String, dynamic>>(
          '$_path/documents',
          data: _documentForm(type, file),
        );
      });

  Future<void> deleteDocument(int id) => guardApi(() async {
    await _dio.delete<Map<String, dynamic>>('$_path/documents/$id');
  });

  // A 5-minute signed link: asked for right before opening the file.
  Future<String> documentViewUrl(int id) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '$_path/documents/$id/view-url',
    );
    return (response.data!['data'] as Map<String, dynamic>)['url'] as String;
  });

  // Refused (400) with data.missingRequirements while something is missing.
  Future<MyPracticeProfile> submit() => guardApi(() async {
    return _profile(await _dio.post<Map<String, dynamic>>('$_path/submit'));
  });

  // ---- Credential update request (approved lawyers) ----

  Future<MyPracticeProfile> startCredentialUpdate() => guardApi(() async {
    return _profile(await _dio.post<Map<String, dynamic>>(_update));
  });

  // Only the keys given change: the proposed certificate number / bar
  // association, or which documents / entries the request replaces.
  Future<MyPracticeProfile> updateCredentialUpdate({
    Credentials? credentials,
    List<int>? supersedeDocumentIds,
    List<int>? supersedeExperienceIds,
  }) => guardApi(() async {
    return _profile(
      await _dio.patch<Map<String, dynamic>>(
        _update,
        data: {
          if (credentials case final c?) ...{
            'licenseNumber': c.licenseNumber,
            'barAssociation': c.barAssociation,
          },
          'supersedeDocumentIds': ?supersedeDocumentIds,
          'supersedeExperienceIds': ?supersedeExperienceIds,
        },
      ),
    );
  });

  Future<MyPracticeProfile> uploadCredentialDocument(
    LawyerDocumentType type,
    PracticeFile file,
  ) => guardApi(() async {
    return _profile(
      await _dio.post<Map<String, dynamic>>(
        '$_update/documents',
        data: _documentForm(type, file),
      ),
    );
  });

  Future<MyPracticeProfile> deleteCredentialDocument(int id) =>
      guardApi(() async {
        return _profile(
          await _dio.delete<Map<String, dynamic>>('$_update/documents/$id'),
        );
      });

  Future<MyPracticeProfile> addCredentialExperience(ExperienceInput input) =>
      guardApi(() async {
        return _profile(
          await _dio.post<Map<String, dynamic>>(
            '$_update/experiences',
            data: input.toJson(),
          ),
        );
      });

  Future<MyPracticeProfile> deleteCredentialExperience(int id) =>
      guardApi(() async {
        return _profile(
          await _dio.delete<Map<String, dynamic>>('$_update/experiences/$id'),
        );
      });

  Future<MyPracticeProfile> submitCredentialUpdate() => guardApi(() async {
    return _profile(await _dio.post<Map<String, dynamic>>('$_update/submit'));
  });

  Future<MyPracticeProfile> cancelCredentialUpdate() => guardApi(() async {
    return _profile(await _dio.delete<Map<String, dynamic>>(_update));
  });

  // GET /lawyers/me/preview: the public page as clients get it, before
  // approval too, and whether clients can find it yet.
  Future<({LawyerProfile lawyer, bool isListed})> preview() =>
      guardApi(() async {
        final response = await _dio.get<Map<String, dynamic>>('$_path/preview');
        final data = response.data!['data'] as Map<String, dynamic>;
        return (
          lawyer: LawyerProfile.fromJson(data),
          isListed: data['isListed'] as bool? ?? false,
        );
      });

  static FormData _documentForm(LawyerDocumentType type, PracticeFile file) =>
      FormData()
        ..fields.add(MapEntry('type', type.wire))
        ..files.add(
          MapEntry(
            'file',
            MultipartFile.fromBytes(
              file.bytes,
              filename: file.name,
              contentType: DioMediaType.parse(
                documentMimeType(file.name) ?? 'application/octet-stream',
              ),
            ),
          ),
        );
}

// What the backend takes for a credential document (LawyerDocumentService
// checks the bytes again), by extension.
const documentExtensions = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];
const documentMaxBytes = 10 * 1024 * 1024;

String? documentMimeType(String fileName) {
  final dot = fileName.lastIndexOf('.');
  final extension = dot < 0 ? '' : fileName.substring(dot + 1).toLowerCase();
  return switch (extension) {
    'pdf' => 'application/pdf',
    'jpg' || 'jpeg' => 'image/jpeg',
    'png' => 'image/png',
    'webp' => 'image/webp',
    _ => null,
  };
}
