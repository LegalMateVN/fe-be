"use client";

import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { requestPageRefresh } from "@/hooks/use-live-refresh";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate, type Locale, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { formatFeeEnd } from "@/lib/new-lawyer-fee";
import { cn } from "@/lib/utils";
import * as notificationService from "@/services/notification.service";
import { useAuthStore } from "@/store/auth-store";
import type { AppNotification, NotificationType } from "@/types/notification";
import type { UserRole } from "@/types/user";

// Polled until the realtime gateway exists (step 6).
const UNREAD_POLL_INTERVAL_MS = 30_000;
const LIST_LIMIT = 10;

const NOTIFICATION_TEXT: Record<NotificationType, TranslationKey> = {
  lawyer_verification_submitted: "notification.lawyerVerificationSubmitted",
  verification_approved: "notification.verificationApproved",
  verification_rejected: "notification.verificationRejected",
  lawyer_credential_update_submitted: "notification.lawyerCredentialUpdateSubmitted",
  credential_update_approved: "notification.credentialUpdateApproved",
  credential_update_rejected: "notification.credentialUpdateRejected",
  consultation_requested: "notification.consultationRequested",
  instant_request_incoming: "notification.instantRequestIncoming",
  consultation_confirmed: "notification.consultationConfirmed",
  consultation_rejected: "notification.consultationRejected",
  consultation_expired: "notification.consultationExpired",
  consultation_cancelled: "notification.consultationCancelled",
  consultation_reminder: "notification.consultationReminder",
  consultation_started: "notification.consultationStarted",
  summary_required: "notification.summaryRequired",
  consultation_ended: "notification.consultationEnded",
  consultation_absence_reminder: "notification.consultationAbsenceReminder",
  consultation_absence_cancellable: "notification.consultationAbsenceCancellable",
  consultation_completed: "notification.consultationCompleted",
  new_message: "notification.newMessage",
  call_missed: "notification.callMissed",
  review_received: "notification.reviewReceived",
  review_updated: "notification.reviewUpdated",
  report_submitted: "notification.reportSubmitted",
  dispute_opened: "notification.disputeOpened",
  dispute_resolved: "notification.disputeResolved",
  dispute_dismissed: "notification.disputeDismissed",
  report_resolved: "notification.reportResolved",
  withdrawal_requested: "notification.withdrawalRequested",
  withdrawal_payout_failed: "notification.withdrawalPayoutFailed",
  topup_succeeded: "notification.topupSucceeded",
  withdrawal_paid: "notification.withdrawalPaid",
  withdrawal_rejected: "notification.withdrawalRejected",
  withdrawal_transfer_failed: "notification.withdrawalTransferFailed",
  voucher_campaign_submitted: "notification.voucherCampaignSubmitted",
  voucher_campaign_approved: "notification.voucherCampaignApproved",
  voucher_campaign_rejected: "notification.voucherCampaignRejected",
  voucher_campaign_ended: "notification.voucherCampaignEnded",
  promotion_funded: "notification.promotionFunded",
  new_lawyer_fee_started: "notification.newLawyerFeeStarted",
  new_lawyer_fee_ending: "notification.newLawyerFeeEnding",
  new_lawyer_fee_ended: "notification.newLawyerFeeEnded",
  fee_promotion_joined: "notification.feePromotionJoined",
  fee_promotion_ending: "notification.feePromotionEnding",
  fee_promotion_ended: "notification.feePromotionEnded",
  voucher_granted: "notification.voucherGranted",
};

// A review edited without changing the stars reads as a comment edit, not
// "5 → 5 stars".
function notificationText(
  notification: AppNotification,
  role: UserRole | undefined,
): TranslationKey {
  const { rating, previousRating, byAdmin, noShow } = notification.data;
  if (notification.type === "review_updated" && rating === previousRating) {
    return "notification.reviewCommentUpdated";
  }
  // {name} is the other side, who did not cancel these.
  if (notification.type === "consultation_cancelled" && byAdmin) {
    return "notification.consultationCancelledByAdmin";
  }
  if (notification.type === "consultation_cancelled" && noShow) {
    return role === "lawyer"
      ? "notification.consultationNoShowLawyer"
      : "notification.consultationNoShowClient";
  }
  // A fee programme with a limit says how many consultations it covers.
  if (
    notification.type === "fee_promotion_joined" &&
    typeof notification.data.maxConsultations === "number"
  ) {
    return "notification.feePromotionJoinedLimited";
  }
  // A campaign ended by the accountant, by its end date or its quota.
  if (notification.type === "voucher_campaign_ended") {
    if (notification.data.reason === "period_over") {
      return "notification.voucherCampaignExpired";
    }
    if (notification.data.reason === "quota_used_up") {
      return "notification.voucherCampaignQuotaUsed";
    }
  }
  return NOTIFICATION_TEXT[notification.type] ?? "notification.generic";
}

