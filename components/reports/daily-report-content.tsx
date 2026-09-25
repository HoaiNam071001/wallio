"use client";

import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { DailyTotalsChart, type DailyChartView } from "@/components/charts/daily-totals-chart";
import { DailyCalendarChart } from "@/components/charts/daily-calendar-chart";
import { DailyChartModeToggle, type DailyChartMode } from "@/components/charts/daily-chart-mode-toggle";
import { DailyChartFilterControl } from "@/components/reports/daily-chart-filter";
import { DayTransactionsDialog } from "@/components/reports/day-transactions-dialog";
import { useDailyTotals } from "@/lib/hooks/use-summary";
import { useTransactions } from "@/lib/hooks/use-transactions";
import { useDailyChartFilter } from "@/lib/hooks/use-daily-chart-filter";
import { useT } from "@/lib/i18n/use-t";
import { getPresetRange, toQueryDate, type DateRangePreset } from "@/lib/utils";

/**
 * Nội dung đầy đủ của báo cáo "Thu/chi theo ngày" — date range riêng + tabs Chi/Thu/Cả hai +
 * toggle dạng biểu đồ/lịch + bộ lọc danh mục-nguồn tiền (lưu localStorage) + modal xem chi tiết 1
 * ngày khi bấm vào ô lịch. Tách thành component riêng, không có Card/Dialog bọc ngoài, để nơi gọi
 * tự quyết định hiển thị inline hay trong modal — hiện dùng trong modal mở từ nút ở Sổ thu chi.
 */
export function DailyReportContent() {
  const { t } = useT();
  const [preset, setPreset] = useState<DateRangePreset>("month");
  const [customStart, setCustomStart] = useState(() => toQueryDate(getPresetRange("month").start));
  const [customEnd, setCustomEnd] = useState(() => toQueryDate(getPresetRange("month").end));
  const [dailyView, setDailyView] = useState<DailyChartView>("both");
  const [dailyMode, setDailyMode] = useState<DailyChartMode>("calendar");
  const [dailyFilter, setDailyFilter] = useDailyChartFilter();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const { data: dailyTotals } = useDailyTotals(customStart, customEnd, dailyFilter);
  const { data: transactions } = useTransactions({ startDate: customStart, endDate: customEnd });

  return (
    <div className="flex flex-col gap-3">
      <DateRangeFilter
        value={{ preset, customStart, customEnd }}
        onChange={(next) => {
          setPreset(next.preset);
          setCustomStart(next.customStart);
          setCustomEnd(next.customEnd);
        }}
      />

      <div className="flex items-center justify-between gap-2">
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
        <DailyChartModeToggle value={dailyMode} onChange={setDailyMode} />
      </div>

      <DailyChartFilterControl value={dailyFilter} onChange={setDailyFilter} />

      {dailyMode === "chart" ? (
        <DailyTotalsChart data={dailyTotals ?? []} scope="transactions" view={dailyView} />
      ) : (
        <DailyCalendarChart
          data={dailyTotals ?? []}
          scope="transactions"
          view={dailyView}
          onSelectDay={setSelectedDay}
        />
      )}

      <DayTransactionsDialog
        date={selectedDay}
        transactions={transactions ?? []}
        scope="transactions"
        onOpenChange={(open) => !open && setSelectedDay(null)}
      />
    </div>
  );
}
