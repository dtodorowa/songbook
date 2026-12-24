<script lang="ts">
  import { Play, Square } from "lucide-svelte";
  import { cn } from "$lib/utils";
  import { inSpan, lineSpan, type LineSpan, type SungLine } from "$lib/utils/play-range";
  import { PRESS, PRESS_FLAT } from "$lib/utils/press";
  import { ROW_HOVER, rowStripe } from "$lib/utils/row-stripe";
  import { formatClock, type OtherPart } from "$lib/utils/setlist";

  // A song's sung lines from top to bottom: the part being picked, and the parts the
  // setlist already plays elsewhere, coloured by whether they come before or after.
  type Props = {
    lines: SungLine[];
    picked: LineSpan | null;
    others: OtherPart[];
    /** Index of the line being played on its own, or null. */
    previewing: number | null;
    onTap: (index: number) => void;
    onTogglePreview: (index: number) => void;
  };
  let { lines, picked, others, previewing, onTap, onTogglePreview }: Props = $props();

  type When = OtherPart["when"];
  const BADGE: Record<When, string> = {
    before: "bg-amber-400 text-black",
    after: "bg-sky-400 text-black",
  };
  const WASH: Record<When | "both", string> = {
    before: "bg-amber-500/20",
    after: "bg-sky-500/20",
    both: "bg-linear-to-r from-amber-500/20 to-sky-500/20",
  };
  const LEGEND: { when: When; label: string }[] = [
    { when: "before", label: "Sung earlier" },
    { when: "after", label: "Sung later" },
  ];

  const spans = $derived(
    others.map((other) => ({ ...other, span: lineSpan(lines, other.stretch) }))
  );
  const legend = $derived(
    LEGEND.map(({ when, label }) => ({
      when,
      label,
      positions: others.filter((other) => other.when === when).map((other) => other.position),
    })).filter(({ positions }) => positions.length)
  );

  function rowBackground(index: number, users: OtherPart[]): string {
    if (inSpan(picked, index)) return cn(PRESS_FLAT, "bg-accent-purple text-surface");
    const [first] = users;
    if (!first) return cn(ROW_HOVER, rowStripe(index), "text-ink");
    const mixed = users.some((user) => user.when !== first.when);
    return cn(ROW_HOVER, WASH[mixed ? "both" : first.when], "text-ink");
  }
</script>

{#if legend.length}
  <ul class="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-sm text-ink-muted">
    {#each legend as { when, label, positions } (when)}
      <li class="flex items-center gap-1.5">
        {label}
        {#each positions as position (position)}
          {@render badge(when, position)}
        {/each}
      </li>
    {/each}
  </ul>
{/if}

<!-- Columns on a wide screen, so a whole song fits with little or no scrolling. -->
<div class="-mx-6 min-h-0 flex-1 overflow-y-auto border-y border-ink/10">
  <ol aria-label="Lyrics" class="m-0 list-none gap-0 p-0 md:columns-2 xl:columns-3">
    {#each lines as line, index (index)}
      {@const users = spans.filter(({ span }) => inSpan(span, index))}
      {@const previewLabel = previewing === index ? "Stop" : `Hear "${line.text}"`}
      <li class={cn("flex break-inside-avoid items-center pl-4", rowBackground(index, users))}>
        <button
          type="button"
          onclick={() => onTogglePreview(index)}
          aria-label={previewLabel}
          title={previewLabel}
          class={cn(
            "grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg border-none bg-transparent p-0 text-current hover:bg-current/10",
            previewing !== index && "opacity-60 hover:opacity-100",
            PRESS
          )}
        >
          {#if previewing === index}
            <Square class="h-3.5 w-3.5" fill="currentColor" />
          {:else}
            <Play class="h-3.5 w-3.5" fill="currentColor" />
          {/if}
        </button>
        <button
          type="button"
          onclick={() => onTap(index)}
          aria-pressed={inSpan(picked, index)}
          class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 border-none bg-transparent py-1.5 pr-6 pl-2 text-left font-sans text-base text-current"
        >
          <span class="w-14 shrink-0 tabular-nums opacity-60">{formatClock(line.from)}</span>
          <span class="min-w-0 flex-1">{line.text}</span>
          {#each users as { position, when } (position)}
            <span class="sr-only">Also sung in row</span>
            {@render badge(when, position)}
          {/each}
        </button>
      </li>
    {/each}
  </ol>
</div>

{#snippet badge(when: When, position: number)}
  <span
    class={cn(
      "grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 text-sm font-semibold tabular-nums",
      BADGE[when]
    )}
  >
    {position}
  </span>
{/snippet}
