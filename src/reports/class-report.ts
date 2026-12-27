import { Mark } from '../results/results.repository';

export interface Student {
  user: string;
  alias: string;
  joined: Date;
}

/** An activity or a game of the class. */
export interface Task {
  kind: 'activity' | 'game';
  id: string;
  title: string;
  type: string;
  gradable: boolean;
  assigned: Date | string | null;
  /** Of the games that are not over yet, nothing is known. */
  pending: boolean;
}

const round = (value: number) => Math.round(value * 100) / 100;
const mean = (values: number[]) =>
  values.length
    ? round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : null;

/** From 0 to 10. */
const gradeOf = ({ points, maxPoints }: Mark) =>
  maxPoints ? round((points / maxPoints) * 10) : 0;

/**
 * The marks of a class. Of an activity that was done more than once, the best
 * one counts. Of those that count for the mark, what was not done is a 0.
 */
export function classReport(students: Student[], tasks: Task[], marks: Mark[]) {
  const items = tasks.map((task) => {
    const since = new Date(task.assigned ?? 0).getTime();
    const ofTask = marks.filter((mark) =>
      task.kind === 'game'
        ? mark.gameCode === task.id
        : !mark.gameCode &&
          mark.activity === task.id &&
          mark.played.getTime() >= since,
    );
    const results = students.map(({ user, joined }) => {
      const own = ofTask.filter(
        (mark) => mark.user === user && mark.played >= joined,
      );
      return {
        user,
        grade: own.length ? Math.max(...own.map(gradeOf)) : null,
        times: own.length,
        lastPlayed: own[own.length - 1]?.played ?? null,
      };
    });
    const done = results.flatMap(({ grade }) => grade ?? []);
    const dates = results.flatMap(({ lastPlayed }) => lastPlayed ?? []);
    return {
      ...task,
      done: done.length,
      average: mean(done),
      lastPlayed: dates.length
        ? new Date(Math.max(...dates.map((date) => date.getTime())))
        : null,
      results,
    };
  });
  const counted = items.filter(({ gradable, pending }) => gradable && !pending);
  const final = students.map(({ user, alias, joined }, index) => {
    const grades = counted.map(({ results }) => results[index].grade);
    const done = grades.flatMap((grade) => grade ?? []);
    return {
      user,
      alias,
      joined,
      done: done.length,
      grade: mean(grades.map((grade) => grade ?? 0)),
      averageOfDone: mean(done),
    };
  });
  return {
    items,
    students: final,
    counted: counted.length,
    average: mean(final.flatMap(({ grade }) => grade ?? [])),
  };
}
