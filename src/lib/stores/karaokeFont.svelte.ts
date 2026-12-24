import { DEFAULT_KARAOKE_FONT, type KaraokeFont } from "$lib/data/karaoke-font";
import { parseKaraokeFont } from "$lib/utils/karaoke-font";

const STORAGE_KEY = "karaoke-font";

/** The karaoke font for every song without its own. Remembered per device, like the theme. */
class KaraokeFontState {
  everySong = $state<KaraokeFont>(DEFAULT_KARAOKE_FONT);

  init() {
    this.everySong = parseKaraokeFont(localStorage.getItem(STORAGE_KEY));
  }

  choose(font: KaraokeFont) {
    this.everySong = font;
    localStorage.setItem(STORAGE_KEY, font);
  }
}

export const karaokeFontState = new KaraokeFontState();
