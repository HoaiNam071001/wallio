"use client";

import { useMemo } from "react";
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { vi, enUS } from "date-fns/locale";
import { useAmountVisibility, type AmountVisibilityScope } from "@/lib/hooks/use-amount-visibility";
import { cn, formatCompact, formatCurrency } from "@/lib/utils";
import { useT } from "@/lib/i18n/use-t";
import type { DailyTotalItem } from "@/lib/queries/summary";
import type { DailyChartView } from "@/components/charts/daily-totals-chart";

const MASK = "••••";

type Locale = typeof vi;

function monthKey(date: string): string {
  return date.slice(0, 7);
}

function buildWeekdayLabels(dateLocale: Locale): string[] {
  const start = startOfWeek(new Date(2024, 0, 1), { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => format(addDays(start, i), "EEEEEE", { locale: dateLocale }));
}

/**
 * Giá trị "chủ đạo" của một ngày theo chế độ xem — quyết định màu tô và số hiện trên ô: chi tiêu
 * khi view=expense, thu nhập khi view=income, chênh lệch thu-chi (có dấu) khi view=both.
 */
function driverValue(item: DailyTotalItem, view: DailyChartView): number {
  if (view === "income") return item.income;
  if (view === "expense") return item.expense;
  return item.income - item.expense;
}

/**
 * Lịch tháng dạng heatmap cho thu/chi theo ngày — thay thế biểu đồ cột khi người dùng muốn nhìn
 * theo bố cục ngày/tháng quen thuộc: mỗi ô là 1 ngày, màu đậm nhạt theo độ lớn số tiền (thang màu
 * liên tục 1 tông cho income/expense riêng, 2 tông phân cực quanh 0 cho "cả hai"), kèm số tiền rút
 * gọn. Giữ nguyên màu theo cường độ thực khi ẩn số tiền — chỉ chữ số bị che thành "••••", cùng
 * nguyên tắc với DailyTotalsChart.
 */
export function DailyCalendarChart({
  data,
  scope,
  view = "both",
  onSelectDay,
}: {
  data: DailyTotalItem[];
  scope: AmountVisibilityScope;
  view?: DailyChartView;
  /** Bấm vào 1 ô ngày — dùng để mở modal liệt kê giao dịch của đúng ngày đó. */
  onSelectDay?: (date: string) => void;
}) {
  const { t, locale } = useT();
  const dateLocale = locale === "en" ? enUS : vi;
  const [visible] = useAmountVisibility(scope);

  const byDate = useMemo(() => new Map(data.map((item) => [item.date, item])), [data]);

  const months = useMemo(() => {
    const keys: string[] = [];
    for (const item of data) {
      const key = monthKey(item.date);
      if (keys[keys.length - 1] !== key) keys.push(key);
    }
    return keys;
  }, [data]);

  const maxMagnitude = useMemo(() => {
    let max = 0;
    for (const item of data) max = Math.max(max, Math.abs(driverValue(item, view)));
    return max;
  }, [data, view]);

  if (data.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{t("reports.dailyChart.empty")}</p>;
  }

  const weekdayLabels = buildWeekdayLabels(dateLocale);

  return (
    <div className="flex flex-col gap-5">
      {months.map((key) => {
        const monthDate = parseISO(`${key}-01`);
        const gridStart = startOfWeek(startOfMonth(monthDate), { weekStartsOn: 1 });
        const gridEnd = endOfWeek(endOfMonth(monthDate), { weekStartsOn: 1 });
        const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

        return (
          <div key={key} className="flex flex-col gap-2">
            <p className="text-sm font-bold capitalize">{format(monthDate, "MMMM yyyy", { locale: dateLocale })}</p>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted-foreground">
              {weekdayLabels.map((label, i) => (
                <span key={`${key}-wd-${i}`}>{label}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const inMonth = isSameMonth(day, monthDate);
                const dateKey = format(day, "yyyy-MM-dd");
                const item = inMonth ? byDate.get(dateKey) : undefined;
                if (!item) return <div key={dateKey} className="aspect-square rounded-lg" />;
                return (
                  <DayCell
                    key={dateKey}
                    day={day}
                    item={item}
                    view={view}
                    visible={visible}
                    maxMagnitude={maxMagnitude}
                    dateLocale={dateLocale}
                    t={t}
                    onSelect={onSelectDay ? () => onSelectDay(dateKey) : undefined}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
      <Legend view={view} />
    </div>
  );
}

function DayCell({
  day,
  item,
  view,
  visible,
  maxMagnitude,
  dateLocale,
  t,
  onSelect,
}: {
  day: Date;
  item: DailyTotalItem;
  view: DailyChartView;
  visible: boolean;
  maxMagnitude: number;
  dateLocale: Locale;
  t: (key: string) => string;
  onSelect?: () => void;
}) {
  const value = driverValue(item, view);
  const hue = view === "income" ? "var(--income)" : view === "expense" ? "var(--expense)" : value >= 0 ? "var(--income)" : "var(--expense)";
  const intensity = maxMagnitude > 0 ? Math.min(Math.abs(value) / maxMagnitude, 1) : 0;
  const pct = value === 0 ? 0 : 15 + intensity * 65;
  const strong = pct > 55;

  const tooltipLines = [format(day, "dd/MM/yyyy", { locale: dateLocale })];
  if (view !== "expense") tooltipLines.push(`${t("charts.incomeExpense.income")}: ${formatCurrency(item.income)}`);
  if (view !== "income") tooltipLines.push(`${t("charts.incomeExpense.expense")}: ${formatCurrency(item.expense)}`);

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={!onSelect}
      className={cn(
        "flex aspect-square flex-col items-center justify-center gap-0.5 rounded-lg border border-border/50 px-0.5 text-center transition-transform",
        onSelect && "cursor-pointer active:scale-95",
        strong ? "text-white" : "text-foreground",
      )}
      style={{ background: value === 0 ? "var(--card)" : `color-mix(in oklab, ${hue} ${pct}%, var(--card))` }}
      title={tooltipLines.join("\n")}
    >
      <span
        className={cn("text-[9px] leading-none font-semibold", strong ? "text-white/80" : "text-muted-foreground")}
      >
        {format(day, "d")}
      </span>
      {value !== 0 && (
        <span className="text-[9px] leading-none font-extrabold tabular-nums">
          {visible ? formatCompact(Math.abs(value)) : MASK}
        </span>
      )}
    </button>
  );
}

function Legend({ view }: { view: DailyChartView }) {
  const { t } = useT();

  if (view === "both") {
    return (
      <div className="flex items-center justify-center gap-3 text-[11px] text-muted-foreground">
        <LegendSwatch color="var(--expense)" label={t("charts.incomeExpense.expense")} />
        <span className="size-2.5 rounded-full ring-1 ring-inset ring-border" />
        <LegendSwatch color="var(--income)" label={t("charts.incomeExpense.income")} />
      </div>
    );
  }

  const color = view === "income" ? "var(--income)" : "var(--expense)";
  const label = view === "income" ? t("charts.incomeExpense.income") : t("charts.incomeExpense.expense");

  return (
    <div className="flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
      <span
        className="h-2 w-16 rounded-full"
        style={{ background: `linear-gradient(to right, var(--card), ${color})` }}
      />
      {label}
    </div>
  );
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
