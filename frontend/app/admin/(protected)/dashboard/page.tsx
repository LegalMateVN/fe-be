"use client";

import {
  AlertCircle,
  BarChart3,
  Clock,
  Coins,
  FileText,
  HelpCircle,
  LineChart as LineChartIcon,
  Loader2,
  MessagesSquare,
  Minus,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PieLabelRenderProps, TooltipContentProps } from "recharts";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import * as dashboardService from "@/services/dashboard.service";
import type { Locale } from "@/store/locale-store";
import type {
  DailyStats,
  DashboardStats,
  DocumentStatusCount,
  DocumentTypeCount,
  MonthlyQuestionCount,
  MonthlyResponseTime,
  MonthlyTokenUsage,
  SettledDocumentStatus,
  ThinkingLevelUsage,
  TopActiveUser,
} from "@/types/dashboard";
import type { TranslationKey } from "@/lib/i18n/translations";

const CHART_HEIGHT_PX = 260;

const STATUS_LABEL_KEY: Record<SettledDocumentStatus, TranslationKey> = {
  completed: "adminDocuments.statusCompleted",
  failed: "adminDocuments.statusFailed",
  cancelled: "adminDocuments.statusCancelled",
};

// Uses the same color language as STATUS_CLASS/FILE_TYPE_CLASS in the
// document management page (adminDocuments/page.tsx) for consistency
// throughout the admin section — the only difference is SVG fill needs a
// real color string, Tailwind classes can't be used directly.
const STATUS_PIE_COLORS: Record<SettledDocumentStatus, string> = {
  completed: "#10b981",
  failed: "var(--destructive)",
  cancelled: "#94a3b8",
};

const FILE_TYPE_PIE_COLORS: Record<DocumentTypeCount["fileType"], string> = {
  PDF: "#ef4444",
  DOCX: "#3b82f6",
  TXT: "#94a3b8",
};

// Thinking levels are admin-CRUD-able (their count isn't fixed — see the
// ThinkingLevel entity), unlike STATUS_PIE_COLORS/FILE_TYPE_PIE_COLORS
// above which map by a fixed enum. Colors are assigned by POSITION
// (sortOrder) in the list, cycling around if there are more levels than
// colors.
const THINKING_LEVEL_PIE_COLORS = [
  "#3b82f6",
  "#8b5cf6",
  "#f59e0b",
  "#10b981",
  "#ec4899",
  "#06b6d4",
];

function thinkingLevelColor(index: number): string {
  return THINKING_LEVEL_PIE_COLORS[index % THINKING_LEVEL_PIE_COLORS.length];
}

const CHART_COLORS = {
  questions: "#3b82f6",
  promptTokens: "#60a5fa",
  completionTokens: "#8b5cf6",
  responseTime: "#f59e0b",
  grid: "var(--border)",
  axis: "var(--muted-foreground)",
};

function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN").format(
    value,
  );
}

function formatCompactNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN", {
    notation: "compact",
  }).format(value);
}

function formatDuration(ms: number, locale: Locale): string {
  if (ms < 1000) return `${formatNumber(Math.round(ms), locale)} ms`;
  return `${new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN", {
    maximumFractionDigits: 1,
  }).format(ms / 1000)} s`;
}

function formatMonthLabel(monthKey: string, locale: Locale): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    month: "short",
  }).format(date);
}

function formatMonthTitle(monthKey: string, locale: Locale): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDayLabel(dateKey: string): string {
  const day = dateKey.split("-")[2];
  return String(Number(day));
}

const RADIAN = Math.PI / 180;

// Places the % label right in the middle of the donut's ring thickness
// (instead of floating outside it) — both avoids it getting clipped at
// the container's edge, and allows outerRadius to be made noticeably
// larger so the circle isn't small and lost in excess whitespace.
function renderInsideLabel(props: PieLabelRenderProps): ReactNode {
  const { cx, cy, midAngle, innerRadius, outerRadius, percent } = props;
  if (!percent || percent < 0.05 || midAngle === undefined) return null;

  const radius = Number(innerRadius) + (Number(outerRadius) - Number(innerRadius)) / 2;
  const x = Number(cx) + radius * Math.cos(-midAngle * RADIAN);
  const y = Number(cy) + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={12}
      fontWeight={600}
      fill="white"
    >
      {`${Math.round(percent * 100)}%`}
    </text>
  );
}

