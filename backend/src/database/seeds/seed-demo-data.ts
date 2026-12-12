import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import mongoose from 'mongoose';
import { EntityManager } from 'typeorm';
import { AppDataSource } from '../../data-source';
import { User } from '../../modules/user/entities/user.entity';
import { WalletTransaction } from '../../modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from '../../modules/wallet/entities/wallet.entity';
import { AuditLogService } from '../../modules/audit-log/audit-log.service';
import { AuditLog } from '../../modules/audit-log/entities/audit-log.entity';
import { WalletService } from '../../modules/wallet/wallet.service';

// Demo data for local development and presentations — NOT a migration, so
// it never runs on its own. Fills the home page and the lawyer profile
// pages: approved lawyers with services and open hours, demo clients, past
// consultations with reviews, and a few upcoming bookings.
//
//   npm run seed:demo           (re)create the demo data
//   npm run seed:demo -- --clean   only remove it
//
// Every demo account uses an email ending in DEMO_EMAIL_DOMAIN, and a rerun
// deletes those accounts first (with their consultations, which cascade to
// reviews), so the script can be run any number of times and never touches
// real accounts. All demo accounts share DEMO_PASSWORD. The output is the
// same on every run (seeded PRNG), only shifted to today's date.
//
// avgRating / reviewCount / completedCount below are targets: the script
// creates that many completed consultations and reviews, with ratings that
// average the target, then recomputes the profile counters from the rows.

const DEMO_EMAIL_DOMAIN = 'demo.legalmate.vn';
const DEMO_PASSWORD = 'Demo@123';

interface DemoExperience {
  type: 'education' | 'work';
  title: string;
  organization: string;
  // Required for a current workplace, like the real flow.
  address?: string;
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
  // Targets for the generated rows (see the header).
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
        address:
          '45 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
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
        address:
          'Tầng 6, 18 Lý Thường Kiệt, Phường Phan Chu Trinh, Quận Hoàn Kiếm, Hà Nội',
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
        address:
          '120 Điện Biên Phủ, Phường 15, Quận Bình Thạnh, TP. Hồ Chí Minh',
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
        address: 'Tầng 3, 76 Lê Lai, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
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
        address:
          '210 Nguyễn Văn Linh, Phường Thạc Gián, Quận Thanh Khê, Đà Nẵng',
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
        address: '32 Trần Hưng Đạo, Phường An Cư, Quận Ninh Kiều, Cần Thơ',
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
        address: 'Tầng 9, 88 Láng Hạ, Phường Láng Hạ, Quận Đống Đa, Hà Nội',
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
        address:
          '15 Đại lộ Bình Dương, Phường Phú Hòa, TP. Thủ Dầu Một, Bình Dương',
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
        address: '56 Lạch Tray, Phường Lạch Tray, Quận Ngô Quyền, Hải Phòng',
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
        address: '98 Phạm Văn Thuận, Phường Tân Mai, TP. Biên Hòa, Đồng Nai',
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
        address: '27 Trần Phú, Phường Lộc Thọ, TP. Nha Trang, Khánh Hòa',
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
        address:
          'Tầng 4, 154 Nguyễn Văn Trỗi, Phường 8, Quận Phú Nhuận, TP. Hồ Chí Minh',
        fromDate: '2022-01-01',
        toDate: null,
      },
    ],
  },
];

// Demo clients who book the lawyers and leave the reviews.
const CLIENTS = [
  'Nguyễn Văn An',
  'Trần Thị Bích Ngọc',
  'Lê Quốc Bảo',
  'Phạm Thị Thanh Hương',
  'Hoàng Minh Khang',
  'Võ Thị Kim Oanh',
  'Đặng Văn Hải',
  'Bùi Thị Lan Anh',
  'Đỗ Quang Vinh',
  'Ngô Thị Mai',
  'Dương Văn Lộc',
  'Lý Thị Hồng Nhung',
  'Huỳnh Tấn Phát',
  'Phan Thị Diệu Linh',
  'Vũ Đức Trọng',
  'Trịnh Thị Thu Trang',
  'Mai Văn Tiến',
  'Cao Thị Yến',
  'Tạ Minh Quân',
  'Lâm Thị Ngọc Hân',
  'Hồ Văn Sơn',
  'Châu Thị Mỹ Duyên',
  'Kiều Văn Toàn',
  'La Thị Phương Thảo',
];

interface AreaTemplate {
  // A short chat question / a full consultation, for the service names.
  quickName: string;
  fullName: string;
  description: string;
  problems: string[];
  legalBasis: string;
}

