import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/** True when the Supabase env vars are configured; otherwise callers should gracefully no-op. */
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * Server-side Supabase client (App Router). Uses the awaited cookies() API from
 * next/headers so auth/session cookies round-trip through Server Components and
 * Route Handlers. Returns null when the env vars are missing so callers can
 * degrade gracefully instead of throwing.
 */
export async function createClient() {
  if (!isSupabaseConfigured()) return null;
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component — can be safely ignored when
            // middleware refreshes sessions.
          }
        },
      },
    },
  );
}
