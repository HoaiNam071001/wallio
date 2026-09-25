"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { TransactionDetailDialog } from "@/components/transactions/transaction-detail-dialog";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { useT } from "@/lib/i18n/use-t";
import type { AmountVisibilityScope } from "@/lib/hooks/use-amount-visibility";
import type { TransactionRowActions } from "@/lib/hooks/use-transaction-row-actions";

/**
 * 3 dialog dùng chung cho luồng xem/sửa/xoá 1 giao dịch tại chỗ — nhận state từ
 * `useTransactionRowActions()`. Luôn cho sửa/xoá ngay trong dialog chi tiết (không dùng `editHref`
 * điều hướng sang Sổ thu chi) — cùng một UX dù mở từ Sổ, modal báo cáo theo ngày, chi tiết nguồn
 * tiền hay chi tiết danh mục.
 */
export function TransactionActionDialogs({
  actions,
  scope,
}: {
  actions: TransactionRowActions;
  scope: AmountVisibilityScope;
}) {
  const { t } = useT();
  const { viewing, setViewing, editing, setEditing, deleting, setDeleting, handleUpdate, handleDelete, updateTransaction } =
    actions;

  return (
    <>
      <TransactionDetailDialog
        transaction={viewing}
        scope={scope}
        open={!!viewing}
        onOpenChange={(open) => !open && setViewing(null)}
        onEdit={() => {
          setEditing(viewing);
          setViewing(null);
        }}
        onDelete={() => {
          setDeleting(viewing);
          setViewing(null);
        }}
      />

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("transactions.page.editTitle")}</DialogTitle>
          </DialogHeader>
          {editing && (
            <TransactionForm
              defaultValues={editing}
              onSubmit={handleUpdate}
              submitting={updateTransaction.isPending}
              className="min-h-0 flex-1"
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("transactions.page.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("transactions.page.deleteDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>{t("common.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
