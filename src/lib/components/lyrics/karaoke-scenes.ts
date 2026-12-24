import type { KaraokePalette } from "$lib/data/karaoke-look";

/** A karaoke background: a near-black base under two blurred, slowly spinning conic gradients. */
export type KaraokeScene = {
  base: string;
  front: string;
  back: string;
  /** Behind the sung line, the progress bar and the play button. */
  glow: string;
};

export const CLASSIC_SCENE: KaraokeScene = {
  base: "#08070d",
  front: "#7c3aed, #db2777, #2563eb, #7c3aed",
  back: "#22d3ee, #a855f7, #f472b6, #22d3ee",
  glow: "rgba(192, 132, 252, 0.8)",
};

export const PALETTE_SCENES: Record<KaraokePalette, KaraokeScene> = {
  midnight: {
    base: "#050b1c",
    front: "#1e3a8a, #0e7490, #312e81, #1e40af, #1e3a8a",
    back: "#38bdf8, #1d4ed8, #a5b4fc, #38bdf8",
    glow: "rgba(147, 197, 253, 0.75)",
  },
  velvet: {
    base: "#12040a",
    front: "#881337, #7f1d1d, #9d174d, #701a75, #881337",
    back: "#f43f5e, #be123c, #f9a8d4, #f43f5e",
    glow: "rgba(251, 113, 133, 0.75)",
  },
  pine: {
    base: "#03110b",
    front: "#065f46, #14532d, #0f766e, #166534, #065f46",
    back: "#10b981, #047857, #5eead4, #10b981",
    glow: "rgba(110, 231, 183, 0.7)",
  },
};
