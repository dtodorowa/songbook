/** The karaoke backgrounds Christmas mode rotates through. */
export const KARAOKE_PALETTES = ["midnight", "velvet", "pine"] as const;
export type KaraokePalette = (typeof KARAOKE_PALETTES)[number];

/** A song's chosen palette, or `auto` to let the setlist rotate it. */
export const KARAOKE_LOOKS = ["auto", ...KARAOKE_PALETTES] as const;
export type KaraokeLook = (typeof KARAOKE_LOOKS)[number];

export const PALETTE_LABELS: Record<KaraokePalette, string> = {
  midnight: "Midnight",
  velvet: "Velvet",
  pine: "Pine",
};

/** The palette's main colour, for the little dot that stands for it. */
export const PALETTE_SWATCHES: Record<KaraokePalette, string> = {
  midnight: "#1e40af",
  velvet: "#9f1239",
  pine: "#047857",
};
