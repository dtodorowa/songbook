import type { TransitionConfig } from "svelte/transition";
import { cubicIn, cubicOut } from "svelte/easing";
import { prefersReducedMotion } from "svelte/motion";

type SwooshParams = {
  /** Pixels travelled: positive comes up from below, negative leaves upward. */
  y?: number;
  duration?: number;
  delay?: number;
  /** "in" eases out to a soft landing, "out" eases in to a quick exit. */
  direction?: "in" | "out";
};

/**
 * A fly with a motion blur, for big type that should feel like it whooshes past.
 * Under Reduce Motion it is a plain fade: no travel, no scale, no blur.
 */
export function swoosh(
  _node: Element,
  { y = 40, duration = 550, delay = 0, direction = "in" }: SwooshParams = {}
): TransitionConfig {
  return {
    delay,
    duration,
    easing: direction === "in" ? cubicOut : cubicIn,
    css: (t, u) =>
      prefersReducedMotion.current
        ? `opacity: ${t};`
        : `opacity: ${t}; transform: translateY(${u * y}px) scale(${1 - u * 0.04}); filter: blur(${u * 12}px);`,
  };
}