// Times are ISO strings and amounts plain VND (the backend doesn't know the
// reader's language), so both are formatted here before filling the template.
function notificationParams(
  notification: AppNotification,
  locale: Locale,
): AppNotification["data"] {
  const data = { ...notification.data };
  if (typeof data.startAt === "string") {
    data.startAt = formatDateTime(data.startAt, locale);
  }
  if (typeof data.amount === "number") {
    data.amount = formatVnd(data.amount, locale);
  }
  if (typeof data.budget === "number") {
    data.budget = formatVnd(data.budget, locale);
  }
  // A handed-out voucher: "50.000 ₫" or "10%".
  if (notification.type === "voucher_granted") {
    const { discountType, discountValue } = notification.data;
    if (typeof discountValue === "number") {
      data.discount =
        discountType === "percent"
          ? `${discountValue}%`
          : formatVnd(discountValue, locale);
    }
  }
  // The new-lawyer fee's end (and a voucher's), "14:00 12/12" like the
  // portal's card.
  if (typeof data.endsAt === "string") {
    data.endsAt = formatFeeEnd(data.endsAt, locale);
  }
  return data;
}

// Consultation notices go to each side's own page of that consultation.
function getNotificationLink(
  notification: AppNotification,
  role: UserRole | undefined,
): string | null {
  // Reports and disputes: admins open the report, the two sides their
  // consultation.
  if (role === "admin" && notification.data.reportId) {
    return `/admin/reports/${notification.data.reportId}`;
  }
  // A message or a missed call belongs to the room, which owns the
  // conversation (the consultation page only links to it). Rows written
  // before the backend sent conversationSlug fall back to that page.
  if (notification.type === "new_message" || notification.type === "call_missed") {
    const { conversationSlug } = notification.data;
    if (conversationSlug) {
      const inbox = role === "lawyer" ? "/lawyer/messages" : "/messages";
      return `${inbox}/${conversationSlug}`;
    }
  }
  if (
    notification.type.startsWith("consultation_") ||
    notification.type === "instant_request_incoming" ||
    notification.type.startsWith("dispute_") ||
    notification.type === "report_resolved" ||
    notification.type === "summary_required" ||
    notification.type === "review_received" ||
    notification.type === "review_updated" ||
    notification.type === "new_message" ||
    notification.type === "call_missed"
  ) {
    const base = role === "lawyer" ? "/lawyer/consultations" : "/consultations";
    return `${base}/${notification.data.consultationSlug}`;
  }
  // The payout queue: only the admin and the accountant get these.
  if (
    notification.type === "withdrawal_requested" ||
    notification.type === "withdrawal_payout_failed"
  ) {
    return "/admin/withdrawals";
  }
  // Staff only: campaigns waiting for or back from the accountant, and the
  // fund receiving money (accountant-voucher.md § B).
  if (notification.type.startsWith("voucher_campaign_")) {
    return "/admin/vouchers";
  }
  if (notification.type === "promotion_funded") {
    return "/admin/finance/promotion";
  }
  if (
    notification.type.startsWith("new_lawyer_fee_") ||
    notification.type.startsWith("fee_promotion_")
  ) {
    return "/lawyer/services";
  }
  if (notification.type === "voucher_granted") {
    return "/vouchers";
  }
  switch (notification.type) {
    case "lawyer_verification_submitted":
    case "lawyer_credential_update_submitted":
      return `/admin/lawyers/${notification.data.lawyerProfileId}`;
    case "verification_approved":
    case "verification_rejected":
    case "credential_update_approved":
    case "credential_update_rejected":
      return "/lawyer/profile";
    case "topup_succeeded":
    case "withdrawal_paid":
    case "withdrawal_rejected":
    case "withdrawal_transfer_failed":
      // A lawyer's wallet lives in their own portal (§2); /wallet is the
      // client's page and turns them away.
      return role === "lawyer" ? "/lawyer/wallet" : "/wallet";
    default:
      return null;
  }
}

