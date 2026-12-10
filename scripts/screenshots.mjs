/**
 * Capture the documentation screenshots from a running instance.
 *
 *   1. npm run db:seed
 *   2. npm run dev            (or npm start after a build)
 *   3. npm run screenshots
 *
 * Override the target or account with BASE_URL, DEMO_EMAIL, DEMO_PASSWORD.
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const base = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const email = process.env.DEMO_EMAIL ?? "demo@confluence.local";
const password = process.env.DEMO_PASSWORD ?? "confluence-demo";
const outDir = path.resolve("docs/screenshots");

async function settle(page) {
  await page.waitForLoadState("load").catch(() => {});
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  // Toasts would otherwise sit on top of the capture.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const dismiss = page.getByRole("button", { name: "Dismiss notification" });
    if (!(await dismiss.count())) break;
    await dismiss.first().click().catch(() => {});
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(450);
}

async function main() {
  await mkdir(outDir, { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: base,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);

  await page.goto("/");
  await settle(page);
  await page.screenshot({
    path: path.join(outDir, "landing.png"),
    fullPage: true,
  });

  await page.goto("/sign-in");
  await settle(page);
  await page.screenshot({ path: path.join(outDir, "sign-in.png") });

  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/dashboard", { timeout: 20_000 });
  await settle(page);
  await page.screenshot({ path: path.join(outDir, "dashboard.png") });

  await page.getByRole("link", { name: "Open Welcome workflow" }).click();
  await page.waitForURL("**/workflows/**", { timeout: 20_000 });
  await settle(page);
  await page.screenshot({ path: path.join(outDir, "editor.png") });

  await page
    .locator("header")
    .getByRole("button", { name: "Run", exact: true })
    .click();
  await page.getByText("Succeeded", { exact: true }).first().waitFor({
    timeout: 30_000,
  });
  await settle(page);
  await page.screenshot({ path: path.join(outDir, "editor-run.png") });

  // Give the history page a few executions to show. These are real runs of the
  // saved graph, started by the same API the editor uses.
  await page.evaluate(async () => {
    const list = await fetch("/api/workflows").then((response) => response.json());
    const workflow = list.workflows.find(
      (item) => item.name === "Welcome workflow",
    );
    if (!workflow) return;
    for (let index = 0; index < 2; index += 1) {
      await fetch(`/api/workflows/${workflow.id}/runs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scope: "FULL", nodeIds: [] }),
      });
    }
  });
  await page.waitForTimeout(600);

  await page.goto("/runs");
  await settle(page);
  await page.screenshot({ path: path.join(outDir, "runs.png") });

  await page.goto("/settings");
  await settle(page);
  await page.screenshot({
    path: path.join(outDir, "settings.png"),
    fullPage: true,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await settle(page);
  await page.screenshot({ path: path.join(outDir, "dashboard-mobile.png") });

  await browser.close();
  console.log(`Screenshots written to ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
