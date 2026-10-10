"use client";

import dynamic from "next/dynamic";
import { devToolsEnabled } from "@/lib/devtools";

// Loaded on demand so builds without dev tools never fetch the menu's code.
const DevMenu = dynamic(() => import("./DevMenu").then((m) => m.DevMenu), { ssr: false });

/** The dev menu when devToolsEnabled is true; nothing otherwise. */
export function DevMenuSlot() {
  return devToolsEnabled ? <DevMenu /> : null;
}
