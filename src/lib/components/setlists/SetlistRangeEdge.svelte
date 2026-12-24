<script lang="ts">
  import { Minus, Play, Plus, Square } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import { cn } from "$lib/utils";
  import { INPUT } from "$lib/utils/form-field";
  import { NUDGE_SECONDS, nudgeTime } from "$lib/utils/play-range";
  import { formatClock, parseClock } from "$lib/utils/setlist";

  // The exact time of one end of a custom range, to type, nudge and hear.
  type Props = {
    label: string;
    /** The time as typed. */
    text: string;
    placeholder: string;
    invalid: boolean;
    previewing: boolean;
    onNudge: () => void;
    onTogglePreview: () => void;
  };
  let {
    label,
    text = $bindable(),
    placeholder,
    invalid,
    previewing,
    onNudge,
    onTogglePreview,
  }: Props = $props();

  const seconds = $derived(parseClock(text));
  const edge = $derived(label.toLowerCase());
  const previewLabel = $derived(previewing ? "Stop" : `Hear the ${edge}`);

  function nudge(delta: number) {
    if (seconds == null) return;
    text = formatClock(nudgeTime(seconds, delta));
    onNudge();
  }
</script>

<div role="group" aria-label={label} class="flex min-w-0 items-center gap-1">
  <span class="w-9 text-sm font-medium text-ink-muted">{label}</span>
  <div class="flex items-center gap-1">
    <Button
      variant="ghost"
      iconOnly
      onclick={() => nudge(-NUDGE_SECONDS)}
      disabled={seconds == null}
      aria-label="{label} {NUDGE_SECONDS} seconds earlier"
      title="{NUDGE_SECONDS}s earlier"
    >
      <Minus class="h-4 w-4" />
    </Button>
    <input
      bind:value={text}
      inputmode="decimal"
      {placeholder}
      aria-label="{label} time"
      aria-invalid={invalid}
      class={cn(INPUT, "w-28 text-center tabular-nums")}
    />
    <Button
      variant="ghost"
      iconOnly
      onclick={() => nudge(NUDGE_SECONDS)}
      disabled={seconds == null}
      aria-label="{label} {NUDGE_SECONDS} seconds later"
      title="{NUDGE_SECONDS}s later"
    >
      <Plus class="h-4 w-4" />
    </Button>
    <Button
      variant="ghost"
      iconOnly
      onclick={onTogglePreview}
      disabled={seconds == null}
      aria-label={previewLabel}
      title={previewLabel}
    >
      {#if previewing}
        <Square class="h-4 w-4" fill="currentColor" />
      {:else}
        <Play class="h-4 w-4" fill="currentColor" />
      {/if}
    </Button>
  </div>
</div>
