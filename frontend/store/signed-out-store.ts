import { create } from "zustand";

// Why this tab's session just ended on its own, while the dialog that says
// so is open (components/auth/signed-out-dialog.tsx). Only "elsewhere" so
// far: the account signed in on another browser (keycloak-auth.md, "Một
// phiên cho mỗi loại thiết bị"). Per tab, never stored.
export type SignedOutReason = "elsewhere";

interface SignedOutState {
  reason: SignedOutReason | null;
  show: (reason: SignedOutReason) => void;
  clear: () => void;
}

export const useSignedOutStore = create<SignedOutState>()((set) => ({
  reason: null,
  show: (reason) => set({ reason }),
  clear: () => set({ reason: null }),
}));
