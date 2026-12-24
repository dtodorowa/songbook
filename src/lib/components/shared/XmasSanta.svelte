<script lang="ts">
  import { X } from "lucide-svelte";
  import { xmasState } from "$lib/stores/xmas.svelte";
  import { cn } from "$lib/utils";
  import { PRESS } from "$lib/utils/press";
  import { ROW_HOVER, rowStripe } from "$lib/utils/row-stripe";
  import { DECORATIONS, nextSantaLine } from "$lib/utils/xmas-decorations";

  let open = $state(false);
  let talking = $state(false);
  let line = $state<string | null>(null);
  let root = $state<HTMLDivElement>();

  function startTalking() {
    line = nextSantaLine(line, Math.random);
    talking = true;
  }

  function closeOnOutsidePress(event: PointerEvent) {
    if (open && root && !root.contains(event.target as Node)) open = false;
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape") open = false;
  }
</script>

<svelte:window onpointerdown={closeOnOutsidePress} onkeydown={closeOnEscape} />

<div
  bind:this={root}
  class="fixed right-4 bottom-[calc(var(--mobile-tabbar-h)+2rem)] z-[61] flex flex-col items-end gap-3 md:bottom-6 save-bar:right-auto save-bar:bottom-[calc(var(--sticky-bottom)+8rem)] save-bar:left-4 save-bar:items-start window-filled:hidden print:hidden"
>
  {#if open}
    <div
      role="dialog"
      aria-label="Christmas decorations"
      class="w-72 rounded-2xl border border-border bg-card p-3 text-ink shadow-xl"
    >
      <div class="mb-2 flex items-center justify-between px-2">
        <p class="text-base font-semibold">Santa's settings</p>
        <button
          onclick={() => (open = false)}
          aria-label="Close"
          class={cn(
            "grid h-8 w-8 cursor-pointer place-items-center rounded-lg border-none bg-transparent text-ink-faint hover:bg-black/5 hover:text-ink dark:hover:bg-white/5",
            PRESS
          )}
        >
          <X class="h-4 w-4" />
        </button>
      </div>
      <ul>
        {#each DECORATIONS as decoration, index (decoration.key)}
          {@const on = xmasState.decorations[decoration.key]}
          <li>
            <button
              role="switch"
              aria-checked={on}
              onclick={() => xmasState.toggleDecoration(decoration.key)}
              class={cn(
                "flex w-full cursor-pointer items-center justify-between rounded-lg border-none bg-transparent px-2 py-2 text-left text-base text-ink",
                rowStripe(index),
                ROW_HOVER
              )}
            >
              {decoration.label}
              <span
                class={cn(
                  "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                  on ? "bg-accent-purple" : "bg-black/15 dark:bg-white/20"
                )}
              >
                <span
                  class={cn(
                    "absolute top-0.5 left-0.5 h-4 w-4 rounded-full shadow transition-transform",
                    on ? "translate-x-4 bg-surface" : "bg-white"
                  )}
                ></span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
      <button
        onclick={() => {
          open = false;
          xmasState.toggle();
        }}
        class={cn(
          "mt-2 w-full cursor-pointer rounded-lg border border-border bg-transparent px-3 py-2 text-base text-ink hover:bg-black/5 dark:hover:bg-white/5",
          PRESS
        )}
      >
        Turn off Christmas
      </button>
    </div>
  {:else if talking && line}
    <div
      role="status"
      class="relative mr-6 max-w-60 rounded-2xl border-2 border-[#c1121f] bg-white px-4 py-2 text-base font-semibold text-[#1f3d1f] shadow-xl"
    >
      {line}
      <span
        class="absolute -bottom-2 right-8 save-bar:right-auto save-bar:left-6 h-4 w-4 rotate-45 border-r-2 border-b-2 border-[#c1121f] bg-white"
      ></span>
    </div>
  {/if}

  <button
    onclick={() => (open = !open)}
    onmouseenter={startTalking}
    onmouseleave={() => (talking = false)}
    onfocus={startTalking}
    onblur={() => (talking = false)}
    aria-label="Christmas decoration settings"
    aria-expanded={open}
    class={cn("cursor-pointer border-none bg-transparent p-0 leading-none", PRESS)}
  >
    <span
      class="block animate-wiggle text-6xl motion-reduce:animate-none md:text-8xl save-bar:text-6xl"
      aria-hidden="true"
    >
      🎅
    </span>
  </button>
</div>
