"use client";

import { useState } from "react";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { MultiOptionGrid } from "@/components/shared/option-grid";
import { ACCOUNT_TYPE_META } from "@/components/accounts/account-type";
import { useAccounts } from "@/lib/hooks/use-accounts";
import { useCategories } from "@/lib/hooks/use-categories";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";
import type { DailyTotalsFilter } from "@/lib/queries/summary";

/**
 * Lọc dữ liệu chart "Thu/chi theo ngày" theo danh mục/nguồn tiền — mặc định MỌI danh mục và nguồn
 * tiền đều được tính, bấm vào 1 ô trong lưới để bỏ riêng mục đó ra khỏi chart (bấm lại để tính lại)
 * — lọc được đồng thời cả 2 loại cùng lúc, không phải chọn 1 trong 2 kiểu như thiết kế cũ. Mở modal
 * (Sheet) để chọn, sửa trên draft nội bộ — chỉ có hiệu lực khi bấm "Áp dụng", đóng sheet giữa chừng
 * = huỷ thay đổi — cùng khuôn với `DateRangeFilter`. `value`/`onChange` do nơi gọi quản lý (thường
 * là `useDailyChartFilter`, đã tự lưu localStorage).
 */
export function DailyChartFilterControl({
  value,
  onChange,
}: {
  value: DailyTotalsFilter;
  onChange: (next: DailyTotalsFilter) => void;
}) {
  const { t } = useT();
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DailyTotalsFilter>(value);

  function handleOpenChange(next: boolean) {
    if (next) setDraft(value);
    setOpen(next);
  }

  function apply() {
    onChange(draft);
    setOpen(false);
  }

  const excludedCount = value.excludedCategoryIds.length + value.excludedAccountIds.length;
  const isActive = excludedCount > 0;

  function toggleCategory(id: string) {
    setDraft((prev) => ({
      ...prev,
      excludedCategoryIds: prev.excludedCategoryIds.includes(id)
        ? prev.excludedCategoryIds.filter((x) => x !== id)
        : [...prev.excludedCategoryIds, id],
    }));
  }

  function toggleAccount(id: string) {
    setDraft((prev) => ({
      ...prev,
      excludedAccountIds: prev.excludedAccountIds.includes(id)
        ? prev.excludedAccountIds.filter((x) => x !== id)
        : [...prev.excludedAccountIds, id],
    }));
  }

  const categoryTotal = categories?.length ?? 0;
  const categorySelected = categoryTotal - draft.excludedCategoryIds.length;
  const accountTotal = accounts?.length ?? 0;
  const accountSelected = accountTotal - draft.excludedAccountIds.length;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card/70 px-4 py-3 text-left transition-colors active:scale-[0.99]"
        >
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl",
              isActive ? "bg-brand-500/15 text-brand-600" : "bg-muted text-muted-foreground",
            )}
          >
            <SlidersHorizontal className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t("reports.dailyChart.filterModeLabel")}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {isActive
                ? t("reports.dailyChart.filterActiveCount", { count: excludedCount })
                : t("reports.dailyChart.filterModeAll")}
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t("reports.dailyChart.filterModeLabel")}</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                {t("reports.dailyChart.categoriesLabel")} ({categorySelected}/{categoryTotal})
              </span>
              <button
                type="button"
                className="text-[11px] font-bold text-brand-600 active:opacity-70"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    excludedCategoryIds: prev.excludedCategoryIds.length
                      ? []
                      : (categories ?? []).map((c) => c.id),
                  }))
                }
              >
                {draft.excludedCategoryIds.length
                  ? t("reports.dailyChart.selectAll")
                  : t("reports.dailyChart.deselectAll")}
              </button>
            </div>
            <MultiOptionGrid
              items={(categories ?? []).map((c) => ({ id: c.id, label: c.name, icon: c.icon, color: c.color }))}
              excludedIds={draft.excludedCategoryIds}
              onToggle={toggleCategory}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                {t("reports.dailyChart.accountsLabel")} ({accountSelected}/{accountTotal})
              </span>
              <button
                type="button"
                className="text-[11px] font-bold text-brand-600 active:opacity-70"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    excludedAccountIds: prev.excludedAccountIds.length ? [] : (accounts ?? []).map((a) => a.id),
                  }))
                }
              >
                {draft.excludedAccountIds.length
                  ? t("reports.dailyChart.selectAll")
                  : t("reports.dailyChart.deselectAll")}
              </button>
            </div>
            <MultiOptionGrid
              items={(accounts ?? []).map((a) => {
                const meta = ACCOUNT_TYPE_META[a.type];
                return { id: a.id, label: a.name, icon: a.icon ?? meta.icon, color: a.color ?? meta.color };
              })}
              excludedIds={draft.excludedAccountIds}
              onToggle={toggleAccount}
            />
          </div>
        </div>

        <SheetFooter>
          <Button onClick={apply}>{t("dateRangeFilter.apply")}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
