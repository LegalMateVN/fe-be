"use client";

import {
  AlertCircle,
  FileText,
  HelpCircle,
  Loader2,
  MessagesSquare,
  Minus,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import * as dashboardService from "@/services/dashboard.service";
import type { Locale } from "@/store/locale-store";
import type {
  DashboardStats,
  DocumentStatusCount,
  MonthlyQuestionCount,
} from "@/types/dashboard";
import type { DocumentIngestionStatus } from "@/types/document";
import type { TranslationKey } from "@/lib/i18n/translations";

const CHART_HEIGHT_PX = 260;
// Chừa khoảng trống phía trên cột cao nhất cho số đếm — số này được định vị
// tuyệt đối (không nằm trong flow) nên không thể tự "xin thêm chỗ" từ flex
// layout: nếu cột cao nhất cao đúng bằng cả khung, số đếm của riêng nó sẽ bị
// đẩy tràn xuống dưới nhãn trục, còn các cột thấp hơn thì không — khiến các
// nhãn trục trông như bị lệch hàng so với nhau.
const BAR_NUMBER_RESERVE_PX = 32;

const STATUS_LABEL_KEY: Record<DocumentIngestionStatus, TranslationKey> = {
  pending: "adminDocuments.statusPending",
  processing: "adminDocuments.statusProcessing",
  completed: "adminDocuments.statusCompleted",
  failed: "adminDocuments.statusFailed",
  cancelled: "adminDocuments.statusCancelled",
};

// Cùng ngôn ngữ màu với badge trạng thái ở trang quản lý tài liệu
// (adminDocuments/page.tsx STATUS_CLASS) nhưng đậm hơn để đọc được khi tô
// đầy cả cột thay vì chỉ viền/nền nhạt của badge.
const STATUS_BAR_CLASS: Record<DocumentIngestionStatus, string> = {
  pending: "bg-muted-foreground/40",
  processing: "bg-amber-400 dark:bg-amber-500",
  completed: "bg-emerald-500",
  failed: "bg-destructive",
  cancelled: "bg-slate-400 dark:bg-slate-500",
};

function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN").format(
    value,
  );
}

function formatMonthLabel(monthKey: string, locale: Locale): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    month: "short",
  }).format(date);
}

function GrowthBadge({
  percent,
  locale,
}: {
  percent: number | null;
  locale: Locale;
}) {
  const { t } = useTranslation();

  if (percent === null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
        {t("adminDashboard.growthNew")}
      </span>
    );
  }

  if (percent === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
        <Minus className="size-3" /> 0%
      </span>
    );
  }

  const isPositive = percent > 0;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        isPositive
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
          : "bg-destructive/10 text-destructive",
      )}
    >
      {isPositive ? (
        <TrendingUp className="size-3" />
      ) : (
        <TrendingDown className="size-3" />
      )}
      {isPositive ? "+" : ""}
      {formatNumber(percent, locale)}%
    </span>
  );
}

function StatCard({
  icon,
  label,
  value,
  growthPercent,
  locale,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  growthPercent: number | null;
  locale: Locale;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-3 text-2xl font-bold">
        {formatNumber(value, locale)}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <GrowthBadge percent={growthPercent} locale={locale} />
        {t("adminDashboard.growthVsLastMonth")}
      </div>
    </div>
  );
}

function MonthlyQuestionsChart({
  data,
  locale,
}: {
  data: MonthlyQuestionCount[];
  locale: Locale;
}) {
  const { t } = useTranslation();
  const max = Math.max(1, ...data.map((d) => d.count));
  const hasData = data.some((d) => d.count > 0);

  const barMaxHeight = CHART_HEIGHT_PX - BAR_NUMBER_RESERVE_PX;

  return (
    <div className="relative flex items-end gap-3" style={{ height: CHART_HEIGHT_PX }}>
      {data.map((d) => {
        const barHeight = hasData
          ? Math.max((d.count / max) * barMaxHeight, d.count > 0 ? 4 : 0)
          : 0;

        return (
          <div
            key={d.month}
            className="flex h-full min-w-0 flex-1 flex-col items-center gap-2"
          >
            <div className="relative flex w-full flex-1 items-end justify-center">
              <div
                className="w-full max-w-10 rounded-t-md bg-blue-500 transition-[height] duration-300"
                style={{ height: barHeight }}
              />
              {d.count > 0 && (
                <span
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-medium tabular-nums"
                  style={{ bottom: barHeight + 4 }}
                >
                  {formatNumber(d.count, locale)}
                </span>
              )}
            </div>
            <span className="text-center text-xs text-muted-foreground">
              {formatMonthLabel(d.month, locale)}
            </span>
          </div>
        );
      })}
      {!hasData && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          {t("adminDashboard.noData")}
        </div>
      )}
    </div>
  );
}

