import type { User } from "@supabase/supabase-js";

/** true nếu tài khoản đã có identity "email" — tức đã từng đặt mật khẩu (qua signUp hoặc updateUser). */
export function hasPasswordIdentity(user: User | null | undefined): boolean {
  return !!user?.identities?.some((identity) => identity.provider === "email");
}
