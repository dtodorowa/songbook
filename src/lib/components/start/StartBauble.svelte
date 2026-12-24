<script lang="ts">
  import { KARAOKE_FONT_FACES } from "$lib/data/karaoke-font";
  import { cn } from "$lib/utils";
  import type { StartContent } from "$lib/utils/start-screen";
  import { longestLine, oneOrTwoLines } from "$lib/utils/text-fit";

  // The lobby video in full view, with the words low in one corner and the Start button
  // hanging in the other as a bauble. Starting tugs it, and it shoots up out of sight.
  type Props = { content: StartContent; leaving: boolean; onStart: () => void };
  let { content, leaving, onStart }: Props = $props();

  const { family } = KARAOKE_FONT_FACES.retro;
  const words = $derived(content.words);
  const title = $derived(oneOrTwoLines(words.title, 14));
  const titleSize = $derived(Math.min(6.5, 58 / (longestLine(title) * 0.46)));
  const buttonSize = $derived(Math.min(8, 23 / (words.button.length * 0.42)));
</script>

<button
  type="button"
  onclick={onStart}
  title="Start (Space)"
  class={cn(
    "group absolute inset-0 h-full w-full cursor-pointer overflow-hidden border-none bg-transparent p-0 text-left text-white",
    leaving && "pointer-events-none"
  )}
>
  <span
    class={cn(
      "absolute inset-x-0 bottom-0 block bg-gradient-to-t from-black/75 to-transparent px-[6cqw] pt-[16cqh] pb-[11cqh] [text-shadow:0_0.05em_0.3em_rgba(0,0,0,0.7)] [transition:translate_0.8s_cubic-bezier(0.6,0,0.9,0.5)_0.2s]",
      leaving && "translate-y-full"
    )}
  >
    <span class="block leading-[1.05]" style="font-family: {family}; font-size: {titleSize}cqw;">
      {#each title as line, index (index)}<span class="block">{line}</span>{/each}
    </span>
    <span class="mt-[1.5cqh] block font-sans text-[max(2cqw,3.6cqmin)] leading-snug font-medium">
      {words.note}
    </span>
  </span>

  <span
    class={cn(
      "absolute top-0 right-[7cqw] block h-[72cqh] w-[34cqmin] [transition:translate_0.8s_cubic-bezier(0.6,-0.5,0.8,0.4)]",
      leaving && "-translate-y-[115cqh]"
    )}
  >
    <span class="absolute inset-0 block origin-top animate-sway motion-reduce:animate-none">
      <span
        class="absolute top-0 bottom-[36cqmin] left-1/2 w-[0.5cqmin] -translate-x-1/2 bg-[#f3cf74]"
      ></span>
      <span
        class="absolute bottom-[33cqmin] left-1/2 h-[4.4cqmin] w-[7cqmin] -translate-x-1/2 rounded-t-[1cqmin] bg-linear-to-r from-[#b98a2c] via-[#ffe9a6] to-[#b98a2c]"
      ></span>
      <span
        class="absolute bottom-0 left-0 grid h-[34cqmin] w-[34cqmin] place-items-center rounded-full bg-[radial-gradient(circle_at_32%_26%,#ff9a9f,#e02a3a_30%,#a20f1f_68%,#5c0912)] shadow-2xl transition-[scale] duration-300 group-hover:scale-105"
      >
        <span
          class="leading-none whitespace-nowrap [text-shadow:0_0.06em_0.15em_#5c0912]"
          style="font-family: {family}; font-size: {buttonSize}cqmin;"
        >
          {words.button}
        </span>
      </span>
    </span>
  </span>
</button>
