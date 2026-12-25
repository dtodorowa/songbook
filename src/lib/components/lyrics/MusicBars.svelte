<script lang="ts">
  import { cn } from "$lib/utils";

  // Quiet bars for music with nothing to sing over it.
  type Props = { class?: string };
  let { class: className = "" }: Props = $props();
</script>

<div class={cn("flex items-end", className)}>
  {#each [55, 90, 70, 100, 65, 85] as height, barIndex (barIndex)}
    <span
      class="w-1.5 animate-pulse rounded-full bg-stage-ink/70 motion-reduce:animate-none"
      style="height: {height}%; animation-delay: {barIndex * 0.12}s"
    ></span>
  {/each}
</div>
