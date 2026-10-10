// Screenshots the prototype's Discover tab and the app's /discover at 390 px,
// light and dark, into docs/ai-memory/screenshots/ (git-ignored), and checks
// that the category filter survives a reload and the Back button.
//
// Usage: start the app (npm run build && npx next start),
// then: node scripts/discover-screenshots.mjs [baseUrl]
import { mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = fileURLToPath(new URL("../docs/ai-memory/screenshots/", import.meta.url));
const PROTOTYPE = pathToFileURL(fileURLToPath(new URL("../docs/prototype.html", import.meta.url))).href;
const VIEWPORT = { width: 390, height: 844 };

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const failures = [];
const check = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`);
  if (!ok) failures.push(message);
};

for (const scheme of ["light", "dark"]) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    colorScheme: scheme,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();

  await page.goto(PROTOTYPE);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}prototype-discover-${scheme}.png` });

  await page.goto(`${BASE}/discover`);
  await page.getByText("Golden hour walk").waitFor();
  await page.screenshot({ path: `${OUT}discover-${scheme}.png` });
  await page.screenshot({ path: `${OUT}discover-full-${scheme}.png`, fullPage: true });
  await context.close();
}

// Filter behaviour, light only.
const context = await browser.newContext({ viewport: VIEWPORT });
const page = await context.newPage();
const titles = () => page.locator("article h2").allTextContents();

await page.goto(`${BASE}/discover`);
await page.getByText("Golden hour walk").waitFor();
check((await titles()).length === 9, "9 seed quests on /discover");

await page.getByRole("button", { name: "🏖️ Beach" }).click();
await page.waitForURL("**/discover?category=beach");
await page.getByText("Island hopping").waitFor();
check(JSON.stringify(await titles()) === '["Island hopping"]', "Beach chip filters to Island hopping");

await page.reload();
await page.getByText("Island hopping").waitFor();
check(
  (await page.getByRole("button", { name: "🏖️ Beach" }).getAttribute("aria-pressed")) === "true" &&
    (await titles()).length === 1,
  "reload keeps the Beach filter",
);

await page.getByRole("button", { name: "🍜 Food" }).click();
await page.getByText("The Lagos food run").waitFor();
await page.goBack();
await page.getByText("Island hopping").waitFor();
check(page.url().endsWith("?category=beach"), "Back returns to Beach");

const scrollbar = await page
  .getByRole("group", { name: "Filter by category" })
  .evaluate((el) => el.offsetHeight - el.clientHeight);
check(scrollbar === 0, "chip scroller shows no scrollbar");

const navCovers = await page.evaluate(() => {
  window.scrollTo(0, document.body.scrollHeight);
  const nav = document.querySelector("nav[aria-label=Main]").getBoundingClientRect();
  const cards = [...document.querySelectorAll("article")];
  return cards.at(-1).getBoundingClientRect().bottom > nav.top;
});
check(!navCovers, "bottom nav never covers the last card");

await context.close();
await browser.close();
console.log(`Saved to ${OUT}`);
if (failures.length) process.exit(1);
