<script lang="ts">
  import { Play } from "lucide-svelte";
  import SongArt from "$lib/components/songs/SongArt.svelte";
  import { Popover, PopoverContent, PopoverTrigger } from "$lib/components/ui/popover";
  import { cn } from "$lib/utils";
  import { PRESS } from "$lib/utils/press";
  import type { SetlistEntry } from "$lib/utils/setlist";
  import SetlistVibePlayer from "./SetlistVibePlayer.svelte";

  // A song's thumbnail that plays a taste of its part when clicked.
  type Props = { entry: SetlistEntry; class?: string };
  let { entry, class: className = "" }: Props = $props();

  let open = $state(false);
</script>

<Popover bind:open>
  <PopoverTrigger
    aria-label="Preview {entry.song.title}"
    title="Play 20 seconds from the middle"
    class={cn(
      "group relative shrink-0 cursor-pointer overflow-hidden rounded-lg border-none bg-transparent p-0",
      PRESS,
      open && "ring-2 ring-accent-purple",
      className
    )}
  >
    <SongArt youtubeId={entry.song.youtubeId} class="block w-full" />
    <span
      class="absolute inset-0 grid place-items-center bg-black/40 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
      aria-hidden="true"
    >
      <Play class="h-5 w-5" fill="currentColor" />
    </span>
  </PopoverTrigger>
  <PopoverContent align="start" class="w-80 rounded-2xl p-2">
    <SetlistVibePlayer {entry} onDone={() => (open = false)} />
  </PopoverContent>
</Popover>
