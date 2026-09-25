"use client";

import { useCallback, useSyncExternalStore } from "react";
import { EMPTY_DAILY_TOTALS_FILTER, type DailyTotalsFilter } from "@/lib/queries/summary";

const STORAGE_KEY = "wallio:dailyChartFilter";

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

// Cache raw string -> parsed object để getSnapshot trả về cùng 1 tham chiếu khi localStorage
// chưa đổi — useSyncExternalStore so sánh bằng Object.is, trả object mới mỗi lần đọc sẽ khiến
// React coi là "đổi" liên tục dù giá trị giống hệt.
let cachedRaw: string | null | undefined;
let cachedValue: DailyTotalsFilter = EMPTY_DAILY_TOTALS_FILTER;

function parse(raw: string | null): DailyTotalsFilter {
  if (!raw) return EMPTY_DAILY_TOTALS_FILTER;
  try {
    const parsed = JSON.parse(raw) as Partial<DailyTotalsFilter> | null;
    if (!parsed) return EMPTY_DAILY_TOTALS_FILTER;
    return {
      excludedCategoryIds: Array.isArray(parsed.excludedCategoryIds) ? parsed.excludedCategoryIds : [],
      excludedAccountIds: Array.isArray(parsed.excludedAccountIds) ? parsed.excludedAccountIds : [],
    };
  } catch {
    return EMPTY_DAILY_TOTALS_FILTER;
  }
}

function readFilter(): DailyTotalsFilter {
  if (typeof window === "undefined") return EMPTY_DAILY_TOTALS_FILTER;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  cachedValue = parse(raw);
  return cachedValue;
}

function writeFilter(next: DailyTotalsFilter) {
  const raw = JSON.stringify(next);
  localStorage.setItem(STORAGE_KEY, raw);
  cachedRaw = raw;
  cachedValue = next;
  notify();
}

function getServerSnapshot(): DailyTotalsFilter {
  return EMPTY_DAILY_TOTALS_FILTER;
}

/** [bộ lọc danh mục/nguồn tiền đang áp dụng cho chart "Thu/chi theo ngày", hàm đổi] — lưu ở
 * localStorage (dùng chung cho mọi nơi mount DailyReportContent), khác với các filter khác trong
 * app vốn chỉ là state phiên làm việc. Mặc định (mảng rỗng) = tính tất cả. */
export function useDailyChartFilter(): [DailyTotalsFilter, (next: DailyTotalsFilter) => void] {
  const filter = useSyncExternalStore(subscribe, readFilter, getServerSnapshot);
  const setFilter = useCallback((next: DailyTotalsFilter) => writeFilter(next), []);
  return [filter, setFilter];
}
