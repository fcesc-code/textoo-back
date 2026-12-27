import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { AppModule } from '../app.module';
import { GameStore } from './game-store';
import { Game } from './game.interfaces';
import { SILENT_AFTER } from './players.repository';
import { PLAYERS } from './players.schema';

class GamesInMemory extends GameStore {
  games = new Map<string, Game>();
  changes = 0;
  closings = 0;

  async create(code: string, game: Game) {
    if (this.games.has(code)) return false;
    this.games.set(code, structuredClone(game));
    return true;
  }
  async get(code: string) {
    return structuredClone(this.games.get(code) ?? null);
  }
  async findByOrganizer(user: string) {
    return [...this.games]
      .filter(([, { status }]) => status.organizer === user)
      .map(([id, game]) => ({ ...game, id }));
  }
  async setGradable(code: string, gradable: boolean) {
    this.games.get(code)!.gradable = gradable;
  }
  async findByClass(id: string) {
    return [...this.games]
      .filter(([, { classId }]) => classId === id)
      .map(([code, game]) => ({ ...game, id: code }));
  }
  async replace(code: string, game: Game) {
    this.games.set(code, structuredClone(game));
  }
  async setPlayers(code: string, players: Game['players']) {
    this.changes++;
    // As the real one, it takes a while.
    await new Promise((done) => setTimeout(done, 20));
    const game = this.games.get(code);
    if (game) game.players = players;
  }
  async close(code: string, groupScores: Game['groupScores']) {
    this.closings++;
    const game = this.games.get(code)!;
    game.status.closed = true;
    game.groupScores = groupScores;
  }
  async delete(code: string) {
    this.games.delete(code);
  }
}

