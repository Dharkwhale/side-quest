import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { resetMockDb } from "@/lib/api/mock/db";
import { GEO_OPTIONS, useCheckIn } from "../useCheckIn";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));

const STOP = "stop-tejuosho-market";
const COORDS = { latitude: 6.5, longitude: 3.37, accuracy: 12 };

type Success = (position: { coords: typeof COORDS }) => void;
type Failure = (error: { code: number; PERMISSION_DENIED: 1; POSITION_UNAVAILABLE: 2; TIMEOUT: 3 }) => void;

const getCurrentPosition = vi.fn<(ok: Success, fail: Failure, options: PositionOptions) => void>();

function geoError(code: 1 | 2 | 3) {
  return { code, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as const;
}

function stubGeolocation(value: unknown) {
  Object.defineProperty(navigator, "geolocation", { value, configurable: true });
}

async function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const onResult = vi.fn();
  const hook = renderHook(() => useCheckIn("q-food", { onResult }), { wrapper });
  return { hook, onResult, checkIn: vi.spyOn(holder.api, "checkIn") };
}

beforeEach(async () => {
  resetMockDb();
  holder.api = createMockAdapter({ latency: () => 0 });
  await holder.api.joinQuest("q-food");
  getCurrentPosition.mockReset();
  stubGeolocation({ getCurrentPosition });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useCheckIn", () => {
  it("asks for a fresh, high-accuracy fix and saves it", async () => {
    getCurrentPosition.mockImplementation((ok) => ok({ coords: COORDS }));
    const { hook, onResult, checkIn } = await setup();

    act(() => hook.result.current.start(STOP));

    expect(getCurrentPosition.mock.calls[0][2]).toEqual({
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
    expect(GEO_OPTIONS.maximumAge).toBe(0);
    await waitFor(() => expect(hook.result.current.state.status).toBe("success"));
    expect(checkIn).toHaveBeenCalledWith("q-food", {
      stopId: STOP,
      lat: COORDS.latitude,
      lng: COORDS.longitude,
      accuracy: COORDS.accuracy,
    });
    expect(onResult).toHaveBeenCalledWith(
      expect.objectContaining({ verified: true, xpAwarded: 20 }),
      STOP,
    );
  });

  it("shows locating while waiting for GPS", async () => {
    const { hook } = await setup();
    act(() => hook.result.current.start(STOP));
    expect(hook.result.current.state).toEqual({ status: "locating", stopId: STOP });
  });

  it("reports a refused permission as denied", async () => {
    getCurrentPosition.mockImplementation((_, fail) => fail(geoError(1)));
    const { hook, checkIn } = await setup();
    act(() => hook.result.current.start(STOP));
    expect(hook.result.current.state).toEqual({ status: "denied", stopId: STOP });
    expect(checkIn).not.toHaveBeenCalled();
  });

  it("reports a timeout and no signal as failed, with the reason", async () => {
    getCurrentPosition.mockImplementationOnce((_, fail) => fail(geoError(3)));
    getCurrentPosition.mockImplementationOnce((_, fail) => fail(geoError(2)));
    const { hook } = await setup();

    act(() => hook.result.current.start(STOP));
    expect(hook.result.current.state).toEqual({ status: "failed", stopId: STOP, reason: "timeout" });

    act(() => hook.result.current.retry());
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    expect(hook.result.current.state).toEqual({
      status: "failed",
      stopId: STOP,
      reason: "unavailable",
    });
  });

  it("treats a browser without geolocation as unavailable", async () => {
    stubGeolocation(undefined);
    const { hook } = await setup();
    act(() => hook.result.current.start(STOP));
    expect(hook.result.current.state).toEqual({
      status: "failed",
      stopId: STOP,
      reason: "unavailable",
    });
  });

  it("checks in anyway as unverified, with no coordinates and no XP", async () => {
    getCurrentPosition.mockImplementation((_, fail) => fail(geoError(1)));
    const { hook, onResult, checkIn } = await setup();
    act(() => hook.result.current.start(STOP));

    act(() => hook.result.current.anyway());

    await waitFor(() => expect(hook.result.current.state.status).toBe("success"));
    expect(checkIn).toHaveBeenCalledWith("q-food", {
      stopId: STOP,
      lat: null,
      lng: null,
      accuracy: null,
      unverified: true,
    });
    expect(onResult).toHaveBeenCalledWith(
      expect.objectContaining({ verified: false, xpAwarded: 0, questCompleted: false }),
      STOP,
    );
  });

  it("shows the API's message when the check-in is refused", async () => {
    getCurrentPosition.mockImplementation((ok) => ok({ coords: COORDS }));
    await holder.api.checkIn("q-food", { stopId: STOP, lat: 6.5, lng: 3.37, accuracy: 10 });
    const { hook } = await setup();

    act(() => hook.result.current.start(STOP));

    await waitFor(() =>
      expect(hook.result.current.state).toEqual({
        status: "error",
        stopId: STOP,
        message: "You've already checked in here",
      }),
    );
  });

  it("drops a GPS fix that lands after reset", async () => {
    let deliver: Success | undefined;
    getCurrentPosition.mockImplementation((ok) => {
      deliver = ok;
    });
    const { hook, checkIn } = await setup();
    act(() => hook.result.current.start(STOP));
    act(() => hook.result.current.reset());

    act(() => deliver?.({ coords: COORDS }));

    expect(hook.result.current.state).toEqual({ status: "idle" });
    expect(checkIn).not.toHaveBeenCalled();
  });
});
