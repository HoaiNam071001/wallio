"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { vi, enUS } from "date-fns/locale";
import {
  ChevronRight,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  SlidersHorizontal,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DateField } from "@/components/ui/date-field";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/layout/page-header";
import { EntityIcon } from "@/components/shared/entity-icon";
import { AmountTextForAccount } from "@/components/shared/amount-text";
import { ACCOUNT_TYPE_META } from "@/components/accounts/account-type";
import { useAccountsWithBalance } from "@/lib/hooks/use-accounts";
import { useCategories } from "@/lib/hooks/use-categories";
import { useAuth } from "@/lib/hooks/use-auth";
import { useSupabase } from "@/lib/hooks/use-supabase";
import { useProfile, useUpsertProfile } from "@/lib/hooks/use-profile";
import { setAllAmountVisibility } from "@/lib/hooks/use-amount-visibility";
import { useTheme, type Theme } from "@/lib/hooks/use-theme";
import { useT } from "@/lib/i18n/use-t";
import type { Locale } from "@/lib/i18n";
import {
  clearPinUnlocked,
  hashPin,
  isValidPin,
  PIN_INPUT_MASK_CLASS,
  PIN_INPUT_NO_SUGGEST_PROPS,
} from "@/lib/utils/pin";
import { normalizeColor } from "@/lib/theme/palette";
import { hasPasswordIdentity } from "@/lib/utils/identities";
import { cn, toQueryDate } from "@/lib/utils";
import { ROUTES } from "@/lib/constants/routes";
import { CURRENCIES, DEFAULT_CURRENCY_CODE, symbolForCurrency } from "@/lib/constants/currencies";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Profile, ProfileUpdate } from "@/lib/types/database.types";
import type { User as SupabaseUser } from "@supabase/supabase-js";

type ProfileTab = "wallet" | "user";

