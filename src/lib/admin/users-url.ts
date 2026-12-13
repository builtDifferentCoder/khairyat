import type { UserSort } from "./data";

export type AdminUserFilters = { q: string; sort: UserSort; page: number };

export function adminUsersUrl(filters?: AdminUserFilters, state?: { user?: string; month?: string; deleted?: "1" }) {
  const params = new URLSearchParams();
  if (filters?.q) params.set("q", filters.q);
  if (filters?.sort && filters.sort !== "joined") params.set("sort", filters.sort);
  if (filters && filters.page > 1) params.set("page", String(filters.page));
  if (state?.user) params.set("user", state.user);
  if (state?.month) params.set("month", state.month);
  if (state?.deleted) params.set("deleted", state.deleted);
  return params.size ? `/admin/users?${params}` : "/admin/users";
}

export function adminUserMonth(value: string | string[] | undefined) {
  return typeof value === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value) ? value : undefined;
}
