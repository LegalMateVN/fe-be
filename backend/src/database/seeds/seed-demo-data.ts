import * as bcrypt from 'bcrypt';
import { AppDataSource } from '../../data-source';

// Demo data for local development and presentations — NOT a migration, so
// it never runs on its own. Fills the home page with approved lawyers.
//
//   npm run seed:demo           (re)create the demo data
//   npm run seed:demo -- --clean   only remove it
//
// Every demo account uses an email ending in DEMO_EMAIL_DOMAIN, and a rerun
// deletes those accounts first (profiles, experiences and review history
// cascade), so the script can be run any number of times and never touches
// real accounts. All demo accounts share DEMO_PASSWORD.
//
// avgRating/reviewCount/completedCount are set directly: the Reviews and
// Consultations tables don't exist yet, so these counters have no rows
// behind them. Remove the demo data once those steps land.

const DEMO_EMAIL_DOMAIN = 'demo.legalmate.vn';
const DEMO_PASSWORD = 'Demo@123';

interface DemoExperience {
  type: 'education' | 'work';
  title: string;
  organization: string;
  fromDate: string | null;
  toDate: string | null;
}

interface DemoLawyer {
  login: string;
  name: string;
  dateOfBirth: string;
  bio: string;
  yearsOfExperience: number;
  barAssociation: string;
  lawFirm: string;
  province: string;
  practiceAreaSlugs: string[];
  avgRating: number;
  reviewCount: number;
  completedCount: number;
  experiences: DemoExperience[];
}

const HCM_BAR = 'Đoàn Luật sư TP. Hồ Chí Minh';
const HN_BAR = 'Đoàn Luật sư TP. Hà Nội';

