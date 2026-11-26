import {
  ExperienceType,
  LawyerDocumentType,
  VerificationStatus,
} from './enums/lawyer.enums';
import {
  canEditProfile,
  canRequestCredentialUpdate,
  changedProfileFields,
  checkCredentialUpdate,
  CredentialUpdateCheckInput,
  canManageDocuments,
  ProfileFields,
  canManageExperiences,
  canReview,
  canSubmitForReview,
  findMissingRequirements,
  needsWorkAddress,
  SubmissionCheckInput,
} from './lawyer-verification.rules';

const { DRAFT, PENDING, APPROVED, REJECTED } = VerificationStatus;

describe('lawyer verification rules', () => {
  describe('status permissions', () => {
    // Approved: every change goes through an update request, even the bio.
    it.each([
      [DRAFT, true],
      [PENDING, false],
      [APPROVED, false],
      [REJECTED, true],
    ])(
      'canEditProfile / canManageDocuments / canManageExperiences / canSubmitForReview(%s) = %s',
      (status, expected) => {
        expect(canEditProfile(status)).toBe(expected);
        expect(canManageDocuments(status)).toBe(expected);
        expect(canManageExperiences(status)).toBe(expected);
        expect(canSubmitForReview(status)).toBe(expected);
      },
    );

    it.each([
      [ExperienceType.WORK, null, true],
      [ExperienceType.WORK, '2020-12-31', false],
      [ExperienceType.EDUCATION, null, false],
    ])('needsWorkAddress(%s, toDate %s) = %s', (type, toDate, expected) => {
      expect(needsWorkAddress(type, toDate)).toBe(expected);
    });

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

  describe('credential updates', () => {
    it.each([
      [DRAFT, false],
      [PENDING, false],
      [APPROVED, true],
      [REJECTED, false],
    ])('canRequestCredentialUpdate(%s) = %s', (status, expected) => {
      expect(canRequestCredentialUpdate(status)).toBe(expected);
    });

    const { LICENSE, BAR_CARD, ID_CARD } = LawyerDocumentType;
    const fields: ProfileFields = {
      bio: 'Luật sư đất đai',
      yearsOfExperience: 5,
      licenseNumber: 'LS-1',
      barAssociation: 'Đoàn LS Hà Nội',
      lawFirm: null,
      province: 'Hà Nội',
      practiceAreaIds: [1, 2],
    };
    const unchanged: CredentialUpdateCheckInput = {
      current: fields,
      proposed: fields,
      activeDocuments: [
        { id: 1, type: LICENSE },
        { id: 2, type: BAR_CARD },
      ],
      supersedeDocumentIds: [],
      newDocumentTypes: [],
      activeExperienceIds: [10, 11],
      supersedeExperienceIds: [],
      newExperienceCount: 0,
    };

    it('reports no changes for an untouched draft', () => {
      expect(checkCredentialUpdate(unchanged)).toEqual({
        hasChanges: false,
        missingRequirements: [],
      });
    });

    it('accepts a new license number', () => {
      expect(
        checkCredentialUpdate({
          ...unchanged,
          proposed: { ...unchanged.proposed, licenseNumber: 'LS-2' },
        }),
      ).toEqual({ hasChanges: true, missingRequirements: [] });
    });

    it.each<[string, Partial<ProfileFields>]>([
      ['the bio', { bio: 'Luật sư hôn nhân gia đình' }],
      ['the years of experience', { yearsOfExperience: 50 }],
      ['the law firm', { lawFirm: 'Công ty Luật ABC' }],
      ['the province', { province: 'TP. Hồ Chí Minh' }],
      ['the practice areas', { practiceAreaIds: [1, 3] }],
    ])('counts a change of %s', (_, change) => {
      expect(
        checkCredentialUpdate({
          ...unchanged,
          proposed: { ...fields, ...change },
        }),
      ).toEqual({ hasChanges: true, missingRequirements: [] });
    });

    it('compares practice areas as a set', () => {
      expect(
        changedProfileFields(fields, { ...fields, practiceAreaIds: [2, 1] }),
      ).toEqual([]);
      expect(
        changedProfileFields(fields, {
          ...fields,
          yearsOfExperience: 6,
          practiceAreaIds: [2],
        }),
      ).toEqual(['yearsOfExperience', 'practiceAreaIds']);
    });

    it('refuses an update that would leave the profile without a bio or areas', () => {
      expect(
        checkCredentialUpdate({
          ...unchanged,
          proposed: { ...fields, bio: ' ', practiceAreaIds: [] },
        }).missingRequirements,
      ).toEqual(['bio', 'practiceAreas']);
    });

    it('accepts replacing the license document', () => {
      expect(
        checkCredentialUpdate({
          ...unchanged,
          supersedeDocumentIds: [1],
          newDocumentTypes: [LICENSE],
        }),
      ).toEqual({ hasChanges: true, missingRequirements: [] });
    });

    it('refuses replacing the bar card without a new one', () => {
      expect(
        checkCredentialUpdate({ ...unchanged, supersedeDocumentIds: [2] }),
      ).toEqual({ hasChanges: true, missingRequirements: ['barCardDocument'] });
    });

    it('refuses clearing the license number', () => {
      expect(
        checkCredentialUpdate({
          ...unchanged,
          proposed: { ...unchanged.proposed, licenseNumber: '  ' },
        }).missingRequirements,
      ).toEqual(['licenseNumber']);
    });

    it('counts a new education or work entry as a change', () => {
      expect(
        checkCredentialUpdate({ ...unchanged, newExperienceCount: 1 }),
      ).toEqual({ hasChanges: true, missingRequirements: [] });
    });

    it('counts removing an entry as a change, but not an unknown id', () => {
      expect(
        checkCredentialUpdate({ ...unchanged, supersedeExperienceIds: [11] })
          .hasChanges,
      ).toBe(true);
      expect(
        checkCredentialUpdate({ ...unchanged, supersedeExperienceIds: [99] })
          .hasChanges,
      ).toBe(false);
    });

    it('ignores ids that are not active documents of the profile', () => {
      expect(
        checkCredentialUpdate({ ...unchanged, supersedeDocumentIds: [999] }),
      ).toEqual({ hasChanges: false, missingRequirements: [] });
    });

    it('counts an optional new document as a change', () => {
      expect(
        checkCredentialUpdate({ ...unchanged, newDocumentTypes: [ID_CARD] }),
      ).toEqual({ hasChanges: true, missingRequirements: [] });
    });
  });
});
