import { Result } from './results.interfaces';

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;

export interface Totals {
  played: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  /** From 0 to 100, or null when nothing has been answered. */
  accuracy: number | null;
  seconds: number;
}

type Counts = Pick<Result, 'correct' | 'incorrect' | 'unanswered'>;
type Scored = Omit<Result, 'details'>;

const round = (value: number) => Math.round(value * 10) / 10;

export function accuracy(results: Counts[]): number | null {
  const correct = results.reduce((sum, r) => sum + r.correct, 0);
  const all = results.reduce(
    (sum, r) => sum + r.correct + r.incorrect + r.unanswered,
    0,
  );
  return all ? round((correct / all) * 100) : null;
}

export function totals(results: Scored[]): Totals {
  const sum = (field: 'correct' | 'incorrect' | 'unanswered' | 'seconds') =>
    results.reduce((total, result) => total + result[field], 0);
  return {
    played: results.length,
    correct: sum('correct'),
    incorrect: sum('incorrect'),
    unanswered: sum('unanswered'),
    accuracy: accuracy(results),
    seconds: sum('seconds'),
  };
}

export function groupBy<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const list = groups.get(key(item));
    if (list) list.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

/** The Monday of a date, at 0:00 UTC. */
export function monday(date: Date): number {
  const day = Math.floor(date.getTime() / DAY);
  // The first of January of 1970 was a Thursday.
  return (day - ((day + 3) % 7)) * DAY;
}

/** The last weeks, from the oldest, also those without results. */
export function byWeek(results: Scored[], now = new Date(), weeks = 12) {
  const groups = groupBy(results, ({ played }) => String(monday(played)));
  return Array.from({ length: weeks }, (_, i) => {
    const start = monday(now) - (weeks - 1 - i) * WEEK;
    return {
      week: new Date(start).toISOString().slice(0, 10),
      ...totals(groups.get(String(start)) ?? []),
    };
  });
}

/** The last 30 days and the 30 before. */
export function trend(results: Scored[], now = new Date()) {
  const between = (from: number, to: number) =>
    accuracy(
      results.filter(({ played }) => {
        const age = (now.getTime() - played.getTime()) / DAY;
        return age >= from && age < to;
      }),
    );
  return { recent: between(0, 30), previous: between(30, 60) };
}

export function byType(results: Scored[]) {
  return [...groupBy(results, ({ type }) => type)]
    .map(([type, list]) => ({ type, ...totals(list) }))
    .sort((a, b) => b.played - a.played);
}

/** The most difficult ones first. The results go from the oldest. */
export function byActivity(results: Scored[]) {
  return [...groupBy(results, ({ activity }) => activity)]
    .map(([activity, list]) => {
      const last = list[list.length - 1];
      return {
        activity,
        title: last.title,
        type: last.type,
        ...totals(list),
        people: new Set(list.map(({ user }) => user)).size,
        first: accuracy([list[0]]),
        last: accuracy([last]),
        lastPlayed: last.played,
      };
    })
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0));
}

/** In the order of the questions. If one was changed, it is another one. */
export function byQuestion(results: Result[]) {
  const details = results.flatMap(({ activity, title, details }) =>
    details.map(({ question, value, right, given }) => ({
      activity,
      title,
      question,
      value,
      right,
      given,
    })),
  );
  const key = (d: (typeof details)[0]) =>
    JSON.stringify([d.activity, d.question, d.right]);
  return [...groupBy(details, key).values()].map((list) => {
    const { activity, question, right } = list[0];
    const has = (value: string) =>
      list.filter((detail) => detail.value === value);
    const mistakes = [...groupBy(has('incorrect'), ({ given }) => given ?? '')]
      .map(([given, { length }]) => ({ given, times: length }))
      .sort((a, b) => b.times - a.times)
      .slice(0, 3);
    const correct = has('correct').length;
    return {
      activity,
      title: list[list.length - 1].title,
      question,
      right,
      answered: list.length,
      correct,
      incorrect: has('incorrect').length,
      unanswered: has('unanswered').length,
      accuracy: round((correct / list.length) * 100),
      mistakes,
    };
  });
}

/** Those with the worst answers first. */
export function hardestQuestions(results: Result[], max = 10) {
  return byQuestion(results)
    .filter(({ correct, answered }) => correct < answered)
    .sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered)
    .slice(0, max);
}

/** The questions that were failed the last time, the most repeated first. */
export function stuckQuestions(results: Result[], max = 5) {
  return [...groupBy(results, ({ activity }) => activity)]
    .flatMap(([activity, list]) => {
      const last = list[list.length - 1];
      return last.details
        .filter(({ value }) => value !== 'correct')
        .map(({ question, right, given }) => ({
          activity,
          title: last.title,
          type: last.type,
          question,
          right,
          given: given ?? null,
          failed: list.filter(({ details }) =>
            details.some(
              (d) => d.question === question && d.value !== 'correct',
            ),
          ).length,
        }));
    })
    .sort((a, b) => b.failed - a.failed)
    .slice(0, max);
}
