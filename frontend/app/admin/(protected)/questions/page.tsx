"use client";

import { AlertCircle, HelpCircle, Loader2, MessagesSquare, SearchX } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";

import { Button } from "@/components/ui/button";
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
import { formatDateTime } from "@/lib/lawyer";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import * as questionStatsService from "@/services/question-stats.service";
import type { Locale } from "@/store/locale-store";
import type {
  AnswerStatusCount,
  QuestionAreaCount,
  QuestionStats,
  UnansweredQuestion,
} from "@/types/question-stats";

// Undefined is "the whole history", which the backend reads when `days`
// is left out.
const RANGES: { days: number | undefined; label: TranslationKey }[] = [
  { days: 7, label: "adminQuestions.range7" },
  { days: 30, label: "adminQuestions.range30" },
  { days: 90, label: "adminQuestions.range90" },
  { days: undefined, label: "adminQuestions.rangeAll" },
];

const UNANSWERED_LIMIT = 20;
const CHART_HEIGHT_PX = 320;
const AREA_ROW_PX = 34;

// Four hues, in this order, validated for colour-blind separation and
// for contrast against both the light and the dark chart surface. Grey
// is not a fifth hue: it is the deliberate "nothing to say" slot, for
// statuses with no meaning of their own and answers too old to have one.
const SERIES = {
  answered: "#3b82f6",
  noContext: "#d97706",
  lawyerInfo: "#8b5cf6",
  guide: "#0891b2",
  other: "#94a3b8",
};

const STATUS_COLORS: Record<string, string> = {
  answered: SERIES.answered,
  no_context: SERIES.noContext,
  lawyer_info: SERIES.lawyerInfo,
  guide: SERIES.guide,
};

// The statuses with a line of their own; everything else (clarify,
// out_of_scope, unsafe, prompt_injection, error, service_unavailable,
// unknown) is named by its own label but drawn in the grey slot.
const STATUS_LABELS: Record<string, TranslationKey> = {
  answered: "adminQuestions.statusAnswered",
  no_context: "adminQuestions.statusNoContext",
  lawyer_info: "adminQuestions.statusLawyerInfo",
  guide: "adminQuestions.statusGuide",
  clarify: "adminQuestions.statusClarify",
  out_of_scope: "adminQuestions.statusOutOfScope",
  unsafe: "adminQuestions.statusUnsafe",
  prompt_injection: "adminQuestions.statusPromptInjection",
  error: "adminQuestions.statusError",
  service_unavailable: "adminQuestions.statusServiceUnavailable",
  unknown: "adminQuestions.statusUnknown",
};

// The answers that mean the assistant could not help — the same list the
// backend counts with (question-stats.rules.ts).
const UNANSWERED_STATUSES = [
  "no_context",
  "out_of_scope",
  "error",
  "service_unavailable",
];