// triggerClassName restyles the bell for colored headers (site header).
export function NotificationBell({
  triggerClassName,
}: {
  triggerClassName?: string;
} = {}) {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const role = useAuthStore((state) => state.user?.role);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);

  const lastUnread = useRef<number | null>(null);
  const refreshUnreadCount = useCallback(async () => {
    try {
      const count = await notificationService.getUnreadCount();
      // Something new happened: the page on screen catches up too.
      if (lastUnread.current !== null && count > lastUnread.current) {
        requestPageRefresh();
      }
      lastUnread.current = count;
      setUnreadCount(count);
    } catch (err) {
      logStoreError("Failed to load unread notification count", err);
    }
  }, []);

  useEffect(() => {
    // queueMicrotask keeps the first setState out of the effect body (the
    // project's set-state-in-effect lint rule, see usePaginatedQuery).
    queueMicrotask(() => void refreshUnreadCount());
    const timer = setInterval(
      () => void refreshUnreadCount(),
      UNREAD_POLL_INTERVAL_MS,
    );
    // Coming back to the tab or window (e.g. from the other side's window)
    // shouldn't wait for the next poll.
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refreshUnreadCount();
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [refreshUnreadCount]);

  const loadNotifications = async () => {
    setIsLoadingList(true);
    try {
      setNotifications(await notificationService.getNotifications(LIST_LIMIT));
    } catch (err) {
      logStoreError("Failed to load notifications", err);
    } finally {
      setIsLoadingList(false);
    }
  };

  // The badge refreshes with the list, so the two never disagree.
  const handleOpenChange = (open: boolean) => {
    if (!open) return;
    void loadNotifications();
    void refreshUnreadCount();
  };

  const handleSelect = async (notification: AppNotification) => {
    if (!notification.readAt) {
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, readAt: new Date().toISOString() }
            : item,
        ),
      );
      setUnreadCount((count) => Math.max(0, count - 1));
      if (lastUnread.current) lastUnread.current -= 1;
      notificationService
        .markRead(notification.id)
        .catch((err) => logStoreError("Failed to mark notification read", err));
    }
    const link = getNotificationLink(notification, role);
    if (link) {
      router.push(link);
      // Already on that page, router.push changes nothing: the page
      // loads its data again instead (useLiveRefresh).
      requestPageRefresh();
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      const now = new Date().toISOString();
      setNotifications((current) =>
        current.map((item) => ({ ...item, readAt: item.readAt ?? now })),
      );
      setUnreadCount(0);
      lastUnread.current = 0;
    } catch (err) {
      logStoreError("Failed to mark all notifications read", err);
    }
  };

  return (
    <DropdownMenu onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "relative h-10 w-10 rounded-lg text-muted-foreground hover:bg-muted",
              triggerClassName,
            )}
            title={t("notification.title")}
            aria-label={t("notification.title")}
          />
        }
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-count"
            className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-white"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-sm font-semibold">{t("notification.title")}</span>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <CheckCheck className="size-3.5" />
              {t("notification.markAllRead")}
            </button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto p-1">
          {isLoadingList && notifications.length === 0 ? (
            <div className="flex justify-center py-6">
              <Loader2 className="size-5 animate-spin text-primary" />
            </div>
          ) : notifications.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {t("notification.empty")}
            </p>
          ) : (
            notifications.map((notification) => (
              <DropdownMenuItem
                key={notification.id}
                onClick={() => handleSelect(notification)}
                className="flex items-start gap-2 px-3 py-2.5"
              >
                <span
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    notification.readAt ? "bg-transparent" : "bg-primary",
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block whitespace-normal text-sm",
                      !notification.readAt && "font-medium",
                    )}
                  >
                    {interpolate(
                      // A type added on the backend before this list knows it
                      // falls back to a generic line instead of crashing.
                      t(notificationText(notification, role)),
                      notificationParams(notification, locale),
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {formatDateTime(notification.createdAt, locale)}
                  </span>
                </span>
              </DropdownMenuItem>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
