<script lang="ts">
  import ShareCover from "$lib/components/share/ShareCover.svelte";
  import SetlistShow from "$lib/components/setlists/SetlistShow.svelte";
  import type { KaraokeFontChoice } from "$lib/data/karaoke-font";
  import { provideKaraokeTextSize } from "$lib/stores/karaokeTextSize.svelte";
  import { provideFestive } from "$lib/stores/festive.svelte";
  import { primeWhoosh } from "$lib/audio/whoosh";
  import { setlistPalettes } from "$lib/utils/karaoke-look";
  import { previewMoments } from "$lib/utils/show-preview";
  import { setlistEntries } from "$lib/utils/setlist";
  import type { PageData } from "./$types";

  // A shared setlist for someone without the library: what is in it, then the show.
  type Props = { data: PageData };
  let { data }: Props = $props();

  const setlist = $derived(data.show.setlist);

  /** Fonts a guest picks last for the visit. The library isn't theirs to change. */
  let pickedFonts = $state<Record<string, KaraokeFontChoice>>({});
  const songs = $derived(
    data.show.songs.map((song) => ({
      ...song,
      karaokeFont: pickedFonts[song.id] ?? song.karaokeFont,
    }))
  );
  const entries = $derived(setlistEntries(setlist.songIds, songs, setlist.ranges));

  provideKaraokeTextSize({
    key: () => setlist.id,
    songs: () => entries.map((entry) => entry.song),
    isSetlist: true,
  });

  provideFestive(() => setlist.christmas ?? false);

  const moments = $derived(previewMoments(entries, setlistPalettes(entries, setlist)));
  const secretSongs = $derived(
    setlist.startScreen.style === "ticket" && !setlist.startScreen.showSongs
  );

  let singing = $state(false);

  function sing() {
    primeWhoosh();
    singing = true;
  }
</script>

<svelte:head>
  <title>{setlist.title}</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<ShareCover title={setlist.title} {entries} {moments} {secretSongs} onSing={sing} />

{#if singing}
  <SetlistShow
    title={setlist.title}
    {entries}
    transitions={setlist}
    startIndex={0}
    mix={null}
    withLobby
    lobby={setlist.lobby}
    ending={setlist.ending}
    startScreen={setlist.startScreen}
    partyCues={setlist.partyCues}
    finale={setlist.finale}
    onExit={() => (singing = false)}
    onSongFontChange={(songId, font) => (pickedFonts[songId] = font)}
  />
{/if}
