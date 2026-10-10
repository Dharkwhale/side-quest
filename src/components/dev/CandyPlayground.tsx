"use client";

import { useState, type ReactNode } from "react";
import {
  CandyButton,
  CandyNode,
  Chip,
  MiniMap,
  RouteMap,
  Sheet,
  WorldMap,
  confetti,
  useToast,
  type RouteStop,
  type WorldStop,
} from "@/components/candy";
import { categoryVars, goldVars } from "@/components/candy/vars";
import { CATEGORIES, REGIONS, type Category } from "@/lib/tokens";

// Seed fixtures, copied from the prototype's food run and quest map.
// The playground never touches the mock API.

const FOOD_RUN: RouteStop[] = [
  { position: 1, estTimeText: "45 min", stop: { id: "tejuosho-market", name: "Tejuosho Market", areaName: "Yaba", icon: "🛒" } },
  { position: 2, estTimeText: "1 hr", stop: { id: "amala-shitta", name: "Amala Shitta", areaName: "Surulere", icon: "🍲" } },
  { position: 3, estTimeText: "45 min", stop: { id: "glover-court-suya", name: "Glover Court Suya", areaName: "Ikoyi", icon: "🍢" } },
  { position: 4, estTimeText: "1.5 hrs", stop: { id: "yellow-chilli", name: "Yellow Chilli", areaName: "Victoria Island", icon: "🍛" } },
];

const TIPS: Record<string, string> = {
  "tejuosho-market": "Warm up with puff-puff and zobo from the stalls near the entrance.",
  "amala-shitta": "Amala, ewedu and gbegiri. Get there before 1pm or the queue wins.",
  "glover-court-suya": "Order the mixed suya and ask for extra yaji on the side.",
  "yellow-chilli": "Finish with the seafood okra or the jollof.",
};

const VIEWER_HANDLE = "@you";

function stop(
  id: string,
  name: string,
  areaName: string,
  regionId: WorldStop["regionId"],
  icon: string,
  category: Category,
  extra: Partial<WorldStop> = {},
): WorldStop {
  return { id, name, areaName, regionId, icon, category, isPartner: false, discoveredByHandle: null, ...extra };
}

const WORLD: WorldStop[] = [
  stop("oshodi-interchange", "Oshodi Interchange", "Oshodi", "main", "🚌", "random"),
  stop("tejuosho-market", "Tejuosho Market", "Yaba", "main", "🛒", "food", { isPartner: true }),
  stop("jaekel-house", "Jaekel House", "Ebute Metta", "main", "🏚️", "photo"),
  stop("amala-shitta", "Amala Shitta", "Surulere", "main", "🍲", "food"),
  stop("freedom-park", "Freedom Park", "Lagos Island", "island", "🌳", "art"),
  stop("john-randle-centre", "John Randle Centre", "Onikan", "island", "🏛️", "art"),
  stop("jazzhole", "Jazzhole", "Ikoyi", "ikoyi", "🎶", "art", { discoveredByHandle: "@tunde" }),
  stop("tarkwa-bay", "Tarkwa Bay", "Lagos Harbour", "ikoyi", "🏝️", "beach"),
  stop("mama-put", "Mama put by my house", "Yaba", "main", "🍲", "food", { discoveredByHandle: VIEWER_HANDLE }),
  stop("nike-art-gallery", "Nike Art Gallery", "Lekki", "lekki", "🖼️", "art", { isPartner: true }),
  stop("landmark-beach", "Landmark Beach", "Oniru", "lekki", "🌅", "beach"),
];

const MINI_MAPS: { category: Category; icons: string[] }[] = [
  { category: "food", icons: ["🛒", "🍲", "🍢", "🍛"] },
  { category: "beach", icons: ["⛴️", "🏝️", "🗼", "🌅"] },
  { category: "art", icons: ["🖼️", "🏛️", "🌳"] },
];

type SheetContent = { icon: string; title: string; subtitle: string; body: string; category?: Category };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-candy-2xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

