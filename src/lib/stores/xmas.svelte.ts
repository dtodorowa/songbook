// Christmas mode: a class on <html> that app.css and XmasMode.svelte dress up.
// app.html's inline script applies it before first paint, so it survives reloads without a flash.

import {
  DEFAULT_DECORATIONS,
  parseDecorations,
  topStripsRem,
  type DecorationKey,
  type DecorationSettings,
} from "$lib/utils/xmas-decorations";

const STORAGE_KEY = "xmas";
const DECORATIONS_KEY = "xmas-decorations";
const CLASS_NAME = "xmas";

class XmasState {
  on = $state(false);
  decorations = $state<DecorationSettings>({ ...DEFAULT_DECORATIONS });

  init() {
    this.on = document.documentElement.classList.contains(CLASS_NAME);
    this.decorations = parseDecorations(localStorage.getItem(DECORATIONS_KEY));
    this.applyTopRoom();
  }

  toggle() {
    this.on = !this.on;
    document.documentElement.classList.toggle(CLASS_NAME, this.on);
    localStorage.setItem(STORAGE_KEY, this.on ? "1" : "0");
  }

  toggleDecoration(key: DecorationKey) {
    this.decorations[key] = !this.decorations[key];
    localStorage.setItem(DECORATIONS_KEY, JSON.stringify(this.decorations));
    this.applyTopRoom();
  }

  private applyTopRoom() {
    document.documentElement.style.setProperty(
      "--xmas-top",
      `${topStripsRem(this.decorations)}rem`
    );
  }
}

export const xmasState = new XmasState();