describe('Games of the API', () => {
  let app: INestApplication;
  let mongo: MongoMemoryServer;
  let url: string;
  let activityId: string;
  const store = new GamesInMemory();
  const people: Record<string, { id: string; token: string }> = {};

  const as = async (who: string, method: string, path: string, body?: any) => {
    const response = await fetch(url + path, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(who ? { authorization: `Bearer ${people[who].token}` } : {}),
      },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };
  const inSeconds = (seconds: number) =>
    new Date(Date.now() + seconds * 1000).toISOString();
  const input = (changes = {}) => ({
    title: 'A game for all',
    activityId,
    start: inSeconds(60),
    maxTime: 300,
    players: [people.biel.id],
    ...changes,
  });
  const create = async (changes = {}): Promise<string> =>
    (await as('anna', 'POST', '/games', input(changes))).body.code;
  const game = (code: string) => store.games.get(code);
  /** Moves the game in time. */
  const startAt = (code: string, seconds: number) =>
    (game(code)!.status.start = inSeconds(seconds));
  const answer = (who: string, code: string, option: number, more = {}) =>
    as(who, 'POST', `/games/${code}/answer`, {
      seconds: 5,
      choices: [{ question: '1', option }],
      ...more,
    });
  const join = (who: string, code: string) =>
    as(who, 'POST', `/games/${code}/join`);
  const online = (code: string) =>
    game(code)!
      .players.filter((player) => player.online)
      .map((player) => player.userAlias.split('_')[0]);
  const until = async (ready: () => boolean) => {
    for (let left = 50; left && !ready(); left--) {
      await new Promise((done) => setTimeout(done, 50));
    }
  };
  const model = (name: string) => app.get(getConnectionToken()).models[name];

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongo.getUri('test');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(GameStore)
      .useValue(store)
      .compile();
    app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    const { models } = app.get(getConnectionToken());
    await Promise.all(Object.values<any>(models).map((m) => m.init()));
    for (const name of ['anna', 'biel', 'carla']) {
      const person = {
        alias: `${name}_1`,
        avatar: '',
        roles: ['student'],
        likedActivities: [],
        preferences: { language: 'ca' },
        email: `${name}@example.test`,
        password: ['Aa', 12, '!', randomUUID()].join(''),
      };
      const { body } = await as('', 'POST', '/users', person);
      const session = await as('', 'POST', '/auth', person);
      people[name] = { id: body.user._id, token: session.body.accessToken };
    }
    const created = await as(
      'anna',
      'POST',
      '/activities/best-option-activities',
      {
        title: 'Cats',
        language: 'ca',
        text: '<p>One two three</p>',
        keywords: ['cats'],
        scores: { scorePerQuestion: 5, timeToComplete: 0 },
        questions: [
          {
            id: '1',
            position: 6,
            options: [
              { text: 'a', correct: true, index: 1 },
              { text: 'b', correct: false, index: 2 },
            ],
          },
        ],
      },
    );
    activityId = created.body.activity._id;
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await mongo?.stop();
  });

  it.each([
    ['GET', '/games'],
    ['GET', '/games/pending'],
    ['GET', '/games/class/aaaaaaaaaaaaaaaaaaaaaaaa'],
    ['POST', '/games'],
    ['PUT', '/games/ABC234'],
    ['PUT', '/games/ABC234/gradable'],
    ['DELETE', '/games/ABC234'],
    ['POST', '/games/ABC234/join'],
    ['POST', '/games/ABC234/here'],
    ['POST', '/games/ABC234/leave'],
    ['POST', '/games/ABC234/answer'],
    ['POST', '/games/ABC234/close'],
  ])('should ask for a session in %s %s', async (method, path) => {
    expect((await as('', method, path)).status).toBe(401);
  });

  it('should create a game with the data of the server', async () => {
    const code = await create({
      status: { organizer: people.biel.id, closed: true },
      info: { activityTitle: 'Other' },
      groupScores: { participants: 9 },
    });
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(game(code)).toMatchObject({
      title: 'A game for all',
      info: { activityId, activityTitle: 'Cats', type: 'best_option' },
      status: { organizer: people.anna.id, closed: false, maxTime: 300 },
      players: [{ userId: people.biel.id, userAlias: 'biel_1', online: false }],
      groupScores: { participants: 0, leaderboard: [] },
    });
    const mine = await as('anna', 'GET', '/games');
    expect(mine.body.map(({ id }: Game & { id: string }) => id)).toContain(
      code,
    );
    expect((await as('biel', 'GET', '/games')).body).toEqual([]);
  });

  it.each([
    [{ title: 'Short' }, 400],
    [{ start: 'tomorrow' }, 400],
    [{ start: '2030-01-01T10:00' }, 400],
    [{ start: '2020-01-01T10:00:00Z' }, 400],
    [{ maxTime: -1 }, 400],
    [{ maxTime: 1.5 }, 400],
    [{ players: ['somebody'] }, 400],
    [{ players: { $ne: 1 } }, 400],
    [{ activityId: { $ne: 1 } }, 400],
    [{ activityId: 'a'.repeat(24) }, 404],
  ])('should not create a game with %j', async (changes, status) => {
    const before = store.games.size;
    const { status: found } = await as(
      'anna',
      'POST',
      '/games',
      input(changes),
    );
    expect(found).toBe(status);
    expect(store.games.size).toBe(before);
  });

  it('should invite a class, whose students see its games', async () => {
    const { body } = await as('anna', 'POST', '/classes', { name: '3r B' });
    await as('biel', 'POST', '/classes/join', { code: body.code });
    const path = `/games/class/${body._id}`;
    const ofClass = { classId: body._id, players: undefined };
    const later = await create({ ...ofClass, start: inSeconds(600) });
    const code = await create(ofClass);
    await create();
    expect(game(code)!.players.map(({ userId }) => userId)).toEqual([
      people.biel.id,
    ]);
    game(later)!.status.closed = true;
    for (const who of ['anna', 'biel']) {
      expect((await as(who, 'GET', path)).body).toMatchObject([
        { code, title: 'A game for all', activityTitle: 'Cats', closed: false },
        { code: later, closed: true },
      ]);
    }
    expect(JSON.stringify((await as('biel', 'GET', path)).body)).not.toContain(
      'biel_1',
    );
    // Neither others nor for the classes of others
    expect((await as('carla', 'GET', path)).status).toBe(404);
    expect((await as('anna', 'GET', '/games/class/x')).status).toBe(404);
    const other = await as('biel', 'POST', '/games', input(ofClass));
    expect(other.status).toBe(404);
    // Changing the class changes who is invited.
    await as('anna', 'PUT', `/games/${code}`, input({ players: [] }));
    expect(game(code)!.players).toEqual([]);
    expect((await as('biel', 'GET', path)).body).toHaveLength(1);
  });

  it('should report the marks of a class with its games', async () => {
    const { body } = await as('anna', 'POST', '/classes', {
      name: '3r B',
      course: '2026-2027',
    });
    const path = `/classes/${body._id}`;
    await as('biel', 'POST', '/classes/join', { code: body.code });
    await as('anna', 'PUT', `${path}/activities`, { activities: [activityId] });
    const alone = { gradable: true };
    expect((await as('anna', 'POST', '/games', input(alone))).status).toBe(400);
    const ofClass = { classId: body._id, players: undefined };
    const code = await create({ ...ofClass, title: 'The exam', ...alone });
    const next = await create({ ...ofClass, ...alone });
    startAt(code, -10);
    await join('biel', code);
    await answer('biel', code, 0);
    startAt(code, -400);
    await as('anna', 'POST', `/games/${code}/close`);

    expect((await as('biel', 'GET', `${path}/report`)).status).toBe(404);
    const report = async () => (await as('anna', 'GET', `${path}/report`)).body;
    const made = await report();
    expect(made).toMatchObject({
      name: '3r B',
      course: '2026-2027',
      teacher: 'anna_1',
      counted: 1,
      average: 10,
      students: [{ alias: 'biel_1', grade: 10, done: 1 }],
    });
    expect(made.items).toMatchObject([
      { kind: 'activity', title: 'Cats', gradable: false, done: 0 },
      { kind: 'game', title: 'The exam', gradable: true, average: 10 },
      { kind: 'game', id: next, pending: true, done: 0 },
    ]);
    expect(JSON.stringify(made)).not.toMatch(/email|password/);

    const change = (who: string, gradable: unknown) =>
      as(who, 'PUT', `/games/${code}/gradable`, { gradable });
    expect((await change('biel', false)).status).toBe(404);
    expect((await change('anna', 'no')).status).toBe(400);
    expect((await change('anna', false)).status).toBe(204);
    expect(await report()).toMatchObject({ counted: 0, average: null });
    const listed = await as('anna', 'GET', `/games/class/${body._id}`);
    expect(listed.body[1]).toMatchObject({ code, gradable: false });
    expect(listed.body[1].assigned).toMatch(/^20/);
    for (const id of [code, next]) await as('anna', 'DELETE', `/games/${id}`);
    await as('anna', 'DELETE', path);
  });

  it('should play the activities that are not for everybody', async () => {
    const path = `/activities/${activityId}`;
    const change = (visibility: string) =>
      as('anna', 'PUT', `/activities/best-option-activities/${activityId}`, {
        visibility,
      });
    const code = await create({ start: inSeconds(60), players: [] });
    await join('carla', code);
    await change('classes');
    const seen = async (who: string) => (await as(who, 'GET', path)).status;
    const carla = { game: code, user: people.carla.id };
    const from = (seconds: number) =>
      model('players').updateMany(carla, { from: inSeconds(seconds) });
    await model('players').deleteMany({ ...carla, game: { $ne: code } });
    expect(await seen('carla')).toBe(404);
    await from(5);
    expect(await seen('carla')).toBe(200);
    expect((await as('biel', 'POST', '/games', input())).status).toBe(404);
    expect((await as('anna', 'POST', '/games', input())).status).toBe(201);
    await change('public');
    await as('anna', 'DELETE', `/games/${code}`);
  });

  it('should say which games somebody can play', async () => {
    const pending = async (who: string) => {
      const { body } = await as(who, 'GET', '/games/pending');
      expect(Math.abs(body.now - Date.now())).toBeLessThan(5_000);
      return body.games.map(({ code }: { code: string }) => code);
    };
    await model('players').deleteMany({});
    const later = await create({ start: inSeconds(600) });
    const code = await create();
    expect(await pending('biel')).toEqual([code, later]);
    const { body } = await as('biel', 'GET', '/games/pending');
    expect(Object.keys(body.games[0]).sort()).toEqual(
      ['activityTitle', 'code', 'maxTime', 'start', 'title'].sort(),
    );
    // Not those of other people, until coming in with the code.
    expect(await pending('carla')).toEqual([]);
    await join('carla', code);
    expect(await pending('carla')).toEqual([code]);
    game(later)!.status.closed = true;
    await as('anna', 'DELETE', `/games/${code}`);
    expect(await pending('biel')).toEqual([]);
  });

  it('should let only the organizer change or delete a game', async () => {
    const code = await create();
    const change = (who: string) =>
      as(who, 'PUT', `/games/${code}`, input({ title: 'Another title' }));
    expect((await change('biel')).status).toBe(404);
    expect((await as('biel', 'DELETE', `/games/${code}`)).status).toBe(404);
    expect(game(code)!.title).toBe('A game for all');
    expect((await change('anna')).status).toBe(204);
    expect(game(code)!.title).toBe('Another title');
    expect((await as('anna', 'DELETE', `/games/${code}`)).status).toBe(204);
    expect(game(code)).toBeUndefined();
  });

  it.each(['ZZZZZZ', 'abc', 'a%2Fb', '..%2Fusers', 'ABC234%2Fx%2Fy'])(
    'should not find the game %s',
    async (code) => {
      for (const action of ['join', 'close']) {
        const path = `/games/${code}/${action}`;
        expect((await as('anna', 'POST', path)).status).toBe(404);
      }
    },
  );

  it('should connect who asks for it, whatever the request says', async () => {
    const code = await create();
    const path = `/games/${code}`;
    const { body } = await as('carla', 'POST', `${path}/join`, {
      userId: people.biel.id,
      alias: 'Other',
    });
    expect(body.answered).toBe(false);
    expect(Math.abs(body.now - Date.now())).toBeLessThan(5_000);
    expect(online(code)).toEqual(['carla']);
    await as('biel', 'POST', `${path}/leave`, { userId: people.carla.id });
    expect(online(code)).toEqual(['carla']);
    await as('carla', 'POST', `${path}/leave`);
    expect(online(code)).toEqual([]);
    // Coming back
    await as('carla', 'POST', `${path}/here`);
    expect(online(code)).toEqual(['carla']);
  });

  it('should connect all those who arrive at the same time', async () => {
    const code = await create();
    const before = store.changes;
    const arrivals = [1, 2, 3, 4].flatMap(() => Object.keys(people));
    await Promise.all(arrivals.map((who) => join(who, code)));
    await until(() => online(code).length === 3);
    // One tells it for all of them.
    expect(store.changes - before).toBeLessThan(arrivals.length / 2);
    expect(online(code).sort()).toEqual(['anna', 'biel', 'carla']);
  });

  it('should have place for a whole class and its teacher', async () => {
    const code = await create();
    const seats = (from: number, to: number) =>
      Array.from({ length: to - from }, (_, n) => ({
        game: code,
        user: `guest ${from + n}`,
        alias: 'guest',
        avatar: '',
        online: false,
      }));
    // Biel is invited.
    await model(PLAYERS).insertMany(seats(1, 49));
    expect((await join('carla', code)).status).toBeLessThan(300);
    expect((await join('anna', code)).status).toBeLessThan(300);
    expect((await join('biel', code)).status).toBeLessThan(300);
    await model(PLAYERS).deleteOne({ game: code, user: people.carla.id });
    await model(PLAYERS).insertMany(seats(49, 50));
    expect(await join('carla', code)).toMatchObject({
      status: 409,
      body: { message: 'This game is full' },
    });
    expect((await join('anna', code)).status).toBeLessThan(300);
  });

  it('should tell the others only what changes', async () => {
    const code = await create();
    await join('anna', code);
    const before = store.changes;
    await as('anna', 'POST', `/games/${code}/here`);
    await as('anna', 'POST', `/games/${code}/here`);
    expect(store.changes).toBe(before);
  });

  it('should disconnect who gives no signs of life', async () => {
    const code = await create();
    await join('anna', code);
    await join('biel', code);
    await model('players').updateOne(
      { game: code, user: people.biel.id },
      { $set: { seen: new Date(Date.now() - SILENT_AFTER - 1000) } },
    );
    await as('anna', 'POST', `/games/${code}/here`);
    expect(online(code)).toEqual(['anna']);
  });

  it('should mark the answers itself, only while playing', async () => {
    const code = await create();
    await join('biel', code);
    expect((await answer('biel', code, 0)).status).toBe(409);
    startAt(code, -10);
    expect((await answer('carla', code, 0)).status).toBe(403);
    const first = await answer('biel', code, 1, {
      seconds: 80_000,
      points: 999,
      correct: 9,
      activityId: 'a'.repeat(24),
      game: false,
    });
    expect(first.body).toEqual({ points: 0, maxPoints: 5, repeated: false });
    // It can not be changed.
    const second = await answer('biel', code, 0);
    expect(second.body).toEqual({ points: 0, maxPoints: 5, repeated: true });
    expect((await join('biel', code)).body.answered).toBe(true);
    const saved = await model('results').find({ gameCode: code });
    expect(saved).toMatchObject([
      { user: people.biel.id, activity: activityId, game: true, points: 0 },
    ]);
    expect(saved[0].seconds).toBeLessThan(15);
    // Nobody can see it until the end.
    expect(game(code)!.groupScores.leaderboard).toEqual([]);
    startAt(code, -400);
    await join('carla', code);
    expect((await answer('carla', code, 0)).status).toBe(403);
  });

  it('should keep one answer when it is sent twice at once', async () => {
    const code = await create();
    await join('biel', code);
    startAt(code, -10);
    const both = await Promise.all([0, 1].map((o) => answer('biel', code, o)));
    expect(both.map(({ body }) => body.repeated).sort()).toEqual([false, true]);
    expect(both[0].body.points).toBe(both[1].body.points);
  });

  it('should close a game when its time is over, and not before', async () => {
    const code = await create();
    await Promise.all(['anna', 'biel', 'carla'].map((who) => join(who, code)));
    const close = async () =>
      (await as('carla', 'POST', `/games/${code}/close`)).body.closed;
    expect(await close()).toBe(false);
    startAt(code, -10);
    await answer('anna', code, 1);
    await answer('biel', code, 0);
    expect(await close()).toBe(false);
    // Carla has not answered and may still do it.
    startAt(code, -301);
    expect(await close()).toBe(false);
    startAt(code, -311);
    const before = store.closings;
    await Promise.all([close(), close(), close(), close()]);
    expect(await close()).toBe(true);
    expect(store.closings - before).toBe(1);
    expect(game(code)!.status.closed).toBe(true);
    expect(game(code)!.groupScores).toMatchObject({
      participants: 3,
      average: { correct: 50, incorrect: 50 },
      leaderboard: [
        { userAlias: 'biel_1', points: 5 },
        { userAlias: 'anna_1', points: 0 },
      ],
    });
    expect((await answer('carla', code, 0)).status).toBe(409);
  });

  it('should close at once when all have answered after the time', async () => {
    const code = await create();
    await join('anna', code);
    startAt(code, -301);
    expect((await answer('anna', code, 0)).status).toBe(200);
    expect(game(code)!.status.closed).toBe(true);
  });

  it('should close a game without a limit when nobody is left', async () => {
    const code = await create({ maxTime: 0 });
    await join('anna', code);
    await join('biel', code);
    startAt(code, -10);
    await answer('anna', code, 0);
    expect(game(code)!.status.closed).toBe(false);
    await as('biel', 'POST', `/games/${code}/leave`);
    expect(game(code)!.status.closed).toBe(true);
  });

  it('should keep the solutions from the players until the end', async () => {
    const own = await as('anna', 'POST', '/activities/best-option-activities', {
      title: 'Only for this game',
      language: 'ca',
      text: '<p>One two three</p>',
      keywords: [],
      scores: { scorePerQuestion: 5, timeToComplete: 0 },
      questions: [
        {
          id: '1',
          position: 6,
          options: [
            { text: 'a', correct: true, index: 1 },
            { text: 'b', correct: false, index: 2 },
          ],
        },
      ],
    });
    const id = own.body.activity._id;
    const solutions = async (who: string) =>
      (await as(who, 'GET', `/activities/${id}/solutions`)).status;
    const practise = async (who: string) =>
      (await as(who, 'POST', '/results', { activityId: id, seconds: 1 }))
        .status;
    // The start is also in the documents of the players.
    const begin = async (code: string) => {
      startAt(code, -10);
      await model('players').updateMany(
        { game: code },
        { $set: { from: new Date(Date.now() - 10_000) } },
      );
    };

    const code = await create({ activityId: id, players: [] });
    await join('biel', code);
    expect(await solutions('biel')).toBe(200);
    await begin(code);
    expect(await solutions('biel')).toBe(409);
    expect(await practise('biel')).toBe(409);
    // It could be a player without the session.
    expect(await solutions('')).toBe(403);
    // Who is not in the game, and the author.
    expect(await solutions('carla')).toBe(200);
    expect(await practise('carla')).toBe(201);
    expect(await solutions('anna')).toBe(200);
    // Leaving is not enough.
    await as('biel', 'POST', `/games/${code}/leave`);
    expect(await solutions('biel')).toBe(409);
    await join('biel', code);
    expect((await answer('biel', code, 0)).body.points).toBe(5);
    expect(await solutions('biel')).toBe(409);
    startAt(code, -301);
    await as('biel', 'POST', `/games/${code}/close`);
    expect(game(code)!.status.closed).toBe(true);
    expect(await solutions('biel')).toBe(200);
    expect(await practise('biel')).toBe(201);
    expect(await solutions('')).toBe(200);
  });

  it('should start again when it is edited, and keep the progress', async () => {
    const code = await create();
    await join('biel', code);
    startAt(code, -10);
    await answer('biel', code, 0);
    const results = model('results');
    const total = await results.countDocuments({ user: people.biel.id });
    await as('anna', 'PUT', `/games/${code}`, input());
    expect((await join('biel', code)).body.answered).toBe(false);
    startAt(code, -10);
    expect((await answer('biel', code, 0)).body.repeated).toBe(false);
    await as('anna', 'DELETE', `/games/${code}`);
    expect(await results.countDocuments({ gameCode: code })).toBe(0);
    expect(await results.countDocuments({ user: people.biel.id })).toBe(
      total + 1,
    );
  });
});
