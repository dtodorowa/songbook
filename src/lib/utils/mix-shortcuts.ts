export type MixShortcut = "toggle-play" | "split" | "remove" | "undo" | "redo";

type KeyPress = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey">;

/** What a key does in the mix editor, or null when it's not one of its own. */
export function mixShortcut({ key, metaKey, ctrlKey, shiftKey }: KeyPress): MixShortcut | null {
  const pressed = key.toLowerCase();
  if (metaKey || ctrlKey) {
    if (pressed !== "z") return null;
    return shiftKey ? "redo" : "undo";
  }
  if (pressed === " ") return "toggle-play";
  if (pressed === "s") return "split";
  if (pressed === "delete" || pressed === "backspace") return "remove";
  return null;
}
