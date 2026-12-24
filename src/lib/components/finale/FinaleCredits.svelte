<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import { KARAOKE_FONT_FACES } from "$lib/data/karaoke-font";
  import { cn } from "$lib/utils";
  import { CREDITS_HOLD_SECONDS, creditsSeconds, type Credit } from "$lib/utils/finale";

  // Film credits: the words, then every song that was sung, then the words again to
  // stay. Without words the songs go round and round.
  type Props = { message: string; note: string; credits: Credit[] };
  let { message, note, credits }: Props = $props();

  const hasWords = $derived(Boolean(message || note));

  function roll(track: HTMLElement) {
    if (prefersReducedMotion.current) return;
    const screen = track.parentElement?.clientHeight ?? 0;
    const travel = track.scrollHeight - screen;
    const duration = creditsSeconds(credits.length) * 1000;
    const steps = [{ transform: "translateY(0)" }, { transform: `translateY(${-travel}px)` }];
    const rolling = track.animate(
      steps,
      hasWords
        ? {
            duration,
            delay: CREDITS_HOLD_SECONDS * 1000,
            easing: "cubic-bezier(0.2, 0, 0.8, 1)",
            fill: "both",
          }
        : { duration, iterations: Infinity }
    );
    // Looping credits begin off screen; the first time round, skip the empty wait.
    if (!hasWords) rolling.currentTime = duration * 0.15;
    return () => rolling.cancel();
  }
</script>

{#snippet words()}
  <div class="flex h-[100cqh] flex-col items-center justify-center gap-[3cqh] px-[8cqw]">
    {#if message}
      <p
        class="m-0 text-[min(12cqw,20cqh)] leading-none font-extrabold text-balance text-white"
        style="font-family: {KARAOKE_FONT_FACES.elegant.family}; letter-spacing: -0.02em;"
      >
        {message}
      </p>
    {/if}
    {#if note}
      <p class="m-0 font-sans text-[4.2cqmin] leading-snug font-medium text-white">{note}</p>
    {/if}
  </div>
{/snippet}

<div class="absolute inset-0 bg-black/60"></div>
<div
  class={cn(
    "absolute inset-0 overflow-hidden [mask:linear-gradient(transparent_4%,black_18%,black_82%,transparent_96%)]",
    prefersReducedMotion.current && "pointer-events-auto overflow-y-auto"
  )}
>
  {#key `${message}|${note}`}
    <div class="text-center will-change-transform" {@attach roll}>
      {#if hasWords}{@render words()}{:else}<div class="h-[100cqh]"></div>{/if}
      <ul class="m-0 grid list-none gap-[2.6cqh] p-0 px-[6cqw]">
        {#each credits as credit (credit.songId)}
          <li class="grid grid-cols-2 gap-[3cqw] font-sans text-[3.8cqmin] leading-tight">
            <span class="text-right font-medium text-white/80">{credit.artist}</span>
            <span class="text-left font-bold text-white">{credit.title}</span>
          </li>
        {/each}
      </ul>
      {#if hasWords}{@render words()}{:else}<div class="h-[100cqh]"></div>{/if}
    </div>
  {/key}
</div>
