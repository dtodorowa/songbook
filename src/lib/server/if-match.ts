/** The revision a save was based on, from `If-Match: "12"` or `If-Match: 12`. Null if absent. */
export function revisionFromIfMatch(header: string | null): number | null {
  const value = header?.trim().replace(/^"(.*)"$/, "$1");
  if (!value || !/^\d+$/.test(value)) return null;
  return Number(value);
}