function DonutCenterLabel({ value, label }: { value: string; label: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
      <span className="text-xl font-bold text-foreground">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

function PieLegendRow({ items }: { items: { name: string; color: string }[] }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
      {items.map((item) => (
        <span
          key={item.name}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          {item.name}
        </span>
      ))}
    </div>
  );
}

// recharts' default tooltip sets an inline background color (white) —
// completely wrong in dark mode, so it's re-rendered by hand using the
// app's existing bg-popover/border tokens.
function ChartTooltipContent({
  active,
  payload,
  label,
  valueFormatter,
}: TooltipContentProps & {
  valueFormatter?: (value: number) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      {label !== undefined && (
        <p className="mb-1 font-medium text-popover-foreground">{label}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center gap-1.5">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}:</span>
            <span className="font-medium tabular-nums text-popover-foreground">
              {valueFormatter && typeof entry.value === "number"
                ? valueFormatter(entry.value)
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function legendLabel(value: string) {
  return <span className="text-xs text-muted-foreground">{value}</span>;
}

function GrowthBadge({
  percent,
  locale,
  invert = false,
}: {
  percent: number | null;
  locale: Locale;
  invert?: boolean;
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
  // For metrics like "response time", a decrease is what's good —
  // invert=true flips the color (green/red) while still keeping the
  // arrow pointing the real direction of change.
  const isGood = invert ? !isPositive : isPositive;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        isGood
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
  invert,
  formatValue,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | null;
  growthPercent: number | null;
  locale: Locale;
  invert?: boolean;
  formatValue?: (value: number, locale: Locale) => string;
}) {
  const { t } = useTranslation();
  const format = formatValue ?? formatNumber;

  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-3 text-2xl font-bold">
        {value === null ? "—" : format(value, locale)}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <GrowthBadge percent={growthPercent} locale={locale} invert={invert} />
        {t("adminDashboard.growthVsLastMonth")}
      </div>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </div>
        {action}
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}

function EmptyChartState({ label }: { label: string }) {
  return (
    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
      {label}
    </div>
  );
}

function chartClickHandler(
  chartData: { monthKey: string }[],
  onMonthClick?: (month: string) => void,
) {
  if (!onMonthClick) return undefined;
  return (state: { activeIndex?: number | string | null }) => {
    const index = Number(state.activeIndex);
    const point = Number.isInteger(index) ? chartData[index] : undefined;
    if (point) onMonthClick(point.monthKey);
  };
}

function MonthlyQuestionsChart({
  data,
  locale,
  view,
  onMonthClick,
}: {
  data: MonthlyQuestionCount[];
  locale: Locale;
  view: "bar" | "line";
  onMonthClick?: (month: string) => void;
}) {
  const { t } = useTranslation();
  const hasData = data.some((d) => d.count > 0);
  const chartData = data.map((d) => ({
    monthKey: d.month,
    label: formatMonthLabel(d.month, locale),
    count: d.count,
  }));

  if (!hasData) {
    return (
      <div style={{ height: CHART_HEIGHT_PX }}>
        <EmptyChartState label={t("adminDashboard.noData")} />
      </div>
    );
  }

  return (
    <div
      style={{ height: CHART_HEIGHT_PX }}
      className={onMonthClick ? "cursor-pointer" : undefined}
    >
      <ResponsiveContainer width="100%" height="100%">
        {view === "bar" ? (
          <BarChart
            data={chartData}
            margin={{ top: 16, right: 8, left: 0, bottom: 0 }}
            onClick={chartClickHandler(chartData, onMonthClick)}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis dataKey="label" stroke={CHART_COLORS.axis} fontSize={12} tickLine={false} axisLine={false} />
            <YAxis stroke={CHART_COLORS.axis} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              content={(tooltipProps) => (
                <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatNumber(v, locale)} />
              )}
            />
            <Bar
              dataKey="count"
              name={t("adminDashboard.statQuestionsThisMonth")}
              fill={CHART_COLORS.questions}
              radius={[6, 6, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        ) : (
          <LineChart
            data={chartData}
            margin={{ top: 16, right: 16, left: 0, bottom: 0 }}
            onClick={chartClickHandler(chartData, onMonthClick)}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="label"
              stroke={CHART_COLORS.axis}
              fontSize={12}
              tickLine={false}
              axisLine={false}
              padding={{ left: 24, right: 24 }}
            />
            <YAxis stroke={CHART_COLORS.axis} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
            <Tooltip content={(tooltipProps) => (
                <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatNumber(v, locale)} />
              )} />
            <Line
              type="monotone"
              dataKey="count"
              name={t("adminDashboard.statQuestionsThisMonth")}
              stroke={CHART_COLORS.questions}
              strokeWidth={2.5}
              dot={{ r: 4, fill: CHART_COLORS.questions }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        )}
      </ResponsiveContainer>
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
  const hasData = data.some((d) => d.count > 0);
  const chartData = data.map((d) => ({
    status: d.status,
    name: t(STATUS_LABEL_KEY[d.status]),
    value: d.count,
  }));

  if (!hasData) {
    return (
      <div style={{ height: CHART_HEIGHT_PX }}>
        <EmptyChartState label={t("adminDashboard.noData")} />
      </div>
    );
  }

  const total = chartData.reduce((sum, d) => sum + d.value, 0);

  return (
    <div>
      {/* Legend tự vẽ bằng HTML thay vì <Legend> của recharts — để nó không
          ăn bớt chiều cao của chính khung chart (khiến vòng donut bị co lại
          nhỏ hẳn), đồng thời giữ tâm vòng tròn đúng chính giữa div để nhãn
          tổng ở giữa (DonutCenterLabel, canh bằng CSS) không bị lệch. */}
      <div className="relative" style={{ height: CHART_HEIGHT_PX }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius="60%"
              outerRadius="90%"
              paddingAngle={2}
              label={renderInsideLabel}
              labelLine={false}
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.status}
                  fill={STATUS_PIE_COLORS[entry.status]}
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              ))}
            </Pie>
            <Tooltip content={(tooltipProps) => (
                <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatNumber(v, locale)} />
              )} />
          </PieChart>
        </ResponsiveContainer>
        <DonutCenterLabel
          value={formatNumber(total, locale)}
          label={t("adminDashboard.statDocuments")}
        />
      </div>
      <PieLegendRow
        items={chartData.map((d) => ({ name: d.name, color: STATUS_PIE_COLORS[d.status] }))}
      />
    </div>
  );
}

function DocumentsByTypeChart({
  data,
  locale,
}: {
  data: DocumentTypeCount[];
  locale: Locale;
}) {
  const { t } = useTranslation();
  const hasData = data.some((d) => d.count > 0);
  const chartData = data.map((d) => ({
    fileType: d.fileType,
    name: d.fileType,
    value: d.count,
  }));

  if (!hasData) {
    return (
      <div style={{ height: CHART_HEIGHT_PX }}>
        <EmptyChartState label={t("adminDashboard.noData")} />
      </div>
    );
  }

  const total = chartData.reduce((sum, d) => sum + d.value, 0);

  return (
    <div>
      <div className="relative" style={{ height: CHART_HEIGHT_PX }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius="60%"
              outerRadius="90%"
              paddingAngle={2}
              label={renderInsideLabel}
              labelLine={false}
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.fileType}
                  fill={FILE_TYPE_PIE_COLORS[entry.fileType]}
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              ))}
            </Pie>
            <Tooltip content={(tooltipProps) => (
                <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatNumber(v, locale)} />
              )} />
          </PieChart>
        </ResponsiveContainer>
        <DonutCenterLabel
          value={formatNumber(total, locale)}
          label={t("adminDashboard.statDocuments")}
        />
      </div>
      <PieLegendRow
        items={chartData.map((d) => ({ name: d.name, color: FILE_TYPE_PIE_COLORS[d.fileType] }))}
      />
    </div>
  );
}