const LAWYERS: DemoLawyer[] = [
  {
    login: 'nguyen.minh.tuan',
    name: 'Nguyễn Minh Tuấn',
    dateOfBirth: '1980-03-12',
    bio: 'Hơn 18 năm hành nghề trong lĩnh vực đất đai và dân sự. Đã tham gia giải quyết hàng trăm vụ tranh chấp quyền sử dụng đất, hợp đồng chuyển nhượng và thừa kế nhà đất tại TP. Hồ Chí Minh và các tỉnh lân cận.',
    yearsOfExperience: 18,
    barAssociation: HCM_BAR,
    lawFirm: 'Văn phòng Luật sư Minh Tuấn (demo)',
    province: 'TP. Hồ Chí Minh',
    practiceAreaSlugs: ['dat-dai', 'dan-su', 'thua-ke'],
    avgRating: 4.9,
    reviewCount: 128,
    completedCount: 342,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật',
        organization: 'Trường Đại học Luật TP. Hồ Chí Minh',
        fromDate: '1998-09-01',
        toDate: '2002-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư điều hành',
        organization: 'Văn phòng Luật sư Minh Tuấn (demo)',
        fromDate: '2010-01-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'tran.thi.thu.ha',
    name: 'Trần Thị Thu Hà',
    dateOfBirth: '1985-07-25',
    bio: 'Chuyên tư vấn hôn nhân và gia đình: ly hôn thuận tình, ly hôn đơn phương, phân chia tài sản chung và quyền nuôi con. Luôn đặt quyền lợi của thân chủ và con trẻ lên hàng đầu.',
    yearsOfExperience: 12,
    barAssociation: HN_BAR,
    lawFirm: 'Công ty Luật Thu Hà và Cộng sự (demo)',
    province: 'Hà Nội',
    practiceAreaSlugs: ['hon-nhan-gia-dinh', 'thua-ke'],
    avgRating: 4.8,
    reviewCount: 96,
    completedCount: 251,
    experiences: [
      {
        type: 'education',
        title: 'Thạc sĩ Luật Dân sự',
        organization: 'Trường Đại học Luật Hà Nội',
        fromDate: '2009-09-01',
        toDate: '2011-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư thành viên',
        organization: 'Công ty Luật Thu Hà và Cộng sự (demo)',
        fromDate: '2014-03-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'le.hoang.nam',
    name: 'Lê Hoàng Nam',
    dateOfBirth: '1978-11-02',
    bio: 'Luật sư bào chữa trong các vụ án hình sự về kinh tế, ma túy và xâm phạm sở hữu. Từng công tác tại cơ quan tiến hành tố tụng trước khi hành nghề luật sư.',
    yearsOfExperience: 20,
    barAssociation: HCM_BAR,
    lawFirm: 'Công ty Luật Hoàng Nam (demo)',
    province: 'TP. Hồ Chí Minh',
    practiceAreaSlugs: ['hinh-su', 'hanh-chinh'],
    avgRating: 4.9,
    reviewCount: 74,
    completedCount: 188,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật',
        organization: 'Trường Đại học Luật Hà Nội',
        fromDate: '1996-09-01',
        toDate: '2000-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư bào chữa',
        organization: 'Công ty Luật Hoàng Nam (demo)',
        fromDate: '2008-05-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'pham.quynh.anh',
    name: 'Phạm Quỳnh Anh',
    dateOfBirth: '1990-01-18',
    bio: 'Tư vấn pháp lý doanh nghiệp: thành lập công ty, góp vốn, soạn thảo và rà soát hợp đồng thương mại, tái cấu trúc doanh nghiệp. Làm việc thường xuyên với khách hàng là startup và doanh nghiệp vừa và nhỏ.',
    yearsOfExperience: 8,
    barAssociation: HCM_BAR,
    lawFirm: 'Công ty Luật Quỳnh Anh (demo)',
    province: 'TP. Hồ Chí Minh',
    practiceAreaSlugs: ['doanh-nghiep', 'thue', 'so-huu-tri-tue'],
    avgRating: 4.8,
    reviewCount: 63,
    completedCount: 140,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật Kinh tế',
        organization: 'Trường Đại học Kinh tế - Luật, ĐHQG TP. Hồ Chí Minh',
        fromDate: '2008-09-01',
        toDate: '2012-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư tư vấn doanh nghiệp',
        organization: 'Công ty Luật Quỳnh Anh (demo)',
        fromDate: '2017-01-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'vo.duc.thang',
    name: 'Võ Đức Thắng',
    dateOfBirth: '1983-05-09',
    bio: 'Chuyên giải quyết tranh chấp lao động: sa thải trái luật, nợ lương, bảo hiểm xã hội, tai nạn lao động. Hỗ trợ cả người lao động và doanh nghiệp xây dựng nội quy, thỏa ước lao động.',
    yearsOfExperience: 14,
    barAssociation: 'Đoàn Luật sư TP. Đà Nẵng',
    lawFirm: 'Văn phòng Luật sư Đức Thắng (demo)',
    province: 'Đà Nẵng',
    practiceAreaSlugs: ['lao-dong', 'doanh-nghiep'],
    avgRating: 4.7,
    reviewCount: 52,
    completedCount: 133,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật',
        organization: 'Khoa Luật, Đại học Huế',
        fromDate: '2001-09-01',
        toDate: '2005-06-30',
      },
      {
        type: 'work',
        title: 'Trưởng văn phòng',
        organization: 'Văn phòng Luật sư Đức Thắng (demo)',
        fromDate: '2013-07-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'dang.thanh.huong',
    name: 'Đặng Thanh Hương',
    dateOfBirth: '1987-09-30',
    bio: 'Tư vấn và đại diện trong các vụ việc thừa kế, di chúc, phân chia di sản và tranh chấp hợp đồng dân sự. Giải thích pháp luật dễ hiểu, phù hợp với người lớn tuổi.',
    yearsOfExperience: 11,
    barAssociation: 'Đoàn Luật sư TP. Cần Thơ',
    lawFirm: 'Văn phòng Luật sư Thanh Hương (demo)',
    province: 'Cần Thơ',
    practiceAreaSlugs: ['thua-ke', 'dan-su', 'dat-dai'],
    avgRating: 4.7,
    reviewCount: 41,
    completedCount: 97,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật',
        organization: 'Trường Đại học Cần Thơ',
        fromDate: '2005-09-01',
        toDate: '2009-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư',
        organization: 'Văn phòng Luật sư Thanh Hương (demo)',
        fromDate: '2015-02-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'bui.quang.huy',
    name: 'Bùi Quang Huy',
    dateOfBirth: '1986-12-14',
    bio: 'Tập trung vào sở hữu trí tuệ: đăng ký nhãn hiệu, bản quyền phần mềm, xử lý xâm phạm quyền sở hữu công nghiệp trên môi trường thương mại điện tử.',
    yearsOfExperience: 10,
    barAssociation: HN_BAR,
    lawFirm: 'Công ty Luật Quang Huy IP (demo)',
    province: 'Hà Nội',
    practiceAreaSlugs: ['so-huu-tri-tue', 'doanh-nghiep'],
    avgRating: 4.6,
    reviewCount: 38,
    completedCount: 85,
    experiences: [
      {
        type: 'education',
        title: 'Thạc sĩ Luật Sở hữu trí tuệ',
        organization: 'Trường Đại học Luật Hà Nội',
        fromDate: '2011-09-01',
        toDate: '2013-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư sở hữu trí tuệ',
        organization: 'Công ty Luật Quang Huy IP (demo)',
        fromDate: '2016-04-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'hoang.my.linh',
    name: 'Hoàng Mỹ Linh',
    dateOfBirth: '1992-04-21',
    bio: 'Tư vấn thuế cho cá nhân kinh doanh và doanh nghiệp nhỏ: quyết toán thuế thu nhập cá nhân, hóa đơn điện tử, khiếu nại quyết định xử phạt hành chính về thuế.',
    yearsOfExperience: 6,
    barAssociation: 'Đoàn Luật sư tỉnh Bình Dương',
    lawFirm: 'Công ty Luật Mỹ Linh (demo)',
    province: 'Bình Dương',
    practiceAreaSlugs: ['thue', 'hanh-chinh', 'doanh-nghiep'],
    avgRating: 4.6,
    reviewCount: 27,
    completedCount: 61,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật Tài chính - Ngân hàng',
        organization: 'Trường Đại học Luật TP. Hồ Chí Minh',
        fromDate: '2010-09-01',
        toDate: '2014-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư tư vấn thuế',
        organization: 'Công ty Luật Mỹ Linh (demo)',
        fromDate: '2019-08-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'ngo.van.phuc',
    name: 'Ngô Văn Phúc',
    dateOfBirth: '1975-08-08',
    bio: 'Hơn 22 năm kinh nghiệm tố tụng hành chính và đất đai: khiếu kiện quyết định thu hồi đất, bồi thường giải phóng mặt bằng, cấp giấy chứng nhận quyền sử dụng đất.',
    yearsOfExperience: 22,
    barAssociation: 'Đoàn Luật sư TP. Hải Phòng',
    lawFirm: 'Văn phòng Luật sư Văn Phúc (demo)',
    province: 'Hải Phòng',
    practiceAreaSlugs: ['hanh-chinh', 'dat-dai'],
    avgRating: 4.5,
    reviewCount: 33,
    completedCount: 120,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật',
        organization: 'Trường Đại học Luật Hà Nội',
        fromDate: '1993-09-01',
        toDate: '1997-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư',
        organization: 'Văn phòng Luật sư Văn Phúc (demo)',
        fromDate: '2004-01-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'truong.bao.ngoc',
    name: 'Trương Bảo Ngọc',
    dateOfBirth: '1993-02-27',
    bio: 'Hỗ trợ người lao động và gia đình trẻ trong các vấn đề lao động, hôn nhân và dân sự thường gặp. Tư vấn rõ ràng, có lộ trình xử lý cụ thể cho từng trường hợp.',
    yearsOfExperience: 5,
    barAssociation: 'Đoàn Luật sư tỉnh Đồng Nai',
    lawFirm: 'Công ty Luật Bảo Ngọc (demo)',
    province: 'Đồng Nai',
    practiceAreaSlugs: ['lao-dong', 'hon-nhan-gia-dinh', 'dan-su'],
    avgRating: 4.5,
    reviewCount: 19,
    completedCount: 44,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật',
        organization: 'Trường Đại học Luật TP. Hồ Chí Minh',
        fromDate: '2011-09-01',
        toDate: '2015-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư',
        organization: 'Công ty Luật Bảo Ngọc (demo)',
        fromDate: '2020-03-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'phan.tien.dung',
    name: 'Phan Tiến Dũng',
    dateOfBirth: '1984-10-05',
    bio: 'Luật sư hình sự và dân sự, có kinh nghiệm đại diện bị hại trong các vụ án lừa đảo chiếm đoạt tài sản qua mạng và đòi bồi thường thiệt hại ngoài hợp đồng.',
    yearsOfExperience: 13,
    barAssociation: 'Đoàn Luật sư tỉnh Khánh Hòa',
    lawFirm: 'Văn phòng Luật sư Tiến Dũng (demo)',
    province: 'Khánh Hòa',
    practiceAreaSlugs: ['hinh-su', 'dan-su'],
    avgRating: 4.4,
    reviewCount: 22,
    completedCount: 58,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật',
        organization: 'Khoa Luật, Đại học Huế',
        fromDate: '2002-09-01',
        toDate: '2006-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư',
        organization: 'Văn phòng Luật sư Tiến Dũng (demo)',
        fromDate: '2012-09-01',
        toDate: null,
      },
    ],
  },
  {
    login: 'ly.gia.han',
    name: 'Lý Gia Hân',
    dateOfBirth: '1995-06-11',
    bio: 'Luật sư trẻ chuyên về hợp đồng dân sự, mua bán nhà ở và đặt cọc. Hướng dẫn kiểm tra pháp lý bất động sản trước khi giao dịch.',
    yearsOfExperience: 3,
    barAssociation: HCM_BAR,
    lawFirm: 'Công ty Luật Gia Hân (demo)',
    province: 'TP. Hồ Chí Minh',
    practiceAreaSlugs: ['dan-su', 'dat-dai'],
    avgRating: 4.3,
    reviewCount: 9,
    completedCount: 21,
    experiences: [
      {
        type: 'education',
        title: 'Cử nhân Luật',
        organization: 'Trường Đại học Luật TP. Hồ Chí Minh',
        fromDate: '2013-09-01',
        toDate: '2017-06-30',
      },
      {
        type: 'work',
        title: 'Luật sư',
        organization: 'Công ty Luật Gia Hân (demo)',
        fromDate: '2022-01-01',
        toDate: null,
      },
    ],
  },
];

async function removeDemoData(): Promise<number> {
  // The postgres driver returns [rows, affectedCount] for a DELETE.
  const [, affected]: [unknown[], number] = await AppDataSource.query(
    `DELETE FROM "Users" WHERE "email" LIKE $1`,
    [`%@${DEMO_EMAIL_DOMAIN}`],
  );
  return affected;
}

async function seedLawyers(): Promise<void> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await AppDataSource.transaction(async (manager) => {
    const areaRows: { id: number; name: string; slug: string }[] =
      await manager.query(`SELECT "id", "name", "slug" FROM "PracticeAreas"`);
    const areasBySlug = new Map(areaRows.map((area) => [area.slug, area]));
    const adminRows: { id: number }[] = await manager.query(
      `SELECT "id" FROM "Users" WHERE "role" = 'admin' ORDER BY "id" LIMIT 1`,
    );
    const reviewerId = adminRows[0]?.id ?? null;

    for (const [index, lawyer] of LAWYERS.entries()) {
      const email = `${lawyer.login}@${DEMO_EMAIL_DOMAIN}`;
      const phone = `0900000${String(index + 1).padStart(3, '0')}`;
      const licenseNumber = `DEMO-${String(index + 1).padStart(4, '0')}/TP/LS-CCHN`;
      // Spread approvals over the past months so "newest" orderings differ.
      const approvedAt = new Date(Date.now() - (index + 1) * 9 * 86_400_000);
      const submittedAt = new Date(approvedAt.getTime() - 2 * 86_400_000);
      const areas = lawyer.practiceAreaSlugs.map((slug) => {
        const area = areasBySlug.get(slug);
        if (!area) {
          throw new Error(`Practice area "${slug}" not found`);
        }
        return area;
      });

      const [{ id: userId }]: { id: number }[] = await manager.query(
        `INSERT INTO "Users" ("name", "email", "phone", "password", "dateOfBirth", "role")
         VALUES ($1, $2, $3, $4, $5, 'lawyer') RETURNING "id"`,
        [lawyer.name, email, phone, passwordHash, lawyer.dateOfBirth],
      );

      const [{ id: profileId }]: { id: number }[] = await manager.query(
        `INSERT INTO "LawyerProfiles" (
           "userId", "bio", "yearsOfExperience", "licenseNumber", "barAssociation",
           "lawFirm", "province", "verificationStatus", "submittedAt", "approvedAt",
           "avgRating", "reviewCount", "completedCount"
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'approved', $8, $9, $10, $11, $12)
         RETURNING "id"`,
        [
          userId,
          lawyer.bio,
          lawyer.yearsOfExperience,
          licenseNumber,
          lawyer.barAssociation,
          lawyer.lawFirm,
          lawyer.province,
          submittedAt,
          approvedAt,
          lawyer.avgRating,
          lawyer.reviewCount,
          lawyer.completedCount,
        ],
      );

      for (const area of areas) {
        await manager.query(
          `INSERT INTO "LawyerPracticeAreas" ("lawyerProfileId", "practiceAreaId") VALUES ($1, $2)`,
          [profileId, area.id],
        );
      }

      for (const experience of lawyer.experiences) {
        await manager.query(
          `INSERT INTO "LawyerExperiences" ("lawyerProfileId", "type", "title", "organization", "fromDate", "toDate")
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            profileId,
            experience.type,
            experience.title,
            experience.organization,
            experience.fromDate,
            experience.toDate,
          ],
        );
      }

      // Same shape as LawyerProfileService.buildSnapshot, so the admin
      // detail page shows a normal approved review history.
      const snapshot = {
        name: lawyer.name,
        email,
        phone,
        bio: lawyer.bio,
        yearsOfExperience: lawyer.yearsOfExperience,
        licenseNumber,
        barAssociation: lawyer.barAssociation,
        lawFirm: lawyer.lawFirm,
        province: lawyer.province,
        practiceAreas: areas.map(({ id, name }) => ({ id, name })),
        experiences: lawyer.experiences,
        documents: [],
      };
      await manager.query(
        `INSERT INTO "LawyerVerificationRequests" (
           "lawyerProfileId", "snapshot", "status", "type", "reviewedById", "submittedAt", "reviewedAt"
         )
         VALUES ($1, $2, 'approved', 'initial', $3, $4, $5)`,
        [
          profileId,
          JSON.stringify(snapshot),
          reviewerId,
          submittedAt,
          approvedAt,
        ],
      );
    }
  });
}

async function main(): Promise<void> {
  const cleanOnly = process.argv.includes('--clean');
  await AppDataSource.initialize();
  try {
    const removed = await removeDemoData();
    console.log(`Removed ${removed} existing demo account(s).`);
    if (cleanOnly) return;

    await seedLawyers();
    console.log(
      `Created ${LAWYERS.length} approved demo lawyers (<name>@${DEMO_EMAIL_DOMAIN} / ${DEMO_PASSWORD}).`,
    );
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
