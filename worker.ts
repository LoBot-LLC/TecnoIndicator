// @ts-ignore `.open-next/worker.js` is generated at build time by @opennextjs/cloudflare
import { default as handler } from "./.open-next/worker.js";

const CRON_ROUTES: Record<string, string> = {
	"0 2 * * *": "/api/cron/curate-factors",
	"0 3 * * *": "/api/cron/evaluate-alerts",
};

export default {
	fetch: handler.fetch,
	async scheduled(controller: { cron: string }, env: unknown, ctx: { waitUntil: (p: Promise<unknown>) => void }) {
		const route = CRON_ROUTES[controller.cron];
		if (!route) {
			console.log(`cron: no route for schedule "${controller.cron}"`);
			return;
		}
		ctx.waitUntil(
			handler.fetch(new Request(`https://tecnoindicator.internal${route}`), env as never, ctx as never),
		);
	},
};
