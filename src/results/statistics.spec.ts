import { AnswerDetail, Result } from './results.interfaces';
import {
  byActivity,
  byQuestion,
  byType,
  byWeek,
  hardestQuestions,
  monday,
  stuckQuestions,
  totals,
  trend,
} from './statistics';

describe('statistics', () => {
  // A Saturday
  const NOW = new Date('2026-12-26T12:00:00Z');
  const daysAgo = (days: number) =>
    new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
  const detail = (question: string, value: string, given?: string) =>
    ({ question, value, right: 'r', given }) as AnswerDetail;
  const result = (days: number, values: Partial<Result>): Result => ({
    _id: String(days),
    user: 'u',
    activity: 'a',
    type: 'best_option',
    language: 'ca',
    title: 'A',
    played: daysAgo(days),
    seconds: 60,
    game: false,
    points: 0,
    maxPoints: 0,
    correct: 0,
    incorrect: 0,
    unanswered: 0,
    details: [],
    ...values,
  });

  it('should add the results', () => {
    const results = [
      result(1, { correct: 3, incorrect: 1 }),
      result(0, { correct: 1, unanswered: 3 }),
    ];
    expect(totals(results)).toEqual({
      played: 2,
      correct: 4,
      incorrect: 1,
      unanswered: 3,
      accuracy: 50,
      seconds: 120,
    });
    expect(totals([]).accuracy).toBeNull();
  });

  it('should find the Monday of any day', () => {
    const at = (date: string) => new Date(monday(new Date(date))).toISOString();
    const MONDAY = '2026-12-21T00:00:00.000Z';
    expect(at('2026-12-21T00:00:00Z')).toBe(MONDAY);
    expect(at('2026-12-27T23:59:59Z')).toBe(MONDAY);
    expect(at('2026-12-28T00:00:00Z')).not.toBe(MONDAY);
  });

  it('should show all the last weeks', () => {
    const weeks = byWeek(
      [result(0, { correct: 1 }), result(7, { incorrect: 1 }), result(90, {})],
      NOW,
      3,
    );
    expect(weeks.map((w) => [w.week, w.played, w.accuracy])).toEqual([
      ['2026-12-07', 0, null],
      ['2026-12-14', 1, 0],
      ['2026-12-21', 1, 100],
    ]);
  });

  it('should compare the last month with the one before', () => {
    const results = [
      result(70, { incorrect: 9 }),
      result(40, { correct: 1, incorrect: 1 }),
      result(3, { correct: 3, incorrect: 1 }),
    ];
    expect(trend(results, NOW)).toEqual({ recent: 75, previous: 50 });
  });

  it('should group by type and by activity', () => {
    const results = [
      result(3, { correct: 1, incorrect: 3 }),
      result(2, { correct: 4, title: 'New title', user: 'v' }),
      result(1, { activity: 'b', type: 'select_text', incorrect: 1 }),
    ];
    expect(byType(results).map((t) => [t.type, t.played])).toEqual([
      ['best_option', 2],
      ['select_text', 1],
    ]);
    const [hard, easy] = byActivity(results);
    expect(hard).toMatchObject({ activity: 'b', accuracy: 0 });
    expect(easy).toMatchObject({
      title: 'New title',
      people: 2,
      first: 25,
      last: 100,
      accuracy: 62.5,
    });
  });

  it('should say which mistakes are the most common', () => {
    const answers = ['x', 'y', 'y'].map((given) =>
      result(1, { details: [detail('1', 'incorrect', given)] }),
    );
    answers.push(result(0, { details: [detail('1', 'correct')] }));
    expect(byQuestion(answers)).toEqual([
      {
        activity: 'a',
        title: 'A',
        question: '1',
        right: 'r',
        answered: 4,
        correct: 1,
        incorrect: 3,
        unanswered: 0,
        accuracy: 25,
        mistakes: [
          { given: 'y', times: 2 },
          { given: 'x', times: 1 },
        ],
      },
    ]);
  });

  it('should not mix a question with what it was before', () => {
    const before = { ...detail('1', 'incorrect', 'x'), right: 'old' };
    const questions = byQuestion([
      result(2, { details: [before] }),
      result(1, { details: [detail('1', 'correct')] }),
    ]);
    expect(questions.map((q) => [q.right, q.accuracy])).toEqual([
      ['old', 0],
      ['r', 100],
    ]);
  });

  it('should find the hardest questions', () => {
    const results = [
      result(2, {
        details: [
          detail('1', 'correct'),
          detail('2', 'correct'),
          detail('3', 'unanswered'),
        ],
      }),
      result(1, {
        details: [detail('1', 'correct'), detail('2', 'incorrect')],
      }),
    ];
    expect(hardestQuestions(results).map((q) => q.question)).toEqual([
      '3',
      '2',
    ]);
  });

  it('should forget the mistakes that are already solved', () => {
    const results = [
      result(2, {
        details: [detail('1', 'incorrect', 'x'), detail('2', 'unanswered')],
      }),
      result(1, {
        details: [detail('1', 'correct'), detail('2', 'incorrect', 'z')],
      }),
    ];
    expect(stuckQuestions(results)).toEqual([
      {
        activity: 'a',
        title: 'A',
        type: 'best_option',
        question: '2',
        right: 'r',
        given: 'z',
        failed: 2,
      },
    ]);
  });
});
