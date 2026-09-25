"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { SkeletonView } from "@/components/ui/skeleton";
import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { EntityIcon } from "@/components/shared/entity-icon";
import { AmountText } from "@/components/shared/amount-text";
import { OfflineUnavailable } from "@/components/shared/offline-unavailable";
import { PageHeader } from "@/components/layout/page-header";
import { TransactionList } from "@/components/transactions/transaction-list";
import { TransactionActionDialogs } from "@/components/transactions/transaction-action-dialogs";
import { transactionRowsSkeleton } from "@/lib/skeleton/shapes";
import { ROUTES } from "@/lib/constants/routes";
import { useCategories, useCategoryFlowTotal } from "@/lib/hooks/use-categories";
import { useInfiniteTransactions } from "@/lib/hooks/use-transactions";
import { useTransactionRowActions } from "@/lib/hooks/use-transaction-row-actions";
import { useOnlineStatus } from "@/lib/hooks/use-online-status";
import { normalizeColor, withAlpha } from "@/lib/theme/palette";
import { getPresetRange, toQueryDate, type DateRangePreset } from "@/lib/utils";
import { useT } from "@/lib/i18n/use-t";

/**
 * Chi tiết một danh mục: tổng thu/chi trong kỳ + toàn bộ giao dịch thuộc danh mục đó, lọc theo
 * khoảng thời gian. Cùng khuôn với chi tiết nguồn tiền (PHASE_2 §2.2.3) nhưng đơn giản hơn — một
 * danh mục chỉ gắn với MỘT loại giao dịch (thu hoặc chi, không bao giờ transfer) nên không cần tab
 * "vào/ra" như account.
 */
export default function CategoryDetailPage() {
  const { t } = useT();
  const params = useParams<{ id: string }>();
  const categoryId = params.id;
  const online = useOnlineStatus();

  const [preset, setPreset] = useState<DateRangePreset>("month");
  const [customStart, setCustomStart] = useState(() => toQueryDate(getPresetRange("month").start));
  const [customEnd, setCustomEnd] = useState(() => toQueryDate(getPresetRange("month").end));
  const actions = useTransactionRowActions();
  const rowsShape = useMemo(() => transactionRowsSkeleton(6), []);

  // DateRangeFilter luôn giữ customStart/customEnd khớp với preset đang chọn (kể cả sau khi
  // bấm nút prev/next điều hướng sang kỳ khác), nên chỉ cần đọc thẳng hai mốc này.
  const startDate = customStart;
  const endDate = customEnd;

  const { data: categories, isLoading: loadingCategory } = useCategories();
  const category = categories?.find((c) => c.id === categoryId);

  const { data: total } = useCategoryFlowTotal(categoryId, startDate, endDate);

  const {
    data: pages,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteTransactions({ categoryId, startDate, endDate });
  const transactions = useMemo(() => pages?.pages.flat() ?? [], [pages]);

  // Cuộn vô tận: nạp trang kế khi ô đánh dấu cuối danh sách sắp lọt vào khung nhìn.
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) fetchNextPage();
      },
      { rootMargin: "240px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (!online) {
    return (
      <div className="flex flex-col gap-4">
        <OfflineUnavailable />
      </div>
    );
  }

  const color = normalizeColor(category?.color);
  const isIncome = category?.kind === "income";

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={ROUTES.categories}
        className="flex w-fit items-center gap-0.5 text-sm font-semibold text-muted-foreground"
      >
        <ChevronLeft className="size-4" />
        {t("categories.page.title")}
      </Link>

      <PageHeader
        title={category?.name ?? t("categoryDetail.title")}
        subtitle={category ? t(isIncome ? "categories.page.tabIncome" : "categories.page.tabExpense") : undefined}
        amountScope="transactions"
      />

      {!category && !loadingCategory && (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("categoryDetail.notFound")}</p>
      )}

      {category && (
        <Card
          className="overflow-hidden"
          style={{ backgroundImage: `linear-gradient(135deg, ${withAlpha(color, 0.16)}, transparent 65%)` }}
        >
          <CardContent className="flex items-center gap-3">
            <EntityIcon icon={category.icon} color={color} className="size-12" iconClassName="size-6" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted-foreground">
                {t(isIncome ? "categoryDetail.totalIncome" : "categoryDetail.totalExpense")}
              </p>
              <AmountText
                amount={total ?? 0}
                scope="transactions"
                className={`block text-2xl font-extrabold tabular-nums ${isIncome ? "text-income" : "text-expense"}`}
              />
            </div>
          </CardContent>
        </Card>
      )}

      <DateRangeFilter
        value={{ preset, customStart, customEnd }}
        onChange={(next) => {
          setPreset(next.preset);
          setCustomStart(next.customStart);
          setCustomEnd(next.customEnd);
        }}
      />

      {isLoading ? (
        <SkeletonView loading instance={rowsShape} />
      ) : (
        <>
          <TransactionList
            transactions={transactions}
            scope="transactions"
            grouped={false}
            onView={actions.setViewing}
            onEdit={actions.setEditing}
            onDelete={actions.setDeleting}
            emptyLabel={t("categoryDetail.empty")}
          />
          <div ref={sentinelRef} aria-hidden className="h-px" />
          {isFetchingNextPage && (
            <p className="text-center text-sm text-muted-foreground">{t("transactions.page.loadingMore")}</p>
          )}
        </>
      )}

      <TransactionActionDialogs actions={actions} scope="transactions" />
    </div>
  );
}
