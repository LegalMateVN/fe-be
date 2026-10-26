"use client";

import { WalletContent } from "@/components/wallet/wallet-content";

// The lawyer's wallet: earnings waiting out the dispute window and what
// can be withdrawn (see WalletContent).
export default function LawyerWalletPage() {
  return <WalletContent isLawyer />;
}
