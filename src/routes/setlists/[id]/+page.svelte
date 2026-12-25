<script lang="ts">
  import { goto, invalidate } from "$app/navigation";
  import { page } from "$app/state";
  import PageTabs from "$lib/components/shared/PageTabs.svelte";
  import {
    SETLIST_TAB_LABELS,
    SETLIST_TAB_PARAM,
    SETLIST_TABS,
    setlistTabFrom,
    type SetlistTab,
  } from "$lib/utils/setlist-tabs";
  import EmptyState from "$lib/components/shared/EmptyState.svelte";
  import PageColumn from "$lib/components/shared/PageColumn.svelte";
  import SetlistHeader from "$lib/components/setlists/SetlistHeader.svelte";
  import SetlistChristmasToggle from "$lib/components/setlists/SetlistChristmasToggle.svelte";
  import SetlistCuesEditor from "$lib/components/setlists/SetlistCuesEditor.svelte";
  import SetlistFinaleEditor from "$lib/components/setlists/SetlistFinaleEditor.svelte";
  import SetlistBackdropPicker from "$lib/components/setlists/SetlistBackdropPicker.svelte";
  import SetlistLastSongEditor from "$lib/components/setlists/SetlistLastSongEditor.svelte";
  import SetlistMix from "$lib/components/setlists/SetlistMix.svelte";
  import SetlistRun from "$lib/components/setlists/SetlistRun.svelte";
  import SetlistShow from "$lib/components/setlists/SetlistShow.svelte";
  import SetlistSongPicker from "$lib/components/setlists/SetlistSongPicker.svelte";
  import SetlistSongRow from "$lib/components/setlists/SetlistSongRow.svelte";
  import SetlistStartEditor from "$lib/components/setlists/SetlistStartEditor.svelte";
  import SetlistTransitions from "$lib/components/setlists/SetlistTransitions.svelte";
  import { primeWhoosh } from "$lib/audio/whoosh";
  import {
    deleteSetlist,
    renameSetlist,
    saveSetlistBackdrop,
    saveSetlistEntries,
    saveSetlistMix,
    saveSetlistRanges,
    saveSetlistSongs,
    saveSetlistScreens,
    saveSetlistChristmas,
    shareSetlist,
    stopSharingSetlist,
    saveSetlistTransitions,
    type SetlistScreens,
    type SetlistTransitionChoices,
    SETLISTS_DEPENDENCY,
  } from "$lib/db/setlists";
  import { setKaraokeFont, setKaraokeLook, setKaraokeVideo, SONGS_DEPENDENCY } from "$lib/db/songs";
  import type { KaraokeFontChoice } from "$lib/data/karaoke-font";
  import type { PlayRange, SetlistBackdrop, SharedLook } from "$lib/data/setlist";
  import type { Song } from "$lib/data/song";
  import { DEFAULT_FINALE } from "$lib/data/finale";
  import { DEFAULT_PARTY_CUES } from "$lib/data/party-cues";
  import { DEFAULT_START_SCREEN } from "$lib/data/start-screen";
  import { DEFAULT_OPENING, DEFAULT_TRANSITION, SILENT_OPENING } from "$lib/data/transition";
  import { provideKaraokeTextSize } from "$lib/stores/karaokeTextSize.svelte";
  import { provideFestive } from "$lib/stores/festive.svelte";
  import { xmasState } from "$lib/stores/xmas.svelte";
  import { songAudioState } from "$lib/stores/songAudio.svelte";
  import { videoLengthsState } from "$lib/stores/videoLengths.svelte";
  import { cn } from "$lib/utils";
  import { creditsFor, knownFinale } from "$lib/utils/finale";
  import { joinPreview } from "$lib/utils/karaoke-mix";
  import {
    mixSeconds,
    rangesWithoutMix,
    timelineFrom,
    type SavedTimeline,
  } from "$lib/utils/mix-timeline";
  import { mixSecondsOf, transitionInto } from "$lib/utils/transitions";
  import { libraryVideoIds } from "$lib/utils/offline-videos";
  import { nextLook, setlistPalettes } from "$lib/utils/karaoke-look";
  import { PAGE_ROWS_BLEED } from "$lib/utils/row-stripe";
  import {
    appendSongIds,
    duplicateEntry,
    formatDuration,
    moveSongId,
    openEndedVideos,
    otherParts,
    runSeconds,
    runSummary,
    setlistEntries,
    songCount,
    withRange,
    type SetlistEntry,
  } from "$lib/utils/setlist";
  import { knownStartScreen } from "$lib/utils/start-screen";
  import type { PageData } from "./$types";

  type Props = { data: PageData };
  let { data }: Props = $props();

  const setlist = $derived(data.setlist);
  const entries = $derived(setlistEntries(setlist.songIds, data.songs, setlist.ranges));
  provideKaraokeTextSize({
    key: () => setlist.id,
    songs: () => entries.map((entry) => entry.song),
    isSetlist: true,
  });
  const christmas = $derived(setlist.christmas ?? xmasState.on);
  provideFestive(() => christmas);
  const entryKeys = $derived(entries.map((entry) => entry.key));
  const startScreen = $derived(knownStartScreen(setlist.startScreen ?? DEFAULT_START_SCREEN));
  const partyCues = $derived(setlist.partyCues ?? DEFAULT_PARTY_CUES);
  const finale = $derived(knownFinale(setlist.finale ?? DEFAULT_FINALE));
  const credits = $derived(creditsFor(entries));
  const startFacts = $derived({
    title: setlist.title,
    songs: credits.map((credit) => credit.title),
  });
  const screens = $derived({
    startScreen,
    facts: startFacts,
    finale,
    credits,
    lobby: setlist.lobby,
    ending: setlist.ending ?? setlist.lobby,
  });
  const transitionChoices = $derived({
    transition: setlist.transition ?? DEFAULT_TRANSITION,
    transitions: setlist.transitions ?? {},
    opening: setlist.opening ?? DEFAULT_OPENING,
  });
  const palettes = $derived(setlistPalettes(entries, setlist));

  const videoIds = $derived(
    libraryVideoIds(
      entries.map((entry) => entry.song),
      [setlist]
    )
  );

  $effect(() => videoLengthsState.request(openEndedVideos(entries)));

  // Null while a song's audio isn't on this computer, and the run uses the transitions.
  const mixTimeline = $derived(
    setlist.mix ? timelineFrom(entries, setlist.mix, songAudioState.lengths) : null
  );
  $effect(() => {
    if (setlist.mix) songAudioState.check();
  });
  const totalSeconds = $derived(
    mixTimeline ? mixSeconds(mixTimeline) : runSeconds(entries, videoLengthsState.byId)
  );
  // Songs that overlap in a mix take less time than their parts add up to.
  const summary = $derived(
    mixTimeline
      ? `${songCount(entries.length)}. Total karaoke time ${formatDuration(mixSeconds(mixTimeline))}.`
      : runSummary(entries, videoLengthsState.byId)
  );
  const mixNote = $derived.by(() => {
    if (!setlist.mix || mixTimeline || songAudioState.available === "checking") return null;
    if (songAudioState.available === "no")
      return "The mix only plays on your computer. Sing uses the transitions here.";
    return "Some songs in the mix aren't downloaded, so Sing uses the transitions. Get them in the Mix tab.";
  });

  const tab = $derived(setlistTabFrom(page.url.searchParams.get(SETLIST_TAB_PARAM)));
  const tabOptions = $derived(
    SETLIST_TABS.map((value) => ({
      value,
      label: SETLIST_TAB_LABELS[value],
      count: value === "songs" ? entries.length : undefined,
    }))
  );

  const editingMix = $derived(tab === "mix" && setlist.mix != null && entries.length > 0);
  /** The mix editor covers the whole window, navigation included, and keeps clear of the Christmas lights. */
  const EDITOR_PAGE =
    "fixed inset-0 z-[45] flex max-w-none flex-col overflow-y-auto bg-card pt-[calc(var(--sticky-top)+0.5rem)] pb-4 md:px-6 md:pt-[calc(var(--sticky-top)+0.5rem)]";

  // The open tab lives in the URL so a reload or a shared link lands on it.
  function openTab(next: SetlistTab) {
    const url = new URL(page.url);
    if (next === "songs") url.searchParams.delete(SETLIST_TAB_PARAM);
    else url.searchParams.set(SETLIST_TAB_PARAM, next);
    goto(url, { replaceState: true, noScroll: true, keepFocus: true });
  }

  /** The index the fullscreen run starts from while it's on. */
  let runFrom = $state<number | null>(null);

  /** Whether the run opens on the lobby: Sing does, playing from one song doesn't. */
  let runWithLobby = $state(false);

  function sing(fromIndex: number, withLobby = false) {
    primeWhoosh();
    runWithLobby = withLobby;
    runFrom = fromIndex;
  }

  /** The end of one song and the start of the next, while their handover is previewed. */
  let previewedJoin = $state.raw<SetlistEntry[] | null>(null);
  const joins = $derived(
    entries.map((entry, index) => {
      const next = entries.at(index + 1);
      if (!next) return null;
      const fadeSeconds = mixSecondsOf(transitionInto(setlist, next.key)) ?? 0;
      return joinPreview(entry, next, videoLengthsState.byId, fadeSeconds);
    })
  );

  // Every video, not only the open-ended ones: a sung part can outlast its video too.
  $effect(() => videoLengthsState.request(entries.map((entry) => entry.song.youtubeId)));

  function previewJoin(join: SetlistEntry[]) {
    primeWhoosh();
    previewedJoin = join;
  }

  async function saveBackdrop(moment: "lobby" | "ending", backdrop: SetlistBackdrop | null) {
    await saveSetlistBackdrop(setlist.id, moment, backdrop);
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function saveSongs(next: string[]) {
    await saveSetlistSongs(setlist.id, next);
    await invalidate(SETLISTS_DEPENDENCY);
  }

  /** The entry just repeated, which opens on the choice of part. */
  let repeatedKey = $state<string | null>(null);

  async function duplicate(key: string) {
    const { songIds, ranges, copyKey } = duplicateEntry(entryKeys, setlist.ranges, key);
    repeatedKey = copyKey;
    await saveSetlistEntries(setlist.id, { songIds, ranges });
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function saveRange(key: string, range: PlayRange) {
    await saveSetlistRanges(setlist.id, withRange(setlist.ranges, key, range));
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function saveMix(saved: SavedTimeline) {
    await saveSetlistMix(setlist.id, saved);
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function deleteMix() {
    if (!setlist.mix) return;
    const ranges = rangesWithoutMix(setlist.ranges, setlist.mix);
    await saveSetlistMix(setlist.id, { songIds: entryKeys, ranges, mix: null });
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function saveScreens(screens: Partial<SetlistScreens>) {
    await saveSetlistScreens(setlist.id, $state.snapshot(screens));
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function saveTransitions(choices: SetlistTransitionChoices) {
    await saveSetlistTransitions(setlist.id, $state.snapshot(choices));
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function cycleLook(song: Song) {
    await setKaraokeLook(song.id, nextLook(song.karaokeLook));
    await invalidate(SONGS_DEPENDENCY);
  }

  async function changeFont(song: Song, font: KaraokeFontChoice) {
    await setKaraokeFont(song.id, font);
    await invalidate(SONGS_DEPENDENCY);
  }

  async function toggleVideo(song: Song) {
    await setKaraokeVideo(song.id, !song.karaokeVideo);
    await invalidate(SONGS_DEPENDENCY);
  }

  async function changeChristmas(next: boolean) {
    await saveSetlistChristmas(setlist.id, next);
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function share(shared: SharedLook | null) {
    if (shared) await shareSetlist(setlist.id, shared, christmas);
    else await stopSharingSetlist(setlist.id);
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function rename(title: string) {
    await renameSetlist(setlist.id, title);
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function remove() {
    await deleteSetlist(setlist.id);
    await invalidate(SETLISTS_DEPENDENCY);
    await goto("/setlists");
  }
</script>

<svelte:head><title>{setlist.title} · songbook</title></svelte:head>

<PageColumn class={editingMix ? EDITOR_PAGE : undefined}>
  <SetlistHeader
    setlistId={setlist.id}
    title={setlist.title}
    {summary}
    note={mixNote}
    {totalSeconds}
    {videoIds}
    isEmpty={!entries.length}
    compact={editingMix}
    shared={setlist.shared ?? null}
    onShare={share}
    onSing={() => sing(0, true)}
    onRename={rename}
    onDelete={remove}
    onDeleteMix={deleteMix}
  />

  <PageTabs
    class={editingMix ? "mt-2 shrink-0" : "mt-8"}
    label="Setlist settings"
    idPrefix="setlist"
    options={tabOptions}
    value={tab}
    onchange={openTab}
  />

  <div
    role="tabpanel"
    data-window-filled={editingMix || undefined}
    id="setlist-panel-{tab}"
    aria-labelledby="setlist-tab-{tab}"
    class={cn("flex flex-col", editingMix ? "mt-4 flex-1" : "mt-8 gap-12")}
  >
    {#if tab === "songs"}
      <SetlistChristmasToggle on={christmas} onChange={changeChristmas} />
      {#if entries.length}
        <ol class={cn("list-none p-0", PAGE_ROWS_BLEED)}>
          {#each entries as entry, index (entry.key)}
            {@const join = joins[index]}
            <SetlistSongRow
              {entry}
              others={otherParts(entries, index)}
              {index}
              count={entries.length}
              palette={palettes[index]}
              nextTitle={mixTimeline ? undefined : entries[index + 1]?.song.title}
              onPlay={() => sing(index)}
              onPreviewJoin={join ? () => previewJoin(join) : undefined}
              onCycleLook={() => cycleLook(entry.song)}
              onToggleVideo={() => toggleVideo(entry.song)}
              onFontChange={(font) => changeFont(entry.song, font)}
              onRangeChange={(range) => saveRange(entry.key, range)}
              onMove={(direction) => saveSongs(moveSongId(entryKeys, index, index + direction))}
              onDuplicate={() => duplicate(entry.key)}
              startWithPartOpen={entry.key === repeatedKey}
              onRemove={() => saveSongs(entryKeys.filter((key) => key !== entry.key))}
            />
          {/each}
        </ol>
      {:else}
        <EmptyState
          title="No songs yet"
          hint="Add some below, in the order you want to sing them."
        />
      {/if}
      <SetlistSongPicker
        songs={data.songs}
        inSetlist={entries.map((entry) => entry.song.id)}
        onAdd={(added) => saveSongs(appendSongIds(entryKeys, added))}
      />
    {:else if tab === "transitions"}
      {#if entries.length}
        <SetlistTransitions
          {entries}
          hasMix={mixTimeline != null}
          choices={transitionChoices}
          onChange={saveTransitions}
        />
      {:else}
        <EmptyState title="No songs yet" hint="Add songs first, then pick how each one starts." />
      {/if}
    {:else if tab === "mix"}
      {#if entries.length}
        <SetlistMix
          {setlist}
          {entries}
          transitions={transitionChoices}
          {screens}
          quiet={runFrom != null}
          onSave={saveMix}
          onChangeTransitions={saveTransitions}
          onChangeScreens={saveScreens}
        />
      {:else}
        <EmptyState title="No songs yet" hint="Add songs first, then mix them together." />
      {/if}
    {:else if tab === "start-screen"}
      <SetlistStartEditor
        settings={startScreen}
        facts={startFacts}
        lobby={setlist.lobby}
        onChange={(startScreen) => saveScreens({ startScreen })}
      />
      <section aria-labelledby="start-background">
        <h2 id="start-background" class="m-0 font-serif text-2xl text-ink">Background video</h2>
        <div class="mt-4 max-w-2xl">
          <SetlistBackdropPicker
            label="Lobby"
            hint="Loops quietly behind the Start button while everyone gathers."
            backdrop={setlist.lobby}
            songs={data.songs}
            onChange={(backdrop) => saveBackdrop("lobby", backdrop)}
          />
        </div>
      </section>
    {:else}
      <SetlistFinaleEditor
        settings={finale}
        {credits}
        backdrop={setlist.ending ?? setlist.lobby}
        onChange={(finale) => saveScreens({ finale })}
      />
      <section aria-labelledby="end-background">
        <h2 id="end-background" class="m-0 font-serif text-2xl text-ink">Background video</h2>
        <div class="mt-4 max-w-2xl">
          <SetlistBackdropPicker
            label="Ending"
            hint="Keeps playing after the last song until you close it."
            backdrop={setlist.ending}
            songs={data.songs}
            onChange={(backdrop) => saveBackdrop("ending", backdrop)}
          />
        </div>
      </section>
      <SetlistCuesEditor
        cues={partyCues}
        videoId={entries.at(0)?.song.youtubeId}
        onChange={(partyCues) => saveScreens({ partyCues })}
      />
      <SetlistLastSongEditor
        {finale}
        {partyCues}
        {credits}
        videoId={entries.at(-1)?.song.youtubeId}
        onChange={(finale) => saveScreens({ finale })}
      />
    {/if}
  </div>
</PageColumn>

{#if runFrom != null}
  <SetlistShow
    title={setlist.title}
    {entries}
    transitions={setlist}
    startIndex={runFrom}
    mix={mixTimeline}
    withLobby={runWithLobby}
    lobby={setlist.lobby}
    ending={setlist.ending}
    {startScreen}
    {partyCues}
    {finale}
    onExit={() => (runFrom = null)}
  />
{/if}

{#if previewedJoin}
  <SetlistRun
    entries={previewedJoin}
    transitions={{ ...setlist, opening: SILENT_OPENING }}
    onExit={() => (previewedJoin = null)}
  />
{/if}
