import {
  acceptsAnswers,
  canClose,
  EXTRA_TIME,
  isOver,
  Mark,
  scoresOf,
} from './game-state';
import { Game } from './game.interfaces';
import { GamePlayer } from './players.repository';

const START = new Date('2030-01-01T10:00:00.000Z');
const at = (seconds: number) => START.getTime() + seconds * 1000;
const people = (...ids: string[]): GamePlayer[] =>
  ids.map((id) => ({
    user: id,
    alias: id.toUpperCase(),
    avatar: '',
    online: true,
  }));
const mark = (id: string, correct: number, incorrect = 0): Mark => ({
  user: id,
  correct,
  incorrect,
  unanswered: Math.max(0, 4 - correct - incorrect),
  points: correct * 5,
});
const game = (maxTime = 60, closed = false): Game => ({
  title: 'A game',
  info: {} as any,
  status: { start: START.toISOString(), maxTime, closed } as any,
  players: [],
  groupScores: scoresOf([], []),
});
const EXTRA = EXTRA_TIME / 1000;

describe('state of a game', () => {
  it('should accept answers from the start until a bit after the end', () => {
    expect(acceptsAnswers(game(), at(-1))).toBe(false);
    expect(acceptsAnswers(game(), at(0))).toBe(true);
    expect(acceptsAnswers(game(), at(60 + EXTRA - 1))).toBe(true);
    expect(acceptsAnswers(game(), at(60 + EXTRA))).toBe(false);
    expect(acceptsAnswers(game(0), at(9_999))).toBe(true);
    expect(acceptsAnswers(game(60, true), at(1))).toBe(false);
  });

  it('should close a game with a limit only when the time is over', () => {
    const both = people('a', 'b');
    expect(canClose(game(), both, ['a', 'b'], at(59))).toBe(false);
    expect(canClose(game(), both, ['a', 'b'], at(60))).toBe(true);
    expect(canClose(game(), both, ['a'], at(60))).toBe(false);
    expect(canClose(game(), both, [], at(60 + EXTRA))).toBe(true);
    expect(canClose(game(60, true), both, [], at(999))).toBe(false);
  });

  it('should close a game without a limit when all those online answer', () => {
    const both = people('a', 'b');
    expect(canClose(game(0), both, [], at(9_999))).toBe(false);
    expect(canClose(game(0), both, ['a'], at(9_999))).toBe(false);
    expect(canClose(game(0), both, ['a', 'b'], at(1))).toBe(true);
    both[1].online = false;
    expect(canClose(game(0), both, ['a'], at(1))).toBe(true);
    expect(canClose(game(0), both, ['a'], at(-1))).toBe(false);
  });

  it('should be over at the end of the time or when it is closed', () => {
    expect(isOver(game(), at(59))).toBe(false);
    expect(isOver(game(), at(60))).toBe(true);
    expect(isOver(game(0), at(9_999))).toBe(false);
    expect(isOver(game(0, true), at(1))).toBe(true);
  });

  it('should make the averages and sort the leaderboard', () => {
    const marks = [mark('a', 1, 1), mark('b', 3, 1)];
    expect(scoresOf(people('a', 'b', 'c'), marks)).toEqual({
      average: { correct: 50, incorrect: 25, answered: 75, unanswered: 25 },
      points: { average: 10, highest: 15 },
      participants: 3,
      leaderboard: [
        { userId: 'b', userAlias: 'B', points: 15 },
        { userId: 'a', userAlias: 'A', points: 5 },
      ],
    });
  });

  it('should count the mistakes out of the questions', () => {
    const { average } = scoresOf([], [mark('a', 4, 4)]);
    expect(average).toMatchObject({ correct: 50, incorrect: 50 });
  });

  it('should give zeros when nobody has answered', () => {
    const { average, points } = scoresOf([], []);
    expect([...Object.values(average), ...Object.values(points)]).toEqual(
      Array(6).fill(0),
    );
  });
});
