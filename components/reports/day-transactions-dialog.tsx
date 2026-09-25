"use client";

import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TransactionList } from "@/components/transactions/transaction-list";
import { TransactionActionDialogs } from "@/components/transactions/transaction-action-dialogs";
import { useTransactionRowActions } from "@/lib/hooks/use-transaction-row-actions";
import { useT } from "@/lib/i18n/use-t";
import type { AmountVisibilityScope } from "@/lib/hooks/use-amount-visibility";
import type { TransactionWithRelations } from "@/lib/queries/transactions";

/**
 * Modal liệt kê các khoản trong đúng 1 ngày — mở khi bấm vào 1 ô trên lịch heatmap "Thu/chi theo
 * ngày". Cùng UX sửa/xoá tại chỗ với Sổ thu chi (`useTransactionRowActions` +
 * `TransactionActionDialogs`) — không còn điều hướng sang Sổ để sửa.
 */
export function DayTransactionsDialog({
  date,
  transactions,
  scope,
  onOpenChange,
}: {
  date: string | null;
  transactions: TransactionWithRelations[];
  scope: AmountVisibilityScope;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useT();
  const actions = useTransactionRowActions();

  const dayItems = date ? transactions.filter((tx) => tx.transaction_date === date) : [];

  return (
    <>
      <Dialog open={!!date} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("reports.dailyChart.dayDialogTitle")}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <TransactionList
              transactions={dayItems}
              scope={scope}
              onView={actions.setViewing}
              onEdit={actions.setEditing}
              onDelete={actions.setDeleting}
              emptyLabel={t("reports.dailyChart.dayEmpty")}
            />
          </DialogBody>
        </DialogContent>
      </Dialog>

      <TransactionActionDialogs actions={actions} scope={scope} />
    </>
  );
}