function ThinkingLevelUsageChart({
  data,
  locale,
}: {
  data: ThinkingLevelUsage[];
  locale: Locale;
}) {
  const { t } = useTranslation();
  const hasData = data.some((d) => d.count > 0);
  const chartData = data.map((d, index) => ({
    key: d.thinkingLevelId,
    name: locale === "en" ? d.labelEn : d.labelVi,
    value: d.count,
    color: thinkingLevelColor(index),
  }));

  if (!hasData) {
    return (
      <div style={{ height: CHART_HEIGHT_PX }}>
        <EmptyChartState label={t("adminDashboard.noData")} />
      </div>
    );
  }

  const total = chartData.reduce((sum, d) => sum + d.value, 0);

  return (
    <div>
      <div className="relative" style={{ height: CHART_HEIGHT_PX }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius="60%"
              outerRadius="90%"
              paddingAngle={2}
              label={renderInsideLabel}
              labelLine={false}
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.key}
                  fill={entry.color}
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              ))}
            </Pie>
            <Tooltip content={(tooltipProps) => (
                <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatNumber(v, locale)} />
              )} />
          </PieChart>
        </ResponsiveContainer>
        <DonutCenterLabel
          value={formatNumber(total, locale)}
          label={t("adminDashboard.thinkingLevelUsageCenterLabel")}
        />
      </div>
      <PieLegendRow
        items={chartData.map((d) => ({ name: d.name, color: d.color }))}
      />
    </div>
  );
}

