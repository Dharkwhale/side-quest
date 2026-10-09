import confettiCannon from "canvas-confetti";
import { CONFETTI_COLOURS } from "@/lib/tokens";

/** Number of bursts spread across the top edge, for the prototype's rain. */
const BURSTS = 6;

/**
 * One confetti moment: pieces rain down from the top of the screen.
 * Does nothing on the server or under prefers-reduced-motion.
 */
export function confetti(): void {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < BURSTS; i++) {
    void confettiCannon({
      particleCount: 7,
      angle: 270,
      spread: 70,
      startVelocity: 12,
      gravity: 0.8,
      ticks: 220,
      origin: { x: (i + 0.5) / BURSTS, y: -0.05 },
      colors: [...CONFETTI_COLOURS],
      shapes: ["square"],
      disableForReducedMotion: true,
    });
  }
}
