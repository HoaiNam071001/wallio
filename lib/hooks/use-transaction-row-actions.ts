"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useDeleteTransaction, useUpdateTransaction } from "@/lib/hooks/use-transactions";
import { useT } from "@/lib/i18n/use-t";
import type { TransactionFormValues } from "@/components/transactions/transaction-form";
import type { TransactionWithRelations } from "@/lib/queries/transactions";

/**
 * Gộp state + mutation cho luồng "xem chi tiết -> sửa/xoá" một giao dịch — dùng chung cho mọi màn
 * hình có danh sách giao dịch muốn sửa/xoá tại chỗ (Sổ thu chi, modal báo cáo theo ngày, chi tiết
 * nguồn tiền, chi tiết danh mục...) thay vì viết lại 3 state + 2 mutation + 2 handler ở từng nơi.
 * Kết hợp với `TransactionActionDialogs` để dựng UI.
 */
export function useTransactionRowActions() {
  const { t } = useT();
  const [viewing, setViewing] = useState<TransactionWithRelations | null>(null);
  const [editing, setEditing] = useState<TransactionWithRelations | null>(null);
  const [deleting, setDeleting] = useState<TransactionWithRelations | null>(null);

  const updateTransaction = useUpdateTransaction();
  const deleteTransaction = useDeleteTransaction();

  function handleUpdate(values: TransactionFormValues) {
    if (!editing) return;
    updateTransaction.mutate(
      {
        id: editing.id,
        input: {
          ...values,
          category_id: values.category_id ?? null,
          to_account_id: values.to_account_id ?? null,
          to_amount: values.to_amount ?? null,
        },
      },
      {
        onSuccess: () => {
          toast.success(t("transactions.page.toastUpdated"));
          setEditing(null);
        },
        onError: () => toast.error(t("common.genericError")),
      },
    );
  }

  function handleDelete() {
    if (!deleting) return;
    deleteTransaction.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(t("transactions.page.toastDeleted"));
        setDeleting(null);
      },
      onError: () => toast.error(t("common.genericError")),
    });
  }

  return {
    viewing,
    setViewing,
    editing,
    setEditing,
    deleting,
    setDeleting,
    handleUpdate,
    handleDelete,
    updateTransaction,
  };
}

export type TransactionRowActions = ReturnType<typeof useTransactionRowActions>;
