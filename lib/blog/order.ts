/** The same list with one id at another place. Returns the same array when nothing changes. */
export function moved(ids: string[], id: string, to: number): string[] {
  const from = ids.indexOf(id);
  if (from < 0 || to < 0 || to >= ids.length || from === to) {
    return ids;
  }
  const next = ids.filter((item) => item !== id);
  next.splice(to, 0, id);
  return next;
}
