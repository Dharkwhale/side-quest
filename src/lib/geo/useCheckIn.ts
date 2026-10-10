"use client";

import { useRef, useState } from "react";
import { isApiError, type CheckInInput, type CheckInResult } from "@/lib/api/types";
import { useCheckIn as useCheckInMutation } from "@/lib/queries/quests";

/** Fresh, precise fixes only: a cached position could be from before the walk. */
export const GEO_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 0,
};

export type CheckInState =
  | { status: "idle" }
  | { status: "locating"; stopId: string }
  | { status: "saving"; stopId: string }
  | { status: "success"; stopId: string; result: CheckInResult }
  /** The player (or the browser, on plain http) refused location. */
  | { status: "denied"; stopId: string }
  /** No fix: timed out, no signal, or no geolocation API at all. */
  | { status: "failed"; stopId: string; reason: "timeout" | "unavailable" }
  /** The API refused the check-in, e.g. already checked in or not live. */
  | { status: "error"; stopId: string; message: string };

export interface UseCheckInOptions {
  /** Called once the API has saved a check-in, verified or not. */
  onResult?: (result: CheckInResult, stopId: string) => void;
}

/**
 * GPS check-in at one stop of a quest. `start` reads the position and
 * saves it; when location fails, `retry` tries again and `anyway` saves an
 * unverified check-in for an admin to confirm. `reset` abandons whatever is
 * in flight, so a late GPS fix after the sheet closes saves nothing.
 */
export function useCheckIn(questId: string, { onResult }: UseCheckInOptions = {}) {
  const mutation = useCheckInMutation();
  const [state, setState] = useState<CheckInState>({ status: "idle" });
  // Bumped by every new attempt and by reset; stale callbacks compare against it.
  const attempt = useRef(0);

  function save(stopId: string, input: CheckInInput, id: number) {
    setState({ status: "saving", stopId });
    mutation.mutate(
      { questId, input },
      {
        onSuccess: (result) => {
          if (id !== attempt.current) return;
          setState({ status: "success", stopId, result });
          onResult?.(result, stopId);
        },
        onError: (error) => {
          if (id !== attempt.current) return;
          const message = isApiError(error)
            ? error.message
            : "Couldn’t save your check-in. Try again.";
          setState({ status: "error", stopId, message });
        },
      },
    );
  }

  function start(stopId: string) {
    const id = ++attempt.current;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setState({ status: "failed", stopId, reason: "unavailable" });
      return;
    }
    setState({ status: "locating", stopId });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== attempt.current) return;
        save(
          stopId,
          { stopId, lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy },
          id,
        );
      },
      (error) => {
        if (id !== attempt.current) return;
        if (error.code === error.PERMISSION_DENIED) setState({ status: "denied", stopId });
        else {
          const reason = error.code === error.TIMEOUT ? "timeout" : "unavailable";
          setState({ status: "failed", stopId, reason });
        }
      },
      GEO_OPTIONS,
    );
  }

  function anyway() {
    if (state.status === "idle") return;
    const id = ++attempt.current;
    const { stopId } = state;
    save(stopId, { stopId, lat: null, lng: null, accuracy: null, unverified: true }, id);
  }

  function retry() {
    if (state.status !== "idle") start(state.stopId);
  }

  function reset() {
    attempt.current++;
    setState({ status: "idle" });
  }

  return { state, start, retry, anyway, reset };
}