function TokenUsageChart({
  data,
  locale,
  onMonthClick,
}: {
  data: MonthlyTokenUsage[];
  locale: Locale;
  onMonthClick?: (month: string) => void;
}) {
  const { t } = useTranslation();
  const hasData = data.some((d) => d.promptTokens > 0 || d.completionTokens > 0);
  const chartData = data.map((d) => ({
    monthKey: d.month,
    label: formatMonthLabel(d.month, locale),
    promptTokens: d.promptTokens,
    completionTokens: d.completionTokens,
  }));

  if (!hasData) {
    return (
      <div style={{ height: CHART_HEIGHT_PX }}>
        <EmptyChartState label={t("adminDashboard.noData")} />
      </div>
    );
  }

  return (
    <div
      style={{ height: CHART_HEIGHT_PX }}
      className={onMonthClick ? "cursor-pointer" : undefined}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{ top: 16, right: 8, left: 0, bottom: 0 }}
          onClick={chartClickHandler(chartData, onMonthClick)}
        >
          <defs>
            <linearGradient id="promptTokensGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CHART_COLORS.promptTokens} stopOpacity={0.4} />
              <stop offset="95%" stopColor={CHART_COLORS.promptTokens} stopOpacity={0.05} />
            </linearGradient>
            <linearGradient id="completionTokensGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CHART_COLORS.completionTokens} stopOpacity={0.4} />
              <stop offset="95%" stopColor={CHART_COLORS.completionTokens} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" stroke={CHART_COLORS.axis} fontSize={12} tickLine={false} axisLine={false} />
          <YAxis
            stroke={CHART_COLORS.axis}
            fontSize={12}
            tickLine={false}
            axisLine={false}
            width={40}
            tickFormatter={(value: number) => formatCompactNumber(value, locale)}
          />
          <Tooltip content={(tooltipProps) => (
                <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatNumber(v, locale)} />
              )} />
          <Legend formatter={legendLabel} />
          <Area
            type="monotone"
            dataKey="promptTokens"
            name={t("adminDashboard.tokenUsagePrompt")}
            stackId="1"
            stroke={CHART_COLORS.promptTokens}
            fill="url(#promptTokensGradient)"
          />
          <Area
            type="monotone"
            dataKey="completionTokens"
            name={t("adminDashboard.tokenUsageCompletion")}
            stackId="1"
            stroke={CHART_COLORS.completionTokens}
            fill="url(#completionTokensGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function ResponseTimeChart({
  data,
  locale,
  onMonthClick,
}: {
  data: MonthlyResponseTime[];
  locale: Locale;
  onMonthClick?: (month: string) => void;
}) {
  const { t } = useTranslation();
  const hasData = data.some((d) => d.avgMs !== null);
  const chartData = data.map((d) => ({
    monthKey: d.month,
    label: formatMonthLabel(d.month, locale),
    avgMs: d.avgMs,
  }));

  if (!hasData) {
    return (
      <div style={{ height: CHART_HEIGHT_PX }}>
        <EmptyChartState label={t("adminDashboard.noData")} />
      </div>
    );
  }

  return (
    <div
      style={{ height: CHART_HEIGHT_PX }}
      className={onMonthClick ? "cursor-pointer" : undefined}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={chartData}
          margin={{ top: 16, right: 16, left: 0, bottom: 0 }}
          onClick={chartClickHandler(chartData, onMonthClick)}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="label"
            stroke={CHART_COLORS.axis}
            fontSize={12}
            tickLine={false}
            axisLine={false}
            padding={{ left: 24, right: 24 }}
          />
          <YAxis
            stroke={CHART_COLORS.axis}
            fontSize={12}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(value: number) => formatDuration(value, locale)}
          />
          <Tooltip content={(tooltipProps) => (
            <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatDuration(v, locale)} />
          )} />
          <Line
            type="monotone"
            dataKey="avgMs"
            name={t("adminDashboard.statAvgResponseTime")}
            stroke={CHART_COLORS.responseTime}
            strokeWidth={2.5}
            dot={{ r: 4, fill: CHART_COLORS.responseTime }}
            activeDot={{ r: 6 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

const DRILLDOWN_CHART_HEIGHT_PX = 280;

function DailyQuestionsMiniChart({
  data,
  locale,
}: {
  data: DailyStats["dailyQuestions"];
  locale: Locale;
}) {
  const chartData = data.map((d) => ({
    label: formatDayLabel(d.date),
    count: d.count,
  }));

  return (
    <div style={{ height: DRILLDOWN_CHART_HEIGHT_PX }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" stroke={CHART_COLORS.axis} fontSize={11} tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <YAxis stroke={CHART_COLORS.axis} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} width={28} />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            content={(tooltipProps) => (
              <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatNumber(v, locale)} />
            )}
          />
          <Bar dataKey="count" fill={CHART_COLORS.questions} radius={[4, 4, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function DailyTokenUsageMiniChart({
  data,
  locale,
}: {
  data: DailyStats["dailyTokenUsage"];
  locale: Locale;
}) {
  const { t } = useTranslation();
  const chartData = data.map((d) => ({
    label: formatDayLabel(d.date),
    promptTokens: d.promptTokens,
    completionTokens: d.completionTokens,
  }));

  return (
    <div style={{ height: DRILLDOWN_CHART_HEIGHT_PX }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="dailyPromptTokensGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CHART_COLORS.promptTokens} stopOpacity={0.4} />
              <stop offset="95%" stopColor={CHART_COLORS.promptTokens} stopOpacity={0.05} />
            </linearGradient>
            <linearGradient id="dailyCompletionTokensGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CHART_COLORS.completionTokens} stopOpacity={0.4} />
              <stop offset="95%" stopColor={CHART_COLORS.completionTokens} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" stroke={CHART_COLORS.axis} fontSize={11} tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <YAxis
            stroke={CHART_COLORS.axis}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            width={36}
            tickFormatter={(value: number) => formatCompactNumber(value, locale)}
          />
          <Tooltip content={(tooltipProps) => (
              <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatNumber(v, locale)} />
            )} />
          <Legend formatter={legendLabel} />
          <Area
            type="monotone"
            dataKey="promptTokens"
            name={t("adminDashboard.tokenUsagePrompt")}
            stackId="1"
            stroke={CHART_COLORS.promptTokens}
            fill="url(#dailyPromptTokensGradient)"
          />
          <Area
            type="monotone"
            dataKey="completionTokens"
            name={t("adminDashboard.tokenUsageCompletion")}
            stackId="1"
            stroke={CHART_COLORS.completionTokens}
            fill="url(#dailyCompletionTokensGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function DailyResponseTimeMiniChart({
  data,
  locale,
}: {
  data: DailyStats["dailyResponseTime"];
  locale: Locale;
}) {
  const chartData = data.map((d) => ({
    label: formatDayLabel(d.date),
    avgMs: d.avgMs,
  }));

  return (
    <div style={{ height: DRILLDOWN_CHART_HEIGHT_PX }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" stroke={CHART_COLORS.axis} fontSize={11} tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <YAxis
            stroke={CHART_COLORS.axis}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            width={44}
            tickFormatter={(value: number) => formatDuration(value, locale)}
          />
          <Tooltip content={(tooltipProps) => (
            <ChartTooltipContent {...tooltipProps} valueFormatter={(v) => formatDuration(v, locale)} />
          )} />
          <Line
            type="monotone"
            dataKey="avgMs"
            stroke={CHART_COLORS.responseTime}
            strokeWidth={2}
            dot={{ r: 3, fill: CHART_COLORS.responseTime }}
            activeDot={{ r: 5 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

type DrilldownMetric = "questions" | "tokenUsage" | "responseTime";

interface DrilldownTarget {
  month: string;
  metric: DrilldownMetric;
}

const DRILLDOWN_METRIC_TITLE_KEY: Record<DrilldownMetric, TranslationKey> = {
  questions: "adminDashboard.dailyQuestionsTitle",
  tokenUsage: "adminDashboard.dailyTokenUsageTitle",
  responseTime: "adminDashboard.dailyResponseTimeTitle",
};

function DailyDrilldownDialog({
  target,
  onOpenChange,
  locale,
}: {
  target: DrilldownTarget | null;
  onOpenChange: (open: boolean) => void;
  locale: Locale;
}) {
  const { t } = useTranslation();
  const [data, setData] = useState<DailyStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const month = target?.month ?? null;
  const metric = target?.metric ?? null;

  useEffect(() => {
    if (!month) return;

    let cancelled = false;

    (async () => {
      setData(null);
      setError(null);
      setIsLoading(true);
      try {
        const result = await dashboardService.getDailyStats(month);
        if (!cancelled) setData(result);
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            getApiErrorMessage(err) || t("adminDashboard.drilldownFetchError"),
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
  }, [month]);

  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {metric ? t(DRILLDOWN_METRIC_TITLE_KEY[metric]) : ""}
            {month ? ` · ${formatMonthTitle(month, locale)}` : ""}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {t("adminDashboard.drilldownSubtitle")}
          </p>
        </DialogHeader>

        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="mr-2 size-5 animate-spin text-primary" />
            {t("adminDashboard.drilldownLoading")}
          </div>
        )}

        {!isLoading && error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
            <AlertCircle className="size-5" /> {error}
          </div>
        )}

        {!isLoading && !error && data && metric === "questions" && (
          <DailyQuestionsMiniChart data={data.dailyQuestions} locale={locale} />
        )}
        {!isLoading && !error && data && metric === "tokenUsage" && (
          <DailyTokenUsageMiniChart data={data.dailyTokenUsage} locale={locale} />
        )}
        {!isLoading && !error && data && metric === "responseTime" && (
          <DailyResponseTimeMiniChart data={data.dailyResponseTime} locale={locale} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function TopActiveUsersTable({
  data,
  locale,
}: {
  data: TopActiveUser[];
  locale: Locale;
}) {
  const { t } = useTranslation();

  if (data.length === 0) {
    return (
      <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">
        {t("adminDashboard.topUsersEmpty")}
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">{t("adminDashboard.topUsersRank")}</TableHead>
          <TableHead>{t("adminDashboard.topUsersUser")}</TableHead>
          <TableHead className="text-right">
            {t("adminDashboard.topUsersQuestions")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((user, index) => (
          <TableRow key={user.userId}>
            <TableCell className="text-muted-foreground">{index + 1}</TableCell>
            <TableCell className="whitespace-normal">
              <div className="font-medium">{user.name}</div>
              <div className="text-xs text-muted-foreground">{user.email}</div>
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {formatNumber(user.questionCount, locale)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function DocumentsInProgressBadge({
  pending,
  processing,
}: {
  pending: number;
  processing: number;
}) {
  const { t, locale } = useTranslation();

  // Nothing pending/processing — shows nothing at all (instead of a faint
  // line of text) so this card's action area stays empty exactly like the
  // "File Type" card next to it — only when both headers are the same
  // height do the two donut charts below line up evenly.
  if (pending === 0 && processing === 0) {
    return null;
  }

  const parts = [
    pending > 0 &&
      `${formatNumber(pending, locale)} ${t("adminDocuments.statusPending").toLowerCase()}`,
    processing > 0 &&
      `${formatNumber(processing, locale)} ${t("adminDocuments.statusProcessing").toLowerCase()}`,
  ].filter(Boolean);

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
      <Loader2 className="size-3 animate-spin" />
      {t("adminDashboard.documentsInProgressPrefix")} {parts.join(" · ")}
    </span>
  );
}

function ChartViewToggle({
  view,
  onChange,
}: {
  view: "bar" | "line";
  onChange: (view: "bar" | "line") => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-0.5 rounded-lg border p-0.5">
      <Button
        type="button"
        variant={view === "bar" ? "secondary" : "ghost"}
        size="icon-sm"
        onClick={() => onChange("bar")}
        title={t("adminDashboard.chartViewBar")}
        aria-label={t("adminDashboard.chartViewBar")}
      >
        <BarChart3 className="size-4" />
      </Button>
      <Button
        type="button"
        variant={view === "line" ? "secondary" : "ghost"}
        size="icon-sm"
        onClick={() => onChange("line")}
        title={t("adminDashboard.chartViewLine")}
        aria-label={t("adminDashboard.chartViewLine")}
      >
        <LineChartIcon className="size-4" />
      </Button>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminDashboard.title")} · LegalMateVN Admin`);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [questionsView, setQuestionsView] = useState<"bar" | "line">("bar");
  const [drilldownTarget, setDrilldownTarget] =
    useState<DrilldownTarget | null>(null);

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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
              icon={<MessagesSquare className="size-4" />}
              label={t("adminDashboard.statChatSessions")}
              value={stats.totals.chatSessions}
              growthPercent={stats.totals.chatSessionsGrowthPercent}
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
              icon={<Coins className="size-4" />}
              label={t("adminDashboard.statTokensThisMonth")}
              value={stats.totals.tokensThisMonth}
              growthPercent={stats.totals.tokensGrowthPercent}
              locale={locale}
              formatValue={formatCompactNumber}
            />
            <StatCard
              icon={<Clock className="size-4" />}
              label={t("adminDashboard.statAvgResponseTime")}
              value={stats.totals.avgResponseTimeMsThisMonth}
              growthPercent={stats.totals.avgResponseTimeMsGrowthPercent}
              locale={locale}
              invert
              formatValue={formatDuration}
            />
          </div>

          <div className="mt-6 space-y-4">
            <ChartCard
              title={t("adminDashboard.monthlyQuestionsTitle")}
              subtitle={`${t("adminDashboard.monthlyQuestionsSubtitle")} ${t("adminDashboard.drilldownHint")}`}
              action={
                <ChartViewToggle view={questionsView} onChange={setQuestionsView} />
              }
            >
              <MonthlyQuestionsChart
                data={stats.monthlyQuestions}
                locale={locale}
                view={questionsView}
                onMonthClick={(month) =>
                  setDrilldownTarget({ month, metric: "questions" })
                }
              />
            </ChartCard>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <ChartCard
                title={t("adminDashboard.documentStatusTitle")}
                subtitle={t("adminDashboard.documentStatusSubtitle")}
                action={
                  <DocumentsInProgressBadge
                    pending={stats.documentsInProgress.pending}
                    processing={stats.documentsInProgress.processing}
                  />
                }
              >
                <DocumentStatusChart
                  data={stats.documentStatusBreakdown}
                  locale={locale}
                />
              </ChartCard>

              <ChartCard
                title={t("adminDashboard.documentsByTypeTitle")}
                subtitle={t("adminDashboard.documentsByTypeSubtitle")}
              >
                <DocumentsByTypeChart data={stats.documentsByType} locale={locale} />
              </ChartCard>
            </div>

            <ChartCard
              title={t("adminDashboard.thinkingLevelUsageTitle")}
              subtitle={t("adminDashboard.thinkingLevelUsageSubtitle")}
            >
              <ThinkingLevelUsageChart
                data={stats.thinkingLevelUsage}
                locale={locale}
              />
            </ChartCard>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartCard
                title={t("adminDashboard.tokenUsageTitle")}
                subtitle={`${t("adminDashboard.tokenUsageSubtitle")} ${t("adminDashboard.drilldownHint")}`}
              >
                <TokenUsageChart
                  data={stats.monthlyTokenUsage}
                  locale={locale}
                  onMonthClick={(month) =>
                    setDrilldownTarget({ month, metric: "tokenUsage" })
                  }
                />
              </ChartCard>

              <ChartCard
                title={t("adminDashboard.responseTimeTitle")}
                subtitle={`${t("adminDashboard.responseTimeSubtitle")} ${t("adminDashboard.drilldownHint")}`}
              >
                <ResponseTimeChart
                  data={stats.monthlyResponseTime}
                  locale={locale}
                  onMonthClick={(month) =>
                    setDrilldownTarget({ month, metric: "responseTime" })
                  }
                />
              </ChartCard>
            </div>

            <ChartCard
              title={t("adminDashboard.topUsersTitle")}
              subtitle={t("adminDashboard.topUsersSubtitle")}
            >
              <TopActiveUsersTable data={stats.topActiveUsers} locale={locale} />
            </ChartCard>
          </div>

          <DailyDrilldownDialog
            target={drilldownTarget}
            onOpenChange={(open) => !open && setDrilldownTarget(null)}
            locale={locale}
          />
        </>
      )}
    </div>
  );
}
