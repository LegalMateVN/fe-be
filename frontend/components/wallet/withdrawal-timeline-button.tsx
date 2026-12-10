"use client";

import { History, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  auditActionText,
  auditActorText,
  auditDetailLines,
} from "@/lib/audit-log";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import * as auditLogService from "@/services/audit-log.service";
import type { AuditLogEntry } from "@/types/audit-log";
import type { AdminWithdrawal } from "@/types/withdrawal";

type Step = {
  key: string;
  at: string;
  who: string;
  what: string;
  details: string[];
  failed?: boolean;
};

// "Lịch sử" on a withdrawal (accountant-voucher.md § A3): the owner asked
// → the accountant sent it to PayOS → PayOS said FAILED: wrong account →
// the accountant paid it by hand, reference FT…. The request's own row gives
// the first step (and the owner's cancelling, which isn't staff work); the
// audit log gives everything staff and PayOS did.
export function WithdrawalTimelineButton({
  request,
}: {
  request: AdminWithdrawal;
}) {
  const { t, locale } = useTranslation();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<AuditLogEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setOpen(true);
    setError(null);
    setEntries(null);
    try {
      setEntries(
        await auditLogService.getAuditTimeline("withdrawal", request.id),
      );
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("auditLog.loadError"));
    }
  };

  const steps: Step[] = entries
    ? [
        {
          key: "created",
          at: request.createdAt,
          who: interpolate(t("auditLog.timelineOwner"), {
            name: request.userName,
          }),
          what: t("auditLog.timelineCreated"),
          details: [
            `${t("auditLog.detail.amount")}: ${formatVnd(request.amount, locale)}`,
          ],
        },
        ...entries.map((entry) => ({
          key: String(entry.id),
          at: entry.createdAt,
          who: auditActorText(t, entry),
          what: auditActionText(t, entry.action),
          details: auditDetailLines(t, entry, locale).filter(
            (line) => !line.startsWith(`${t("auditLog.detail.amount")}:`),
          ),
          failed: entry.action === "withdrawal.payout_failed",
        })),
        ...(request.status === "cancelled" && request.processedAt
          ? [
              {
                key: "cancelled",
                at: request.processedAt,
                who: interpolate(t("auditLog.timelineOwner"), {
                  name: request.userName,
                }),
                what: t("auditLog.timelineCancelled"),
                details: [],
              },
            ]
          : []),
      ]
    : [];

  return (
    <>
      <Button
        variant="ghost"
        className="h-8 text-xs"
        onClick={() => void load()}
        data-testid={`timeline-${request.id}`}
      >
        <History className="size-3.5" />
        {t("auditLog.timelineButton")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {interpolate(t("auditLog.timelineTitle"), { code: request.code })}
            </DialogTitle>
            <DialogDescription>
              {`${request.userName} · ${formatVnd(request.amount, locale)}`}
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : entries === null ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-5 animate-spin text-primary" />
            </div>
          ) : (
            // The scroll box gets the padding, so the dots on the line
            // aren't clipped by it.
            <div className="max-h-[60vh] overflow-y-auto pl-2">
              <ol
                className="space-y-4 border-l pl-5"
                data-testid="withdrawal-timeline"
              >
                {steps.map((step) => (
                  <li key={step.key} className="relative">
                    <span
                      className={cn(
                        "absolute -left-[26px] top-1.5 size-2.5 rounded-full border-2 border-background",
                        step.failed ? "bg-destructive" : "bg-primary",
                      )}
                    />
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(step.at, locale)}
                    </p>
                    <p
                      className={cn(
                        "text-sm font-medium",
                        step.failed && "text-destructive",
                      )}
                    >
                      {step.what}
                    </p>
                    <p className="text-xs text-muted-foreground">{step.who}</p>
                    {step.details.map((line) => (
                      <p key={line} className="text-xs [overflow-wrap:anywhere]">
                        {line}
                      </p>
                    ))}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
