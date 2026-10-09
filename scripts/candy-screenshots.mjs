// Screenshots docs/prototype.html and /dev/candy at 390 px, light and dark,
// into docs/ai-memory/screenshots/ (git-ignored) for side-by-side review.
//
// Usage: start the app with dev tools on (npm run build && npx next start),
// then: node scripts/candy-screenshots.mjs [baseUrl] [chromium|webkit|firefox|forcedark]
// forcedark is Chromium with the browser's own auto dark mode on (as on many
// Android phones), which repaints pages that don't declare color-scheme.
import { mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, firefox, webkit } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3000";
const ENGINE = process.argv[3] ?? "chromium";
const PREFIX = ENGINE === "chromium" ? "" : `${ENGINE}-`;
const OUT = fileURLToPath(new URL("../docs/ai-memory/screenshots/", import.meta.url));
const PROTOTYPE = pathToFileURL(fileURLToPath(new URL("../docs/prototype.html", import.meta.url))).href;
const VIEWPORT = { width: 390, height: 844 };

await mkdir(OUT, { recursive: true });
const browser =
  ENGINE === "forcedark"
    ? await chromium.launch({ args: ["--enable-features=WebContentsForceDark"] })
    : await { chromium, webkit, firefox }[ENGINE].launch();

for (const scheme of ["light", "dark"]) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    colorScheme: scheme,
    reducedMotion: "reduce", // freezes the bobbing You bubble and pop-ins
  });
  const page = await context.newPage();

  // Prototype: the quest map tab, then the Lagos food run route.
  await page.goto(PROTOTYPE);
  await page.waitForLoadState("networkidle");
  await page.locator('.tab[data-tab="places"]').click();
  await page.locator("#app .world").screenshot({ path: `${OUT}${PREFIX}prototype-world-${scheme}.png` });
  await page.evaluate(() => {
    // Joined, so the You bubble shows, as on the playground.
    localStorage.setItem("sq3", JSON.stringify({ joined: ["food"] }));
  });
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.openQuest("food"));
  await page.locator("#overlay .world").screenshot({ path: `${OUT}${PREFIX}prototype-route-${scheme}.png` });
  await page.locator("#overlay .footer .btn").screenshot({ path: `${OUT}${PREFIX}prototype-button-${scheme}.png` });

  // Playground.
  await page.goto(`${BASE}/dev/candy`);
  await page.waitForLoadState("networkidle");
  await page.locator(".route-map-bg").screenshot({ path: `${OUT}${PREFIX}candy-route-${scheme}.png` });
  await page.locator(".world-map-bg").screenshot({ path: `${OUT}${PREFIX}candy-world-${scheme}.png` });
  await page.screenshot({ path: `${OUT}${PREFIX}candy-full-${scheme}.png`, fullPage: true });

  await context.close();
}

await browser.close();
console.log(`Saved to ${OUT}`);