export default function AdminQuestionsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminQuestions.title")} · LegalMateVN Admin`);

  const [days, setDays] = useState<number | undefined>(30);
  const [stats, setStats] = useState<QuestionStats | null>(null);
  const [unanswered, setUnanswered] = useState<UnansweredQuestion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      try {
        const [loadedStats, loadedUnanswered] = await Promise.all([
          questionStatsService.getQuestionStats(days),
          questionStatsService.getUnansweredQuestions(days, UNANSWERED_LIMIT),
        ]);
        if (cancelled) return;
        setStats(loadedStats);
        setUnanswered(loadedUnanswered);
        setError(null);
      } catch (err: unknown) {
        if (!cancelled) {
          setError(getApiErrorMessage(err) || t("adminQuestions.fetchError"));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const unansweredCount = stats
    ? stats.answers
        .filter((answer) => UNANSWERED_STATUSES.includes(answer.status))
        .reduce((total, answer) => total + answer.count, 0)
    : 0;
  const answeredTotal = stats
    ? stats.answers.reduce((total, answer) => total + answer.count, 0)
    : 0;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{t("adminQuestions.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("adminQuestions.subtitle")}
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {RANGES.map((range) => (
          <Button
            key={range.label}
            size="sm"
            variant={range.days === days ? "default" : "outline"}
            onClick={() => setDays(range.days)}
            data-testid={`questions-range-${range.days ?? "all"}`}
          >
            {t(range.label)}
          </Button>
        ))}
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" /> {error}
        </div>
      )}

      {isLoading || !stats ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="mr-2 size-6 animate-spin text-primary" />
          {t("adminQuestions.loading")}
        </div>
      ) : (
        <div className="space-y-6" data-testid="questions-stats">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatTile
              icon={<HelpCircle className="size-4" />}
              label={t("adminQuestions.statQuestions")}
              value={stats.questions}
              locale={locale}
              testId="questions-total"
            />
            <StatTile
              icon={<MessagesSquare className="size-4" />}
              label={t("adminQuestions.statSessions")}
              value={stats.sessions}
              locale={locale}
            />
            <StatTile
              icon={<SearchX className="size-4" />}
              label={t("adminQuestions.statUnanswered")}
              value={unansweredCount}
              hint={
                answeredTotal > 0
                  ? `${Math.round((unansweredCount / answeredTotal) * 100)}%`
                  : undefined
              }
              locale={locale}
            />
          </div>

          <Panel
            title={t("adminQuestions.statusTitle")}
            description={t("adminQuestions.statusDescription")}
          >
            <StatusBreakdown answers={stats.answers} locale={locale} />
          </Panel>

          <Panel
            title={t("adminQuestions.areasTitle")}
            description={t("adminQuestions.areasDescription")}
          >
            <AreaChart areas={stats.areas} locale={locale} />
          </Panel>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel
              title={t("adminQuestions.phrasesTitle")}
              description={
                stats.scanned < stats.questions
                  ? t("adminQuestions.phrasesCapped").replace(
                      "{count}",
                      formatNumber(stats.scanned, locale),
                    )
                  : t("adminQuestions.phrasesDescription")
              }
            >
              <CountTable
                head={t("adminQuestions.phraseColumn")}
                unit={t("adminQuestions.sessionsColumn")}
                rows={stats.phrases.map((phrase) => ({
                  key: phrase.phrase,
                  label: phrase.phrase,
                  count: phrase.count,
                }))}
                empty={t("adminQuestions.noPhrases")}
                locale={locale}
                testId="questions-phrases"
              />
            </Panel>

            <Panel
              title={t("adminQuestions.repeatedTitle")}
              description={t("adminQuestions.repeatedDescription")}
            >
              <CountTable
                head={t("adminQuestions.questionColumn")}
                unit={t("adminQuestions.timesColumn")}
                rows={stats.repeated.map((question) => ({
                  key: question.question,
                  label: question.question,
                  count: question.count,
                }))}
                empty={t("adminQuestions.noRepeated")}
                locale={locale}
                testId="questions-repeated"
              />
            </Panel>
          </div>

          <Panel
            title={t("adminQuestions.unansweredTitle")}
            description={t("adminQuestions.unansweredDescription")}
          >
            <UnansweredTable rows={unanswered} locale={locale} />
          </Panel>
        </div>
      )}
    </div>
  );
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-0.5 mb-4 text-sm text-muted-foreground">{description}</p>
      {children}
    </section>
  );
}

function StatTile({
  icon,
  label,
  value,
  hint,
  locale,
  testId,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint?: string;
  locale: Locale;
  testId?: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-5" data-testid={testId}>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {icon}
        {label}
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums">
        {formatNumber(value, locale)}
        {hint && (
          <span className="ml-2 text-sm font-medium text-muted-foreground">
            {hint}
          </span>
        )}
      </p>
    </div>
  );
}