const AREA_TEMPLATES: Record<string, AreaTemplate> = {
  'dan-su': {
    quickName: 'Hỏi nhanh về hợp đồng, dân sự',
    fullName: 'Tư vấn tranh chấp hợp đồng dân sự',
    description:
      'Xem xét hợp đồng, xác định quyền và nghĩa vụ các bên, hướng giải quyết khi một bên vi phạm hoặc không trả nợ.',
    problems: [
      'Tôi cho bạn vay 200 triệu có giấy viết tay, đến hạn bạn không trả và tránh mặt. Tôi muốn biết có kiện được không và cần chuẩn bị gì.',
      'Bên bán giao hàng không đúng chất lượng như hợp đồng, tôi muốn huỷ hợp đồng và đòi lại tiền cọc.',
      'Tôi ký hợp đồng thuê nhà 2 năm, chủ nhà đòi lấy lại nhà trước hạn. Tôi được bồi thường những gì?',
    ],
    legalBasis: 'Bộ luật Dân sự 2015 (Điều 351, 418, 423, 466)',
  },
  'hinh-su': {
    quickName: 'Hỏi nhanh về thủ tục hình sự',
    fullName: 'Tư vấn bào chữa, bảo vệ quyền lợi trong vụ án hình sự',
    description:
      'Đánh giá hồ sơ, quyền của người bị buộc tội và người bị hại, các bước làm việc với cơ quan điều tra.',
    problems: [
      'Người nhà tôi bị tạm giữ vì liên quan đến một vụ đánh nhau. Gia đình cần làm gì và có được gặp luật sư không?',
      'Tôi bị lừa chuyển khoản 150 triệu qua mạng, muốn biết cách tố giác và khả năng lấy lại tiền.',
      'Tôi được triệu tập lên làm việc với tư cách người làm chứng, tôi có quyền và nghĩa vụ gì?',
    ],
    legalBasis:
      'Bộ luật Tố tụng hình sự 2015 (Điều 16, 72, 73); Bộ luật Hình sự 2015',
  },
  'hon-nhan-gia-dinh': {
    quickName: 'Hỏi nhanh về ly hôn, nuôi con',
    fullName: 'Tư vấn ly hôn, chia tài sản và quyền nuôi con',
    description:
      'Thủ tục ly hôn thuận tình hoặc đơn phương, chia tài sản chung, quyền nuôi con và cấp dưỡng.',
    problems: [
      'Vợ chồng tôi muốn ly hôn thuận tình, có một con 5 tuổi và một căn nhà đứng tên chung. Thủ tục thế nào và mất bao lâu?',
      'Chồng tôi không đồng ý ly hôn, tôi muốn đơn phương ly hôn và giành quyền nuôi con.',
      'Sau ly hôn, chồng cũ không cấp dưỡng cho con như bản án. Tôi cần làm gì?',
    ],
    legalBasis: 'Luật Hôn nhân và gia đình 2014 (Điều 55, 56, 59, 81, 82)',
  },
  'dat-dai': {
    quickName: 'Hỏi nhanh về sổ đỏ, đất đai',
    fullName: 'Tư vấn tranh chấp và chuyển nhượng quyền sử dụng đất',
    description:
      'Kiểm tra pháp lý thửa đất, hợp đồng chuyển nhượng, tranh chấp ranh giới và thủ tục cấp giấy chứng nhận.',
    problems: [
      'Nhà hàng xóm xây lấn sang đất nhà tôi khoảng 30cm. Tôi nên hoà giải ở đâu và nếu không được thì kiện thế nào?',
      'Tôi mua đất bằng giấy tay từ năm 2010, nay muốn làm sổ đỏ có được không?',
      'Tôi đặt cọc mua đất nhưng bên bán không chịu công chứng, giờ đòi lại cọc và phạt cọc được không?',
    ],
    legalBasis:
      'Luật Đất đai 2024 (Điều 27, 45, 236); Bộ luật Dân sự 2015 (Điều 328)',
  },
  'lao-dong': {
    quickName: 'Hỏi nhanh về hợp đồng lao động',
    fullName: 'Tư vấn tranh chấp lao động, sa thải, bảo hiểm',
    description:
      'Quyền lợi khi bị cho thôi việc, nợ lương, bảo hiểm xã hội, tai nạn lao động và cách khiếu nại.',
    problems: [
      'Công ty cho tôi nghỉ việc ngay mà không báo trước và không trả trợ cấp. Như vậy có đúng luật không?',
      'Công ty nợ lương 3 tháng và chưa chốt sổ bảo hiểm cho tôi sau khi nghỉ việc.',
      'Tôi bị tai nạn trên đường đi làm, công ty có phải bồi thường không?',
    ],
    legalBasis:
      'Bộ luật Lao động 2019 (Điều 36, 41, 46, 48); Luật Bảo hiểm xã hội',
  },
  'doanh-nghiep': {
    quickName: 'Hỏi nhanh về thành lập công ty',
    fullName: 'Tư vấn pháp lý doanh nghiệp và hợp đồng thương mại',
    description:
      'Thành lập, góp vốn, chuyển nhượng phần vốn, soạn thảo và rà soát hợp đồng thương mại.',
    problems: [
      'Tôi và hai người bạn muốn mở công ty TNHH, nên góp vốn và phân chia quyền quyết định thế nào?',
      'Đối tác chậm thanh toán theo hợp đồng mua bán hàng hoá, công ty tôi có thể phạt vi phạm bao nhiêu?',
      'Một thành viên muốn rút vốn khỏi công ty, thủ tục và cách định giá phần vốn ra sao?',
    ],
    legalBasis:
      'Luật Doanh nghiệp 2020 (Điều 47, 51, 52); Luật Thương mại 2005 (Điều 300, 301)',
  },
  'thua-ke': {
    quickName: 'Hỏi nhanh về thừa kế, di chúc',
    fullName: 'Tư vấn thừa kế, di chúc và phân chia di sản',
    description:
      'Hiệu lực di chúc, thừa kế theo pháp luật, khai nhận và phân chia di sản, tranh chấp giữa các đồng thừa kế.',
    problems: [
      'Bố tôi mất không để lại di chúc, có một căn nhà và mảnh đất. Anh chị em chia thế nào và làm thủ tục ở đâu?',
      'Di chúc viết tay của bà tôi không có công chứng, có còn hiệu lực không?',
      'Anh trai tôi đang ở và tự ý bán một phần di sản chung, tôi cần làm gì để bảo vệ phần của mình?',
    ],
    legalBasis: 'Bộ luật Dân sự 2015 (Điều 624, 630, 650, 651)',
  },
  'hanh-chinh': {
    quickName: 'Hỏi nhanh về khiếu nại hành chính',
    fullName: 'Tư vấn khiếu nại, khởi kiện quyết định hành chính',
    description:
      'Khiếu nại quyết định xử phạt, thu hồi đất, cấp phép; thời hiệu và thủ tục khởi kiện vụ án hành chính.',
    problems: [
      'Tôi bị xử phạt vi phạm hành chính về xây dựng, tôi thấy mức phạt không đúng. Khiếu nại thế nào?',
      'Quyết định thu hồi đất của huyện đưa ra mức bồi thường quá thấp, tôi có thể khởi kiện không?',
      'Hồ sơ xin cấp phép kinh doanh của tôi bị trả lại nhiều lần không rõ lý do.',
    ],
    legalBasis:
      'Luật Khiếu nại 2011 (Điều 7, 9); Luật Tố tụng hành chính 2015 (Điều 116)',
  },
  'so-huu-tri-tue': {
    quickName: 'Hỏi nhanh về nhãn hiệu, bản quyền',
    fullName: 'Tư vấn đăng ký và bảo vệ quyền sở hữu trí tuệ',
    description:
      'Đăng ký nhãn hiệu, bản quyền phần mềm, xử lý hành vi xâm phạm và soạn hợp đồng chuyển giao.',
    problems: [
      'Tôi muốn đăng ký nhãn hiệu cho quán cà phê, cần tra cứu và chuẩn bị hồ sơ những gì?',
      'Một trang bán hàng dùng logo giống hệt thương hiệu của tôi. Tôi xử lý thế nào?',
      'Phần mềm do nhân viên viết trong giờ làm thì bản quyền thuộc về ai?',
    ],
    legalBasis: 'Luật Sở hữu trí tuệ 2005 sửa đổi 2022 (Điều 39, 87, 129, 198)',
  },
  thue: {
    quickName: 'Hỏi nhanh về thuế cá nhân',
    fullName: 'Tư vấn thuế cho cá nhân kinh doanh và doanh nghiệp nhỏ',
    description:
      'Quyết toán thuế thu nhập cá nhân, thuế hộ kinh doanh, hoá đơn điện tử và xử lý khi bị truy thu.',
    problems: [
      'Tôi có thu nhập từ hai công ty trong năm, có phải tự quyết toán thuế TNCN không?',
      'Hộ kinh doanh của tôi chuyển sang kê khai, cần lưu ý gì về hoá đơn và sổ sách?',
      'Cơ quan thuế truy thu thuế bán hàng online 3 năm trước, tôi có thể giải trình như thế nào?',
    ],
    legalBasis:
      'Luật Quản lý thuế 2019 (Điều 42, 44); Luật Thuế thu nhập cá nhân',
  },
};

