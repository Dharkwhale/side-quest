import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { REGIONS } from "@/lib/tokens";
import { CandyNode } from "../CandyNode";
import { RouteMap, type RouteStop } from "../RouteMap";
import { WorldMap, type WorldStop } from "../WorldMap";

afterEach(cleanup);

const route: RouteStop[] = [
  { position: 1, estTimeText: "45 min", stop: { id: "a", name: "Tejuosho Market", areaName: "Yaba", icon: "🛒" } },
  { position: 2, estTimeText: "1 hr", stop: { id: "b", name: "Amala Shitta", areaName: "Surulere", icon: "🍲" } },
  { position: 3, estTimeText: "45 min", stop: { id: "c", name: "Glover Court Suya", areaName: "Ikoyi", icon: "🍢" } },
  { position: 4, estTimeText: "1.5 hrs", stop: { id: "d", name: "Yellow Chilli", areaName: "Victoria Island", icon: "🍛" } },
];

function worldStop(over: Partial<WorldStop> & Pick<WorldStop, "id" | "name" | "areaName" | "regionId">): WorldStop {
  return { icon: "📍", category: "art", isPartner: false, discoveredByHandle: null, ...over };
}

describe("CandyNode", () => {
  it("is a button with an aria-label when it has onClick", () => {
    const onClick = vi.fn();
    render(<CandyNode icon="🛒" number={1} label="Stop 1: Tejuosho Market, Yaba" onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: "Stop 1: Tejuosho Market, Yaba" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("is a labelled image without onClick", () => {
    render(<CandyNode variant="start" label="Start" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("img", { name: "Start" })).toBeTruthy();
  });

  it("shows a check instead of the number when done", () => {
    render(<CandyNode variant="done" icon="🛒" number={1} label="Stop 1, done" />);
    const node = screen.getByRole("img", { name: "Stop 1, done" });
    expect(node.textContent).toContain("✓");
    expect(node.textContent).not.toContain("1");
  });

  it("shows an hourglass instead of the number when pending", () => {
    render(<CandyNode variant="pending" icon="🛒" number={1} label="Stop 1, waiting for admin" />);
    const node = screen.getByRole("img", { name: "Stop 1, waiting for admin" });
    expect(node.textContent).toContain("⏳");
    expect(node.textContent).not.toContain("✓");
    expect(node.textContent).not.toContain("1");
  });
});

describe("RouteMap", () => {
  it("renders every stop and the trophy as labelled buttons", () => {
    const onStop = vi.fn();
    const onTrophy = vi.fn();
    render(
      <RouteMap
        stops={route}
        category="food"
        doneStopIds={["a"]}
        pendingStopIds={["b"]}
        xpReward={400}
        onStopClick={onStop}
        onTrophyClick={onTrophy}
      />,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Stop 1: Tejuosho Market, Yaba, done",
      "Stop 2: Amala Shitta, Surulere, waiting for admin",
      "Stop 3: Glover Court Suya, Ikoyi",
      "Stop 4: Yellow Chilli, Victoria Island",
      "Finish: earn 400 XP",
    ]);

    fireEvent.click(buttons[2]);
    expect(onStop).toHaveBeenCalledWith(route[2], 2);
    fireEvent.click(buttons[4]);
    expect(onTrophy).toHaveBeenCalledOnce();
  });

  it("shows labels with area and time, and the trophy reward", () => {
    render(<RouteMap stops={route} category="food" xpReward={400} />);
    expect(screen.getByText("Yaba, 45 min")).toBeTruthy();
    expect(screen.getByText("+400 XP")).toBeTruthy();
  });

  it("shows the You bubble only when asked", () => {
    const { rerender } = render(<RouteMap stops={route} category="food" xpReward={400} />);
    expect(screen.queryByText("You")).toBeNull();
    rerender(<RouteMap stops={route} category="food" xpReward={400} showYou />);
    expect(screen.getByText("You")).toBeTruthy();
  });

  it("makes Start a button and shows faces of players who started", () => {
    const onStart = vi.fn();
    render(
      <RouteMap
        stops={route}
        category="food"
        xpReward={400}
        onStartClick={onStart}
        startedPlayers={[
          { firstName: "Amaka", avatarEmoji: "🦄", startedAt: "2026-11-04T10:00:00.000Z" },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(onStart).toHaveBeenCalledOnce();
    expect(screen.getByRole("list", { name: "Players who started" })).toBeTruthy();
  });
});

describe("WorldMap", () => {
  const stops = [
    worldStop({ id: "link", name: "Link Bridge", areaName: "Lekki", regionId: "lekki" }),
    worldStop({ id: "jaekel", name: "Jaekel House", areaName: "Ebute Metta", regionId: "main" }),
    worldStop({ id: "teju", name: "Tejuosho Market", areaName: "Yaba", regionId: "main", isPartner: true }),
    worldStop({ id: "jazz", name: "Jazzhole", areaName: "Ikoyi", regionId: "ikoyi", discoveredByHandle: "@tunde" }),
  ];

  it("lists regions in map order and skips empty ones", () => {
    const { container } = render(<WorldMap stops={stops} regions={REGIONS} />);
    const text = container.textContent ?? "";
    expect(text).not.toContain("Lagos Island");
    expect(text.indexOf("Mainland")).toBeLessThan(text.indexOf("Ikoyi, VI and the harbour"));
    expect(text.indexOf("Ikoyi, VI and the harbour")).toBeLessThan(text.indexOf("Lekki and beyond"));
    expect(screen.getByText("2 stops")).toBeTruthy();
  });

  it("sorts stops by the region's area order and labels partners", () => {
    const onClick = vi.fn();
    render(<WorldMap stops={stops} regions={REGIONS} onStopClick={onClick} />);
    const labels = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(labels).toEqual([
      "Tejuosho Market, Yaba, partner",
      "Jaekel House, Ebute Metta",
      "Jazzhole, Ikoyi",
      "Link Bridge, Lekki",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Jazzhole, Ikoyi" }));
    expect(onClick).toHaveBeenCalledWith(stops[3]);
  });

  it("credits the finder, and says you for the viewer's own find", () => {
    const { rerender } = render(<WorldMap stops={stops} regions={REGIONS} />);
    expect(screen.getByText("Ikoyi, found by @tunde")).toBeTruthy();
    rerender(<WorldMap stops={stops} regions={REGIONS} viewerHandle="@tunde" />);
    expect(screen.getByText("Ikoyi, found by you")).toBeTruthy();
  });

  it("renders nothing without stops", () => {
    const { container } = render(<WorldMap stops={[]} regions={REGIONS} />);
    expect(container.innerHTML).toBe("");
  });
});
