"use client";

import { useMemo, useState } from "react";
import { CalendarRange, NotebookPen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  TransactionFilterBar,
  type TransactionFilterState,
} from "@/components/transactions/transaction-filter";
import { TransactionList } from "@/components/transactions/transaction-list";
import { TransactionActionDialogs } from "@/components/transactions/transaction-action-dialogs";
import { TodayHero } from "@/components/transactions/today-hero";
import { DailyReportContent } from "@/components/reports/daily-report-content";
import { CategoryBreakdownChart } from "@/components/charts/category-breakdown-chart";
import { ChartTypeToggle } from "@/components/charts/chart-type-toggle";
import { EmptyState } from "@/components/shared/empty-state";
import { AmountText } from "@/components/shared/amount-text";
import { OfflineUnavailable } from "@/components/shared/offline-unavailable";
import { useInfiniteTransactions } from "@/lib/hooks/use-transactions";
import { useTransactionRowActions } from "@/lib/hooks/use-transaction-row-actions";
import { useCategoryBreakdown, usePeriodTotals } from "@/lib/hooks/use-summary";
import { useChartType } from "@/lib/hooks/use-chart-type";
import { useOnlineStatus } from "@/lib/hooks/use-online-status";
import { openNewTransactionModal } from "@/lib/hooks/use-new-transaction-modal";
import { getPresetRange, toQueryDate } from "@/lib/utils";
import { useT } from "@/lib/i18n/use-t";
import { SkeletonView } from "@/components/ui/skeleton";
import { transactionRowsSkeleton } from "@/lib/skeleton/shapes";

const TODAY = toQueryDate(new Date());
const DEFAULT_MONTH_RANGE = getPresetRange("month");

const DEFAULT_FILTER: TransactionFilterState = {
  preset: "month",
  customStart: toQueryDate(DEFAULT_MONTH_RANGE.start),
  customEnd: toQueryDate(DEFAULT_MONTH_RANGE.end),
  accountId: "",
  categoryId: "",
  search: "",
};

export default function TransactionsPage() {
  const { t } = useT();
  const online = useOnlineStatus();
  const [filter, setFilter] = useState<TransactionFilterState>(DEFAULT_FILTER);
  const [breakdownKind, setBreakdownKind] = useState<"expense" | "income">("expense");
  const [chartType, setChartType] = useChartType("transactions");
  const [dailyReportOpen, setDailyReportOpen] = useState(false);
  const actions = useTransactionRowActions();

  // DateRangeFilter luôn giữ customStart/customEnd khớp với preset đang chọn (kể cả sau khi
  // bấm nút prev/next điều hướng sang kỳ khác), nên chỉ cần đọc thẳng hai mốc này.
  const startDate = filter.customStart;
  const endDate = filter.customEnd;

  const { data: todayTotals, isLoading: loadingToday } = usePeriodTotals(TODAY, TODAY);
  const { data: periodTotals } = usePeriodTotals(startDate, endDate);
  const { data: breakdown } = useCategoryBreakdown(startDate, endDate, breakdownKind);

  const {
    data: transactionPages,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteTransactions({
    startDate,
    endDate,
    accountId: filter.accountId || undefined,
    categoryId: filter.categoryId || undefined,
    search: filter.search || undefined,
  });
  const transactions = useMemo(() => transactionPages?.pages.flat() ?? [], [transactionPages]);
  const rowsShape = useMemo(() => transactionRowsSkeleton(5), []);

  if (!online) {
    return (
      <div className="flex flex-col gap-4">
        <OfflineUnavailable />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <TodayHero
        income={todayTotals?.income ?? 0}
        expense={todayTotals?.expense ?? 0}
        loading={loadingToday}
      />

      <TransactionFilterBar value={filter} onChange={setFilter} />

      {/* Tổng quan kỳ đang xem + cơ cấu theo danh mục gộp chung 1 card cho gọn */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">{t("transactions.page.categoryBreakdownTitle")}</CardTitle>
          <div className="flex items-center gap-1.5">
            <ChartTypeToggle value={chartType} onChange={setChartType} />
            <Tabs
              value={breakdownKind}
              onValueChange={(v) => setBreakdownKind(v as "expense" | "income")}
            >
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
        <CardContent className="flex flex-col gap-4">
          {periodTotals && (
            <div className="grid grid-cols-3 gap-1 overflow-hidden">
              {[
                { label: t("transactions.page.income"), value: periodTotals.income, className: "text-income" },
                { label: t("transactions.page.expense"), value: periodTotals.expense, className: "text-expense" },
                {
                  label: t("transactions.page.remaining"),
                  value: periodTotals.net,
                  className: periodTotals.net >= 0 ? "text-income" : "text-expense",
                },
              ].map((item) => (
                <div key={item.label} className="min-w-0 py-2">
                  <p className="truncate text-[11px] font-semibold text-muted-foreground">{item.label}</p>
                  <AmountText
                    amount={item.value}
                    scope="transactions"
                    className={`block text-[13px] font-extrabold tabular-nums sm:text-sm ${item.className}`}
                  />
                </div>
              ))}
            </div>
          )}
          <CategoryBreakdownChart data={breakdown ?? []} scope="transactions" variant={chartType} />
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-lg font-bold">{t("transactions.page.recorded")}</h2>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label={t("reports.dailyChart.title")}
            onClick={() => setDailyReportOpen(true)}
          >
            <CalendarRange className="size-4" />
          </Button>
          <Button size="sm" onClick={openNewTransactionModal}>
            <Plus className="size-4" />
            {t("transactions.page.newEntry")}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <SkeletonView loading instance={rowsShape} />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title={t("transactions.page.emptyTitle")}
          description={t("transactions.page.emptyDescription")}
          action={
            <Button onClick={openNewTransactionModal}>
              <Plus className="size-4" />
              {t("transactions.page.newEntry")}
            </Button>
          }
        />
      ) : (
        <>
          <TransactionList
            transactions={transactions}
            scope="transactions"
            onView={actions.setViewing}
            onEdit={actions.setEditing}
            onDelete={actions.setDeleting}
          />
          {hasNextPage && (
            <Button
              variant="outline"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="self-center"
            >
              {isFetchingNextPage ? t("transactions.page.loadingMore") : t("transactions.page.loadMore")}
            </Button>
          )}
        </>
      )}

      <TransactionActionDialogs actions={actions} scope="transactions" />

      <Dialog open={dailyReportOpen} onOpenChange={setDailyReportOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("reports.dailyChart.title")}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DailyReportContent />
          </DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  );
}