function DocumentStatusChart({
  data,
  locale,
}: {
  data: DocumentStatusCount[];
  locale: Locale;
}) {
  const { t } = useTranslation();
  const max = Math.max(1, ...data.map((d) => d.count));
  const hasData = data.some((d) => d.count > 0);

  const barMaxHeight = CHART_HEIGHT_PX - BAR_NUMBER_RESERVE_PX;

  return (
    <div className="relative flex items-end gap-3" style={{ height: CHART_HEIGHT_PX }}>
      {data.map((d) => {
        const barHeight = hasData
          ? Math.max((d.count / max) * barMaxHeight, d.count > 0 ? 4 : 0)
          : 0;

        return (
          <div
            key={d.status}
            className="flex h-full min-w-0 flex-1 flex-col items-center gap-2"
          >
            <div className="relative flex w-full flex-1 items-end justify-center">
              <div
                className={cn(
                  "w-full max-w-10 rounded-t-md transition-[height] duration-300",
                  STATUS_BAR_CLASS[d.status],
                )}
                style={{ height: barHeight }}
              />
              {d.count > 0 && (
                <span
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-medium tabular-nums"
                  style={{ bottom: barHeight + 4 }}
                >
                  {formatNumber(d.count, locale)}
                </span>
              )}
            </div>
            <span className="text-center text-xs text-muted-foreground">
              {t(STATUS_LABEL_KEY[d.status])}
            </span>
          </div>
        );
      })}
      {!hasData && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          {t("adminDashboard.noData")}
        </div>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  const { t, locale } = useTranslation();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      try {
        const data = await dashboardService.getDashboardStats();
        if (!cancelled) {
          setStats(data);
          setError(null);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            getApiErrorMessage(err) || t("adminDashboard.fetchError"),
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{t("adminDashboard.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("adminDashboard.subtitle")}
        </p>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {error}
        </div>
      )}

      {isLoading || !stats ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="mr-2 size-6 animate-spin text-primary" />
          {t("adminDashboard.loading")}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={<Users className="size-4" />}
              label={t("adminDashboard.statUsers")}
              value={stats.totals.users}
              growthPercent={stats.totals.usersGrowthPercent}
              locale={locale}
            />
            <StatCard
              icon={<FileText className="size-4" />}
              label={t("adminDashboard.statDocuments")}
              value={stats.totals.documents}
              growthPercent={stats.totals.documentsGrowthPercent}
              locale={locale}
            />
            <StatCard
              icon={<HelpCircle className="size-4" />}
              label={t("adminDashboard.statQuestionsThisMonth")}
              value={stats.totals.questionsThisMonth}
              growthPercent={stats.totals.questionsGrowthPercent}
              locale={locale}
            />
            <StatCard
              icon={<MessagesSquare className="size-4" />}
              label={t("adminDashboard.statChatSessions")}
              value={stats.totals.chatSessions}
              growthPercent={stats.totals.chatSessionsGrowthPercent}
              locale={locale}
            />
          </div>

          <div className="mt-6 space-y-4">
            <div className="rounded-xl border bg-card p-6">
              <h2 className="font-semibold">
                {t("adminDashboard.monthlyQuestionsTitle")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("adminDashboard.monthlyQuestionsSubtitle")}
              </p>
              <div className="mt-6">
                <MonthlyQuestionsChart
                  data={stats.monthlyQuestions}
                  locale={locale}
                />
              </div>
            </div>

            <div className="rounded-xl border bg-card p-6">
              <h2 className="font-semibold">
                {t("adminDashboard.documentStatusTitle")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("adminDashboard.documentStatusSubtitle")}
              </p>
              <div className="mt-6">
                <DocumentStatusChart
                  data={stats.documentStatusBreakdown}
                  locale={locale}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
