// Run with the local fixture + configured production build described in README.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = process.env.TEST_BASE_URL || "http://localhost:3000";
const fixture = process.env.ALERTS_FIXTURE_URL || "http://127.0.0.1:54321";
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const year = new Date().getUTCFullYear();
try {
  for (const width of [1440, 390]) {
    await fetch(`${fixture}/__test/reset`, { method: "POST" });
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Avoid unrelated paid web research and external fonts/telemetry.
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.startsWith("/api/alerts") || path === "/api/forecast") return route.continue();
      let body = {};
      if (path.includes("factors")) body = { factors: [], aiCurated: false };
      else if (path.includes("solutions")) body = { solutions: [] };
      else if (path.includes("prices")) body = { oil: { price: 100 }, electricity: { price: 150 }, water: { price: 2.5 }, asOf: new Date().toISOString(), isLive: false };
      else if (path.includes("rates")) body = { rates: { USD: 1 }, base: "USD" };
      else if (path.includes("health")) body = { onlineModelConnected: false };
      await route.fulfill({ json: body });
    });
    await page.route(/^https:\/\/(?!localhost|127\.0\.0\.1).*/, (route) => route.abort());
    await page.goto(`${base}/#alerts`);
    const panel = page.locator("#alerts");
    await panel.getByRole("heading", { name: "Sign in to save alerts" }).waitFor();
    await panel.getByLabel("Account email").fill("alerts@example.com");
    await panel.getByRole("button", { name: "Send sign-in email", exact: true }).click();
    await panel.getByLabel("Email verification code").fill("000000");
    await panel.getByRole("button", { name: "Verify code", exact: true }).click();
    await panel.getByRole("alert").waitFor();
    await panel.getByLabel("Email verification code").fill("123456");
    await panel.getByRole("button", { name: "Verify code", exact: true }).click();
    await panel.getByText("Signed in as", { exact: false }).waitFor();
    assert.ok((await context.cookies()).some((cookie) => cookie.name.startsWith("sb-")));

    await panel.getByLabel("Region", { exact: true }).selectOption("asia");
    await panel.getByLabel("Threshold (USD/bbl)", { exact: true }).fill("1");
    await panel.getByLabel("From year", { exact: true }).fill(String(year));
    await panel.getByLabel("Through year", { exact: true }).fill(String(year + 1));
    await panel.getByRole("button", { name: "Save alert", exact: true }).click();
    await panel.getByRole("button", { name: "Edit", exact: true }).waitFor();
    await panel.getByRole("button", { name: "Check now", exact: true }).click();
    await panel.getByRole("button", { name: "Mark read", exact: true }).waitFor();
    let state = await (await page.request.get(`${base}/api/alerts`)).json();
    assert.equal(state.alerts.length, 1);
    assert.equal(state.events.length, 1);
    assert.equal(state.alerts[0].region, "asia");
    assert.equal(state.alerts[0].threshold, 1);
    assert.equal(state.events[0].payload.commodity, "oil");
    // Cached/partial requests still evaluate complete owner-scoped rules, no duplicate event.
    const partial = await page.request.get(`${base}/api/forecast?region=asia&horizon=0&commodities=water`);
    assert.equal(partial.headers()["cache-control"], "private, no-store");
    assert.equal(partial.headers()["x-alert-evaluation"], "complete");
    state = await (await page.request.get(`${base}/api/alerts`)).json();
    assert.equal(state.events.length, 1);
    // SSR persists the rule AND history before client effects run.
    const html = await (await page.request.get(base)).text();
    assert.ok(html.includes("alerts@example.com"));
    assert.ok(html.includes("Condition met"));
    assert.ok(html.includes("Matched forecast"));
    assert.ok(!html.includes("test-service-role"));
    // Simulate an expired SSR cookie. The proxy must refresh it and preserve
    // both the server-visible session and the browser's replacement cookies.
    const sessionCookie = (await context.cookies()).find((cookie) => cookie.name.endsWith("-auth-token"));
    assert.ok(sessionCookie?.httpOnly);
    const session = JSON.parse(Buffer.from(sessionCookie.value.slice("base64-".length), "base64url").toString());
    session.expires_at = Math.floor(Date.now() / 1000) - 60;
    const expiredValue = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
    await context.addCookies([{ ...sessionCookie, value: expiredValue }]);
    await page.reload();
    await panel.getByRole("button", { name: "Edit", exact: true }).waitFor();
    assert.notEqual((await context.cookies()).find((cookie) => cookie.name === sessionCookie.name).value, expiredValue);
    await panel.getByRole("button", { name: "Mark read", exact: true }).click();
    await panel.getByRole("button", { name: "Mark read", exact: true }).waitFor({ state: "detached" });
    await panel.getByRole("button", { name: "Pause", exact: true }).click();
    await panel.getByRole("button", { name: "Resume", exact: true }).waitFor();
    state = await (await page.request.get(`${base}/api/alerts`)).json();
    assert.equal(state.alerts[0].enabled, false);
    await panel.getByRole("button", { name: "Resume", exact: true }).click();
    await panel.getByRole("button", { name: "Pause", exact: true }).waitFor();
    await panel.getByRole("button", { name: "Edit", exact: true }).click();
    await panel.getByLabel("Commodity", { exact: true }).selectOption("water");
    await panel.getByLabel("Condition", { exact: true }).selectOption("below");
    await panel.getByLabel("Forecast band", { exact: true }).selectOption("max");
    await panel.getByLabel("Threshold (USD/m³)", { exact: true }).fill("10");
    await panel.getByRole("button", { name: "Save alert", exact: true }).click();
    await panel.getByRole("heading", { name: "Create an alert", exact: true }).waitFor();
    await panel.getByRole("button", { name: "Check now", exact: true }).click();
    await page.waitForResponse((response) => response.url().endsWith("/api/alerts") && response.request().method() === "GET");
    state = await (await page.request.get(`${base}/api/alerts`)).json();
    assert.equal(state.alerts.length, 1);
    assert.equal(state.alerts[0].commodity, "water");
    assert.equal(state.alerts[0].band, "max");
    assert.equal(state.alerts[0].comparison, "below");
    assert.ok(state.events.some((event) => event.payload.commodity === "water"));
    // Alerts copy follows the existing Settings language and survives reload.
    await page.evaluate(() => localStorage.setItem("tecno.language", "es"));
    await page.reload();
    await panel.getByRole("heading", { name: "Alertas de precios previstos", exact: true }).waitFor();
    await panel.getByRole("button", { name: "Editar", exact: true }).waitFor();
    await page.evaluate(() => localStorage.setItem("tecno.language", "en"));
    await page.reload();
    await panel.getByRole("button", { name: "Edit", exact: true }).waitFor();
    page.once("dialog", (dialog) => dialog.accept());
    await panel.getByRole("button", { name: "Delete", exact: true }).click();
    await panel.getByText("No rules yet. Add your first threshold above.", { exact: true }).waitFor();
    state = await (await page.request.get(`${base}/api/alerts`)).json();
    assert.deepEqual(state.alerts, []); assert.deepEqual(state.events, []);
    // Create without updating the panel: only cron (no active browser scope)
    // can evaluate this electricity rule, proving away-from-page processing.
    const created = await page.request.post(`${base}/api/alerts`, {
      headers: { origin: new URL(base).origin },
      data: { commodity: "electricity", region: "oceania", band: "min", comparison: "below", threshold: 1000,
        year_start: year + 1, year_end: year + 2, enabled: true, email_enabled: false, language: "en" },
    });
    assert.equal(created.status(), 200);
    assert.equal((await page.request.get(`${base}/api/cron/evaluate-alerts`)).status(), 401);
    const cron = await page.request.get(`${base}/api/cron/evaluate-alerts`, {
      headers: { authorization: `Bearer ${process.env.ALERTS_TEST_CRON_SECRET || "test-cron-secret"}` },
    });
    assert.equal(cron.status(), 200);
    const cronResult = await cron.json();
    assert.equal(cronResult.evaluation.triggered, 1);
    state = await (await page.request.get(`${base}/api/alerts`)).json();
    assert.equal(state.events.length, 1);
    assert.equal(state.events[0].payload.commodity, "electricity");
    await page.request.delete(`${base}/api/alerts/${state.alerts[0].id}`, { headers: { origin: new URL(base).origin } });
    await panel.getByRole("button", { name: "Sign out", exact: true }).click();
    await panel.getByRole("heading", { name: "Sign in to save alerts" }).waitFor();
    assert.deepEqual(errors, []);
    assert.ok(await page.locator("#forecast").count());
    assert.ok(await page.locator("#factors").count());
    console.log(`PASS ${width}px: OTP, CRUD, canonical evaluation, deduplication, SSR persistence/session refresh, history, pause/resume, i18n, sign-out`);
    await context.close();
  }
} catch (error) {
  for (const context of browser.contexts()) for (const page of context.pages()) {
    console.error(await page.locator("#alerts").innerText().catch(() => "No Alerts panel"));
  }
  throw error;
} finally { await browser.close(); }
