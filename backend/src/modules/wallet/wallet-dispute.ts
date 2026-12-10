// How a dispute's refund is split (phase2-data-model.md §6), free of DB/Nest
// dependencies so it's unit-tested directly (wallet-dispute.spec.ts).

export interface DisputeRefundSplit {
  // Taken back from the lawyer's pending earning.
  fromLawyer: number;
  // Taken back from PLATFORM_REVENUE (the fee).
  fromPlatform: number;
  // What the lawyer keeps; settled at once, the dispute being over.
  settled: number;
}

// `amount` comes back in the proportion the price was split at hire time
// (90/10 with the default fee), so the platform gives back its share of the
// fee too. The lawyer's part is rounded to whole VND and the platform takes
// the rest, so the two always add up to `amount`. BigInt: amount ×
// lawyerEarning can pass 2^53 for large prices.
export function splitDisputeRefund(
  amount: number,
  lawyerEarning: number,
  platformFee: number,
): DisputeRefundSplit {
  const price = BigInt(lawyerEarning + platformFee);
  const fromLawyer = Number(
    (BigInt(amount) * BigInt(lawyerEarning) * 2n + price) / (2n * price),
  );
  return {
    fromLawyer,
    fromPlatform: amount - fromLawyer,
    settled: lawyerEarning - fromLawyer,
  };
}

// A dispute on a consultation hired with a voucher (accountant-voucher.md
// § B5). The client gets back at most what they paid (`paidAmount`); the
// fund's subsidy goes back to the fund in the same proportion
// r = amount / paidAmount. Lawyer and platform give back r × their share
// of the full price, as for any dispute.
export interface VoucherDisputeRefundSplit extends DisputeRefundSplit {
  // To the client: always exactly `amount`.
  toClient: number;
  // Back to the PROMOTION fund: r × discountAmount.
  toPromotion: number;
  // How the client's and the fund's parts are taken from the lawyer and
  // the platform; each pair adds up to fromLawyer / fromPlatform.
  clientFromLawyer: number;
  clientFromPlatform: number;
  promotionFromLawyer: number;
  promotionFromPlatform: number;
}

export function splitVoucherDisputeRefund(
  amount: number,
  paidAmount: number,
  discountAmount: number,
  lawyerEarning: number,
  platformFee: number,
): VoucherDisputeRefundSplit {
  // r × discountAmount, to whole VND; all of it on a full refund.
  const toPromotion =
    amount === paidAmount
      ? discountAmount
      : Number(
          (BigInt(amount) * BigInt(discountAmount) * 2n + BigInt(paidAmount)) /
            (2n * BigInt(paidAmount)),
        );
  const total = splitDisputeRefund(
    amount + toPromotion,
    lawyerEarning,
    platformFee,
  );
  // The fund's part comes out of both in the same proportion; the client's
  // is the rest, so every pair adds up exactly.
  const promotionFromLawyer = Math.min(
    total.fromLawyer,
    splitDisputeRefund(toPromotion, lawyerEarning, platformFee).fromLawyer,
  );
  const promotionFromPlatform = toPromotion - promotionFromLawyer;
  return {
    ...total,
    toClient: amount,
    toPromotion,
    clientFromLawyer: total.fromLawyer - promotionFromLawyer,
    clientFromPlatform: total.fromPlatform - promotionFromPlatform,
    promotionFromLawyer,
    promotionFromPlatform,
  };
}
