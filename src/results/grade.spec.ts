import { grade } from './grade';

describe('grade', () => {
  const input = (answers: object) => ({
    activityId: '1',
    seconds: 1,
    ...answers,
  });
  const option = (text: string, correct: boolean) => ({ text, correct });
  const BEST_OPTION = {
    type: 'best_option',
    questions: ['1', '2', '3'].map((id) => ({
      id,
      options: [option('bad', false), option('good', true)],
    })),
  };
  const SELECT_TEXT = {
    type: 'select_text',
    text: 'one two three four',
    positions: [
      { start: 0, end: 2, index: 1 },
      { start: 8, end: 12, index: 2 },
    ],
  };
  const select = (...places: [number, number][]) => {
    const selections = places.map(([start, end]) => ({ start, end }));
    const { correct, incorrect, unanswered, details } = grade(
      SELECT_TEXT,
      input({ selections }),
    );
    return [
      [correct, incorrect, unanswered],
      details.map(({ value }) => value),
    ];
  };

  it('should check the options', () => {
    const choices = [
      { question: '1', option: 1 },
      { question: '2', option: 0 },
      { question: '3', option: 7 },
      { question: 'other', option: 1 },
    ];
    expect(grade(BEST_OPTION, input({ choices }))).toEqual({
      correct: 1,
      incorrect: 1,
      unanswered: 1,
      details: [
        { question: '1', value: 'correct', right: 'good' },
        { question: '2', value: 'incorrect', right: 'good', given: 'bad' },
        { question: '3', value: 'unanswered', right: 'good' },
      ],
    });
  });

  it('should check the selections', () => {
    expect(select([0, 2], [8, 12])).toEqual([
      [2, 0, 0],
      ['correct', 'correct'],
    ]);
    expect(select()).toEqual([
      [0, 0, 2],
      ['unanswered', 'unanswered'],
    ]);
    // One too long, and one out of the fragments.
    expect(select([0, 4], [14, 17])).toEqual([
      [0, 2, 1],
      ['incorrect', 'unanswered'],
    ]);
  });

  it('should say which fragment was the right one', () => {
    const selections = [{ start: 0, end: 4 }];
    const [first, second] = grade(SELECT_TEXT, input({ selections })).details;
    expect(first).toMatchObject({ right: 'one', given: 'one t' });
    expect(second.right).toBe('three');
  });

  it('should not count twice the same selection', () => {
    expect(select([0, 2], [0, 2])[0]).toEqual([1, 0, 1]);
  });

  it('should not grade what cannot be played', () => {
    expect(grade({ type: 'transform_aspect' }, input({}))).toBeNull();
  });
});
