/**
 * Anonymous client identity for price alerts.
 *
 * Stored in localStorage under `tecno.user_key`. Until real auth exists, this
 * anonymous key scopes which alert rows a browser can read/write (the Supabase
 * RLS policies key off `user_key`).
 */

const USER_KEY_STORAGE = "tecno.user_key";

export function getUserKey(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage.getItem(USER_KEY_STORAGE);
    if (existing) return existing;
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(USER_KEY_STORAGE, created);
    return created;
  } catch {
    // localStorage may be unavailable (private mode, storage disabled) — fall
    // back to a session-scoped id so the app never crashes.
    return "anonymous-session";
  }
}
