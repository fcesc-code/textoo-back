import { Injectable } from '@nestjs/common';
import { initializeApp } from 'firebase-admin/app';
import {
  CollectionReference,
  Firestore,
  getFirestore,
} from 'firebase-admin/firestore';
import { Game } from './game.interfaces';
import { GameStore } from './game-store';

/** The project of the web, where the browsers read the games. */
const PROJECT = 'textoo';
/** What Firestore answers when there is no document. */
const NOT_FOUND = 5;

@Injectable()
export class FirestoreGameStore extends GameStore {
  private db: Firestore;

  async create(code: string, game: Game): Promise<boolean> {
    const document = this.games().doc(code);
    return this.db.runTransaction(async (transaction) => {
      if ((await transaction.get(document)).exists) return false;
      transaction.create(document, game);
      return true;
    });
  }

  async get(code: string): Promise<Game | null> {
    const document = await this.games().doc(code).get();
    return (document.data() as Game) ?? null;
  }

  async findByOrganizer(user: string): Promise<(Game & { id: string })[]> {
    return this.find('status.organizer', user);
  }

  async findByClass(id: string): Promise<(Game & { id: string })[]> {
    return this.find('classId', id);
  }

  async replace(code: string, game: Game): Promise<void> {
    await this.games().doc(code).set(game);
  }

  async setPlayers(code: string, players: Game['players']): Promise<void> {
    await this.update(code, { players });
  }

  async close(code: string, groupScores: Game['groupScores']): Promise<void> {
    await this.update(code, { 'status.closed': true, groupScores });
  }

  async setGradable(code: string, gradable: boolean): Promise<void> {
    await this.update(code, { gradable });
  }

  async delete(code: string): Promise<void> {
    await this.games().doc(code).delete();
  }

  private async find(field: string, value: string) {
    const { docs } = await this.games().where(field, '==', value).get();
    return docs.map((game) => ({ ...(game.data() as Game), id: game.id }));
  }

  private async update(code: string, changes: object): Promise<void> {
    try {
      await this.games().doc(code).update(changes);
    } catch (error: any) {
      if (error?.code !== NOT_FOUND) throw error;
    }
  }

  // Only when it is needed: the rest of the API works without it.
  private games(): CollectionReference {
    if (!this.db) {
      const { K_SERVICE, FUNCTIONS_EMULATOR, FIRESTORE_EMULATOR_HOST } =
        process.env;
      const inGoogle = K_SERVICE && !FUNCTIONS_EMULATOR;
      if (!inGoogle && !FIRESTORE_EMULATOR_HOST) {
        // To never develop with the real games.
        throw new Error('FIRESTORE_EMULATOR_HOST is missing');
      }
      this.db = getFirestore(initializeApp({ projectId: PROJECT }, 'games'));
    }
    return this.db.collection('games');
  }
}
