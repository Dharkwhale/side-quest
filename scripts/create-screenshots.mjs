// Screenshots the prototype's create and mine views and the app's /create
// and /mine at 390 px, light and dark, into docs/ai-memory/screenshots/
// (git-ignored), then walks the milestone 7 flows against the mock in
// Chromium: a half-filled draft surviving a reload, publishing a 3-stop
// quest, the quest page, Discover's date order, "Created by you", then
// Edit and Delete; plus the form defaults (Public, Flexible, a quarter-hour
// min date) and the seeded invite-only quest staying off Discover; then
// Run it back from Past, the dropped-stop note, the replace-draft prompt and
// the "Based on" credit.
//
// Usage: start the app (npm run build && npx next start, or npm run dev),
// then: node scripts/create-screenshots.mjs [baseUrl]
import { mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = fileURLToPath(new URL("../docs/ai-memory/screenshots/", import.meta.url));
const PROTOTYPE = pathToFileURL(fileURLToPath(new URL("../docs/prototype.html", import.meta.url))).href;
const VIEWPORT = { width: 390, height: 844 };
const ROUTE = ["Tejuosho Market", "Amala Shitta", "Jaekel House"];

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const failures = [];
const check = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`);
  if (!ok) failures.push(message);
};

const tile = (page, name) => page.getByRole("button", { name: new RegExp(`^${name}`) });
async function pickRoute(page) {
  await tile(page, ROUTE[0]).waitFor();
  for (const name of ROUTE) await tile(page, name).click();
}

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
  await page.evaluate(() => window.go("create"));
  await page.screenshot({ path: `${OUT}prototype-create-${scheme}.png`, fullPage: true });
  await page.evaluate(() => window.go("mine"));
  await page.screenshot({ path: `${OUT}prototype-mine-${scheme}.png`, fullPage: true });

  await page.goto(`${BASE}/create`);
  await tile(page, ROUTE[0]).waitFor();
  await page.screenshot({ path: `${OUT}create-empty-${scheme}.png`, fullPage: true });
  await pickRoute(page);
  await page.screenshot({ path: `${OUT}create-${scheme}.png`, fullPage: true });
  await page.goto(`${BASE}/mine`);
  await page.getByRole("heading", { name: "Mainland snack crawl" }).waitFor();
  await page.screenshot({ path: `${OUT}mine-${scheme}.png`, fullPage: true });
  await context.close();
}

// Flows, light only.
const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: "reduce" });
const page = await context.newPage();
const title = `Script crawl ${Date.now().toString(36)}`;

// A half-filled draft survives a reload.
await page.goto(`${BASE}/create`);
await pickRoute(page);
await page.getByLabel("Quest name").fill(title);
await page.getByRole("button", { name: "🎨 Art & culture" }).click();
await page.reload();
await tile(page, ROUTE[0]).waitFor();
const route = page.getByRole("region", { name: "Your route" }).getByRole("listitem");
check((await route.count()) === 3, `the route survives a reload (${await route.count()} stops)`);
check((await page.getByLabel("Quest name").inputValue()) === title, "the name survives a reload");
check(
  (await page.getByRole("button", { name: "🎨 Art & culture" }).getAttribute("aria-pressed")) === "true",
  "the type survives a reload",
);
check((await page.getByText("Ready: 3 stops, level 3.").count()) === 1, "the hint says Ready: 3 stops, level 3");

// Form defaults from the tester feedback.
check(
  (await page.getByRole("button", { name: "Public — shows on Discover" }).getAttribute("aria-pressed")) === "true",
  "a new quest starts Public",
);
check((await page.getByLabel("Budget per person").inputValue()) === "flexible", "Budget per person starts Flexible");
check((await page.getByText("How many people can join, including you").count()) === 1, "Max players has its hint");
const min = await page.getByLabel("Date and time").getAttribute("min");
const minDate = new Date(min);
check(
  [0, 15, 30, 45].includes(minDate.getMinutes()) && minDate >= new Date(Date.now() - 60_000),
  `the date picker's min is the next quarter hour (${min})`,
);