export default function ProfilePage() {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const upsertProfile = useUpsertProfile();
  const { t } = useT();
  const [tab, setTab] = useState<ProfileTab>("wallet");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("profile.page.title")} />

      <ProfileHeaderCard />

      <Tabs value={tab} onValueChange={(v) => setTab(v as ProfileTab)}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="wallet">{t("profile.tabs.wallet")}</TabsTrigger>
          <TabsTrigger value="user">{t("profile.tabs.user")}</TabsTrigger>
        </TabsList>

        <TabsContent value="wallet" className="flex flex-col gap-4">
          <AccountsWidgetCard />
          <CategoriesWidgetCard />
        </TabsContent>

        <TabsContent value="user" className="flex flex-col gap-4">
          <AccountConfigCard
            profile={profile}
            userId={user?.id}
            onSave={(values) => upsertProfile.mutate(values)}
            saving={upsertProfile.isPending}
          />
          <PasswordConfigCard user={user} />
          <PreferencesConfigCard />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ProfileHeaderCard() {
  const { user } = useAuth();
  const supabase = useSupabase();
  const router = useRouter();
  const { t } = useT();

  async function handleSignOut() {
    clearPinUnlocked();
    await supabase.auth.signOut();
    router.replace(ROUTES.login);
    router.refresh();
  }

  const initials = user?.email?.slice(0, 2).toUpperCase() ?? "??";
  const name = (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? "";

  return (
    <Card>
      <CardContent className="flex items-center gap-3">
        <Avatar className="size-14 ring-2 ring-white/70">
          <AvatarImage src={user?.user_metadata?.avatar_url} alt={user?.email ?? ""} />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{name}</p>
          <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button variant="outline" size="sm" asChild>
            <Link href={ROUTES.home}>
              <Home className="size-4" />
              {t("layout.backToHome")}
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={handleSignOut}>
            <LogOut className="size-4" />
            {t("profile.header.signOut")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function AccountsWidgetCard() {
  const { t } = useT();
  const { data: accounts } = useAccountsWithBalance();
  const top = (accounts ?? []).slice(0, 4);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">{t("profile.accountsWidget.title")}</CardTitle>
        <Link href={ROUTES.accounts} className="flex items-center gap-0.5 text-sm font-semibold text-primary">
          {t("profile.accountsWidget.viewAll")}
          <ChevronRight className="size-4" />
        </Link>
      </CardHeader>
      <CardContent>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("profile.accountsWidget.empty")}</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {top.map((account) => {
              const meta = ACCOUNT_TYPE_META[account.type];
              const isDebt = account.type === "debt";
              const displayBalance = isDebt ? Math.abs(account.current_balance) : account.current_balance;
              return (
                <li key={account.id}>
                  <Link
                    href={ROUTES.accountDetail(account.id)}
                    className="flex items-center gap-2.5 transition-opacity active:opacity-70"
                  >
                    <EntityIcon
                      icon={account.icon ?? meta.icon}
                      color={account.color ?? meta.color}
                      className="size-9 rounded-xl"
                      iconClassName="size-4"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{account.name}</span>
                    <span className={cn("shrink-0 text-sm font-bold tabular-nums", isDebt && "text-expense")}>
                      {isDebt && displayBalance !== 0 ? "-" : ""}
                      <AmountTextForAccount amount={displayBalance} account={account} scope="accounts" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function CategoriesWidgetCard() {
  const { t } = useT();
  const { data: categories } = useCategories();
  const top = (categories ?? []).slice(0, 8);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">{t("profile.categoriesWidget.title")}</CardTitle>
        <Link href={ROUTES.categories} className="flex items-center gap-0.5 text-sm font-semibold text-primary">
          {t("profile.categoriesWidget.viewAll")}
          <ChevronRight className="size-4" />
        </Link>
      </CardHeader>
      <CardContent>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("profile.categoriesWidget.empty")}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {top.map((category) => {
              const color = normalizeColor(category.color);
              return (
                <span
                  key={category.id}
                  className="glass flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1.5 text-xs font-semibold"
                >
                  <EntityIcon icon={category.icon} color={color} className="size-6" iconClassName="size-3" />
                  {category.name}
                </span>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Một dòng label/value ở chế độ xem — dùng trong các card config đã gộp (thông tin & bảo mật,
 * tuỳ chọn) để hiện giá trị hiện tại, sửa qua modal riêng thay vì để form luôn mở trên trang. */
function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold">{value}</span>
    </div>
  );
}

/** Card "Thông tin & bảo mật" — gộp mọi thứ lưu ở bảng profiles (tên, ngày sinh, đơn vị tiền, mã
 * PIN) thành 1 khối chỉ xem, bấm Sửa mới mở modal chỉnh — đỡ chiếm chỗ bằng nhiều form luôn mở. */
function AccountConfigCard({
  profile,
  userId,
  onSave,
  saving,
}: {
  profile: Profile | undefined;
  userId: string | undefined;
  onSave: (values: Omit<ProfileUpdate, "id">) => void;
  saving: boolean;
}) {
  const { t, locale } = useT();
  const dateLocale = locale === "en" ? enUS : vi;
  const [open, setOpen] = useState(false);
  const hasPin = !!profile?.pin_hash;
  const currencyCode = profile?.currency_code ?? DEFAULT_CURRENCY_CODE;
  const currencySymbol = profile?.currency_symbol ?? symbolForCurrency(currencyCode);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserIcon className="size-4.5 text-brand-600" />
          <CardTitle className="text-base">{t("profile.info.title")}</CardTitle>
        </div>
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <Pencil className="size-3.5" />
          {t("common.edit")}
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col divide-y divide-border/60">
        <InfoRow label={t("profile.info.nameLabel")} value={profile?.display_name || "—"} />
        <InfoRow
          label={t("profile.info.birthDateLabel")}
          value={
            profile?.birth_date ? format(parseISO(profile.birth_date), "dd/MM/yyyy", { locale: dateLocale }) : "—"
          }
        />
        <InfoRow label={t("profile.currency.title")} value={`${t(`currency.${currencyCode}.name`)} (${currencySymbol})`} />
        <InfoRow
          label={t("profile.pin.title")}
          value={
            hasPin ? (
              <span className="flex items-center gap-1.5 text-income">
                <ShieldCheck className="size-4" />
                {t("profile.pin.hasPinBadge")}
              </span>
            ) : (
              "—"
            )
          }
        />
      </CardContent>
      <EditAccountInfoModal
        open={open}
        onOpenChange={setOpen}
        profile={profile}
        userId={userId}
        hasPin={hasPin}
        onSave={onSave}
        saving={saving}
      />
    </Card>
  );
}

function EditAccountInfoModal({
  open,
  onOpenChange,
  profile,
  userId,
  hasPin,
  onSave,
  saving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: Profile | undefined;
  userId: string | undefined;
  hasPin: boolean;
  onSave: (values: Omit<ProfileUpdate, "id">) => void;
  saving: boolean;
}) {
  const { t } = useT();
  const [displayName, setDisplayName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY_CODE);
  const [currencySymbol, setCurrencySymbol] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Nạp lại giá trị đang lưu mỗi lần mở modal (điều chỉnh ngay trong lúc render theo cạnh
  // open false -> true, không dùng effect — cùng khuôn mẫu CurrencyCard cũ), không đồng bộ liên
  // tục theo `profile` để tránh ghi đè nội dung người dùng đang gõ dở nếu query refetch lúc modal mở.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDisplayName(profile?.display_name ?? "");
      setBirthDate(profile?.birth_date ?? "");
      setCurrencyCode(profile?.currency_code ?? DEFAULT_CURRENCY_CODE);
      setCurrencySymbol(profile?.currency_symbol ?? "");
      setPin("");
      setConfirmPin("");
      setError(null);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const values: Omit<ProfileUpdate, "id"> = {
      display_name: displayName.trim() || null,
      birth_date: birthDate || null,
      currency_code: currencyCode,
      currency_symbol: currencySymbol.trim() || null,
    };

    if (pin || confirmPin) {
      if (!isValidPin(pin)) {
        setError(t("profile.pin.errorLength"));
        return;
      }
      if (pin !== confirmPin) {
        setError(t("profile.pin.errorMismatch"));
        return;
      }
      if (!userId) return;
      values.pin_hash = await hashPin(pin, userId);
      values.pin_set_at = new Date().toISOString();
    }

    onSave(values);
    toast.success(t("profile.info.toastSaved"));
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("profile.info.title")}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form id="account-info-form" onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="display_name">{t("profile.info.nameLabel")}</Label>
              <Input
                id="display_name"
                placeholder={t("profile.info.namePlaceholder")}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="birth_date">{t("profile.info.birthDateLabel")}</Label>
              <DateField id="birth_date" value={birthDate} max={toQueryDate(new Date())} onChange={setBirthDate} />
            </div>
            <div className="flex flex-col gap-2">
              <Label>{t("profile.currency.selectLabel")}</Label>
              <Select value={currencyCode} onValueChange={setCurrencyCode}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {t(`currency.${c.code}.name`)} ({c.symbol})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="currency-symbol">{t("profile.currency.customSymbolLabel")}</Label>
              <Input
                id="currency-symbol"
                value={currencySymbol}
                onChange={(e) => setCurrencySymbol(e.target.value)}
                placeholder={symbolForCurrency(currencyCode)}
                maxLength={8}
              />
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-border/60 p-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <KeyRound className="size-4 text-brand-600" />
                {t("profile.pin.title")}
                {hasPin && (
                  <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-income">
                    <ShieldCheck className="size-3.5" />
                    {t("profile.pin.hasPinBadge")}
                  </span>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="pin">{hasPin ? t("profile.pin.newPinLabel") : t("profile.pin.pinLabel")}</Label>
                  <Input
                    id="pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="••••••"
                    className={PIN_INPUT_MASK_CLASS}
                    {...PIN_INPUT_NO_SUGGEST_PROPS}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="pin-confirm">{t("profile.pin.confirmLabel")}</Label>
                  <Input
                    id="pin-confirm"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="••••••"
                    className={PIN_INPUT_MASK_CLASS}
                    {...PIN_INPUT_NO_SUGGEST_PROPS}
                  />
                </div>
              </div>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </form>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="account-info-form" disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Mật khẩu đăng nhập (khác mã PIN ở AccountConfigCard — PIN chỉ khoá màn hình, mật khẩu này dùng
 * để đăng nhập lại bằng email khi không đăng nhập được Google). Tách modal riêng vì đây là hành động
 * bảo mật khác nhóm với các trường thông tin còn lại. Không yêu cầu nhập lại mật khẩu cũ trước khi
 * đổi — cùng mức rủi ro với đổi PIN, chấp nhận được vì đây là app cá nhân một người dùng, phiên đã
 * qua PinGate mới vào được tới đây. */
function PasswordConfigCard({ user }: { user: SupabaseUser | null }) {
  const { t } = useT();
  const hasPassword = hasPasswordIdentity(user);
  const [open, setOpen] = useState(false);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lock className="size-4.5 text-brand-600" />
          <CardTitle className="text-base">{t("profile.password.title")}</CardTitle>
        </div>
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <Pencil className="size-3.5" />
          {hasPassword ? t("profile.password.changePassword") : t("profile.password.setPassword")}
        </Button>
      </CardHeader>
      <CardContent>
        <InfoRow
          label={t("profile.password.title")}
          value={
            hasPassword ? (
              <span className="flex items-center gap-1.5 text-income">
                <ShieldCheck className="size-4" />
                {t("profile.password.hasPasswordBadge")}
              </span>
            ) : (
              "—"
            )
          }
        />
      </CardContent>
      <PasswordEditModal open={open} onOpenChange={setOpen} hasPassword={hasPassword} />
    </Card>
  );
}

function PasswordEditModal({
  open,
  onOpenChange,
  hasPassword,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasPassword: boolean;
}) {
  const { t } = useT();
  const supabase = useSupabase();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Xoá trắng form mỗi lần mở modal — điều chỉnh trong lúc render theo cạnh open false -> true,
  // cùng khuôn mẫu ở EditAccountInfoModal.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPassword("");
      setConfirmPassword("");
      setError(null);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError(t("profile.password.errorLength"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("profile.password.errorMismatch"));
      return;
    }

    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }
    toast.success(hasPassword ? t("profile.password.toastChanged") : t("profile.password.toastSet"));
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("profile.password.title")}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form id="password-edit-form" onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-password">{t("profile.password.newPasswordLabel")}</Label>
              <Input
                id="account-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-password-confirm">{t("profile.password.confirmLabel")}</Label>
              <Input
                id="account-password-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </form>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="password-edit-form" disabled={saving}>
            {saving ? t("common.saving") : hasPassword ? t("profile.password.changePassword") : t("profile.password.setPassword")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Card "Tuỳ chọn" — gộp giao diện/ngôn ngữ (lưu local) chỉ xem, bấm Sửa mới mở modal chỉnh.
 * Ẩn/hiện số tiền vẫn để 2 nút bấm trực tiếp ở đây (không qua modal) vì đó là hành động tức thời
 * (bấm là áp dụng ngay), không phải một giá trị đang lưu cần "sửa". */
function PreferencesConfigCard() {
  const { t, locale } = useT();
  const [theme] = useTheme();
  const [open, setOpen] = useState(false);

  const themeLabel =
    theme === "light"
      ? t("profile.appearance.light")
      : theme === "dark"
        ? t("profile.appearance.dark")
        : t("profile.appearance.system");
  const localeLabel = locale === "en" ? t("profile.language.en") : t("profile.language.vi");

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-4.5 text-brand-600" />
          <CardTitle className="text-base">{t("profile.preferences.title")}</CardTitle>
        </div>
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <Pencil className="size-3.5" />
          {t("common.edit")}
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3.5">
        <div className="flex flex-col divide-y divide-border/60">
          <InfoRow label={t("profile.appearance.themeLabel")} value={themeLabel} />
          <InfoRow label={t("profile.language.title")} value={localeLabel} />
        </div>
        <PreferenceRow label={t("profile.amountVisibility.title")}>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="icon"
              className="size-9"
              aria-label={t("profile.amountVisibility.showAll")}
              onClick={() => setAllAmountVisibility(true)}
            >
              <Eye className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-9"
              aria-label={t("profile.amountVisibility.hideAll")}
              onClick={() => setAllAmountVisibility(false)}
            >
              <EyeOff className="size-4" />
            </Button>
          </div>
        </PreferenceRow>
      </CardContent>
      <EditPreferencesModal open={open} onOpenChange={setOpen} />
    </Card>
  );
}

function EditPreferencesModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, locale, setLocale } = useT();
  const [theme, setTheme] = useTheme();

  const themeOptions: { value: Theme; label: string }[] = [
    { value: "light", label: t("profile.appearance.light") },
    { value: "dark", label: t("profile.appearance.dark") },
    { value: "system", label: t("profile.appearance.system") },
  ];
  const localeOptions: { value: Locale; label: string }[] = [
    { value: "vi", label: t("profile.language.vi") },
    { value: "en", label: t("profile.language.en") },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("profile.preferences.title")}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <PreferenceRow label={t("profile.appearance.themeLabel")}>
            <SegmentedControl value={theme} options={themeOptions} onChange={setTheme} />
          </PreferenceRow>
          <PreferenceRow label={t("profile.language.title")}>
            <SegmentedControl value={locale} options={localeOptions} onChange={setLocale} />
          </PreferenceRow>
        </DialogBody>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>{t("common.close")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PreferenceRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label className="shrink-0">{label}</Label>
      {children}
    </div>
  );
}

function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex gap-1 rounded-full border border-input bg-card/60 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-semibold transition-all active:scale-95",
            value === option.value
              ? "bg-brand-600 text-white shadow-soft"
              : "text-muted-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
