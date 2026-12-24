export type ByteRange = { start: number; end: number };

/**
 * The part of a file a `Range` header asks for, both ends included. Null for the whole
 * file, and "unsatisfiable" when it starts past the end. Browsers only seek in a video
 * whose server answers these.
 */
export function parseByteRange(
  header: string | undefined,
  size: number
): ByteRange | "unsatisfiable" | null {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return null;
  const [, from, to] = match;
  if (!from && !to) return null;
  const lastByte = size - 1;
  const range = from
    ? { start: Number(from), end: to ? Math.min(Number(to), lastByte) : lastByte }
    : { start: Math.max(0, size - Number(to)), end: lastByte };
  return range.start > range.end ? "unsatisfiable" : range;
}
