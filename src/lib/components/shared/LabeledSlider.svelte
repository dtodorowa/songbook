<script lang="ts">
  import type { HTMLInputAttributes } from "svelte/elements";

  // A slider with its value written out beside the label.
  type Props = {
    label: string;
    shown: string;
    onSlide: (value: number) => void;
    /** When the slider is let go, for changes only worth saving then. */
    onDrop?: () => void;
  } & Pick<HTMLInputAttributes, "value" | "min" | "max" | "step">;
  let { label, shown, onSlide, onDrop, ...range }: Props = $props();
</script>

<label class="block text-sm font-medium text-ink-muted">
  <span class="flex items-baseline justify-between gap-3">
    {label}
    <span class="text-base text-ink tabular-nums">{shown}</span>
  </span>
  <input
    type="range"
    {...range}
    aria-valuetext={shown}
    oninput={(event) => onSlide(event.currentTarget.valueAsNumber)}
    onchange={onDrop}
    class="h-6 w-full cursor-pointer accent-accent-purple"
  />
</label>