const GOOD_COMMENTS = [
  'Luật sư tư vấn rất tận tình, giải thích dễ hiểu và chỉ rõ từng bước tôi cần làm.',
  'Trả lời đúng trọng tâm, có dẫn điều luật cụ thể nên tôi yên tâm hơn nhiều.',
  'Rất chuyên nghiệp. Bản tóm tắt sau buổi tư vấn giúp tôi chuẩn bị hồ sơ nhanh.',
  'Luật sư lắng nghe kỹ câu chuyện của tôi và đưa ra nhiều phương án để lựa chọn.',
  'Đúng giờ, thái độ thân thiện. Sẽ quay lại nếu cần tư vấn tiếp.',
  'Tôi đã hỏi nhiều nơi nhưng đây là lần đầu được giải thích rõ ràng như vậy.',
  'Phân tích rủi ro rất kỹ, giúp tôi tránh được một quyết định sai lầm.',
  'Tư vấn nhanh gọn, chi phí hợp lý. Rất đáng tiền.',
  'Luật sư có nhiều kinh nghiệm thực tế, nêu cả những tình huống tương tự đã gặp.',
  'Hướng dẫn chi tiết cách soạn đơn, tôi tự nộp được luôn mà không phải đi lại nhiều.',
  'Cảm ơn luật sư đã kiên nhẫn trả lời hết các câu hỏi của tôi.',
  'Nội dung tư vấn rõ ràng, có căn cứ pháp lý đầy đủ.',
];

const MIXED_COMMENTS = [
  'Tư vấn ổn nhưng thời gian hơi ngắn, tôi chưa kịp hỏi hết.',
  'Luật sư nắm vấn đề nhưng giải thích hơi nhiều thuật ngữ chuyên môn.',
  'Kết nối cuộc gọi lúc đầu bị chậm, còn nội dung tư vấn thì được.',
  'Câu trả lời đúng nhưng tôi mong được hướng dẫn cụ thể hơn về thủ tục.',
];

const BAD_COMMENTS = [
  'Luật sư trả lời khá chung chung, chưa đi vào trường hợp cụ thể của tôi.',
  'Vào phòng trễ gần 10 phút, nội dung tư vấn chưa như kỳ vọng.',
];

const CANCEL_REASONS = [
  'Tôi đã tự giải quyết được vấn đề.',
  'Tôi bận đột xuất, sẽ đặt lại lịch khác.',
  'Hai bên đã thoả thuận được với nhau.',
];

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
// Asia/Ho_Chi_Minh has no DST, so a fixed offset is exact.
const VN_OFFSET_MS = 7 * 3_600_000;
// Start hours (VN time) for past consultations, one lawyer-day each.
const PAST_SLOT_HOURS = [8, 9, 10, 14, 15, 16, 19, 20];

// Small seeded PRNG (mulberry32), so reruns produce the same data.
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

// Midnight in Vietnam, `dayOffset` days from today.
function vnMidnight(dayOffset: number): Date {
  const nowVn = new Date(Date.now() + VN_OFFSET_MS);
  return new Date(
    Date.UTC(
      nowVn.getUTCFullYear(),
      nowVn.getUTCMonth(),
      nowVn.getUTCDate() + dayOffset,
    ) - VN_OFFSET_MS,
  );
}

function atVnTime(midnight: Date, hour: number, minute = 0): Date {
  return new Date(midnight.getTime() + (hour * 60 + minute) * MINUTE_MS);
}

