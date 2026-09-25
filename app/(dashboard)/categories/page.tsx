"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Star, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { CategoryForm, type CategoryFormValues } from "@/components/categories/category-form";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { EntityIcon } from "@/components/shared/entity-icon";
import { SkeletonView } from "@/components/ui/skeleton";
import { categoryChipsSkeleton } from "@/lib/skeleton/shapes";
import { useAuth } from "@/lib/hooks/use-auth";
import { useOnlineStatus } from "@/lib/hooks/use-online-status";
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useSetDefaultCategory,
  useUpdateCategory,
} from "@/lib/hooks/use-categories";
import { normalizeColor, withAlpha } from "@/lib/theme/palette";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/use-t";
import { ROUTES } from "@/lib/constants/routes";
import type { Category, CategoryKind } from "@/lib/types/database.types";

export default function CategoriesPage() {
  const { t } = useT();
  const { user } = useAuth();
  const online = useOnlineStatus();
  const { data: categories, isLoading } = useCategories();
  const chipsShape = useMemo(() => categoryChipsSkeleton(6), []);
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const setDefaultCategory = useSetDefaultCategory();

  const [tab, setTab] = useState<CategoryKind>("expense");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const filtered = useMemo(
    () => categories?.filter((c) => c.kind === tab) ?? [],
    [categories, tab],
  );

  /** Chặn các hành động ghi khi offline — categories chỉ đọc từ cache. */
  function guardOnline(): boolean {
    if (online) return true;
    toast.error(t("common.offlineActionBlocked"));
    return false;
  }

  function openCreate() {
    if (!guardOnline()) return;
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(category: Category) {
    if (!guardOnline()) return;
    setEditing(category);
    setFormOpen(true);
  }

  function handleSubmit(values: CategoryFormValues) {
    if (editing) {
      updateCategory.mutate(
        { id: editing.id, input: values },
        {
          onSuccess: () => {
            toast.success(t("categories.page.toastUpdated"));
            setFormOpen(false);
          },
          onError: () => toast.error(t("common.genericError")),
        },
      );
      return;
    }

    if (!user) return;
    createCategory.mutate(
      { ...values, user_id: user.id },
      {
        onSuccess: () => {
          toast.success(t("categories.page.toastAdded"));
          setFormOpen(false);
        },
        onError: () => toast.error(t("common.genericError")),
      },
    );
  }

  /** Đánh dấu / bỏ đánh dấu danh mục mặc định của loại đang xem (tối đa 1 mỗi loại). */
  function toggleDefault(category: Category) {
    if (!guardOnline()) return;
    const id = category.is_default ? null : category.id;
    setDefaultCategory.mutate(
      { kind: category.kind, id },
      {
        onSuccess: () =>
          toast.success(
            id
              ? t("categories.page.toastDefaultSet", { name: category.name })
              : t("categories.page.toastDefaultCleared"),
          ),
        onError: () => toast.error(t("common.genericError")),
      },
    );
  }

  function handleDelete() {
    if (!deleting) return;
    deleteCategory.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(t("categories.page.toastDeleted"));
        setDeleting(null);
      },
      onError: () => {
        toast.error(t("categories.page.toastDeleteError"));
        setDeleting(null);
      },
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("categories.page.title")}
        subtitle={t("categories.page.subtitle")}
        action={
          <Button size="sm" onClick={openCreate}>
            <Plus className="size-4" />
            {t("common.add")}
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as CategoryKind)}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="expense">{t("categories.page.tabExpense")}</TabsTrigger>
          <TabsTrigger value="income">{t("categories.page.tabIncome")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading && <SkeletonView loading instance={chipsShape} />}

      {!isLoading && filtered.length === 0 && (
        <EmptyState
          icon={Tags}
          title={t("categories.page.emptyTitle", {
            kind:
              tab === "income" ? t("transactions.form.kindIncomeLower") : t("transactions.form.kindExpenseLower"),
          })}
          description={t("categories.page.emptyDescription")}
          action={
            <Button onClick={openCreate}>
              <Plus className="size-4" />
              {t("categories.page.addCategory")}
            </Button>
          }
        />
      )}

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((category) => {
          const color = normalizeColor(category.color);
          return (
            <div
              key={category.id}
              className="glass flex items-center gap-3 rounded-xl p-3"
              style={{
                backgroundImage: `linear-gradient(135deg, ${withAlpha(color, 0.14)}, transparent 70%)`,
              }}
            >
              <Link
                href={ROUTES.categoryDetail(category.id)}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <EntityIcon icon={category.icon} color={color} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-bold">{category.name}</span>
                  {category.is_default && (
                    <span className="flex items-center gap-0.5 text-[11px] font-bold text-brand-700 dark:text-brand-300">
                      <Star className="size-3 fill-current" />
                      {t("common.defaultBadge")}
                    </span>
                  )}
                </div>
              </Link>
              <div className="flex shrink-0 gap-0.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn("size-8", category.is_default && "text-brand-600")}
                  aria-label={
                    category.is_default
                      ? t("categories.page.unsetDefault")
                      : t("categories.page.setDefault")
                  }
                  title={
                    category.is_default
                      ? t("categories.page.unsetDefault")
                      : t("categories.page.setDefault")
                  }
                  onClick={() => toggleDefault(category)}
                >
                  <Star className={cn("size-4", category.is_default && "fill-current")} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={t("common.edit")}
                  onClick={() => openEdit(category)}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-destructive"
                  aria-label={t("common.delete")}
                  onClick={() => guardOnline() && setDeleting(category)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? t("categories.page.editTitle") : t("categories.page.addTitle")}</DialogTitle>
          </DialogHeader>
          <CategoryForm
            defaultValues={editing ?? { kind: tab }}
            onSubmit={handleSubmit}
            submitting={createCategory.isPending || updateCategory.isPending}
            className="min-h-0 flex-1"
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("categories.page.deleteTitle", { name: deleting?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("categories.page.deleteDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>{t("common.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