// Publish, three days out at 18:30 local time.
const when = new Date();
when.setDate(when.getDate() + 3);
const pad = (n) => String(n).padStart(2, "0");
const local = `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}T18:30`;
await page.getByLabel("Date and time").fill(local);
await page.getByRole("button", { name: "Publish quest" }).click();
await page.waitForURL(/\/quests\/q-\d+$/);
const questUrl = page.url();
await page.getByRole("heading", { level: 1, name: title }).waitFor();
check(true, `publishing opens the quest page (${questUrl.replace(BASE, "")})`);
check((await page.getByText("Quest published").count()) === 1, "the toast says Quest published");
for (const [i, name] of ROUTE.entries()) {
  check(
    (await page.getByRole("button", { name: new RegExp(`^Stop ${i + 1}: ${name}`) }).count()) === 1,
    `quest page stop ${i + 1} is ${name}`,
  );
}
await page.screenshot({ path: `${OUT}create-published.png` });

// Back on Create, the draft is empty.
await page.goto(`${BASE}/create`);
await tile(page, ROUTE[0]).waitFor();
check(
  (await page.getByText("Tap stops below to add them. A quest needs 2 to 6 stops.").count()) === 1,
  "the draft is cleared after publishing",
);

// Discover lists it in date order: scheduled soonest first, then self-paced.
await page.goto(`${BASE}/discover`);
await page.getByRole("heading", { level: 2, name: title }).waitFor();
const shown = await page.locator("article h2").allTextContents();
const expected = await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.startsWith("sq-mockdb-"));
  const db = JSON.parse(localStorage.getItem(key));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return db.quests
    .filter(
      (q) =>
        !q.hidden &&
        q.visibility === "public" &&
        (q.scheduledAt === null || new Date(q.scheduledAt) >= today),
    )
    .sort((a, b) => {
      if (a.scheduledAt && b.scheduledAt) return Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt);
      if (a.scheduledAt) return -1;
      if (b.scheduledAt) return 1;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    })
    .map((q) => q.title);
});
check(JSON.stringify(shown) === JSON.stringify(expected), `Discover shows it in date order (position ${shown.indexOf(title) + 1} of ${shown.length})`);
check(!shown.includes("Birthday beach squad"), "the invite-only seed quest stays off Discover");

// …but opens by its link, tagged, with Share invite link for its creator.
await page.goto(`${BASE}/quests/q-squad`);
await page.getByRole("heading", { level: 1, name: "Birthday beach squad" }).waitFor();
check((await page.getByText("Invite only").count()) === 1, "the invite-only quest opens by link with its tag");
check((await page.getByRole("button", { name: "Share invite link" }).count()) === 1, "its creator gets Share invite link");
await page.screenshot({ path: `${OUT}quest-invite-only.png`, fullPage: true });

// First under "Created by you", with its progress.
await page.goto(`${BASE}/mine`);
await page.getByRole("heading", { level: 2, name: "Joined" }).waitFor();
const firstCreated = page.locator("section").first().locator("article").first();
check((await firstCreated.locator("h2").textContent()) === title, "it's first under Created by you");
check((await firstCreated.getByText("0/3 stops").count()) === 1, "its card shows 0/3 stops");
await firstCreated.getByRole("link", { name: `View quest: ${title}` }).click();
await page.waitForURL(questUrl);
check(true, "its card opens the quest");

// Edit: rename and drop a stop.
await page.getByRole("link", { name: "Edit quest" }).click();
await page.waitForURL(`${questUrl}/edit`);
await page.getByLabel("Quest name").waitFor();
check((await page.getByLabel("Quest name").inputValue()) === title, "Edit is prefilled");
await page.screenshot({ path: `${OUT}edit.png`, fullPage: true });
const renamed = `${title} v2`;
await page.getByLabel("Quest name").fill(renamed);
await page.getByRole("button", { name: `Remove ${ROUTE[2]}` }).click();
await page.getByRole("button", { name: "Save changes" }).click();
await page.waitForURL(questUrl);
await page.getByRole("heading", { level: 1, name: renamed }).waitFor();
check(true, "saving returns to the renamed quest");
check((await page.getByText("2 places").count()) === 1, "the route is down to 2 stops");

// Delete, behind the confirmation sheet.
await page.getByRole("link", { name: "Edit quest" }).click();
await page.getByRole("button", { name: "Delete quest" }).click();
await page.getByRole("dialog", { name: "Delete this quest?" }).waitFor();
await page.screenshot({ path: `${OUT}edit-delete.png` });
await page.getByRole("button", { name: "Yes, delete it" }).click();
await page.waitForURL(`${BASE}/mine`);
await page.getByRole("heading", { level: 2, name: "Joined" }).waitFor();
check((await page.getByRole("heading", { name: renamed }).count()) === 0, "deleting lands on My quests without it");
await page.goto(questUrl);
await page.getByText("Quest not found").waitFor();
check(true, "the deleted quest's page says not found");

