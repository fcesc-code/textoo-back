import { Mark } from '../results/results.repository';
import { classReport, Task } from './class-report';

describe('reports > classReport', () => {
  const day = (n: number) => new Date(Date.UTC(2026, 9, n));
  const STUDENTS = [
    { user: 'anna', alias: 'Anna', joined: day(1) },
    { user: 'biel', alias: 'Biel', joined: day(5) },
  ];
  const task = (id: string, changes: Partial<Task> = {}): Task => ({
    kind: 'activity',
    id,
    title: id,
    type: 'best_option',
    gradable: true,
    assigned: day(3),
    pending: false,
    ...changes,
  });
  const mark = (user: string, activity: string, points: number, n: number) =>
    ({ user, activity, points, maxPoints: 20, played: day(n) }) as Mark;

  it('should count the best one, and what was not done as a 0', () => {
    const { items, students, counted, average } = classReport(
      STUDENTS,
      [task('a'), task('b')],
      [
        mark('anna', 'a', 10, 4),
        mark('anna', 'a', 5, 6),
        mark('biel', 'a', 20, 7),
      ],
    );
    expect(counted).toBe(2);
    expect(items[0]).toMatchObject({ done: 2, average: 7.5 });
    expect(items[0].lastPlayed).toEqual(day(7));
    expect(items[0].results[0]).toMatchObject({ grade: 5, times: 2 });
    expect(items[1]).toMatchObject({
      done: 0,
      average: null,
      lastPlayed: null,
    });
    expect(students).toMatchObject([
      { alias: 'Anna', done: 1, grade: 2.5, averageOfDone: 5 },
      { alias: 'Biel', done: 1, grade: 5, averageOfDone: 10 },
    ]);
    expect(average).toBe(3.75);
  });

  it('should leave out what was done before', () => {
    const { items } = classReport(
      STUDENTS,
      [task('a')],
      [mark('anna', 'a', 20, 2), mark('biel', 'a', 20, 4)],
    );
    expect(items[0].done).toBe(0);
  });

  it('should show what does not count apart from the mark', () => {
    const { items, students, average } = classReport(
      STUDENTS,
      [
        task('a', { gradable: false }),
        task('GAME', { kind: 'game', pending: true }),
      ],
      [mark('anna', 'a', 20, 4)],
    );
    expect(items[0].average).toBe(10);
    expect(students[0]).toMatchObject({ done: 0, grade: null });
    expect(average).toBeNull();
  });

  it('should not mix the games with their activity', () => {
    const played = { ...mark('anna', 'a', 20, 6), gameCode: 'GAME' };
    const { items } = classReport(
      STUDENTS,
      [task('a'), task('GAME', { kind: 'game' })],
      [played],
    );
    expect(items.map(({ done }) => done)).toEqual([0, 1]);
  });
});