// One bar for the whole range, split by what the assistant answered.
// Every segment is named with its count in the legend below, so the
// colours never carry the meaning on their own.
function StatusBreakdown({
  answers,
  locale,
}: {
  answers: AnswerStatusCount[];
  locale: Locale;
}) {
  const { t } = useTranslation();
  const total = answers.reduce((sum, answer) => sum + answer.count, 0);
  if (total === 0) {
    return <EmptyState label={t("adminQuestions.noData")} />;
  }

  return (
    <div data-testid="questions-statuses">
      <div className="flex h-6 w-full gap-0.5 overflow-hidden rounded-md">
        {answers.map((answer) => (
          <div
            key={answer.status}
            className="h-full first:rounded-l-md last:rounded-r-md"
            style={{
              width: `${(answer.count / total) * 100}%`,
              backgroundColor: STATUS_COLORS[answer.status] ?? SERIES.other,
            }}
            title={`${statusLabel(t, answer.status)}: ${formatNumber(answer.count, locale)}`}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
        {answers.map((answer) => (
          <span
            key={answer.status}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: STATUS_COLORS[answer.status] ?? SERIES.other,
              }}
            />
            {statusLabel(t, answer.status)}
            <span className="font-medium tabular-nums text-foreground">
              {formatNumber(answer.count, locale)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

// Practice areas read down the page, longest bar first: a name is easier
// to read beside a horizontal bar than turned on its side under a
// vertical one. The bar is split so the part the documents could not
// answer is visible inside the area's own total.
function AreaChart({
  areas,
  locale,
}: {
  areas: QuestionAreaCount[];
  locale: Locale;
}) {
  const { t } = useTranslation();
  if (areas.length === 0) {
    return <EmptyState label={t("adminQuestions.noAreas")} />;
  }

  const data = areas.map((area) => ({
    name: areaName(area, locale),
    answered: area.count - area.unanswered,
    unanswered: area.unanswered,
  }));
  const height = Math.max(CHART_HEIGHT_PX, data.length * AREA_ROW_PX + 60);

  return (
    <div style={{ height }} data-testid="questions-areas">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
          barCategoryGap={8}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border)"
            horizontal={false}
          />
          <XAxis
            type="number"
            stroke="var(--muted-foreground)"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            stroke="var(--muted-foreground)"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            width={160}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.4 }}
            content={(tooltipProps) => (
              <ChartTooltipContent {...tooltipProps} locale={locale} />
            )}
          />
          <Legend formatter={legendLabel} />
          <Bar
            dataKey="answered"
            stackId="area"
            name={t("adminQuestions.statusAnswered")}
            fill={SERIES.answered}
            radius={[0, 0, 0, 0]}
          />
          <Bar
            dataKey="unanswered"
            stackId="area"
            name={t("adminQuestions.unansweredSeries")}
            fill={SERIES.noContext}
            radius={[4, 4, 4, 4]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function CountTable({
  head,
  unit,
  rows,
  empty,
  locale,
  testId,
}: {
  head: string;
  unit: string;
  rows: { key: string; label: string; count: number }[];
  empty: string;
  locale: Locale;
  testId?: string;
}) {
  if (rows.length === 0) return <EmptyState label={empty} />;

  return (
    <Table data-testid={testId}>
      <TableHeader>
        <TableRow>
          <TableHead>{head}</TableHead>
          <TableHead className="w-24 text-right">{unit}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell className="whitespace-normal">{row.label}</TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {formatNumber(row.count, locale)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function UnansweredTable({
  rows,
  locale,
}: {
  rows: UnansweredQuestion[];
  locale: Locale;
}) {
  const { t } = useTranslation();
  if (rows.length === 0) {
    return <EmptyState label={t("adminQuestions.noUnanswered")} />;
  }

  return (
    <div data-testid="questions-unanswered">
      {/* Four columns do not fit a phone — the question would be read one
          word per line — so there each one is a small card instead. */}
      <ul className="space-y-3 sm:hidden">
        {rows.map((row, index) => (
          <li key={`${row.askedAt}-${index}`} className="rounded-lg border p-3">
            <p className="text-sm">{row.question}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <StatusTag status={row.status} />
              <span>{unansweredArea(row, locale)}</span>
              <span>{formatDateTime(row.askedAt, locale)}</span>
            </div>
          </li>
        ))}
      </ul>

      <Table className="hidden sm:table">
        <TableHeader>
          <TableRow>
            <TableHead>{t("adminQuestions.questionColumn")}</TableHead>
            <TableHead className="w-40">{t("adminQuestions.areaColumn")}</TableHead>
            <TableHead className="w-36">{t("adminQuestions.statusColumn")}</TableHead>
            <TableHead className="w-40">{t("adminQuestions.askedAtColumn")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={`${row.askedAt}-${index}`}>
              <TableCell className="whitespace-normal">{row.question}</TableCell>
              <TableCell className="text-muted-foreground">
                {unansweredArea(row, locale)}
              </TableCell>
              <TableCell>
                <StatusTag status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatDateTime(row.askedAt, locale)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function StatusTag({ status }: { status: string }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: STATUS_COLORS[status] ?? SERIES.other }}
      />
      {statusLabel(t, status)}
    </span>
  );
}

function unansweredArea(row: UnansweredQuestion, locale: Locale): string {
  if (!row.areaSlug) return "—";
  return areaName(
    { slug: row.areaSlug, name: row.areaName, nameEn: row.areaNameEn },
    locale,
  );
}

// recharts' own tooltip paints itself white, which is wrong in dark
// mode — the same hand-rolled one the dashboard uses.
function ChartTooltipContent({
  active,
  payload,
  label,
  locale,
}: TooltipContentProps & { locale: Locale }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium text-popover-foreground">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center gap-1.5">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}:</span>
            <span className="font-medium tabular-nums text-popover-foreground">
              {typeof entry.value === "number"
                ? formatNumber(entry.value, locale)
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-lg border border-dashed py-10",
        "text-sm text-muted-foreground",
      )}
    >
      {label}
    </div>
  );
}

function legendLabel(value: string) {
  return <span className="text-xs text-muted-foreground">{value}</span>;
}

function statusLabel(
  t: (key: TranslationKey) => string,
  status: string,
): string {
  const key = STATUS_LABELS[status];
  // A status this build has never heard of still gets a row, under the
  // name the AI service gave it.
  return key ? t(key) : status;
}

function areaName(
  area: { slug: string; name: string | null; nameEn: string | null },
  locale: Locale,
): string {
  const name = locale === "en" ? (area.nameEn ?? area.name) : area.name;
  return name ?? area.slug;
}

function formatNumber(value: number, locale: Locale): string {
  return value.toLocaleString(locale === "en" ? "en-US" : "vi-VN");
}
