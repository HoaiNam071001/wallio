"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { CsvImportDialog } from "@/components/reports/csv-import-dialog";
import { CategoryBreakdownChart } from "@/components/charts/category-breakdown-chart";
import { ChartTypeToggle } from "@/components/charts/chart-type-toggle";
import { AccountBreakdownChart } from "@/components/charts/account-breakdown-chart";
import { DailyTotalsChart, type DailyChartView } from "@/components/charts/daily-totals-chart";
import { DailyCalendarChart } from "@/components/charts/daily-calendar-chart";
import { DailyChartModeToggle, type DailyChartMode } from "@/components/charts/daily-chart-mode-toggle";
import { DailyChartFilterControl } from "@/components/reports/daily-chart-filter";
import { CategoryComparisonCard, type ComparisonMode } from "@/components/dashboard/category-comparison-card";
import { AmountText } from "@/components/shared/amount-text";
import {
  useAccountBreakdown,
  useCategoryBreakdown,
  useDailyTotals,
  usePeriodTotals,
} from "@/lib/hooks/use-summary";
import { useTransactions } from "@/lib/hooks/use-transactions";
import { useAccounts } from "@/lib/hooks/use-accounts";
import { useCategories } from "@/lib/hooks/use-categories";
import { useChartType } from "@/lib/hooks/use-chart-type";
import { useT } from "@/lib/i18n/use-t";
import { buildWallioExportCsv, downloadCsv } from "@/lib/utils/csv-export";
import {
  getPresetRange,
  getSameRangeLastYear,
  shiftDateRange,
  toQueryDate,
  type DateRangePreset,
} from "@/lib/utils";
import type { DailyTotalsFilter } from "@/lib/queries/summary";

export function ReportsTab() {
  const { t } = useT();
  const [preset, setPreset] = useState<DateRangePreset>("month");
  const [customStart, setCustomStart] = useState(() => toQueryDate(getPresetRange("month").start));
  const [customEnd, setCustomEnd] = useState(() => toQueryDate(getPresetRange("month").end));
  const [kind, setKind] = useState<"income" | "expense">("expense");
  const [chartType, setChartType] = useChartType("reports");
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>("previousPeriod");
  const [dailyView, setDailyView] = useState<DailyChartView>("both");
  const [dailyMode, setDailyMode] = useState<DailyChartMode>("chart");
  const [dailyFilter, setDailyFilter] = useState<DailyTotalsFilter>({ mode: "all" });

  // DateRangeFilter luôn giữ customStart/customEnd khớp với preset đang chọn (kể cả sau khi
  // bấm nút prev/next điều hướng sang kỳ khác), nên chỉ cần đọc thẳng hai mốc này.
  const startDate = customStart;
  const endDate = customEnd;

  const previousRange =
    comparisonMode === "previousPeriod"
      ? shiftDateRange({ preset, customStart, customEnd }, -1)
      : getSameRangeLastYear({ preset, customStart, customEnd });

  const { data: totals } = usePeriodTotals(startDate, endDate);
  const { data: categoryBreakdown } = useCategoryBreakdown(startDate, endDate, kind);
  const { data: accountBreakdown } = useAccountBreakdown();
  const { data: dailyTotals } = useDailyTotals(startDate, endDate, dailyFilter);
  const { data: transactions } = useTransactions({ startDate, endDate });
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();

  function handleExport() {
    if (!transactions || !accounts || !categories) return;
    const csv = buildWallioExportCsv({ accounts, categories, transactions, startDate, endDate });
    downloadCsv(csv, `${t("reports.page.csvFilenamePrefix")}-${toQueryDate(new Date())}.csv`);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end gap-2">
        <CsvImportDialog />
        <Button variant="outline" size="sm" onClick={handleExport}>
          <Download className="size-4" />
          {t("reports.page.exportCsv")}
        </Button>
      </div>

      <DateRangeFilter
        value={{ preset, customStart, customEnd }}
        onChange={(next) => {
          setPreset(next.preset);
          setCustomStart(next.customStart);
          setCustomEnd(next.customEnd);
        }}
      />

      {totals && (
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: t("reports.page.income"), value: totals.income, className: "text-income" },
            { label: t("reports.page.expense"), value: totals.expense, className: "text-expense" },
            {
              label: t("reports.page.net"),
              value: totals.net,
              className: totals.net >= 0 ? "text-income" : "text-expense",
            },
          ].map((item) => (
            <div key={item.label} className="glass min-w-0 rounded-2xl px-2.5 py-2.5">
              <p className="truncate text-[11px] font-semibold text-muted-foreground">{item.label}</p>
              <AmountText
                amount={item.value}
                scope="reports"
                className={`block text-xs font-extrabold tabular-nums sm:text-sm ${item.className}`}
              />
            </div>
          ))}
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">{t("reports.dailyChart.title")}</CardTitle>
            <div className="flex items-center gap-1.5">
              <DailyChartModeToggle value={dailyMode} onChange={setDailyMode} />
              <DailyChartFilterControl value={dailyFilter} onChange={setDailyFilter} />
            </div>
          </div>
          <Tabs value={dailyView} onValueChange={(v) => setDailyView(v as DailyChartView)}>
            <TabsList className="h-9">
              <TabsTrigger value="expense" className="text-xs">
                {t("transactions.page.expense")}
              </TabsTrigger>
              <TabsTrigger value="income" className="text-xs">
                {t("transactions.page.income")}
              </TabsTrigger>
              <TabsTrigger value="both" className="text-xs">
                {t("reports.dailyChart.both")}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {dailyMode === "chart" ? (
            <DailyTotalsChart data={dailyTotals ?? []} scope="reports" view={dailyView} />
          ) : (
            <DailyCalendarChart data={dailyTotals ?? []} scope="reports" view={dailyView} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">{t("reports.page.byCategory")}</CardTitle>
          <div className="flex items-center gap-1.5">
            <ChartTypeToggle value={chartType} onChange={setChartType} />
            <Tabs value={kind} onValueChange={(v) => setKind(v as "income" | "expense")}>
              <TabsList className="h-9">
                <TabsTrigger value="expense" className="text-xs">
                  {t("transactions.page.expense")}
                </TabsTrigger>
                <TabsTrigger value="income" className="text-xs">
                  {t("transactions.page.income")}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent>
          <CategoryBreakdownChart data={categoryBreakdown ?? []} scope="reports" variant={chartType} />
        </CardContent>
      </Card>

      <CategoryComparisonCard
        currentStart={startDate}
        currentEnd={endDate}
        previousStart={previousRange.customStart}
        previousEnd={previousRange.customEnd}
        kind={kind}
        mode={comparisonMode}
        onModeChange={setComparisonMode}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("reports.page.byAccount")}</CardTitle>
        </CardHeader>
        <CardContent>
          <AccountBreakdownChart data={accountBreakdown ?? []} scope="reports" />
        </CardContent>
      </Card>
    </div>
  );
}
