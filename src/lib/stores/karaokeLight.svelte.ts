const STORAGE_KEY = "karaoke-light";

/** Dark words on a white karaoke screen, for weak projectors. Remembered per device, like the theme. */
class KaraokeLightState {
  on = $state(false);

  init() {
    this.on = localStorage.getItem(STORAGE_KEY) === "1";
  }

  toggle() {
    this.on = !this.on;
    localStorage.setItem(STORAGE_KEY, this.on ? "1" : "0");
  }
}

export const karaokeLightState = new KaraokeLightState();
