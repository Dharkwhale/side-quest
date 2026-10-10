// Screenshots the prototype's places view and the app's /map at 390 px,
// light and dark, into docs/ai-memory/screenshots/ (git-ignored), then
// walks the quest map flows against the mock in Chromium: every stop under
// its banner, the seeded suggestion and discovery states, the + button
// clear of the nav, the stop sheet into Create, a duplicate suggestion,
// and a valid one surviving a reload.
//
// Usage: start the app (npm run build && npx next start, or npm run dev),
// then: node scripts/map-screenshots.mjs [baseUrl]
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
  await page.evaluate(() => window.go("places"));
  await page.screenshot({ path: `${OUT}prototype-map-${scheme}.png` });
  await page.evaluate(() => window.openSuggest());
  await page.screenshot({ path: `${OUT}prototype-map-suggest-${scheme}.png` });

  await page.goto(`${BASE}/map`);
  await page.getByRole("button", { name: /^Freedom Park,/ }).waitFor();
  await page.screenshot({ path: `${OUT}map-${scheme}.png` });
  await page.screenshot({ path: `${OUT}map-full-${scheme}.png`, fullPage: true });
  await page.getByRole("button", { name: "Suggest a stop" }).first().click();
  await page.getByRole("dialog").waitFor();
  await page.screenshot({ path: `${OUT}map-suggest-${scheme}.png` });
  await context.close();
}

// Flows, light only.
const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: "reduce" });
const page = await context.newPage();
const dialog = () => page.getByRole("dialog");

await page.goto(`${BASE}/map`);
await page.getByRole("button", { name: /^Freedom Park,/ }).waitFor();
const nodes = await page.locator("button.candy-node").count();
check(nodes === 28, `28 stop nodes on the map (got ${nodes})`);
for (const region of ["Mainland", "Lagos Island", "Ikoyi, VI and the harbour", "Lekki and beyond"]) {
  const banner = page.locator("div", { hasText: new RegExp(`^\\S+ ${region}\\d+ stops?$`) });
  check((await banner.count()) === 1, `banner: ${region}`);
}
check(
  (await page.getByText(/^28 stops across Lagos.* You discovered 1\.$/).count()) === 1,
  "subtitle counts 28 stops and You discovered 1",
);

// Seeded suggestion states.
const mine = page.getByRole("region", { name: "Your suggestions" });
check(
  (await mine.getByRole("listitem").filter({ hasText: "Tafawa Balewa Sq" }).filter({ hasText: "Already a stop" }).count()) === 1,
  "Your suggestions: Tafawa Balewa Sq, Not added, Already a stop",
);
check(
  (await mine.getByRole("listitem").filter({ hasText: "Bogobiri House" }).filter({ hasText: "Approved, +50 QP" }).count()) === 1,
  "Your suggestions: Bogobiri House, Approved, +50 QP",
);
check((await page.getByText("Ikoyi, found by you").count()) === 1, "Bogobiri House reads found by you on the map");
await page.getByRole("button", { name: /^Bogobiri House,/ }).click();
await dialog().getByText("Not in any quest yet. Be the first to use it.").waitFor();
check((await dialog().getByText("Ikoyi, discovered by you").count()) === 1, "Bogobiri House sheet: discovered by you");
await page.screenshot({ path: `${OUT}map-mine.png` });
await page.keyboard.press("Escape");
await page.getByRole("button", { name: /^New Afrika Shrine,/ }).click();
await dialog().getByRole("link", { name: "Danfo roulette" }).waitFor();
check((await dialog().getByText("Agidingbi, discovered by @tunde").count()) === 1, "New Afrika Shrine sheet: discovered by @tunde");
await page.keyboard.press("Escape");

// The + button sits above the nav.
const fab = await page.getByRole("button", { name: "Suggest a stop" }).last().boundingBox();
const nav = await page.getByRole("navigation", { name: "Main" }).boundingBox();
check(fab && nav && fab.y + fab.height <= nav.y, "the + button clears the bottom nav");

// Stop sheet → Create, and the draft survives a reload.
await page.getByRole("button", { name: /^Tejuosho Market,/ }).click();
await dialog().getByRole("link", { name: "The Lagos food run" }).waitFor();
await page.screenshot({ path: `${OUT}map-stop.png` });
await dialog().getByRole("button", { name: "Use in a new quest" }).click();
await page.waitForURL(`${BASE}/create`);
check(true, "Use in a new quest opens /create");
await page.goto(`${BASE}/map`);
await page.getByRole("button", { name: /^Tejuosho Market,/ }).click();
await dialog().getByRole("button", { name: "Already in your route, open Create" }).waitFor();
check(true, "the draft survives a reload");
await page.keyboard.press("Escape");

// Suggest: a duplicate, then a valid one.
async function suggest(name) {
  await page.getByRole("button", { name: "Suggest a stop" }).first().click();
  await dialog().getByLabel("Place name").fill(name);
  await dialog().getByLabel("Area").selectOption("ikeja");
  await dialog().getByLabel(/Why should it be on/).fill("Fela's house, now a museum.");
  await dialog().getByRole("button", { name: "Send for review" }).click();
}
await suggest("Freedom park");
await dialog().getByText("Freedom Park is already on the map").waitFor();
await page.screenshot({ path: `${OUT}map-duplicate.png` });
check(true, "a duplicate shows the inline error");
await page.keyboard.press("Escape");

const name = `Kalakuta ${Date.now().toString(36)}`;
await suggest(name);
await dialog().waitFor({ state: "detached" });
const row = page.getByRole("listitem").filter({ hasText: name });
await row.getByText("Waiting for review").waitFor();
check(true, "a valid suggestion shows as Waiting for review");
await page.reload();
await page.getByRole("listitem").filter({ hasText: name }).getByText("Waiting for review").waitFor();
check(true, "the suggestion survives a reload");
await page.screenshot({ path: `${OUT}map-suggestions.png` });

await browser.close();
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nScreenshots in ${OUT}`);
