// Screenshots the prototype's quest overlay and the app's /quests/q-food at
// 390 px, light and dark, into docs/ai-memory/screenshots/ (git-ignored),
// then walks the quest flows against the mock in Chromium: a fresh tab, a
// bad id, join, GPS check-in (granted and denied), "Check in anyway",
// completing the quest, and each surviving a reload.
//
// Usage: start the app (npm run build && npx next start, or npm run dev),
// then: node scripts/quest-screenshots.mjs [baseUrl]
import { mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = fileURLToPath(new URL("../docs/ai-memory/screenshots/", import.meta.url));
const PROTOTYPE = pathToFileURL(fileURLToPath(new URL("../docs/prototype.html", import.meta.url))).href;
const VIEWPORT = { width: 390, height: 844 };
const AT_TEJUOSHO = { latitude: 6.5095, longitude: 3.3711, accuracy: 20 };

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
  await page.evaluate(() => window.openQuest("food"));
  await page.screenshot({ path: `${OUT}prototype-quest-${scheme}.png` });

  await page.goto(`${BASE}/quests/q-food`);
  await page.getByRole("heading", { name: "The Lagos food run" }).waitFor();
  await page.screenshot({ path: `${OUT}quest-${scheme}.png` });
  await page.screenshot({ path: `${OUT}quest-full-${scheme}.png`, fullPage: true });
  await page.getByRole("button", { name: /^Stop 1:/ }).click();
  await page.getByRole("dialog").waitFor();
  await page.screenshot({ path: `${OUT}quest-stop-${scheme}.png` });
  await context.close();
}

// Flows, light only, with GPS granted at the first stop.
const context = await browser.newContext({
  viewport: VIEWPORT,
  permissions: ["geolocation"],
  geolocation: AT_TEJUOSHO,
  reducedMotion: "reduce",
});
const page = await context.newPage();
const footer = (name) => page.getByRole("button", { name, exact: true });
const stop = (n) => page.getByRole("button", { name: new RegExp(`^Stop ${n}:`) });
const dialog = () => page.getByRole("dialog");

await page.goto(`${BASE}/quests/nope`);
await page.getByRole("heading", { name: "Quest not found" }).waitFor();
check(await page.getByRole("link", { name: "Back to Discover" }).isVisible(), "bad id shows not-found with a Discover link");

await page.goto(`${BASE}/quests/q-food`);
await footer("Join quest").waitFor();
check(true, "fresh tab opens /quests/q-food");
check((await page.getByRole("link", { name: /WhatsApp/ }).count()) === 0, "no WhatsApp link before joining");

await footer("Join quest").click();
await footer("Leave quest").waitFor();
check(await page.getByText(/^\S+You$/).isVisible(), "You marker appears after joining");
// The link only comes back from the server, so this also waits for the join to save.
await page.getByRole("link", { name: /WhatsApp/ }).waitFor();
check(true, "WhatsApp link appears after joining");
await page.reload();
await footer("Leave quest").waitFor();
check(true, "join survives a reload");

await stop(1).click();
const directions = await dialog().getByRole("link", { name: /Directions/ }).getAttribute("href");
check(directions?.startsWith("https://www.google.com/maps/dir/?api=1&destination="), `directions link: ${directions}`);
await dialog().getByRole("button", { name: "Check in here" }).click();
await page.getByText("+20 XP").waitFor();
await page.getByText("1/4 stops checked in").waitFor();
check((await stop(1).getAttribute("aria-label"))?.endsWith(", done"), "stop 1 is done after a GPS check-in");
check(await page.getByText("1/4 stops checked in").isVisible(), "progress reads 1/4");

// Denied: GPS refused, then "Check in anyway".
await context.clearPermissions();
await stop(2).click();
await dialog().getByRole("button", { name: "Check in here" }).click();
await dialog().getByText("Location is turned off").waitFor();
await page.screenshot({ path: `${OUT}quest-denied.png` });
await dialog().getByRole("button", { name: "Check in anyway" }).click();
await page.getByText("Saved. An admin will confirm it.").waitFor();
await stop(2).and(page.locator('[aria-label$=", waiting for admin"]')).waitFor();
check(await page.getByText("1/4 stops checked in · ⏳ 1 waiting for admin").isVisible(), "stop 2 waits for admin after Check in anyway");

// Finish verified, then see the unverified stop hold completion back.
await context.grantPermissions(["geolocation"]);
for (const n of [3, 4]) {
  await stop(n).click();
  await dialog().getByRole("button", { name: "Check in here" }).click();
  await dialog().waitFor({ state: "detached" });
}
await page.getByText("Waiting for an admin to confirm 1 check-in.").waitFor();
check((await dialog().count()) === 0, "no trophy while a check-in is unverified");
await page.reload();
await page.getByText("3/4 stops checked in · ⏳ 1 waiting for admin").waitFor();
check(true, "check-ins survive a reload");

// A fresh run at a self-paced quest, all verified, completes it.
await page.goto(`${BASE}/quests/q-photo`);
await footer("Start quest").click();
await footer("Leave quest").waitFor();
await page.getByText(/^0\/\d stops checked in$/).waitFor();
const stopCount = await page.getByRole("button", { name: /^Stop \d+:/ }).count();
for (let n = 1; n <= stopCount; n++) {
  await stop(n).click();
  await dialog().getByRole("button", { name: "Check in here" }).click();
  if (n < stopCount) await dialog().waitFor({ state: "detached" });
}
await dialog().getByRole("heading", { name: "Quest complete" }).waitFor();
await page.screenshot({ path: `${OUT}quest-trophy.png` });
check(await dialog().getByText(/XP earned/).isVisible(), "trophy sheet shows the XP earned");
await page.reload();
await page.getByText("Quest complete. Nice one!").waitFor();
check(true, "completion survives a reload");

// Seed states: full quest, partner perk, your own quest.
await page.goto(`${BASE}/quests/q-date`);
await footer("Join waitlist").click();
await footer("Leave waitlist").waitFor();
check(await page.getByText("4 of 4 spots taken").isVisible(), "Date night is full and offers the waitlist");

await page.goto(`${BASE}/quests/q-food`);
await stop(1).click();
await dialog().getByText(/Partner perk: Free zobo with any meal/).waitFor();
await page.screenshot({ path: `${OUT}quest-perk.png` });
check(true, "Tejuosho Market shows its partner perk");
await page.keyboard.press("Escape");

await context.grantPermissions(["clipboard-read", "clipboard-write"]);
await page.goto(`${BASE}/quests/q-mine`);
await footer("Invite friends").click();
await page.getByText("Link copied").waitFor();
const copied = await page.evaluate(() => navigator.clipboard.readText());
check(copied.endsWith("/quests/q-mine"), `Invite friends copies the link: ${copied}`);

await page.goto(`${BASE}/quests/q-photo`);
await footer("Leave quest").click();
await footer("Start quest").waitFor();
await page.waitForTimeout(1000);
await page.reload();
await footer("Start quest").waitFor();
check(true, "leave works and survives a reload");

await browser.close();
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nScreenshots in ${OUT}`);
