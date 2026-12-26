import { Result } from '../results/results.interfaces';
import { Game, GroupScore, Player } from './game.interfaces';
import { GamePlayer, GameTerm } from './players.repository';

/** What is sent at the last moment can take a while to arrive. */
export const EXTRA_TIME = 10_000;

export type Mark = Pick<
  Result,
  'user' | 'correct' | 'incorrect' | 'unanswered' | 'points'
>;

export const toPlayer = (player: GamePlayer): Player => ({
  teamId: '',
  teamAlias: '',
  teamAvatar: '',
  teamColor: '',
  userId: player.user,
  userAlias: player.alias,
  userAvatar: player.avatar,
  online: player.online,
});

const startOf = ({ status }: Game) => new Date(status.start).getTime();
const endOf = (game: Game) => startOf(game) + game.status.maxTime * 1000;

export const hasStarted = (game: Game, now = Date.now()) =>
  startOf(game) <= now;

/** A game without a limit can stay open for ever. */
const LONGEST = 86_400_000;

export const termOf = (game: Game): GameTerm => ({
  activity: game.info.activityId,
  from: new Date(startOf(game)),
  until: new Date(
    game.status.maxTime ? endOf(game) + EXTRA_TIME : startOf(game) + LONGEST,
  ),
  // The documents about the players are not needed long after it.
  expires: new Date(endOf(game) + 30 * 86_400_000),
});

/** Nobody can come in any more. */
export const isOver = (game: Game, now = Date.now()) =>
  game.status.closed || (game.status.maxTime > 0 && endOf(game) <= now);

export const acceptsAnswers = (game: Game, now = Date.now()) =>
  hasStarted(game, now) &&
  !game.status.closed &&
  (!game.status.maxTime || now < endOf(game) + EXTRA_TIME);

/**
 * With a limit, when the time is over: at once if all have answered, or after
 * the extra time. Without it, when all the players online have answered.
 */
export function canClose(
  game: Game,
  players: GamePlayer[],
  answered: string[],
  now = Date.now(),
): boolean {
  if (game.status.closed || !hasStarted(game, now)) return false;
  if (game.status.maxTime > 0) {
    if (now < endOf(game)) return false;
    if (now >= endOf(game) + EXTRA_TIME) return true;
  }
  return (
    answered.length > 0 &&
    players.every(({ online, user }) => !online || answered.includes(user))
  );
}

export function scoresOf(players: GamePlayer[], marks: Mark[]): GroupScore {
  const average = (value: (mark: Mark) => number) =>
    marks.length
      ? marks.reduce((sum, mark) => sum + value(mark), 0) / marks.length
      : 0;
  const percent = (value: (mark: Mark) => number) =>
    average((mark) => {
      // More than the questions when there are mistakes out of them.
      const all = mark.correct + mark.incorrect + mark.unanswered;
      return all ? (value(mark) / all) * 100 : 0;
    });
  const correct = percent((mark) => mark.correct);
  const incorrect = percent((mark) => mark.incorrect);
  const unanswered = percent((mark) => mark.unanswered);
  const alias = new Map(players.map((p) => [p.user, p.alias]));
  return {
    average: { correct, incorrect, answered: correct + incorrect, unanswered },
    points: {
      average: average((mark) => mark.points),
      highest: Math.max(0, ...marks.map((mark) => mark.points)),
    },
    participants: players.length,
    leaderboard: marks
      .map(({ user, points }) => ({
        userId: user,
        userAlias: alias.get(user) ?? '',
        points,
      }))
      .sort((a, b) => b.points - a.points),
  };
}
