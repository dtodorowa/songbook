export const SETLIST_TABS = ["songs", "transitions", "mix", "start-screen", "end-screen"] as const;
export type SetlistTab = (typeof SETLIST_TABS)[number];

export const SETLIST_TAB_LABELS: Record<SetlistTab, string> = {
  songs: "Songs",
  transitions: "Transitions",
  mix: "Mix",
  "start-screen": "Start screen",
  "end-screen": "End screen",
};

export const SETLIST_TAB_PARAM = "tab";

/** The tab a `?tab=` value names, or Songs when it names none. */
export function setlistTabFrom(param: string | null): SetlistTab {
  return SETLIST_TABS.find((tab) => tab === param) ?? "songs";
}
