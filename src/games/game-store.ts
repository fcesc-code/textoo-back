import { Game } from './game.interfaces';

/** Where the games are, so that the players see each change at once. */
export abstract class GameStore {
  /** False if there is already a game with this code. */
  abstract create(code: string, game: Game): Promise<boolean>;
  abstract get(code: string): Promise<Game | null>;
  abstract findByOrganizer(user: string): Promise<(Game & { id: string })[]>;
  abstract findByClass(id: string): Promise<(Game & { id: string })[]>;
  abstract replace(code: string, game: Game): Promise<void>;
  /** They do nothing if the game has been deleted. */
  abstract setPlayers(code: string, players: Game['players']): Promise<void>;
  abstract close(code: string, scores: Game['groupScores']): Promise<void>;
  abstract setGradable(code: string, gradable: boolean): Promise<void>;
  abstract delete(code: string): Promise<void>;
}
