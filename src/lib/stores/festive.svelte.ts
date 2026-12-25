import { getContext, setContext } from "svelte";
import { xmasState } from "./xmas.svelte";

type Festive = { readonly on: boolean };

const CONTEXT_KEY = Symbol("festive");

/** Decides the Christmas look for all the karaoke screens under this component. */
export function provideFestive(isFestive: () => boolean) {
  setContext<Festive>(CONTEXT_KEY, {
    get on() {
      return isFestive();
    },
  });
}

/** Whether to look like Christmas: the setlist's choice, or the app's mode outside one. */
export function useFestive(): Festive {
  return getContext<Festive | undefined>(CONTEXT_KEY) ?? xmasState;
}
