import { withoutSolutions } from './without-solutions';

describe('withoutSolutions', () => {
  it('should leave out the right option', () => {
    const questions = [
      {
        id: '1',
        position: 6,
        options: [
          { text: 'a', correct: true, index: 1, note: 'the good one' },
          { text: 'b', index: 2 },
        ],
      },
    ];
    expect(withoutSolutions({ title: 'x', questions })).toEqual({
      title: 'x',
      questions: [
        {
          id: '1',
          position: 6,
          options: [
            { text: 'a', index: 1 },
            { text: 'b', index: 2 },
          ],
        },
      ],
    });
  });

  it('should leave out the fragments of the text', () => {
    const positions = [{ start: 1, end: 2, index: 1 }];
    expect(withoutSolutions({ text: 'abc', positions })).toEqual({
      text: 'abc',
    });
  });

  it('should leave out the texts that are valid', () => {
    const question = { start: 1, end: 2, providedText: 'a' };
    const questions = [{ ...question, validSolutions: ['b'] }];
    expect(withoutSolutions({ questions })).toEqual({ questions: [question] });
  });
});
