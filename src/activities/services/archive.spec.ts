import { isArchived, notArchived } from './archive';

describe('activities > services > archive', () => {
  const NOW = new Date('2027-06-01T00:00:00Z');

  it('should archive what nobody has used for 400 days', () => {
    expect(isArchived({ lastUse: new Date('2026-04-20') }, NOW)).toBe(true);
    expect(isArchived({ lastUse: '2026-05-01T00:00:00Z' }, NOW)).toBe(false);
  });

  it('should count the old ones from when it began', () => {
    expect(isArchived({}, NOW)).toBe(false);
    expect(notArchived(NOW)).toEqual({
      lastUse: { $not: { $lt: new Date('2026-04-27') } },
    });
    const later = new Date('2028-06-01T00:00:00Z');
    expect(isArchived({ lastUse: null }, later)).toBe(true);
    expect(notArchived(later)).toEqual({
      lastUse: { $gte: new Date('2027-04-28') },
    });
  });
});