function vnWeekday(midnight: Date): number {
  return new Date(midnight.getTime() + VN_OFFSET_MS).getUTCDay();
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function overlaps(
  a: { startAt: Date; endAt: Date },
  b: { startAt: Date; endAt: Date },
): boolean {
  return a.startAt < b.endAt && b.startAt < a.endAt;
}

// `count` ratings from 1..5 whose mean is `target` (to 2 decimals): start
// at all 5s and take single stars off random reviews, mostly down to 4.
function buildRatings(
  count: number,
  target: number,
  random: () => number,
): number[] {
  const ratings: number[] = Array.from({ length: count }, () => 5);
  let excess = 5 * count - Math.round(target * count);
  while (excess > 0) {
    const index = Math.floor(random() * count);
    const floor = random() < 0.85 ? 4 : 2;
    if (ratings[index] > floor) {
      ratings[index] -= 1;
      excess -= 1;
    }
  }
  return ratings;
}

// Multi-row INSERT in chunks (well under Postgres' 65535-parameter limit).
async function insertRows(
  manager: EntityManager,
  table: string,
  columns: string[],
  rows: unknown[][],
): Promise<void> {
  const columnList = columns.map((column) => `"${column}"`).join(', ');
  for (let start = 0; start < rows.length; start += 500) {
    const params: unknown[] = [];
    const values = rows.slice(start, start + 500).map((row) => {
      const placeholders = row.map((value) => {
        params.push(value);
        return `$${params.length}`;
      });
      return `(${placeholders.join(', ')})`;
    });
    await manager.query(
      `INSERT INTO "${table}" (${columnList}) VALUES ${values.join(', ')}`,
      params,
    );
  }
}

interface SeededService {
  id: number;
  practiceAreaSlug: string;
  name: string;
  // Whether the client may hire it as a call (§3.1); the demo bookings
  // below pick chat or call per consultation, like a real client would.
  allowsCall: boolean;
  durationMinutes: number;
  price: number;
  allowInstant: boolean;
}

interface Settings {
  platformFeePercent: number;
  scheduleHorizonDays: number;
  requestResponseHours: number;
  instantResponseSeconds: number;
  earningHoldHours: number;
}

// Shared by every consultation row the script writes.
const CONSULTATION_COLUMNS = [
  'slug',
  'userId',
  'lawyerProfileId',
  'serviceId',
  'mode',
  'channel',
  'startAt',
  'endAt',
  'respondBy',
  'problemDescription',
  'serviceName',
  'price',
  'platformFeePercent',
  'standardFeePercent',
  'platformFee',
  'lawyerEarning',
  'status',
  'settlementStatus',
  'settleAt',
  'summary',
  'legalBasis',
  'recommendations',
  'summarySubmittedAt',
  'cancelledById',
  'cancelReason',
  'completedAt',
  'statusChangedAt',
  'createdAt',
];

interface ConsultationRow {
  slug: string;
  userId: number;
  lawyerProfileId: number;
  service: SeededService;
  mode: 'scheduled' | 'instant';
  // What the client picked when booking (§3.1): a service that allows
  // calls can still be hired as chat.
  channel?: 'chat' | 'call';
  startAt: Date;
  status: string;
  createdAt: Date;
  problemDescription: string;
  completed?: { summary: string; legalBasis: string; recommendations: string };
  cancelReason?: string;
}

function toConsultationValues(
  row: ConsultationRow,
  settings: Settings,
): unknown[] {
  const { service } = row;
  const endAt = new Date(
    row.startAt.getTime() + service.durationMinutes * MINUTE_MS,
  );
  const respondBy =
    row.mode === 'instant'
      ? new Date(
          row.createdAt.getTime() + settings.instantResponseSeconds * 1000,
        )
      : new Date(
          Math.min(
            row.createdAt.getTime() + settings.requestResponseHours * 3_600_000,
            row.startAt.getTime(),
          ),
        );
  const { platformFee } = splitPrice(
    service.price,
    settings.platformFeePercent,
  );
  const completedAt = row.completed
    ? new Date(endAt.getTime() + 15 * MINUTE_MS)
    : null;
  return [
    row.slug,
    row.userId,
    row.lawyerProfileId,
    service.id,
    row.mode,
    row.channel ?? (service.allowsCall ? 'call' : 'chat'),
    row.startAt,
    endAt,
    respondBy,
    row.problemDescription,
    service.name,
    service.price,
    settings.platformFeePercent,
    // The demo lawyers were approved long before the new-lawyer fee.
    settings.platformFeePercent,
    platformFee,
    service.price - platformFee,
    row.status,
    settlementStatusFor(row.status),
    completedAt
      ? new Date(completedAt.getTime() + settings.earningHoldHours * 3_600_000)
      : null,
    row.completed?.summary ?? null,
    row.completed?.legalBasis ?? null,
    row.completed?.recommendations ?? null,
    completedAt,
    row.cancelReason ? row.userId : null,
    row.cancelReason ?? null,
    completedAt,
    // When it ended, for the "past" lists: done, or the answer deadline of
    // a request that was declined or ran out; otherwise when it was made.
    completedAt ??
      (row.status === 'rejected' || row.status === 'expired'
        ? respondBy
        : row.createdAt),
    row.createdAt,
  ];
}

// The fee the platform takes and what is left for the lawyer, the way
// ConsultationBookingService works it out at hire time. Shared so the
// Consultations rows and the ledger entries behind them can't disagree.
function splitPrice(
  price: number,
  feePercent: number,
): { platformFee: number; lawyerEarning: number } {
  const platformFee = Math.round((price * feePercent) / 100);
  return { platformFee, lawyerEarning: price - platformFee };
}

// Every demo consultation that ever held money goes through the real
// ledger (runDemoMoney), so a demo lawyer's wallet, their earnings page
// and the admin's finance screen all agree with each other and with §6's
// invariant. A completed one ends settled, with its earning withdrawable;
// a live one stays held, so the lifecycle and its cron can refund or
// release it like any booking. Only cancelled ones move no money: they
// were refunded before this demo history begins.
function settlementStatusFor(status: string): string {
  if (status === 'completed') return 'settled';
  if (status === 'cancelled') return 'refunded';
  return 'held';
}

// WalletService outside Nest: only the methods that take the caller's
// EntityManager are used (the consultation ones, and the withdrawal refund
// in removeDemoData).
function demoWalletService(): WalletService {
  return new WalletService(
    AppDataSource.getRepository(Wallet),
    AppDataSource.getRepository(WalletTransaction),
    AppDataSource.getRepository(User),
    AppDataSource,
    // Only staff actions log; none of the methods used here does.
    new AuditLogService(AppDataSource.getRepository(AuditLog)),
  );
}

// Removes the demo accounts. Money still held for a demo account is
// refunded first, through the ledger — a real client who booked a demo
// lawyer gets theirs back, and a demo account's own pending withdrawal
// leaves nothing stranded in ESCROW. Then the consultations and the
// withdrawal requests go, because both RESTRICT deleting the people in
// them (reviews go with the consultations, CASCADE), then the chat rooms,
// which RESTRICT the same way, then the demo wallets with their history,
// their bank accounts and top-up orders.
async function removeDemoData(): Promise<{
  accounts: number;
  chatSessionIds: number[];
}> {
  return AppDataSource.transaction(async (manager) => {
    const pattern = `%@${DEMO_EMAIL_DOMAIN}`;
    const held: { id: number; userId: number; price: string }[] =
      await manager.query(
        `SELECT c."id", c."userId", c."price" FROM "Consultations" c
         WHERE c."settlementStatus" = 'held'
           AND EXISTS (
             SELECT 1 FROM "WalletTransactions" t
             WHERE t."idempotencyKey" = 'consultation:' || c."id" || ':hold'
           )
           AND (
             c."userId" IN (SELECT "id" FROM "Users" WHERE "email" LIKE $1)
             OR c."lawyerProfileId" IN (
               SELECT p."id" FROM "LawyerProfiles" p
               INNER JOIN "Users" u ON u."id" = p."userId"
               WHERE u."email" LIKE $1
             )
           )`,
        [pattern],
      );
    const wallets = demoWalletService();
    for (const consultation of held) {
      await wallets.refundConsultation(manager, {
        consultationId: consultation.id,
        userId: consultation.userId,
        amount: Number(consultation.price),
      });
    }

    // The demo wallets and their history go further down, but ESCROW and
    // PLATFORM_REVENUE outlive this: their side of the demo transfers has
    // to come off too, or the platform keeps every fee a demo consultation
    // ever paid while the adjustment that funded it is deleted, and §6's
    // invariant is wrong by that much for good. Removing the rows and
    // undoing their net is a teardown fixup, which is why it bypasses the
    // ledger and belongs nowhere else.
    await manager.query(
      `WITH demo AS (
         SELECT c."id" FROM "Consultations" c
         WHERE c."userId" IN (SELECT "id" FROM "Users" WHERE "email" LIKE $1)
            OR c."lawyerProfileId" IN (
              SELECT p."id" FROM "LawyerProfiles" p
              INNER JOIN "Users" u ON u."id" = p."userId"
              WHERE u."email" LIKE $1
            )
       ),
       removed AS (
         DELETE FROM "WalletTransactions" t
         USING "Wallets" w
         WHERE t."walletId" = w."id" AND w."code" IS NOT NULL
           AND t."refType" = 'consultation'
           AND t."refId" IN (SELECT "id" FROM demo)
         RETURNING t."walletId", t."bucket", t."direction", t."amount"
       ),
       net AS (
         SELECT "walletId", "bucket",
                SUM(CASE WHEN "direction" = 'credit' THEN "amount" ELSE -"amount" END) AS total
         FROM removed GROUP BY "walletId", "bucket"
       )
       UPDATE "Wallets" w SET
         "balance" = w."balance" - CASE WHEN net."bucket" = 'available' THEN net.total ELSE 0 END,
         "pendingBalance" = w."pendingBalance" - CASE WHEN net."bucket" = 'pending' THEN net.total ELSE 0 END
       FROM net WHERE net."walletId" = w."id"`,
      [pattern],
    );

    await manager.query(
      `DELETE FROM "Consultations"
       WHERE "userId" IN (SELECT "id" FROM "Users" WHERE "email" LIKE $1)
          OR "lawyerProfileId" IN (
            SELECT p."id" FROM "LawyerProfiles" p
            INNER JOIN "Users" u ON u."id" = p."userId"
            WHERE u."email" LIKE $1
          )`,
      [pattern],
    );
    // A chat room outlives the people in it (§7 keeps the messages when one
    // side is deleted), so it RESTRICTs deleting them and has to go here —
    // after the consultations, which point at it the same way. What the room
    // holds in Mongo is left where it is: the demo data never writes any,
    // and anything typed into a demo room locally is worth no migration.
    await manager.query(
      `DELETE FROM "Conversations"
       WHERE "userId" IN (SELECT "id" FROM "Users" WHERE "email" LIKE $1)
          OR "lawyerProfileId" IN (
            SELECT p."id" FROM "LawyerProfiles" p
            INNER JOIN "Users" u ON u."id" = p."userId"
            WHERE u."email" LIKE $1
          )`,
      [pattern],
    );
    const demoUsers = `SELECT "id" FROM "Users" WHERE "email" LIKE $1`;
    // A demo account's own withdrawal: still waiting means its money is in
    // ESCROW, so it goes back before the request is deleted.
    const waiting: {
      id: number;
      userId: number;
      amount: string;
      feeAmount: string;
    }[] = await manager.query(
      `SELECT "id", "userId", "amount", "feeAmount" FROM "WithdrawalRequests"
         WHERE "status" = 'pending' AND "userId" IN (${demoUsers})`,
      [pattern],
    );
    for (const request of waiting) {
      await wallets.refundWithdrawal(manager, {
        withdrawalId: request.id,
        userId: request.userId,
        amount: Number(request.amount),
        feeAmount: Number(request.feeAmount),
      });
    }
    await manager.query(
      `DELETE FROM "WithdrawalRequests" WHERE "userId" IN (${demoUsers})`,
      [pattern],
    );
    await manager.query(
      `DELETE FROM "BankAccounts" WHERE "userId" IN (${demoUsers})`,
      [pattern],
    );
    await manager.query(
      `DELETE FROM "WalletTransactions" WHERE "walletId" IN (
         SELECT "id" FROM "Wallets" WHERE "userId" IN (${demoUsers})
       )`,
      [pattern],
    );
    await manager.query(
      `DELETE FROM "Wallets" WHERE "userId" IN (${demoUsers})`,
      [pattern],
    );
    await manager.query(
      `DELETE FROM "TopupOrders" WHERE "userId" IN (${demoUsers})`,
      [pattern],
    );
    // Read before the accounts go: the sessions go with them (CASCADE),
    // and what they hold in Mongo is found through their ids.
    const sessions: { id: number }[] = await manager.query(
      `SELECT "id" FROM "ChatSessions" WHERE "userId" IN (${demoUsers})`,
      [pattern],
    );
    // The postgres driver returns [rows, affectedCount] for a DELETE.
    const [, affected]: [unknown[], number] = await manager.query(
      `DELETE FROM "Users" WHERE "email" LIKE $1`,
      [pattern],
    );
    return {
      accounts: affected,
      chatSessionIds: sessions.map((session) => session.id),
    };
  });
}

interface DemoMoney {
  consultationId: number;
  userId: number;
  price: number;
  // Set when the consultation finished: the money leaves ESCROW for the
  // lawyer instead of staying held.
  completed?: {
    lawyerUserId: number;
    lawyerEarning: number;
    platformFee: number;
  };
}

// Puts the demo consultations' money through the real ledger, so the
// numbers on every money screen come from the same place a real one's
// would. Each demo client first gets an admin adjustment of exactly what
// their consultations cost (the only money that enters out of nowhere, and
// §6's invariant accounts for adjustments), then each consultation is
// held; a completed one is also released to the lawyer and settled, which
// is what gives a demo lawyer a wallet balance and an earnings history.
async function runDemoMoney(
  manager: EntityManager,
  entries: DemoMoney[],
  adminId: number | null,
): Promise<void> {
  const totals = new Map<number, number>();
  for (const entry of entries) {
    totals.set(entry.userId, (totals.get(entry.userId) ?? 0) + entry.price);
  }
  for (const [userId, total] of totals) {
    const [{ id: walletId }]: { id: number }[] = await manager.query(
      `INSERT INTO "Wallets" ("userId", "balance") VALUES ($1, $2) RETURNING "id"`,
      [userId, total],
    );
    await manager.query(
      `INSERT INTO "WalletTransactions"
         ("groupId", "walletId", "direction", "bucket", "type", "amount",
          "balanceBefore", "balanceAfter", "idempotencyKey", "note", "createdById")
       VALUES ($1, $2, 'credit', 'available', 'adjustment', $3, 0, $3, $4, $5, $6)`,
      [
        randomUUID(),
        walletId,
        total,
        `adjustment:${randomUUID()}`,
        'Tiền demo cho các lịch hẹn mẫu',
        adminId,
      ],
    );
  }
  const wallets = demoWalletService();
  for (const entry of entries) {
    await wallets.holdForConsultation(manager, {
      consultationId: entry.consultationId,
      userId: entry.userId,
      amount: entry.price,
    });
    if (!entry.completed) continue;
    await wallets.releaseConsultation(manager, {
      consultationId: entry.consultationId,
      lawyerUserId: entry.completed.lawyerUserId,
      lawyerEarning: entry.completed.lawyerEarning,
      platformFee: entry.completed.platformFee,
    });
    // The dispute window of a consultation this old is long over, which is
    // why the row says settled: the earning is in the lawyer's balance,
    // not waiting in the pending bucket.
    await wallets.settleEarning(manager, {
      consultationId: entry.consultationId,
      lawyerUserId: entry.completed.lawyerUserId,
      amount: entry.completed.lawyerEarning,
    });
  }
}

async function seedClients(
  manager: EntityManager,
  passwordHash: string,
): Promise<number[]> {
  const ids: number[] = [];
  for (const [index, name] of CLIENTS.entries()) {
    const number = String(index + 1).padStart(2, '0');
    const [{ id }]: { id: number }[] = await manager.query(
      `INSERT INTO "Users" ("name", "email", "phone", "password", "dateOfBirth", "role")
       VALUES ($1, $2, $3, $4, $5, 'user') RETURNING "id"`,
      [
        name,
        `client${number}@${DEMO_EMAIL_DOMAIN}`,
        `0910000${String(index + 1).padStart(3, '0')}`,
        passwordHash,
        `${1975 + ((index * 7) % 25)}-0${1 + (index % 9)}-1${index % 9}`,
      ],
    );
    ids.push(id);
  }
  return ids;
}

// One quick chat question (also offered as "Tư vấn ngay") and one full
// call for the main practice area, then one full service per other area.
async function seedServices(
  manager: EntityManager,
  profileId: number,
  lawyer: DemoLawyer,
  areaIds: Map<string, number>,
): Promise<SeededService[]> {
  const base = roundTo(100_000 + lawyer.yearsOfExperience * 10_000, 10_000);
  const [mainArea, ...otherAreas] = lawyer.practiceAreaSlugs;
  const drafts: Omit<SeededService, 'id'>[] = [
    {
      practiceAreaSlug: mainArea,
      name: AREA_TEMPLATES[mainArea].quickName,
      allowsCall: false,
      durationMinutes: 30,
      price: base,
      allowInstant: true,
    },
    {
      practiceAreaSlug: mainArea,
      name: AREA_TEMPLATES[mainArea].fullName,
      allowsCall: true,
      durationMinutes: 60,
      price: roundTo(base * 2.2, 10_000),
      allowInstant: false,
    },
    ...otherAreas.map((slug, index): Omit<SeededService, 'id'> => ({
      practiceAreaSlug: slug,
      name: AREA_TEMPLATES[slug].fullName,
      allowsCall: index % 2 === 0,
      durationMinutes: index % 2 === 0 ? 60 : 90,
      price: roundTo(base * (index % 2 === 0 ? 2 : 2.6), 10_000),
      allowInstant: false,
    })),
  ];

  const services: SeededService[] = [];
  for (const draft of drafts) {
    const [{ id }]: { id: number }[] = await manager.query(
      `INSERT INTO "LawyerServices" (
         "lawyerProfileId", "practiceAreaId", "name", "description", "allowsCall",
         "durationMinutes", "price", "allowScheduled", "allowInstant"
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8) RETURNING "id"`,
      [
        profileId,
        areaIds.get(draft.practiceAreaSlug),
        draft.name,
        AREA_TEMPLATES[draft.practiceAreaSlug].description,
        draft.allowsCall,
        draft.durationMinutes,
        draft.price,
        draft.allowInstant,
      ],
    );
    services.push({ id, ...draft });
  }
  return services;
}

// Weekday mornings and afternoons over the booking horizon, every lawyer
// with a slightly different pattern (some Saturdays, some evenings, a
// rotating day off).
function buildWindows(
  index: number,
  horizonDays: number,
): { startAt: Date; endAt: Date }[] {
  const windows: { startAt: Date; endAt: Date }[] = [];
  for (let day = 0; day < horizonDays; day += 1) {
    const midnight = vnMidnight(day);
    const weekday = vnWeekday(midnight);
    if (weekday === 0 || (day + index) % 6 === 5) continue;
    if (weekday === 6) {
      if (index % 2 === 0) {
        windows.push({
          startAt: atVnTime(midnight, 8),
          endAt: atVnTime(midnight, 11, 30),
        });
      }
      continue;
    }
    windows.push(
      { startAt: atVnTime(midnight, 8), endAt: atVnTime(midnight, 11, 30) },
      { startAt: atVnTime(midnight, 13, 30), endAt: atVnTime(midnight, 17) },
    );
    if (index % 3 === 0) {
      windows.push({
        startAt: atVnTime(midnight, 19),
        endAt: atVnTime(midnight, 21),
      });
    }
  }
  return windows;
}

function completedOutcome(template: AreaTemplate) {
  return {
    summary: `Đã trao đổi chi tiết về tình huống của khách hàng trong lĩnh vực: ${template.fullName.toLowerCase()}. Xác định các quyền, nghĩa vụ liên quan và những giấy tờ cần thu thập.`,
    legalBasis: template.legalBasis,
    recommendations:
      'Khách hàng nên lưu giữ đầy đủ chứng cứ, ưu tiên thương lượng hoặc hoà giải trước; nếu không thành thì chuẩn bị hồ sơ khởi kiện hoặc khiếu nại theo hướng dẫn trong buổi tư vấn.',
  };
}

// Questions for the AI assistant, so the admin's popular-question screen
// has something to show at a demo. Written to look like a month of real
// use: the same thing asked more than once, phrases that come back
// across questions, and a handful the documents cannot answer — which is
// the row that screen exists for.
//
// `status` is what the AI service reports (AskStatus): `answered` from
// the documents, `no_context` when they hold nothing, `lawyer_info` and
// `guide` for the two non-legal intents, `out_of_scope` for a question
// that is not law at all.
interface DemoQuestion {
  question: string;
  status: string;
  area: string | null;
}

const DEMO_QUESTIONS: DemoQuestion[] = [
  {
    question: 'Hợp đồng thuê nhà có bắt buộc công chứng không?',
    status: 'answered',
    area: 'dan-su',
  },
  {
    question: 'Hợp đồng thuê nhà có bắt buộc công chứng không?',
    status: 'answered',
    area: 'dan-su',
  },
  {
    question: 'Hợp đồng thuê nhà viết tay có giá trị pháp lý không?',
    status: 'answered',
    area: 'dan-su',
  },
  {
    question: 'Thủ tục ly hôn đơn phương mất bao lâu?',
    status: 'answered',
    area: 'hon-nhan-gia-dinh',
  },
  {
    question: 'Thủ tục ly hôn đơn phương mất bao lâu',
    status: 'answered',
    area: 'hon-nhan-gia-dinh',
  },
  {
    question: 'Ly hôn thì con dưới 3 tuổi ai được nuôi?',
    status: 'answered',
    area: 'hon-nhan-gia-dinh',
  },
  {
    question: 'Tranh chấp đất đai giải quyết ở đâu?',
    status: 'answered',
    area: 'dat-dai',
  },
  {
    question: 'Sổ đỏ đứng tên hai người thì bán cần những ai ký?',
    status: 'no_context',
    area: 'dat-dai',
  },
  {
    question: 'Đất không có giấy tờ có được cấp sổ đỏ không?',
    status: 'answered',
    area: 'dat-dai',
  },
  {
    question: 'Công ty nợ lương người lao động phải làm gì?',
    status: 'answered',
    area: 'lao-dong',
  },
  {
    question: 'Hợp đồng lao động thử việc tối đa bao nhiêu tháng?',
    status: 'answered',
    area: 'lao-dong',
  },
  {
    question: 'Công ty cho nghỉ việc không báo trước thì bồi thường thế nào?',
    status: 'no_context',
    area: 'lao-dong',
  },
  {
    question: 'Chia thừa kế khi không có di chúc như thế nào?',
    status: 'answered',
    area: 'thua-ke',
  },
  {
    question: 'Di chúc miệng có hợp pháp không?',
    status: 'no_context',
    area: 'thua-ke',
  },
  {
    question: 'Thành lập công ty TNHH một thành viên cần giấy tờ gì?',
    status: 'answered',
    area: 'doanh-nghiep',
  },
  {
    question: 'Mức phạt trốn thuế thu nhập cá nhân là bao nhiêu?',
    status: 'answered',
    area: 'thue',
  },
  {
    question: 'Luật sư nào giỏi về đất đai và đang rảnh hôm nay?',
    status: 'lawyer_info',
    area: null,
  },
  {
    question: 'Tôi muốn tìm luật sư lao động ở Hà Nội',
    status: 'lawyer_info',
    area: null,
  },
  { question: 'Nạp tiền vào ví bằng cách nào?', status: 'guide', area: null },
  {
    question: 'Huỷ lịch hẹn thì có được hoàn tiền không?',
    status: 'guide',
    area: null,
  },
  {
    question: 'Hôm nay trời Hà Nội thế nào?',
    status: 'out_of_scope',
    area: null,
  },
];

// One Mongo document as the AI chat stores it (chat-message.schema.ts).
// Written straight into the collection — the seed is a script, not a
// Nest app, so there are no models here.
interface DemoChatMessage {
  sessionId: number;
  role: string;
  content: string;
  status: string | null;
  practiceArea: string | null;
  language: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// A conversation per question, spread over the last 45 days and shared
// out among the demo clients. The ChatSessions row lives in Postgres and
// is removed with its client; the messages are Mongo's, removed by
// removeDemoChats.
async function seedAiChats(
  manager: EntityManager,
  clientIds: number[],
  random: () => number,
): Promise<DemoChatMessage[]> {
  const messages: DemoChatMessage[] = [];
  for (const [index, demo] of DEMO_QUESTIONS.entries()) {
    const userId = clientIds[index % clientIds.length];
    const [{ id }]: { id: number }[] = await manager.query(
      `INSERT INTO "ChatSessions" ("userId", "title") VALUES ($1, $2) RETURNING "id"`,
      [userId, demo.question.slice(0, 60)],
    );
    const askedAt = new Date(
      Date.now() - Math.floor(random() * 45 * 24 * 60 * 60 * 1000),
    );
    const answeredAt = new Date(askedAt.getTime() + 8_000);
    messages.push(
      {
        sessionId: id,
        role: 'user',
        content: demo.question,
        status: null,
        practiceArea: null,
        language: 'Vietnamese',
        createdAt: askedAt,
        updatedAt: askedAt,
      },
      {
        sessionId: id,
        role: 'assistant',
        content: 'Nội dung trả lời mẫu cho dữ liệu demo.',
        status: demo.status,
        practiceArea: demo.area,
        language: 'Vietnamese',
        createdAt: answeredAt,
        updatedAt: answeredAt,
      },
    );
  }
  return messages;
}

// Mongo has no foreign keys to Postgres, so the chat messages are found
// through the sessions of the accounts being removed and deleted by hand
// — the same reasoning as the consultation rooms above, except these are
// the demo's own and have to go.
async function withChatMessages(
  run: (
    collection: mongoose.mongo.Collection<DemoChatMessage>,
  ) => Promise<void>,
): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('MONGODB_URI is not set — skipping the demo AI chats.');
    return;
  }
  const connection = await mongoose.createConnection(uri).asPromise();
  try {
    await run(connection.collection<DemoChatMessage>('chatmessages'));
  } finally {
    await connection.close();
  }
}