/** Every candy component and variant, with seed data, for side-by-side checks. */
export function CandyPlayground() {
  const toast = useToast();
  const [filter, setFilter] = useState<Category | "all">("all");
  const [sheet, setSheet] = useState<SheetContent | null>(null);

  const openRouteStop = (s: RouteStop, i: number) =>
    setSheet({
      icon: s.stop.icon,
      title: s.stop.name,
      subtitle: `Stop ${i + 1} of ${FOOD_RUN.length}, ${s.stop.areaName}, ${s.estTimeText}`,
      body: TIPS[s.stop.id] ?? "",
      category: "food",
    });

  return (
    <main className="mx-auto max-w-110 px-4 pt-4 pb-30">
      <h1 className="text-candy-2xl font-extrabold">Candy playground</h1>
      <p className="mt-1 font-semibold text-muted">Dev only. Compare against docs/prototype.html at 390 px.</p>

      <Section title="The route">
        <p className="-mt-2 mb-2 font-semibold text-muted">Lagos food run: 2 of 4 done, You at Start.</p>
        {/* The prototype's route sits 10 px from the screen edge, not 16. */}
        <div className="-mx-1.5">
          <RouteMap
            stops={FOOD_RUN}
            category="food"
            doneStopIds={["tejuosho-market", "amala-shitta"]}
            showYou
            xpReward={400}
            onStopClick={openRouteStop}
            onTrophyClick={() =>
              setSheet({
                icon: "🏆",
                title: "Quest complete",
                subtitle: "The finish line",
                body: "Check in at all 4 stops to finish. You earn 400 XP and the Lagos food run badge on your profile.",
              })
            }
          />
        </div>
      </Section>

      <Section title="Nodes">
        <div className="flex flex-wrap items-center gap-5 pt-2">
          <CandyNode variant="start" label="Start" />
          <CandyNode category="food" icon="🛒" number={1} label="Stop" onClick={() => toast("Stop node")} />
          <CandyNode variant="done" category="food" icon="🍲" label="Done stop" onClick={() => toast("Done node")} />
          <CandyNode variant="pending" category="food" icon="🍢" label="Pending stop" onClick={() => toast("Pending node")} />
          <CandyNode variant="trophy" icon="🏆" label="Trophy" onClick={() => toast("Trophy node")} />
          <CandyNode variant="partner" size="sm" category="art" icon="🖼️" label="Partner stop" onClick={() => toast("Partner node")} />
          <CandyNode size="sm" category="art" icon="🎶" isNew label="New stop" onClick={() => toast("New node")} pop />
        </div>
      </Section>

      <Section title="The quest map">
        <WorldMap
          stops={WORLD}
          regions={REGIONS}
          viewerHandle={VIEWER_HANDLE}
          onStopClick={(s) =>
            setSheet({
              icon: s.icon,
              title: s.name,
              subtitle: s.areaName,
              body: s.isPartner ? "💎 Side Quest partner stop." : "A stop on the quest map.",
              category: s.category,
            })
          }
        />
      </Section>

      <Section title="Mini maps">
        <div className="grid gap-3">
          {MINI_MAPS.map((m) => (
            <div key={m.category} className="rounded-candy-sheet border-3 border-white bg-card px-3.5 pt-3.5 pb-3 shadow-candy-edge">
              <p className="font-bold">{CATEGORIES[m.category].label}</p>
              <MiniMap category={m.category} icons={m.icons} className="mt-2.5 mb-1" />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <div className="grid gap-3">
          {(["primary", "ghost", "gold"] as const).map((variant) => (
            <div key={variant} className="flex flex-wrap items-center gap-3">
              <CandyButton variant={variant} size="small">Small</CandyButton>
              <CandyButton variant={variant}>Normal</CandyButton>
              <CandyButton variant={variant} disabled>Disabled</CandyButton>
            </div>
          ))}
          <CandyButton size="big" category="food">Join quest</CandyButton>
          <CandyButton size="big" variant="ghost">Leave quest</CandyButton>
          <CandyButton size="big" variant="gold">Suggest a stop</CandyButton>
        </div>
      </Section>

      <Section title="Chips">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none]">
          <Chip pressed={filter === "all"} onClick={() => setFilter("all")}>✨ All</Chip>
          {(Object.keys(CATEGORIES) as Category[]).map((k) => (
            <Chip key={k} category={k} pressed={filter === k} onClick={() => setFilter(k)}>
              {CATEGORIES[k].icon} {CATEGORIES[k].label}
            </Chip>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip size="small" pressed category="beach">Small pressed</Chip>
          <Chip size="small" pressed={false}>Small</Chip>
        </div>
      </Section>

      <Section title="Sheet, toast and confetti">
        <div className="flex flex-wrap gap-3">
          <CandyButton
            onClick={() =>
              setSheet({
                icon: "🛒",
                title: "Tejuosho Market",
                subtitle: "Stop 1 of 4, Yaba, 45 min",
                body: TIPS["tejuosho-market"],
                category: "food",
              })
            }
          >
            Open sheet
          </CandyButton>
          <CandyButton variant="gold" onClick={() => toast("Joined! See you Sat 10 Oct")}>
            Show toast
          </CandyButton>
          <CandyButton variant="ghost" onClick={confetti}>
            Confetti
          </CandyButton>
        </div>
      </Section>

      <Sheet open={sheet !== null} onClose={() => setSheet(null)} labelledBy="playground-sheet-title">
        {sheet && (
          <div style={categoryVars(sheet.category ?? "food")}>
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="grid size-13 flex-none place-items-center rounded-candy-banner text-candy-deco shadow-candy-tile"
                style={{ ...(sheet.category ? {} : goldVars), background: "var(--c)" }}
              >
                {sheet.icon}
              </div>
              <div>
                <h3 id="playground-sheet-title" className="m-0 text-candy-2xl leading-[1.05] font-extrabold">
                  {sheet.title}
                </h3>
                <div className="font-bold text-muted">{sheet.subtitle}</div>
              </div>
            </div>
            <p className="mt-3 mb-3.5 text-candy-lg leading-[1.4] font-medium">{sheet.body}</p>
            <CandyButton size="big" category={sheet.category} onClick={() => setSheet(null)}>
              Back to the map
            </CandyButton>
          </div>
        )}
      </Sheet>
    </main>
  );
}
