<script lang="ts">
  import { cn } from "$lib/utils";
  import type { Sprite } from "$lib/utils/transitions";

  // Draws a choreography from transitions.ts: each sprite runs its keyframes once
  // through the Web Animations API, then holds its last frame.
  type Props = { sprites: Sprite[] };
  let { sprites }: Props = $props();

  function animate(sprite: Sprite) {
    return (node: HTMLElement) => {
      const animation = node.animate(sprite.keyframes, {
        duration: sprite.duration,
        delay: sprite.delay,
        easing: sprite.easing,
        fill: "both",
      });
      return () => animation.cancel();
    };
  }
</script>

{#each sprites as sprite, index (index)}
  <span
    class={cn("absolute top-0 left-0 block will-change-transform", sprite.className)}
    style={sprite.style}
    {@attach animate(sprite)}
  >
    {sprite.content}
  </span>
{/each}
