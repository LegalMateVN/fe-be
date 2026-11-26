import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/account.dart';
import 'package:legalmate/models/lawyer.dart';
import 'package:legalmate/models/practice_profile.dart';
import 'package:legalmate/services/practice_profile_service.dart';

import '../support/fakes_lawyer_area.dart';

void main() {
  test('reads GET /lawyers/me with its permissions and checklist', () {
    final profile = MyPracticeProfile.fromJson(
      practiceProfileJson(
        missingRequirements: ['bio', 'barCardDocument', 'somethingNew'],
      ),
    );
    expect(profile.verificationStatus, VerificationStatus.draft);
    expect(profile.licenseNumber, '12345/TP/LS-CCHN');
    expect(profile.practiceAreas.single.id, 1);
    expect(profile.experiences.single.type, ExperienceType.work);
    expect(
      profile.documentsOf(LawyerDocumentType.barCard).single.isImage,
      true,
    );
    // A requirement the app doesn't know yet is skipped, not a crash.
    expect(profile.missingRequirements, [
      ProfileRequirement.bio,
      ProfileRequirement.barCardDocument,
    ]);
    expect(profile.permissions.canSubmitForReview, isTrue);
    expect(profile.permissions.canRequestCredentialUpdate, isFalse);
    expect(profile.credentialUpdate, isNull);
  });

  test('reads a credential update, old → new', () {
    final update = MyPracticeProfile.fromJson(
      practiceProfileJson(
        verificationStatus: 'approved',
        credentialUpdate: credentialUpdateJson(
          status: 'pending',
          licenseNumber: '99999/TP/LS-CCHN',
          supersededDocuments: [lawyerDocumentJson()],
          newDocuments: [lawyerDocumentJson(id: 40, fileName: 'moi.pdf')],
          newExperiences: [experienceJson(id: 41)],
        ),
      ),
    ).credentialUpdate!;
    expect(update.isPending, isTrue);
    expect(update.status.isOpen, isTrue);
    expect(update.previous.licenseNumber, '12345/TP/LS-CCHN');
    expect(update.proposed.licenseNumber, '99999/TP/LS-CCHN');
    expect(update.supersededDocuments.single.id, 11);
    expect(update.newDocuments.single.fileName, 'moi.pdf');
    expect(update.newExperiences.single.id, 41);
  });

  test('document types round-trip the backend names', () {
    for (final type in LawyerDocumentType.values) {
      expect(LawyerDocumentType.parse(type.wire), type);
    }
    expect(LawyerDocumentType.license.required, isTrue);
    expect(LawyerDocumentType.idCard.required, isFalse);
  });

  test('sends every field, null clearing it; areas compare as a set', () {
    const input = PracticeInfoInput(
      bio: 'Bio',
      yearsOfExperience: 3,
      licenseNumber: 'A1',
      barAssociation: null,
      lawFirm: null,
      province: 'Hanoi',
      practiceAreaIds: [1, 2],
    );
    expect(input.toJson(), containsPair('licenseNumber', 'A1'));
    expect(input.toJson(), containsPair('barAssociation', null));
    expect(input.toJson(), containsPair('practiceAreaIds', [1, 2]));

    const reordered = PracticeInfoInput(
      bio: 'Bio',
      yearsOfExperience: 3,
      licenseNumber: 'A1',
      barAssociation: null,
      lawFirm: null,
      province: 'Hanoi',
      practiceAreaIds: [2, 1],
    );
    expect(reordered, input);
    expect(reordered.hashCode, input.hashCode);
  });

  test('an update request reads every field of the profile', () {
    final update = CredentialUpdate.fromJson({
      'id': 1,
      'status': 'draft',
      'previous': {'licenseNumber': 'A1', 'yearsOfExperience': 5},
      'proposed': {
        'licenseNumber': 'A1',
        'yearsOfExperience': 50,
        'practiceAreas': [
          {'id': 3, 'name': 'Đất đai', 'nameEn': 'Land'},
        ],
      },
    });
    expect(update.previous.yearsOfExperience, 5);
    expect(update.proposed.yearsOfExperience, 50);
    expect(update.proposed.practiceAreas.single.label('en'), 'Land');
    expect(update.proposed.toInput().practiceAreaIds, [3]);
  });

  test('an education entry never carries an address', () {
    const input = ExperienceInput(
      type: ExperienceType.education,
      title: 'LLB',
      organization: 'HCMC University of Law',
      address: 'stale',
    );
    expect(input.toJson()['address'], isNull);
    expect(needsWorkAddress(ExperienceType.work, null), isTrue);
    expect(needsWorkAddress(ExperienceType.work, '2020-01-01'), isFalse);
    expect(needsWorkAddress(ExperienceType.education, null), isFalse);
  });

  test('accepts the document types the backend takes', () {
    expect(documentMimeType('scan.PDF'), 'application/pdf');
    expect(documentMimeType('the.jpeg'), 'image/jpeg');
    expect(documentMimeType('a.webp'), 'image/webp');
    expect(documentMimeType('contract.docx'), isNull);
    expect(documentMimeType('noextension'), isNull);
  });
}
