import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// NOTE: `@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache`
// does not exist in the installed version (1.21.0) — only `r2-` and `kv-` incremental-cache
// overrides ship, both of which require extra infra (R2 bucket / KV namespace). This app has
// no ISR/revalidateTag, so no incremental cache is wired here. Cache interception is enabled
// so static assets are served from the ASSETS binding with proper headers.
export default defineCloudflareConfig({ enableCacheInterception: true });
