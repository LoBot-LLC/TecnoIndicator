"use client";

import { createBrowserClient } from "@supabase/ssr";

/** True when the Supabase env vars are configured; otherwise callers should gracefully no-op. */
export function isSupabaseBrowserConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * Browser-side Supabase client for Client Components. Returns null when the
 * env vars are missing so callers can show a setup hint instead of crashing.
 */
export function createClient() {
  if (!isSupabaseBrowserConfigured()) return null;
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
