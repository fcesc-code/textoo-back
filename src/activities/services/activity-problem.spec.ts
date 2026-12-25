import { ActivityType } from '../dtos/activity.interfaces';
import { activityProblem } from './activity-problem';

describe('activityProblem', () => {
  const text = '<p>One two three</p>';
  const question = (changes = {}) => ({
    id: '1',
    position: 7,
    options: [
      { text: 'a', correct: true, index: 1 },
      { text: 'b', correct: false, index: 2 },
    ],
    ...changes,
  });
  const best = (...questions: any[]) =>
    activityProblem({ type: ActivityType.BEST_OPTION, text, questions });
  const select = (...positions: any[]) =>
    activityProblem({ type: ActivityType.SELECT_TEXT, text, positions });

  it('should accept questions in the text, also at its end', () => {
    expect(best(question(), question({ id: '2', position: 20 }))).toBeNull();
  });

  it('should refuse a question out of the text or inside a tag', () => {
    expect(best(question({ position: 21 }))).toContain('not in the text');
    expect(best(question({ position: 1 }))).toContain('not in the text');
  });

  it('should refuse a question without a correct option', () => {
    const options = [{ text: 'a', correct: false, index: 1 }];
    expect(best(question({ options }))).toContain('no correct option');
  });

  it('should refuse two questions with the same id', () => {
    expect(best(question(), question())).toContain('same id');
  });

  it('should accept fragments in any order and one after the other', () => {
    expect(select({ start: 6, end: 10 }, { start: 3, end: 6 })).toBeNull();
  });

  it('should refuse fragments that are not in the text or are repeated', () => {
    expect(select({ start: 5, end: 5 })).toContain('not in the text');
    expect(select({ start: 5, end: 21 })).toContain('not in the text');
    const repeated = select({ start: 3, end: 8 }, { start: 7, end: 9 });
    expect(repeated).toContain('repeated');
  });
});
