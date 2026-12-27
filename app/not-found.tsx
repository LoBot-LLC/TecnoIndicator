import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata } from "../src/lib/metadata";

export const metadata: Metadata = buildMetadata({
  title: "Page not found",
  description:
    "That page could not be found. Return to TecnoIndicator for real-time 10-year oil, electricity and water price forecasts.",
});

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col items-center px-5 py-24 text-center sm:px-8">
      <p className="eyebrow">404</p>
      <h1 className="reading-text display-md mt-4 text-slate-900 dark:text-white">Page not found</h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        The page you are looking for doesn&apos;t exist or has moved. Head back to the dashboard for
        live oil, electricity and water forecasts.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-brand-400 px-5 py-2.5 text-sm font-semibold text-slate-900 transition-all duration-300 ease-out-expo hover:-translate-y-0.5 hover:bg-brand-300"
      >
        Back to TecnoIndicator
      </Link>
    </main>
  );
}
