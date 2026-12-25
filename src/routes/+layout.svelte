<script lang="ts">
  import "../app.css";
  import "@fontsource-variable/geist/wght.css";
  import "@fontsource-variable/plus-jakarta-sans/wght.css";
  import "@fontsource-variable/nunito/wght.css";
  import "@fontsource-variable/oswald/wght.css";
  import "@fontsource-variable/playfair-display/wght.css";
  import "@fontsource-variable/caveat/wght.css";
  import "@fontsource/lobster/400.css";
  import { onMount, type Snippet } from "svelte";
  import { page } from "$app/state";
  import Sidebar from "$lib/components/shared/Sidebar.svelte";
  import MobileNav from "$lib/components/shared/MobileNav.svelte";
  import PageColumnSheet from "$lib/components/shared/PageColumnSheet.svelte";
  import XmasMode from "$lib/components/shared/XmasMode.svelte";
  import { karaokeFontState } from "$lib/stores/karaokeFont.svelte";
  import { karaokeLightState } from "$lib/stores/karaokeLight.svelte";
  import { karaokeTextScales } from "$lib/stores/karaokeTextSize.svelte";
  import { offlineVideos } from "$lib/stores/offlineVideos.svelte";
  import { themeState } from "$lib/stores/theme.svelte";
  import { xmasState } from "$lib/stores/xmas.svelte";
  import { isGuestRoute } from "$lib/utils/shared-show";
  import { categoryCounts } from "$lib/utils/song-library";
  import type { LayoutData } from "./$types";

  type Props = { data: LayoutData; children: Snippet };
  let { data, children }: Props = $props();

  const isGuest = $derived(isGuestRoute(page.route.id));
  const categories = $derived(categoryCounts(data.songs));

  onMount(() => {
    themeState.init();
    xmasState.init();
    karaokeFontState.init();
    karaokeLightState.init();
    karaokeTextScales.init();
    offlineVideos.check();
  });

  // iOS Safari only applies :active once something listens for touchstart, so the
  // press states would silently do nothing on iPhone without this empty listener.
  onMount(() => {
    const noop = () => {};
    document.addEventListener("touchstart", noop, { passive: true });
    return () => document.removeEventListener("touchstart", noop);
  });
</script>

{#if !isGuest}
  <PageColumnSheet />
  <Sidebar {categories} />
  <MobileNav />
{/if}
{@render children()}
{#if xmasState.on && !isGuest}<XmasMode />{/if}
