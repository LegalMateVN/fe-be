import type { VoucherCampaignStatus } from "@/types/promotion";

// GET /admin/promotion-reports (accountant-voucher.md V4).

export interface VoucherCost {
  // Paid out of the fund, what came back on refunds, and the difference.
  subsidized: number;
  returned: number;
  cost: number;
  // Consultations whose discount the fund still bears.
  consultations: number;
}

export interface FeeWaived {
  waived: number;
  consultations: number;
  lawyers: number;
}

export interface PromotionReport {
  from: string;
  to: string;
  vouchers: {
    total: VoucherCost;
    byMonth: (VoucherCost & { month: string })[];
    byCampaign: (VoucherCost & {
      campaignId: number | null;
      name: string | null;
      code: string | null;
      status: VoucherCampaignStatus | null;
      budget: number | null;
      capAtPlatformFee: boolean | null;
    })[];
    pairs: {
      clientId: number;
      clientName: string;
      clientEmail: string;
      clientDeleted: boolean;
      lawyerProfileId: number;
      lawyerName: string;
      consultations: number;
      discount: number;
      campaigns: string[];
    }[];
    // Pairs are listed from this many consultations up.
    pairMinimum: number;
  };
  feesWaived: {
    total: FeeWaived;
    byMonth: (FeeWaived & { month: string })[];
    // name null: the new-lawyer fee (L1).
    byProgramme: (FeeWaived & {
      feePromotionId: number | null;
      name: string | null;
    })[];
  };
}
