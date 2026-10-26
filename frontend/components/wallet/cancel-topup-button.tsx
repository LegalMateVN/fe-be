"use client";

import { Loader2, X } from "lucide-react";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as topupService from "@/services/topup.service";
import type { TopupOrder } from "@/types/topup";

// Gives up on a pending top-up. The gateway's own "back" link doesn't always
// bring the user here (MoMo's sandbox only reloads its page), so this is the
// way out. onDone gets the order as the backend left it — still paid if the
// payment had already gone through.
export function CancelTopupButton({
  orderCode,
  onDone,
  className,
}: {
  orderCode: number;
  onDone: (order: TopupOrder) => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setIsCancelling(true);
    setError(null);
    try {
      const order = await topupService.cancelTopup(orderCode);
      setIsOpen(false);
      onDone(order);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("topup.cancelError"));
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setIsOpen(true)}
        className={className}
      >
        <X className="size-4" />
        {t("topup.cancelOrder")}
      </Button>
      <AlertDialog
        open={isOpen}
        onOpenChange={(open) => !isCancelling && setIsOpen(open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("topup.cancelDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("topup.cancelDialogDesc")}</AlertDialogDescription>
          </AlertDialogHeader>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isCancelling}>{t("topup.keepOrder")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              disabled={isCancelling}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isCancelling && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("topup.cancelOrder")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
