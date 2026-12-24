/** A title as a file name every computer and phone accepts. */
export function videoFileName(title: string): string {
  const safe = title
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `${safe || "Karaoke"}.mp4`;
}