async function seedDemoData(): Promise<DemoChatMessage[]> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  return AppDataSource.transaction(async (manager) => {
    const areaRows: { id: number; name: string; slug: string }[] =
      await manager.query(`SELECT "id", "name", "slug" FROM "PracticeAreas"`);
    const areasBySlug = new Map(areaRows.map((area) => [area.slug, area]));
    const areaIds = new Map(areaRows.map((area) => [area.slug, area.id]));
    const adminRows: { id: number }[] = await manager.query(
      `SELECT "id" FROM "Users" WHERE "role" = 'admin' ORDER BY "id" LIMIT 1`,
    );
    const reviewerId = adminRows[0]?.id ?? null;
    const [settingsRow]: Record<keyof Settings, string>[] = await manager.query(
      `SELECT "platformFeePercent", "scheduleHorizonDays", "requestResponseHours", "instantResponseSeconds", "earningHoldHours"
       FROM "PlatformSettings" WHERE "id" = 1`,
    );
    const settings: Settings = {
      platformFeePercent: Number(settingsRow.platformFeePercent),
      scheduleHorizonDays: Number(settingsRow.scheduleHorizonDays),
      requestResponseHours: Number(settingsRow.requestResponseHours),
      instantResponseSeconds: Number(settingsRow.instantResponseSeconds),
      earningHoldHours: Number(settingsRow.earningHoldHours),
    };

    const clientIds = await seedClients(manager, passwordHash);
    // Upcoming bookings already given to each client, so no client is in
    // two live consultations at once (EX_Consultations_user_time).
    const clientBookings = new Map<number, { startAt: Date; endAt: Date }[]>(
      clientIds.map((id) => [id, []]),
    );
    const profileIds: number[] = [];
    const money: DemoMoney[] = [];
    const now = Date.now();

    for (const [index, lawyer] of LAWYERS.entries()) {
      if (lawyer.reviewCount > lawyer.completedCount) {
        throw new Error(`${lawyer.login}: more reviews than consultations`);
      }
      const random = createRandom(index + 1);
      const email = `${lawyer.login}@${DEMO_EMAIL_DOMAIN}`;
      const phone = `0900000${String(index + 1).padStart(3, '0')}`;
      const licenseNumber = `DEMO-${String(index + 1).padStart(4, '0')}/TP/LS-CCHN`;
      // Approved 4 to 13 months ago, so the past consultations fit in.
      const approvedAt = new Date(now - (400 - index * 25) * DAY_MS);
      const submittedAt = new Date(approvedAt.getTime() - 2 * DAY_MS);
      const areas = lawyer.practiceAreaSlugs.map((slug) => {
        const area = areasBySlug.get(slug);
        if (!area || !AREA_TEMPLATES[slug]) {
          throw new Error(`Practice area "${slug}" not found`);
        }
        return area;
      });

      const [{ id: userId }]: { id: number }[] = await manager.query(
        `INSERT INTO "Users" ("name", "email", "phone", "password", "dateOfBirth", "role")
         VALUES ($1, $2, $3, $4, $5, 'lawyer') RETURNING "id"`,
        [lawyer.name, email, phone, passwordHash, lawyer.dateOfBirth],
      );

      // A few lawyers show as ready for "Tư vấn ngay". Nothing resets it
      // until the realtime step tracks connections.
      const availabilityStatus =
        index % 4 === 0
          ? 'available_now'
          : index % 4 === 1
            ? 'online'
            : 'offline';
      const [{ id: profileId }]: { id: number }[] = await manager.query(
        `INSERT INTO "LawyerProfiles" (
           "userId", "bio", "yearsOfExperience", "licenseNumber", "barAssociation",
           "lawFirm", "province", "verificationStatus", "submittedAt", "approvedAt",
           "availabilityStatus"
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'approved', $8, $9, $10)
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
          availabilityStatus,
        ],
      );
      profileIds.push(profileId);

      for (const area of areas) {
        await manager.query(
          `INSERT INTO "LawyerPracticeAreas" ("lawyerProfileId", "practiceAreaId") VALUES ($1, $2)`,
          [profileId, area.id],
        );
      }

      for (const experience of lawyer.experiences) {
        await manager.query(
          `INSERT INTO "LawyerExperiences" ("lawyerProfileId", "type", "title", "organization", "address", "fromDate", "toDate")
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            profileId,
            experience.type,
            experience.title,
            experience.organization,
            experience.address ?? null,
            experience.fromDate,
            experience.toDate,
          ],
        );
      }

      // Same shape as LawyerProfileService.buildSnapshot, so the admin
      // detail page shows a normal approved review history.
      const snapshot = {
        email,
        phone,
        licenseNumber,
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

      const services = await seedServices(manager, profileId, lawyer, areaIds);

      const windows = buildWindows(index, settings.scheduleHorizonDays);
      await insertRows(
        manager,
        'LawyerAvailabilities',
        ['lawyerProfileId', 'startAt', 'endAt'],
        windows.map((window) => [profileId, window.startAt, window.endAt]),
      );

      const rows: ConsultationRow[] = [];

      // Past consultations, spread from approval to yesterday: one per
      // lawyer-day slot, so the lawyer is never in two at once.
      const firstDay = Math.ceil((approvedAt.getTime() - now) / DAY_MS) + 1;
      const spanDays = -1 - firstDay;
      // Every 20th one was cancelled by the client; this count leaves
      // exactly completedCount completed.
      const pastCount =
        lawyer.completedCount + Math.floor(lawyer.completedCount / 19);
      for (let i = 0; i < pastCount; i += 1) {
        const midnight = vnMidnight(
          firstDay + Math.floor((i * spanDays) / pastCount),
        );
        const startAt = atVnTime(
          midnight,
          PAST_SLOT_HOURS[(i + index) % PAST_SLOT_HOURS.length],
        );
        const service = services[i % services.length];
        const mode =
          service.allowInstant && i % 3 === 0 ? 'instant' : 'scheduled';
        const createdAt =
          mode === 'instant'
            ? new Date(startAt.getTime() - MINUTE_MS)
            : new Date(startAt.getTime() - (2 + random() * 70) * 3_600_000);
        const template = AREA_TEMPLATES[service.practiceAreaSlug];
        const isCancelled = i % 20 === 19;
        rows.push({
          slug: randomUUID(),
          userId: clientIds[(i * 7 + index * 3) % clientIds.length],
          lawyerProfileId: profileId,
          service,
          mode,
          startAt,
          createdAt,
          problemDescription: pick(template.problems, random),
          status: isCancelled ? 'cancelled' : 'completed',
          ...(isCancelled
            ? { cancelReason: pick(CANCEL_REASONS, random) }
            : { completed: completedOutcome(template) }),
        });
      }

      // A few upcoming bookings, so the booking panel shows taken hours.
      const scheduled = services.filter((service) => !service.allowInstant);
      const upcomingWindows = windows.filter(
        (window) => window.startAt.getTime() > now + 2 * 3_600_000,
      );
      for (let k = 0; k < 5; k += 1) {
        const window =
          upcomingWindows[(k * 4 + index) % upcomingWindows.length];
        if (!window) break;
        const service = scheduled[k % scheduled.length];
        const startAt = new Date(
          window.startAt.getTime() + ((k + index) % 2) * 30 * MINUTE_MS,
        );
        const range = {
          startAt,
          endAt: new Date(
            startAt.getTime() + service.durationMinutes * MINUTE_MS,
          ),
        };
        const takenByLawyer = rows.some(
          (row) =>
            row.status !== 'completed' &&
            row.status !== 'cancelled' &&
            overlaps(range, {
              startAt: row.startAt,
              endAt: new Date(
                row.startAt.getTime() + row.service.durationMinutes * MINUTE_MS,
              ),
            }),
        );
        if (range.endAt > window.endAt || takenByLawyer) continue;
        const clientId = clientIds
          .map(
            (_, offset) =>
              clientIds[(index * 5 + k + offset) % clientIds.length],
          )
          .find((id) =>
            clientBookings.get(id)!.every((booked) => !overlaps(booked, range)),
          );
        if (clientId === undefined) continue;
        clientBookings.get(clientId)!.push(range);
        rows.push({
          slug: randomUUID(),
          userId: clientId,
          lawyerProfileId: profileId,
          service,
          mode: 'scheduled',
          startAt,
          createdAt: new Date(now - (1 + k) * 3_600_000),
          problemDescription: pick(
            AREA_TEMPLATES[service.practiceAreaSlug].problems,
            random,
          ),
          status: k < 3 ? 'confirmed' : 'requested',
        });
      }

      await insertRows(
        manager,
        'Consultations',
        CONSULTATION_COLUMNS,
        rows.map((row) => toConsultationValues(row, settings)),
      );

      // Reviews on a random subset of the completed consultations.
      const completed = rows.filter((row) => row.status === 'completed');
      const reviewed = completed
        .map((row) => ({ row, order: random() }))
        .sort((a, b) => a.order - b.order)
        .slice(0, lawyer.reviewCount)
        .map(({ row }) => row);
      const ratings = buildRatings(reviewed.length, lawyer.avgRating, random);
      const idRows: { id: number; slug: string }[] = await manager.query(
        `SELECT "id", "slug" FROM "Consultations" WHERE "lawyerProfileId" = $1`,
        [profileId],
      );
      const consultationIds = new Map(idRows.map((row) => [row.slug, row.id]));
      for (const row of rows) {
        // A cancelled one was refunded before this history starts, so no
        // money of it is left to move.
        if (row.status === 'cancelled') continue;
        const { platformFee, lawyerEarning } = splitPrice(
          row.service.price,
          settings.platformFeePercent,
        );
        money.push({
          consultationId: consultationIds.get(row.slug)!,
          userId: row.userId,
          price: row.service.price,
          ...(row.status === 'completed'
            ? {
                completed: { lawyerUserId: userId, lawyerEarning, platformFee },
              }
            : {}),
        });
      }
      await insertRows(
        manager,
        'Reviews',
        [
          'consultationId',
          'userId',
          'lawyerProfileId',
          'rating',
          'comment',
          'isAnonymous',
          'createdAt',
        ],
        reviewed.map((row, i) => {
          const rating = ratings[i];
          const pool =
            rating >= 4
              ? GOOD_COMMENTS
              : rating === 3
                ? MIXED_COMMENTS
                : BAD_COMMENTS;
          const endAt =
            row.startAt.getTime() + row.service.durationMinutes * MINUTE_MS;
          return [
            consultationIds.get(row.slug),
            row.userId,
            profileId,
            rating,
            random() < 0.15 ? null : pick(pool, random),
            random() < 0.12,
            new Date(
              Math.min(
                endAt + (1 + random() * 60) * 3_600_000,
                now - MINUTE_MS,
              ),
            ),
          ];
        }),
      );
    }

    await runDemoMoney(manager, money, reviewerId);

    // The profile counters are denormalized totals of the rows above.
    await manager.query(
      `UPDATE "LawyerProfiles" p SET
         "reviewCount" = (SELECT COUNT(*) FROM "Reviews" r WHERE r."lawyerProfileId" = p."id" AND NOT r."isHidden"),
         "avgRating" = COALESCE((SELECT ROUND(AVG(r."rating"), 2) FROM "Reviews" r WHERE r."lawyerProfileId" = p."id" AND NOT r."isHidden"), 0),
         "completedCount" = (SELECT COUNT(*) FROM "Consultations" c WHERE c."lawyerProfileId" = p."id" AND c."status" = 'completed')
       WHERE p."id" = ANY($1)`,
      [profileIds],
    );

    return seedAiChats(manager, clientIds, createRandom(99));
  });
}

async function main(): Promise<void> {
  const cleanOnly = process.argv.includes('--clean');
  await AppDataSource.initialize();
  try {
    const removed = await removeDemoData();
    console.log(`Removed ${removed.accounts} existing demo account(s).`);
    if (removed.chatSessionIds.length > 0) {
      await withChatMessages(async (collection) => {
        const { deletedCount } = await collection.deleteMany({
          sessionId: { $in: removed.chatSessionIds },
        });
        console.log(`Removed ${deletedCount} existing demo chat message(s).`);
      });
    }
    if (cleanOnly) return;

    const chats = await seedDemoData();
    console.log(
      `Created ${LAWYERS.length} approved demo lawyers and ${CLIENTS.length} demo clients (<name>@${DEMO_EMAIL_DOMAIN} / ${DEMO_PASSWORD}).`,
    );
    await withChatMessages(async (collection) => {
      await collection.insertMany(chats);
      console.log(
        `Created ${DEMO_QUESTIONS.length} demo AI chats for the question statistics.`,
      );
    });
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
