import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// `defineCloudflareConfig()` does not forward a `buildCommand`, so we add it
// at the root of the returned OpenNext config. This makes the OpenNext build
// invoke `next build` directly instead of `pnpm build`, which prevents the
// build from recursively invoking itself when `package.json`'s `build` script
// is `opennextjs-cloudflare build`.
export default {
  ...defineCloudflareConfig(),
  buildCommand: "next build",
};
