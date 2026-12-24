import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server-core';

/* The whole API, with a real MongoDB that only lives during the tests */
describe('API', () => {
  let app: INestApplication;
  let mongo: MongoMemoryServer;
  let url: string;
  let token: string;
  let userId: string;

  const PASSWORD = 'a password';
  const USER = {
    alias: 'anna',
    avatar: '',
    activeGroups: [],
    roles: ['teacher'],
    likedActivities: [],
    preferences: { language: 'ca' },
    email: 'anna@example.test',
    password: PASSWORD,
  };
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
    userId = (await call('POST', '/users', USER)).body.user._id;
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
  ])('should ask for a session in %s %s', async (method, path) => {
    token = '';
    expect(
      (await call(method, path, method === 'PUT' ? {} : undefined)).status,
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
    await call('PUT', `/users/${userId}`, { password: PASSWORD });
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
    const root = '/activities/select-text-activities';
    const created = await call('POST', root, {
      type: 'best_option',
      title: 'A title',
      author: userId,
      language: 'ca',
      text: 'text',
      keywords: ['cats'],
      questions: [],
    });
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
    const RECORD = { _id: 'b'.repeat(24), activitiesRecord: [] };
    const path = `/records/${RECORD._id}`;
    expect((await call('GET', path)).status).toBe(404);
    expect((await call('POST', '/records', RECORD)).status).toBe(201);
    expect((await call('POST', '/records', RECORD)).status).toBe(400);
    expect((await call('GET', path)).status).toBe(200);
    expect((await call('PUT', path, { activitiesRecord: [] })).status).toBe(
      200,
    );
    expect((await call('DELETE', path)).status).toBe(200);
    expect((await call('DELETE', path)).status).toBe(400);
  });
});
