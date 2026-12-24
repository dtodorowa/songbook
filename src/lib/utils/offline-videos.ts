import type { Setlist } from "$lib/data/setlist";
import type { Song } from "$lib/data/song";

/** Every video the library can put on screen: the songs, and the setlists' backdrops. */
export function libraryVideoIds(
  songs: readonly Pick<Song, "youtubeId">[],
  setlists: readonly Pick<Setlist, "lobby" | "ending">[]
): string[] {
  const backdrops = setlists.flatMap(({ lobby, ending }) => [lobby, ending]);
  return [
    ...new Set([...songs, ...backdrops].flatMap((video) => (video ? [video.youtubeId] : []))),
  ];
}
