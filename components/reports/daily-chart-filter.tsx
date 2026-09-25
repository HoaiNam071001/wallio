"use client";

import { SlidersHorizontal } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EntityIcon } from "@/components/shared/entity-icon";
import { useAccounts } from "@/lib/hooks/use-accounts";
import { useCategories } from "@/lib/hooks/use-categories";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";
import type { DailyTotalsFilter, DailyTotalsFilterMode } from "@/lib/queries/summary";

/**
 * Lọc dữ liệu chart "Thu/chi theo ngày" theo danh mục/nguồn tiền cụ thể (hoặc ngoại trừ chúng) —
 * để bỏ các khoản cố định (vd lương, tiền nhà) ra khỏi chart, dễ nhìn biến động chi tiêu còn lại.
 * Chỉ là state UI tạm trên trang Reports, không lưu DB.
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

  const isActive = value.mode !== "all";
  const selectedCount =
    value.mode === "includeCategories" || value.mode === "excludeCategories"
      ? (value.categoryIds ?? []).length
      : value.mode === "includeAccounts" || value.mode === "excludeAccounts"
        ? (value.accountIds ?? []).length
        : 0;

  function setMode(mode: DailyTotalsFilterMode) {
    onChange({ ...value, mode });
  }

  function toggleCategory(id: string) {
    const current = value.categoryIds ?? [];
    onChange({ ...value, categoryIds: current.includes(id) ? current.filter((x) => x !== id) : [...current, id] });
  }

  function toggleAccount(id: string) {
    const current = value.accountIds ?? [];
    onChange({ ...value, accountIds: current.includes(id) ? current.filter((x) => x !== id) : [...current, id] });
  }

  const showCategoryPicker = value.mode === "includeCategories" || value.mode === "excludeCategories";
  const showAccountPicker = value.mode === "includeAccounts" || value.mode === "excludeAccounts";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("reports.dailyChart.filterAria")}
          className={cn(
            "relative flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors",
            isActive
              ? "border-transparent bg-brand-500/15 text-brand-600"
              : "border-border bg-card/70 text-muted-foreground",
          )}
        >
          <SlidersHorizontal className="size-4" />
          {selectedCount > 0 && (
            <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">
              {selectedCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="max-h-[70vh] w-72 overflow-y-auto" align="end">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground">
              {t("reports.dailyChart.filterModeLabel")}
            </span>
            <Select value={value.mode} onValueChange={(v) => setMode(v as DailyTotalsFilterMode)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("reports.dailyChart.filterModeAll")}</SelectItem>
                <SelectItem value="includeCategories">
                  {t("reports.dailyChart.filterModeIncludeCategories")}
                </SelectItem>
                <SelectItem value="excludeCategories">
                  {t("reports.dailyChart.filterModeExcludeCategories")}
                </SelectItem>
                <SelectItem value="includeAccounts">{t("reports.dailyChart.filterModeIncludeAccounts")}</SelectItem>
                <SelectItem value="excludeAccounts">{t("reports.dailyChart.filterModeExcludeAccounts")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {showCategoryPicker && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground">
                {t("transactions.filter.allCategories")}
              </span>
              <div className="flex flex-col gap-0.5">
                {(categories ?? []).map((c) => (
                  <label
                    key={c.id}
                    className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-sm active:bg-muted"
                  >
                    <Checkbox
                      checked={(value.categoryIds ?? []).includes(c.id)}
                      onCheckedChange={() => toggleCategory(c.id)}
                    />
                    <EntityIcon icon={c.icon} color={c.color} className="size-6" iconClassName="size-3" />
                    <span className="truncate">{c.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {showAccountPicker && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground">
                {t("transactions.filter.allAccounts")}
              </span>
              <div className="flex flex-col gap-0.5">
                {(accounts ?? []).map((a) => (
                  <label
                    key={a.id}
                    className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-sm active:bg-muted"
                  >
                    <Checkbox
                      checked={(value.accountIds ?? []).includes(a.id)}
                      onCheckedChange={() => toggleAccount(a.id)}
                    />
                    <EntityIcon icon={a.icon} color={a.color} className="size-6" iconClassName="size-3" />
                    <span className="truncate">{a.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
