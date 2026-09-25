"use client";

import { BarChart3, CalendarDays, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/use-t";

export type DailyChartMode = "chart" | "calendar";

const OPTIONS: { mode: DailyChartMode; icon: LucideIcon; labelKey: string }[] = [
  { mode: "chart", icon: BarChart3, labelKey: "reports.dailyChart.modeChart" },
  { mode: "calendar", icon: CalendarDays, labelKey: "reports.dailyChart.modeCalendar" },
];

/** Toggle giữa biểu đồ cột và lịch heatmap cho card "Thu/chi theo ngày" — cùng khuôn mẫu ChartTypeToggle. */
export function DailyChartModeToggle({
  value,
  onChange,
}: {
  value: DailyChartMode;
  onChange: (mode: DailyChartMode) => void;
}) {
  const { t } = useT();
  return (
    <div className="flex gap-0.5 rounded-full border border-input bg-card/60 p-0.5">
      {OPTIONS.map((option) => {
        const Icon = option.icon;
        const active = value === option.mode;
        return (
          <button
            key={option.mode}
            type="button"
            onClick={() => onChange(option.mode)}
            aria-label={t(option.labelKey)}
            className={cn(
              "flex size-7 items-center justify-center rounded-full transition-colors",
              active ? "bg-brand-600 text-white" : "text-muted-foreground",
            )}
          >
            <Icon className="size-3.5" />
          </button>
        );
      })}
    </div>
  );
}