// Someone else's quest can't be edited.
await page.goto(`${BASE}/quests/q-food/edit`);
await page.getByText("This quest can’t be edited").waitFor();
check(true, "someone else's quest is locked");

// Past and Run it back (milestone 10).
const pastCard = (title) =>
  page
    .locator("section")
    .filter({ has: page.getByRole("heading", { level: 2, name: "Past" }) })
    .locator("article")
    .filter({ has: page.getByRole("heading", { level: 2, name: title }) });
const sunsetBefore = await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.startsWith("sq-mockdb-"));
  const db = JSON.parse(localStorage.getItem(key));
  return JSON.stringify({
    quest: db.quests.find((q) => q.id === "q-sunset"),
    stops: db.questStops.filter((qs) => qs.questId === "q-sunset"),
    players: db.questPlayers.filter((p) => p.questId === "q-sunset"),
  });
});

await page.goto(`${BASE}/mine`);
await pastCard("Sunday jollof tour").waitFor();
check((await pastCard("Sunday jollof tour").getByText("Not completed").count()) === 1, "Past: Sunday jollof tour is Not completed");
check((await pastCard("Lekki sunset loop").getByText("✓ Completed").count()) === 1, "Past: Lekki sunset loop is ✓ Completed");
await pastCard("Sunday jollof tour").scrollIntoViewIfNeeded();
await page.screenshot({ path: `${OUT}mine-past.png`, fullPage: true });

await pastCard("Sunday jollof tour").getByRole("button", { name: "Run it back" }).click();
await page.waitForURL(`${BASE}/create`);
await page.getByText("1 stop is no longer available").waitFor();
check(true, "Run it back opens Create and notes the archived stop");
await tile(page, "Amala Shitta").waitFor();
const copied = page.getByRole("region", { name: "Your route" }).getByRole("listitem");
check((await copied.count()) === 2, `the copy keeps the 2 live stops (${await copied.count()})`);
check((await page.getByLabel("Quest name").inputValue()) === "Sunday jollof tour", "the copy keeps the name");
check((await page.getByLabel("Date and time").inputValue()) === "", "the copy's date is empty");
await page.screenshot({ path: `${OUT}create-run-it-back.png`, fullPage: true });

// With that draft in progress, running another quest back asks first.
await page.goto(`${BASE}/mine`);
await pastCard("Lekki sunset loop").getByRole("button", { name: "Run it back" }).click();
const replace = page.getByRole("dialog", { name: "Replace your current draft?" });
await replace.waitFor();
await page.screenshot({ path: `${OUT}mine-replace-draft.png` });
await replace.getByRole("button", { name: "Replace" }).click();
await page.waitForURL(`${BASE}/create`);
await page.getByLabel("Quest name").waitFor();
check((await page.getByLabel("Quest name").inputValue()) === "Lekki sunset loop", "Replace swaps in the new copy");
await tile(page, "Landmark Beach").waitFor();
check((await copied.count()) === 3, "the new copy has all 3 stops");
check((await page.getByText(/no longer available/).count()) === 0, "no dropped-stop note when nothing was dropped");

// Publishing makes a new quest that credits Bayo's.
await page.getByRole("button", { name: "Publish quest" }).click();
await page.waitForURL(/\/quests\/q-\d+$/);
await page.getByText("Based on").waitFor();
const credit = (await page.getByText("Based on").first().textContent())?.trim();
check(credit === "Based on Lekki sunset loop by @bayo.boats", `the copy credits the original (${credit})`);
const sunsetAfter = await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.startsWith("sq-mockdb-"));
  const db = JSON.parse(localStorage.getItem(key));
  return JSON.stringify({
    quest: db.quests.find((q) => q.id === "q-sunset"),
    stops: db.questStops.filter((qs) => qs.questId === "q-sunset"),
    players: db.questPlayers.filter((p) => p.questId === "q-sunset"),
  });
});
check(sunsetAfter === sunsetBefore, "the original quest is unchanged");
await page.screenshot({ path: `${OUT}quest-based-on.png` });

await browser.close();
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nScreenshots in ${OUT}`);
