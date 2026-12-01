import { ConflictException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { LawyerDocument } from 'src/modules/lawyer/entities/lawyer-document.entity';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { LawyerVerificationRequest } from 'src/modules/lawyer/entities/lawyer-verification-request.entity';
import {
  LawyerDocumentType,
  VerificationRequestStatus,
  VerificationRequestType,
} from 'src/modules/lawyer/enums/lawyer.enums';
import { LawyerCredentialUpdateService } from 'src/modules/lawyer/lawyer-credential-update.service';
import { LawyerModule } from 'src/modules/lawyer/lawyer.module';
import { LawyerProfileService } from 'src/modules/lawyer/lawyer-profile.service';
import { PracticeArea } from 'src/modules/practice-area/entities/practice-area.entity';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource } from 'typeorm';
import { ConsultationFixtures, TestLawyer } from './consultation-fixtures';

// An approved lawyer changes nothing of the practice profile directly — not
// even the bio or the years of experience: every change is an update
// request an admin approves (phase2-data-model.md §5).
//
//   npm run test:e2e -- lawyer-profile-update
describe('Lawyer profile updates (database)', () => {
  const fixtures = new ConsultationFixtures('profile-update-test', [
    LawyerModule,
  ]);
  let dataSource: DataSource;
  let profiles: LawyerProfileService;
  let updates: LawyerCredentialUpdateService;
  let areas: PracticeArea[];
  let admin: User;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    profiles = fixtures.moduleRef.get(LawyerProfileService);
    updates = fixtures.moduleRef.get(LawyerCredentialUpdateService);
    areas = await dataSource.manager.find(PracticeArea, {
      where: { isActive: true },
      order: { id: 'ASC' },
      take: 2,
    });
    admin = await fixtures.createUser(Role.ADMIN);
  });

  afterAll(() => fixtures.cleanUp());

  // A complete approved profile: what the first review accepted.
  async function approvedLawyer(): Promise<TestLawyer> {
    const lawyer = await fixtures.createLawyer({
      bio: 'Luật sư đất đai',
      yearsOfExperience: 5,
      licenseNumber: `LS-${Date.now()}-${Math.random()}`,
      barAssociation: 'Đoàn Luật sư Hà Nội',
      province: 'Hà Nội',
      practiceAreas: [areas[0]],
    });
    for (const type of [
      LawyerDocumentType.LICENSE,
      LawyerDocumentType.BAR_CARD,
    ]) {
      await dataSource.manager.insert(LawyerDocument, {
        lawyerProfileId: lawyer.profile.id,
        type,
        objectKey: `test/${lawyer.profile.id}/${type}-${Math.random()}`,
        fileName: `${type}.pdf`,
        mimeType: 'application/pdf',
        size: 1000,
      });
    }
    return lawyer;
  }

  async function live(lawyer: TestLawyer): Promise<LawyerProfile> {
    return dataSource.manager.findOneOrFail(LawyerProfile, {
      where: { id: lawyer.profile.id },
      relations: { practiceAreas: true },
    });
  }

  it.each([
    ['the years of experience', { yearsOfExperience: 50 }],
    ['the bio', { bio: 'Luật sư giỏi nhất Việt Nam' }],
    ['the province', { province: 'TP. Hồ Chí Minh' }],
    ['the law firm', { lawFirm: 'Công ty Luật ABC' }],
  ])('refuses editing %s directly once approved', async (_, change) => {
    const lawyer = await approvedLawyer();
    await expect(profiles.updateMine(lawyer.user.id, change)).rejects.toThrow(
      ConflictException,
    );
  });

  it('refuses editing the practice areas directly once approved', async () => {
    const lawyer = await approvedLawyer();
    await expect(
      profiles.updateMine(lawyer.user.id, {
        practiceAreaIds: areas.map((area) => area.id),
      }),
    ).rejects.toThrow(ConflictException);
    expect((await live(lawyer)).practiceAreas.map((a) => a.id)).toEqual([
      areas[0].id,
    ]);
  });

  it('applies the profile fields only once an admin approves', async () => {
    const lawyer = await approvedLawyer();
    await updates.start(lawyer.user.id);
    const draft = await updates.updateDraft(lawyer.user.id, {
      bio: 'Luật sư hôn nhân gia đình',
      yearsOfExperience: 12,
      lawFirm: 'Công ty Luật ABC',
      practiceAreaIds: [areas[1].id, areas[0].id],
    });
    expect(draft.credentialUpdate?.proposed).toMatchObject({
      bio: 'Luật sư hôn nhân gia đình',
      yearsOfExperience: 12,
      lawFirm: 'Công ty Luật ABC',
      province: 'Hà Nội',
      practiceAreas: [{ id: areas[1].id }, { id: areas[0].id }],
    });
    expect(draft.credentialUpdate?.previous.yearsOfExperience).toBe(5);
    expect(draft.credentialUpdate?.hasChanges).toBe(true);

    const pending = await updates.submit(lawyer.user.id);
    expect(pending.credentialUpdate?.status).toBe('pending');
    // Still the approved values while the admin decides.
    expect(pending.yearsOfExperience).toBe(5);
    expect(pending.bio).toBe('Luật sư đất đai');

    await updates.approve(lawyer.profile.id, admin.id);
    const after = await live(lawyer);
    expect(after.bio).toBe('Luật sư hôn nhân gia đình');
    expect(after.yearsOfExperience).toBe(12);
    expect(after.lawFirm).toBe('Công ty Luật ABC');
    expect(after.province).toBe('Hà Nội');
    expect(after.practiceAreas.map((area) => area.id).sort()).toEqual(
      areas.map((area) => area.id).sort(),
    );
    // The decided request still shows what it changed.
    const mine = await profiles.getMine(lawyer.user.id);
    expect(mine.credentialUpdate?.previous.yearsOfExperience).toBe(5);
    expect(mine.credentialUpdate?.proposed.yearsOfExperience).toBe(12);
  });

  it('leaves the profile as it was when the admin rejects', async () => {
    const lawyer = await approvedLawyer();
    await updates.start(lawyer.user.id);
    await updates.updateDraft(lawyer.user.id, { yearsOfExperience: 50 });
    await updates.submit(lawyer.user.id);
    await updates.reject(
      lawyer.profile.id,
      admin.id,
      'Số năm kinh nghiệm không khớp với chứng chỉ.',
    );
    expect((await live(lawyer)).yearsOfExperience).toBe(5);
  });

  it('refuses a request that would empty the bio or the areas', async () => {
    const lawyer = await approvedLawyer();
    await updates.start(lawyer.user.id);
    const draft = await updates.updateDraft(lawyer.user.id, {
      bio: '  ',
      practiceAreaIds: [],
    });
    expect(draft.credentialUpdate?.missingRequirements).toEqual([
      'bio',
      'practiceAreas',
    ]);
    await expect(updates.submit(lawyer.user.id)).rejects.toThrow();
  });

  // Sent before requests covered the whole profile: only the license
  // number and bar association were in it, the rest stays as it is.
  it('approves an older request without touching the other fields', async () => {
    const lawyer = await approvedLawyer();
    const before = await live(lawyer);
    await dataSource.manager.insert(LawyerVerificationRequest, {
      lawyerProfileId: lawyer.profile.id,
      type: VerificationRequestType.UPDATE,
      status: VerificationRequestStatus.PENDING,
      snapshot: {
        name: lawyer.user.name,
        email: lawyer.user.email,
        phone: lawyer.user.phone ?? '',
        bio: before.bio,
        yearsOfExperience: before.yearsOfExperience,
        licenseNumber: before.licenseNumber,
        barAssociation: before.barAssociation,
        lawFirm: before.lawFirm,
        province: before.province,
        practiceAreas: [],
        experiences: [],
        documents: [],
      },
      proposedChanges: {
        licenseNumber: before.licenseNumber,
        barAssociation: 'Đoàn Luật sư TP. Hồ Chí Minh',
        supersedeDocumentIds: [],
        supersedeExperienceIds: [],
      },
    });
    await updates.approve(lawyer.profile.id, admin.id);
    const after = await live(lawyer);
    expect(after.barAssociation).toBe('Đoàn Luật sư TP. Hồ Chí Minh');
    expect(after.bio).toBe(before.bio);
    expect(after.yearsOfExperience).toBe(before.yearsOfExperience);
    expect(after.practiceAreas.map((area) => area.id)).toEqual([areas[0].id]);
  });
});
