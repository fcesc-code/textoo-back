import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getConnectionToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';

/* The whole API, with a real MongoDB that only lives during the tests */
describe('API', () => {
  let app: INestApplication;
  let mongo: MongoMemoryServer;
  let url: string;
  let token: string;
  let userId: string;
  let otherId: string;
  let otherToken: string;

  const PASSWORD = 'a password';
  const USER = {
    alias: 'anna1',
    avatar: '',
    activeGroups: [],
    roles: ['teacher'],
    likedActivities: [],
    preferences: { language: 'ca' },
    email: 'anna@example.test',
    password: PASSWORD,
  };
  const OTHER = { ...USER, alias: 'berta', email: 'berta@example.test' };
  const ACTIVITY = {
    type: 'best_option',
    title: 'A title',
    language: 'ca',
    text: 'text',
    keywords: ['cats'],
    questions: [],
  };
  const ACTIVITIES = '/activities/select-text-activities';
  const UNKNOWN = 'a'.repeat(24);

  const call = async (method: string, path: string, body?: any) => {
    const response = await fetch(url + path, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };
  const login = (password: string) =>
    call('POST', '/auth', { email: USER.email, password });

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    for (const name of ['ACTIVITIES', 'GROUPS', 'USERS', 'RECORDS']) {
      process.env[`DB_${name}_KEYS`] = mongo.getUri('test');
    }
    // It reads the addresses above when it is loaded.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { AppModule } = require('./app.module');
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    // The indexes are built in the background.
    for (const name of ['activities', 'groups', 'users', 'records']) {
      const { models } = app.get(getConnectionToken(name));
      await Promise.all(Object.values<any>(models).map((m) => m.init()));
    }
    userId = (await call('POST', '/users', USER)).body.user._id;
    otherId = (await call('POST', '/users', OTHER)).body.user._id;
    otherToken = (await call('POST', '/auth', OTHER)).body.accessToken;
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await mongo?.stop();
  });

  beforeEach(async () => {
    token = (await login(PASSWORD)).body.accessToken;
  });

  it('should log in only with the right password', async () => {
    expect(token).toBeTruthy();
    expect((await login('wrong')).status).toBe(401);
  });

  it.each([
    ['GET', '/users/all'],
    ['GET', `/users/${UNKNOWN}`],
    ['PUT', `/users/${UNKNOWN}`],
    ['DELETE', `/users/${UNKNOWN}`],
    ['GET', '/groups/all'],
    ['GET', `/activities/${UNKNOWN}`],
    ['GET', `/records/${UNKNOWN}`],
    ['POST', '/groups'],
    ['POST', '/records'],
    ['POST', '/activities/select-text-activities'],
  ])('should ask for a session in %s %s', async (method, path) => {
    token = '';
    expect(
      (await call(method, path, method.startsWith('P') ? {} : undefined))
        .status,
    ).toBe(401);
  });

  it('should never send the passwords', async () => {
    const answers = [
      await call('GET', '/users/all'),
      await call('GET', `/users/${userId}`),
      await call('PUT', `/users/${userId}`, { avatar: 'new' }),
    ];
    const created = await call('POST', '/users', {
      ...USER,
      alias: 'temporary',
      email: 'temporary@example.test',
    });
    answers.push(created);
    const session = await call('POST', '/auth', {
      email: 'temporary@example.test',
      password: PASSWORD,
    });
    token = session.body.accessToken;
    answers.push(await call('DELETE', `/users/${created.body.user._id}`));
    for (const { status, body } of answers) {
      expect(status).toBeLessThan(300);
      expect(JSON.stringify(body)).not.toContain('password');
      expect(JSON.stringify(body)).not.toContain('$2b$');
    }
  });

  it('should keep the password when the profile is saved', async () => {
    const changes = { avatar: 'other', password: '' };
    const { body } = await call('PUT', `/users/${userId}`, changes);
    expect(body.user.avatar).toBe('other');
    expect((await login(PASSWORD)).status).toBe(201);
  });

  it('should hash a new password', async () => {
    await call('PUT', `/users/${userId}`, { password: 'new password' });
    expect((await login(PASSWORD)).status).toBe(401);
    expect((await login('new password')).status).toBe(201);
    // The session of before is closed, also for whoever had stolen it.
    expect((await call('GET', `/users/${userId}`)).status).toBe(401);
    token = (await login('new password')).body.accessToken;
    await call('PUT', `/users/${userId}`, { password: PASSWORD });
  });

  it('should not reach the account of someone else', async () => {
    const path = `/users/${otherId}`;
    const changes = { password: 'my password' };
    expect((await call('GET', path)).status).toBe(403);
    expect((await call('PUT', path, changes)).status).toBe(403);
    expect((await call('DELETE', path)).status).toBe(403);
    expect((await call('POST', '/auth', OTHER)).status).toBe(201);
  });

  it('should show only the alias and the avatar of the others', async () => {
    const { body } = await call('GET', '/users/all');
    expect(body.length).toBe(2);
    for (const user of body) {
      expect(Object.keys(user).sort()).toEqual(['_id', 'alias', 'avatar']);
    }
  });

  it('should not let people choose their role', async () => {
    const path = `/users/${userId}`;
    expect((await call('GET', path)).body.roles).toEqual(['1']);
    await call('PUT', path, { roles: ['0'], sessionVersion: 9 });
    expect((await call('GET', path)).body.roles).toEqual(['1']);
  });

  it('should keep what is not in the changes', async () => {
    const path = `/users/${userId}`;
    const before = (await call('GET', path)).body;
    expect(
      (await call('PUT', path, { avatar: 'last', email: null })).status,
    ).toBe(200);
    expect((await call('GET', path)).body).toMatchObject({
      alias: before.alias,
      email: before.email,
      preferences: { language: 'ca' },
      avatar: 'last',
    });
  });

  it.each([
    ['an invalid email', { email: 'nothing' }],
    ['a short password', { password: 'short' }],
    ['no password', { password: undefined }],
    ['an empty alias', { alias: '      ' }],
    ['an operator', { email: { $ne: null } }],
    ['an unknown language', { preferences: { language: 'xx' } }],
  ])('should not register with %s', async (_, wrong) => {
    const user = { ...USER, alias: 'someone', email: 's@example.test' };
    const answer = await call('POST', '/users', { ...user, ...wrong });
    expect(answer.status).toBe(400);
  });

  it('should not save an empty profile', async () => {
    const empty = { alias: '', email: '', avatar: '' };
    expect((await call('PUT', `/users/${userId}`, empty)).status).toBe(400);
    expect((await login(PASSWORD)).status).toBe(201);
  });

  it.each([
    [{ email: { $ne: null }, password: PASSWORD }],
    [[{ email: { $ne: null }, password: PASSWORD }]],
    [{ email: USER.email }],
    [undefined],
  ])('should log in only with texts: %j', async (credentials) => {
    expect((await call('POST', '/auth', credentials)).status).toBe(400);
  });

  it('should register only once with two requests at the same time', async () => {
    const twin = { ...USER, alias: 'twins', email: 'twins@example.test' };
    const answers = await Promise.all([
      call('POST', '/users', twin),
      call('POST', '/users', twin),
    ]);
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 400]);
  });

  it('should not take the alias of someone else', async () => {
    const changes = { alias: OTHER.alias };
    expect((await call('PUT', `/users/${userId}`, changes)).status).toBe(400);
  });

  it('should stop after too many wrong passwords', async () => {
    const attempt = (password: string) =>
      call('POST', '/auth', { email: 'berta@example.test', password });
    for (let i = 0; i < 10; i++) {
      expect((await attempt('wrong')).status).toBe(401);
    }
    expect((await attempt('wrong')).status).toBe(429);
    expect((await attempt(PASSWORD)).status).toBe(429);
    expect((await login(PASSWORD)).status).toBe(201);
  });

  it('should change only the own groups and activities', async () => {
    const mine = token;
    token = otherToken;
    const group = await call('POST', '/groups', { alias: 'g2', owner: userId });
    const activity = await call('POST', ACTIVITIES, {
      ...ACTIVITY,
      author: userId,
    });
    expect(group.body.group.owner).toBe(otherId);
    expect(activity.body.activity.author).toBe(otherId);
    const paths = [
      `/groups/${group.body.group._id}`,
      `${ACTIVITIES}/${activity.body.activity._id}`,
    ];
    token = mine;
    for (const path of paths) {
      expect((await call('PUT', path, {})).status).toBe(403);
      expect((await call('DELETE', path)).status).toBe(403);
    }
    token = otherToken;
    const changes = { author: userId, $set: { author: userId } };
    const changed = await call('PUT', paths[1], changes);
    expect(changed.body.activity.author).toBe(otherId);
    expect(changed.body.activity.title).toBe(ACTIVITY.title);
    for (const path of paths) {
      expect((await call('DELETE', path)).status).toBe(200);
    }
  });

  it('should answer 400 to an id that is not valid', async () => {
    expect((await call('PUT', `${ACTIVITIES}/nothing`, {})).status).toBe(400);
  });

  it('should not execute operators sent in the changes', async () => {
    await call('PUT', `/users/${userId}`, { $unset: { email: '' } });
    const { body } = await call('GET', `/users/${userId}`);
    expect(body.email).toBe(USER.email);
    expect((await login(PASSWORD)).status).toBe(201);
  });

  it('should not repeat aliases or emails', async () => {
    const other = { ...USER, alias: 'other' };
    expect((await call('POST', '/users', USER)).status).toBe(400);
    expect((await call('POST', '/users', other)).status).toBe(400);
  });

  it('should create, change and delete groups', async () => {
    const GROUP = { alias: 'g', name: 'group', users: [], activities: [] };
    const created = await call('POST', '/groups', GROUP);
    expect(created.status).toBe(201);
    expect((await call('POST', '/groups', GROUP)).status).toBe(400);
    const path = `/groups/${created.body.group._id}`;
    expect((await call('GET', path)).body.alias).toBe('g');
    const changed = await call('PUT', path, { alias: 'h' });
    expect(changed.body.group.alias).toBe('h');
    expect((await call('GET', '/groups/all')).body.length).toBe(1);
    expect((await call('DELETE', path)).status).toBe(200);
    expect((await call('GET', '/groups/all')).body.length).toBe(0);
  });

  it('should find, change and delete activities', async () => {
    const root = ACTIVITIES;
    const created = await call('POST', root, ACTIVITY);
    expect(created.status).toBe(201);
    const id = created.body.activity._id;
    const titles = async (path: string) =>
      (await call('GET', `/activities/${path}`)).body.map(({ title }) => title);
    expect(await titles('all')).toEqual(['A title']);
    expect(await titles('byType/best_option')).toEqual(['A title']);
    expect(await titles(`byUser/${userId}`)).toEqual(['A title']);
    expect(await titles('byKeyword/cats')).toEqual(['A title']);
    expect(await titles('byLanguage/ca')).toEqual(['A title']);
    expect(await titles('byLanguage/en')).toEqual([]);
    await call('PUT', `${root}/${id}`, { title: 'Changed' });
    expect((await call('GET', `/activities/${id}`)).body.title).toBe('Changed');
    expect((await call('DELETE', `${root}/${id}`)).status).toBe(200);
    expect(await titles('all')).toEqual([]);
  });

  it('should create, change and delete records', async () => {
    const RECORD = { _id: otherId, activitiesRecord: [] };
    const path = `/records/${userId}`;
    expect((await call('GET', path)).status).toBe(404);
    expect((await call('POST', '/records', RECORD)).status).toBe(201);
    expect((await call('POST', '/records', RECORD)).status).toBe(400);
    expect((await call('GET', `/records/${otherId}`)).status).toBe(403);
    expect((await call('GET', path)).status).toBe(200);
    expect((await call('PUT', path, { activitiesRecord: [] })).status).toBe(
      200,
    );
    expect((await call('DELETE', path)).status).toBe(200);
    expect((await call('DELETE', path)).status).toBe(400);
  });
});
