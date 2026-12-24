<script lang="ts">
  import { Play } from "lucide-svelte";
  import { KARAOKE_FONT_FACES } from "$lib/data/karaoke-font";
  import { cn } from "$lib/utils";
  import { ticketLines, type StartContent } from "$lib/utils/start-screen";
  import { longestLine, oneOrTwoLines } from "$lib/utils/text-fit";

  // The night's ticket, with the songs printed on it. Starting tears off the stub.
  // Sizes are in cqi, hundredths of the ticket's width, so it scales as one piece.
  type Props = { content: StartContent; leaving: boolean; onStart: () => void };
  let { content, leaving, onStart }: Props = $props();

  const SONG_ROOM = 14;
  const words = $derived(content.words);
  const lines = $derived(ticketLines(content.songs, SONG_ROOM));
  const title = $derived(oneOrTwoLines(words.title, 10));
  // With no songs to print, the title has the ticket to itself.
  const titleSize = $derived(Math.min(lines.length ? 10.5 : 15, 62 / (longestLine(title) * 0.5)));
  const buttonSize = $derived(Math.min(6.4, 19 / (words.button.length * 0.5)));
</script>

<div class="absolute inset-0 grid place-items-center bg-black/40">
  <button
    type="button"
    onclick={onStart}
    title="Start (Space)"
    class={cn(
      "group w-[min(84cqw,136cqh)] -rotate-[2.5deg] cursor-pointer border-none bg-transparent p-0 text-left text-white [text-shadow:none]",
      leaving && "pointer-events-none"
    )}
  >
    <span class="[container-type:inline-size] block drop-shadow-2xl">
      <span class="flex h-[54cqi]">
        <span
          class={cn(
            "flex min-w-0 flex-1 flex-col rounded-l-[1.2cqi] bg-[#c4182a] py-[4.4cqi] pr-[4cqi] pl-[6cqi] [mask:radial-gradient(circle_at_0_50%,transparent_3.4cqi,black_3.5cqi)]",
            lines.length === 0 && "justify-center",
            leaving &&
              "translate-y-[100cqh] -rotate-[9deg] [transition:translate_0.8s_cubic-bezier(0.6,0,0.9,0.5)_0.5s,rotate_0.8s_0.5s]"
          )}
        >
          <span
            class="block leading-none font-semibold whitespace-nowrap uppercase"
            style="font-family: {KARAOKE_FONT_FACES.poster.family}; font-size: {titleSize}cqi;"
          >
            {#each title as line, index (index)}<span class="block">{line}</span>{/each}
          </span>
          {#if lines.length}
            <span
              class="mt-auto block columns-2 gap-[3.5cqi] border-t-[0.3cqi] border-white/50 pt-[1.8cqi] font-sans text-[1.95cqi] leading-[1.6] font-medium"
            >
              {#each lines as line, index (index)}
                <span class="block truncate">{line}</span>
              {/each}
            </span>
          {/if}
        </span>
        <span
          class={cn(
            "flex w-[25cqi] origin-bottom-left flex-col items-center justify-center gap-[2cqi] rounded-r-[1.2cqi] border-l-[0.6cqi] border-dotted border-[#7a0c18] bg-[#ffd23b] text-[#1b1405] [transition:translate_0.35s_cubic-bezier(0.16,1,0.3,1),rotate_0.35s_cubic-bezier(0.16,1,0.3,1)]",
            leaving
              ? "translate-x-[26cqi] -translate-y-[26cqi] rotate-[48deg] opacity-0 [transition:translate_0.9s_cubic-bezier(0.3,0,0.7,1),rotate_0.9s_cubic-bezier(0.3,0,0.7,1),opacity_0.3s_0.6s]"
              : "group-hover:translate-x-[0.5cqi] group-hover:rotate-[3deg]"
          )}
        >
          <Play class="h-[9cqi] w-[9cqi]" fill="currentColor" />
          <span
            class="leading-none font-semibold whitespace-nowrap uppercase"
            style="font-family: {KARAOKE_FONT_FACES.poster.family}; font-size: {buttonSize}cqi;"
          >
            {words.button}
          </span>
          <span class="px-[1.5cqi] text-center font-sans text-[1.95cqi] leading-tight font-medium">
            {words.note}
          </span>
        </span>
      </span>
    </span>
  </button>
</div>
