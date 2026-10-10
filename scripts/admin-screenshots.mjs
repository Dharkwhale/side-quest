// Screenshots the admin area at 390 px and 1280 px into
// docs/ai-memory/screenshots/ (git-ignored), then walks the admin flows
// against the mock in Chromium: players bounced to Discover, the mobile
// drawer, the stops table scrolling inside its card, approving a suggestion
// onto the player map and Create, and approving a player's last unverified
// check-in to complete their quest.
//
// Needs NEXT_PUBLIC_DEV_TOOLS=true (the role cookie is ignored otherwise).
// Usage: start the app (npm run build && npx next start, or npm run dev),
// then: node scripts/admin-screenshots.mjs [baseUrl]
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = fileURLToPath(new URL("../docs/ai-memory/screenshots/", import.meta.url));
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 860 };

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const failures = [];
const check = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`);
  if (!ok) failures.push(message);
};

async function newContext(viewport, role) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
    permissions: ["geolocation"],
    geolocation: { latitude: 6.45, longitude: 3.39, accuracy: 10 },
  });
  await setRole(context, role);
  return context;
}

function setRole(context, role) {
  return context.addCookies([{ name: "sq-mock-role", value: role, url: BASE }]);
}

// A player can't reach /admin.
{
  const context = await newContext(PHONE, "player");
  const page = await context.newPage();
  await page.goto(`${BASE}/admin/stops`);
  await page.waitForURL(`${BASE}/discover`);
  check(true, "player cookie: /admin/stops lands on /discover");
  check((await page.getByRole("link", { name: /Admin/ }).count()) === 0, "player header has no Admin link");
  await context.close();
}

// Screens, phone and desktop.
for (const [name, viewport] of [["phone", PHONE], ["desktop", DESKTOP]]) {
  const context = await newContext(viewport, "admin");
  const page = await context.newPage();
  await page.goto(`${BASE}/admin`);
  await page.getByRole("article", { name: "Jazzhole" }).waitFor();
  await page.screenshot({ path: `${OUT}admin-queue-${name}.png`, fullPage: true });
  await page.getByRole("article", { name: "Jazzhole" }).getByRole("button", { name: "Approve" }).click();
  await page.getByRole("dialog", { name: "Approve suggestion" }).waitFor();
  await page.screenshot({ path: `${OUT}admin-approve-${name}.png` });
  await page.keyboard.press("Escape");

  await page.goto(`${BASE}/admin/stops`);
  await page.getByRole("rowheader", { name: /Nike Art Gallery/ }).waitFor();
  await page.screenshot({ path: `${OUT}admin-stops-${name}.png` });
  const scroll = await page.locator("table").evaluate((table) => {
    const card = table.parentElement;
    return {
      card: card.scrollWidth > card.clientWidth,
      page: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  check(!scroll.page, `${name}: no sideways page scroll on Stops`);
  if (name === "phone") check(scroll.card, "phone: the stops table scrolls inside its card");

  for (const section of ["quests", "check-ins"]) {
    await page.goto(`${BASE}/admin/${section}`);
    await page.getByRole("status").waitFor({ state: "detached" });
    await page.screenshot({ path: `${OUT}admin-${section}-${name}.png` });
  }
  await context.close();
}

// Flows, phone.
const context = await newContext(PHONE, "admin");
const page = await context.newPage();
const dialog = () => page.getByRole("dialog");

// The header links admins in.
await page.goto(`${BASE}/discover`);
await page.getByRole("link", { name: /Admin/ }).click();
await page.waitForURL(`${BASE}/admin`);
check(true, "admin header Admin link opens /admin");

// Drawer: opens, closes on navigate.
const menu = page.getByRole("button", { name: "Open menu" });
await menu.click();
await dialog().waitFor();
await page.screenshot({ path: `${OUT}admin-drawer-phone.png` });
await dialog().getByRole("link", { name: "Stops" }).click();
await page.waitForURL(`${BASE}/admin/stops`);
await dialog().waitFor({ state: "detached" });
check(true, "drawer closes on navigate");
await menu.click();
await page.keyboard.press("Escape");
await dialog().waitFor({ state: "detached" });
check(await menu.evaluate((el) => el === document.activeElement), "Esc closes the drawer and focus returns to the menu button");

// Approve a suggestion with a pasted Maps link.
await page.goto(`${BASE}/admin`);
const jazz = page.getByRole("article", { name: "Jazzhole" });
await jazz.getByRole("button", { name: "Approve" }).click();
await dialog().getByLabel("Paste Google Maps link").fill("https://www.google.com/maps/place/Jazzhole/@6.4502,3.4271,17z");
check((await dialog().getByLabel("Latitude").inputValue()) === "6.4502", "Maps link fills the latitude");
check((await dialog().getByLabel("Longitude").inputValue()) === "3.4271", "Maps link fills the longitude");
await dialog().getByRole("button", { name: "Icon 🎶" }).click();
await dialog().getByRole("button", { name: "Approve and add stop" }).click();
await page.getByText("Jazzhole is now a stop. @tunde gets 50 QP").waitFor();
check(true, "approve toasts the suggester's QP");
await jazz.waitFor({ state: "detached" });

await page.goto(`${BASE}/map`);
const node = page.getByRole("button", { name: /^Jazzhole,/ });
await node.waitFor();
await node.click();
check(await dialog().getByText(/discovered by @tunde/).isVisible(), "new stop is on the quest map with @tunde's credit");
await page.goto(`${BASE}/create`);
await page.getByRole("button", { name: /^Jazzhole/ }).waitFor();
check(true, "new stop is pickable in Create");

// A player's last unverified check-in, approved by an admin, completes the quest.
await setRole(context, "player");
await page.goto(`${BASE}/quests/q-photo`);
const footer = (name) => page.getByRole("button", { name, exact: true });
const stop = (n) => page.getByRole("button", { name: new RegExp(`^Stop ${n}:`) });
await footer("Start quest").click();
await footer("Leave quest").waitFor();
const stopCount = await page.getByRole("button", { name: /^Stop \d+:/ }).count();
for (let n = 1; n < stopCount; n++) {
  await stop(n).click();
  await dialog().getByRole("button", { name: "Check in here" }).click();
  await dialog().waitFor({ state: "detached" });
}
await context.clearPermissions();
await stop(stopCount).click();
await dialog().getByRole("button", { name: "Check in here" }).click();
await dialog().getByRole("button", { name: "Check in anyway" }).click();
await page.getByText("Saved. An admin will confirm it.").waitFor();
const xpText = async () => (await page.getByText(/^[\d,]+ \/ [\d,]+ XP$/).textContent()) ?? "";
// The quest page is fullscreen, so read XP from the header on /mine.
await page.goto(`${BASE}/mine`);
const xpBefore = Number((await xpText()).split(" / ")[0].replace(/,/g, ""));

await setRole(context, "admin");
await page.goto(`${BASE}/admin/check-ins`);
await page.getByRole("button", { name: /^Approve You at / }).click();
await page.getByText("Check-in approved. @you gets 20 XP").waitFor();
await page.getByText("Nothing to approve").waitFor();
check(true, "check-in approved and the list empties");

await setRole(context, "player");
await page.goto(`${BASE}/quests/q-photo`);
await page.getByText("Quest complete. Nice one!").waitFor();
check(true, "the quest page shows the quest complete");
await page.goto(`${BASE}/mine`);
await page.getByText("✓ Completed").first().waitFor();
check(true, "My quests shows ✓ Completed");
const xpAfter = Number((await xpText()).split(" / ")[0].replace(/,/g, ""));
check(xpAfter - xpBefore === 20 + 200, `XP up by 20 + level × 100 (got +${xpAfter - xpBefore})`);

await browser.close();
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nAll admin checks passed");
