import { createClient } from "../supabase/server";
import { alertsConfigured } from "../supabase/admin";
import { isSameOrigin } from "./validation";
import { alertBody, alertJson } from "./handlers";

/** Passwordless Supabase email OTP; the session lives in SSR cookies, not localStorage. */
export async function handleAlertAuth(req: Request): Promise<Response> {
  if (!isSameOrigin(req)) return alertJson({ error: "forbidden" }, 403);
  if (!alertsConfigured()) return alertJson({ error: "alerts_unavailable" }, 503);
  try {
    const body = await alertBody(req) as Record<string, unknown>;
    if (!body || typeof body !== "object") return alertJson({ error: "invalid_auth" }, 400);
    const client = await createClient();
    if (!client) return alertJson({ error: "alerts_unavailable" }, 503);
    if (body.action === "sign-out") {
      const { error } = await client.auth.signOut({ scope: "local" });
      return error ? alertJson({ error: "auth_failed" }, 400) : alertJson({ ok: true });
    }
    if (typeof body.email !== "string" || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
      return alertJson({ error: "invalid_auth" }, 400);
    }
    if (body.action === "send-code") {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
      const { error } = await client.auth.signInWithOtp({
        email: body.email,
        options: { shouldCreateUser: true, ...(siteUrl ? { emailRedirectTo: `${new URL(siteUrl).origin}/auth/callback` } : {}) },
      });
      // Generic response: do not disclose whether an account already exists.
      return error ? alertJson({ error: "auth_failed" }, 400) : alertJson({ ok: true });
    }
    if (body.action === "verify-code" && typeof body.token === "string" && /^\d{6,8}$/.test(body.token)) {
      const { error } = await client.auth.verifyOtp({ email: body.email, token: body.token, type: "email" });
      return error ? alertJson({ error: "auth_failed" }, 400) : alertJson({ ok: true });
    }
    return alertJson({ error: "invalid_auth" }, 400);
  } catch { return alertJson({ error: "auth_failed" }, 400); }
}
