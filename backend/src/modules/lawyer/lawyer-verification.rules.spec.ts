import { LawyerDocumentType, VerificationStatus } from './enums/lawyer.enums';
import {
  canEditProfile,
  canEditSensitiveFields,
  canManageDocuments,
  canReview,
  canSubmitForReview,
  findMissingRequirements,
  SubmissionCheckInput,
} from './lawyer-verification.rules';

const { DRAFT, PENDING, APPROVED, REJECTED } = VerificationStatus;

describe('lawyer verification rules', () => {
  describe('status permissions', () => {
    it.each([
      [DRAFT, true],
      [PENDING, false],
      [APPROVED, true],
      [REJECTED, true],
    ])('canEditProfile(%s) = %s', (status, expected) => {
      expect(canEditProfile(status)).toBe(expected);
    });

    it.each([
      [DRAFT, true],
      [PENDING, false],
      [APPROVED, false],
      [REJECTED, true],
    ])(
      'canEditSensitiveFields / canManageDocuments / canSubmitForReview(%s) = %s',
      (status, expected) => {
        expect(canEditSensitiveFields(status)).toBe(expected);
        expect(canManageDocuments(status)).toBe(expected);
        expect(canSubmitForReview(status)).toBe(expected);
      },
    );

    it.each([
      [DRAFT, false],
      [PENDING, true],
      [APPROVED, false],
      [REJECTED, false],
    ])('canReview(%s) = %s', (status, expected) => {
      expect(canReview(status)).toBe(expected);
    });
  });

  describe('findMissingRequirements', () => {
    const complete: SubmissionCheckInput = {
      bio: 'Luật sư 8 năm kinh nghiệm tranh chấp đất đai',
      yearsOfExperience: 8,
      licenseNumber: '12345/TP/LS-CCHN',
      barAssociation: 'Đoàn Luật sư TP. Hồ Chí Minh',
      practiceAreaCount: 2,
      documentTypes: [LawyerDocumentType.LICENSE, LawyerDocumentType.BAR_CARD],
    };

    it('returns nothing for a complete profile', () => {
      expect(findMissingRequirements(complete)).toEqual([]);
    });

    it('accepts 0 years of experience (a newly licensed lawyer)', () => {
      expect(
        findMissingRequirements({ ...complete, yearsOfExperience: 0 }),
      ).toEqual([]);
    });

    it('treats whitespace-only text as missing', () => {
      expect(
        findMissingRequirements({
          ...complete,
          bio: '   ',
          licenseNumber: ' ',
        }),
      ).toEqual(['bio', 'licenseNumber']);
    });

    it('lists every missing item of an empty draft', () => {
      expect(
        findMissingRequirements({
          bio: null,
          yearsOfExperience: null,
          licenseNumber: null,
          barAssociation: null,
          practiceAreaCount: 0,
          documentTypes: [],
        }),
      ).toEqual([
        'bio',
        'yearsOfExperience',
        'licenseNumber',
        'barAssociation',
        'practiceAreas',
        'licenseDocument',
        'barCardDocument',
      ]);
    });

    it('requires both the license and the bar card; other documents do not count', () => {
      expect(
        findMissingRequirements({
          ...complete,
          documentTypes: [LawyerDocumentType.ID_CARD, LawyerDocumentType.OTHER],
        }),
      ).toEqual(['licenseDocument', 'barCardDocument']);
    });
  });
});
