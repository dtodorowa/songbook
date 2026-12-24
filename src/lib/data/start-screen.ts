/** The screens a setlist night can open on, each with its own way of being started. */
export const START_STYLES = ["marquee", "ribbon", "ticket", "bauble"] as const;
export type StartStyle = (typeof START_STYLES)[number];

export const START_STYLE_LABELS: Record<StartStyle, string> = {
  marquee: "Marquee sign",
  ribbon: "Ribbon",
  ticket: "Ticket",
  bauble: "Bauble",
};

/** Whether a screen leaves the lobby video bright, or dims it behind itself. */
export function keepsVideoBright(style: StartStyle): boolean {
  return style === "bauble";
}

export const START_TEXTS = ["top", "title", "note", "button"] as const;
export type StartText = (typeof START_TEXTS)[number];

/** The words each screen has room for, in reading order, and what the editor calls them. */
export const START_FIELDS: Record<StartStyle, readonly { text: StartText; label: string }[]> = {
  marquee: [
    { text: "top", label: "Above the sign" },
    { text: "title", label: "Big letters" },
    { text: "note", label: "Bottom line" },
    { text: "button", label: "Button" },
  ],
  ribbon: [
    { text: "button", label: "On the tag" },
    { text: "note", label: "Handwriting" },
  ],
  ticket: [
    { text: "title", label: "Big letters" },
    { text: "button", label: "On the stub" },
    { text: "note", label: "Small print" },
  ],
  bauble: [
    { text: "title", label: "Big letters" },
    { text: "note", label: "Under them" },
    { text: "button", label: "On the bauble" },
  ],
};

/** Words typed over the suggested ones. Missing or blank follows the suggestion. */
export type StartTexts = Partial<Record<StartText, string>>;

export type StartScreenSettings = {
  style: StartStyle;
  /** Kept per screen, so trying another one never loses what was typed. */
  texts: Record<StartStyle, StartTexts>;
  /** Whether the ticket gives away what's going to be sung. */
  showSongs: boolean;
};

export const DEFAULT_START_SCREEN: StartScreenSettings = {
  style: "marquee",
  texts: { marquee: {}, ribbon: {}, ticket: {}, bauble: {} },
  showSongs: true,
};
