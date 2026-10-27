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
