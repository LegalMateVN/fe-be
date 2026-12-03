"use client";

import { LogOut } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { loginPathForPath } from "@/lib/portal";
import { useSignedOutStore } from "@/store/signed-out-store";

// Says why this tab's session just ended on its own — the account signed in
// on another browser (lib/auth-session.ts) — over whatever page is open, as
// the mobile app does. Only its button closes it, and leads to the sign-in
// page of the area the tab is in (a protected area may already be there).
export function SignedOutDialog() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const reason = useSignedOutStore((state) => state.reason);

  const signInAgain = () => {
    useSignedOutStore.getState().clear();
    const loginPath = loginPathForPath(pathname);
    if (pathname !== loginPath) router.push(loginPath);
  };

  return (
    <AlertDialog open={reason !== null}>
      <AlertDialogContent size="sm" className="gap-5 p-6 data-[size=sm]:sm:max-w-sm">
        <AlertDialogHeader>
          <div className="mb-1 flex size-14 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            <LogOut className="size-7" />
          </div>
          <AlertDialogTitle className="text-lg font-semibold">
            {t("signedOut.title")}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center">
            {t("signedOut.elsewhere")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Button
          data-testid="signed-out-sign-in"
          onClick={signInAgain}
          className="h-11 w-full rounded-full bg-red-600 text-white hover:bg-red-700"
        >
          {t("signedOut.signIn")}
        </Button>
      </AlertDialogContent>
    </AlertDialog>
  );
}
