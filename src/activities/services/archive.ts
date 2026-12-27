const DAY = 24 * 60 * 60 * 1000;
/** Without anybody using it, an activity is kept out of the lists. */
export const DAYS_WITHOUT_USE = 400;
/** The activities of before did not say it: they count from this day. */
const FIRST_COUNTED = new Date('2026-12-27T00:00:00Z');

const limit = (now: Date) => new Date(now.getTime() - DAYS_WITHOUT_USE * DAY);

export function isArchived(
  { lastUse }: { lastUse?: Date | string | null },
  now = new Date(),
): boolean {
  return new Date(lastUse ?? FIRST_COUNTED) < limit(now);
}

/** The same, to ask the database for those that are not archived. */
export function notArchived(now = new Date()): object {
  const since = limit(now);
  return FIRST_COUNTED < since
    ? { lastUse: { $gte: since } }
    : { lastUse: { $not: { $lt: since } } };
}
