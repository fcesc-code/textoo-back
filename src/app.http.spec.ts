import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getConnectionToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { AppModule } from './app.module';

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
    title: 'A title',
    language: 'ca',
    text: '<p>One two three</p>',
    keywords: ['cats'],
    scores: { scorePerQuestion: 5, timeToComplete: 0 },
  };
  const QUESTIONS = [
    {
      id: '1',
      position: 6,
      options: [
        { text: 'a', correct: true, index: 1 },
        { text: 'b', correct: false, index: 2 },
      ],
    },
  ];
  const POSITIONS = [{ start: 3, end: 6, index: 1 }];
  const SOLUTIONS = [
    { start: 3, end: 6, providedText: 'One', validSolutions: ['1'] },
  ];
  const BEST_OPTION = { ...ACTIVITY, questions: QUESTIONS };
  const ACTIVITIES = '/activities/best-option-activities';
  const SELECT_TEXT = '/activities/select-text-activities';
  const TRANSFORM_ASPECT = '/activities/transform-aspect-activities';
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
    process.env.MONGODB_URI = mongo.getUri('test');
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
    ['POST', '/account/delete'],
    ['PUT', '/auth/password'],
    ['GET', '/groups/all'],
    ['GET', `/activities/${UNKNOWN}`],
    ['GET', `/records/${UNKNOWN}`],
    ['POST', '/groups'],
    ['POST', '/records'],
    ['POST', '/results'],
    ['GET', '/results/me'],
    ['GET', '/results/authored'],
    ['GET', `/results/authored/${UNKNOWN}`],
    ['POST', '/activities/best-option-activities'],
    ['POST', '/activities/select-text-activities'],
    ['POST', '/activities/transform-aspect-activities'],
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
    answers.push(
      await call('POST', '/account/delete', { currentPassword: PASSWORD }),
    );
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

  it('should change the password and close the other sessions', async () => {
    const change = (currentPassword: string, password: string) =>
      call('PUT', '/auth/password', { currentPassword, password });
    const { status, body } = await change(PASSWORD, 'new password');
    expect(status).toBe(200);
    expect(Object.keys(body).sort()).toEqual(['accessToken', 'userId']);
    expect((await login(PASSWORD)).status).toBe(401);
    expect((await login('new password')).status).toBe(201);
    // The session of before is closed, and the new one is open.
    expect((await call('GET', `/users/${userId}`)).status).toBe(401);
    token = body.accessToken;
    expect((await call('GET', `/users/${userId}`)).status).toBe(200);
    expect((await change('new password', PASSWORD)).status).toBe(200);
    expect((await call('POST', '/auth', OTHER)).status).toBe(201);
  });

  it.each([
    ['a wrong current one', { currentPassword: 'wrong' }, 403],
    ['no current one', { currentPassword: undefined }, 400],
    ['an operator', { currentPassword: { $ne: null } }, 400],
    ['a short one', { password: 'short' }, 400],
    ['a long one', { password: 'a'.repeat(73) }, 400],
    ['the same one', { password: PASSWORD }, 400],
  ])('should not change the password with %s', async (_, wrong, expected) => {
    const passwords = { currentPassword: PASSWORD, password: 'new password' };
    const answer = await call('PUT', '/auth/password', {
      ...passwords,
      ...wrong,
    });
    expect(answer.status).toBe(expected);
    expect((await login(PASSWORD)).status).toBe(201);
    expect((await call('GET', `/users/${userId}`)).status).toBe(200);
  });

  it('should change the password only at its own address', async () => {
    const changes = { avatar: 'mine', password: 'new password' };
    const { body } = await call('PUT', `/users/${userId}`, changes);
    expect(body.user.avatar).toBe('mine');
    expect((await login(PASSWORD)).status).toBe(201);
    expect((await call('GET', `/users/${userId}`)).status).toBe(200);
  });

  it('should not reach the account of someone else', async () => {
    const path = `/users/${otherId}`;
    const changes = { password: 'my password' };
    expect((await call('GET', path)).status).toBe(403);
    expect((await call('PUT', path, changes)).status).toBe(403);
    expect((await call('DELETE', path)).status).toBe(404);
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

  it('should stop after too many wrong current passwords', async () => {
    token = otherToken;
    const attempt = (currentPassword: string) =>
      call('PUT', '/auth/password', { currentPassword, password: 'new one!' });
    for (let i = 0; i < 10; i++) {
      expect((await attempt('wrong')).status).toBe(403);
    }
    expect((await attempt(PASSWORD)).status).toBe(429);
  });

  it('should change only the own groups and activities', async () => {
    const mine = token;
    token = otherToken;
    const group = await call('POST', '/groups', { alias: 'g2', owner: userId });
    const activity = await call('POST', ACTIVITIES, {
      ...BEST_OPTION,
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

  it.each([
    [ACTIVITIES, 'best_option', { questions: QUESTIONS }],
    [SELECT_TEXT, 'select_text', { positions: POSITIONS }],
    [TRANSFORM_ASPECT, 'transform_aspect', { questions: SOLUTIONS }],
  ])('should keep what is of its type in %s', async (root, type, own) => {
    const sent = { ...ACTIVITY, ...own, type: 'order_elements' };
    const created = await call('POST', root, sent);
    expect(created.status).toBe(201);
    const { _id, timestamps } = created.body.activity;

    const changed = await call('PUT', `${root}/${_id}`, own);
    expect(changed.status).toBe(200);
    const { body } = await call('GET', `/activities/${_id}`);
    expect(body).toMatchObject({ ...ACTIVITY, ...own, type, author: userId });
    expect(body.timestamps.created).toBe(timestamps.created);
    expect(body.timestamps.modified > timestamps.modified).toBe(true);

    // The other addresses do not know it.
    for (const other of [ACTIVITIES, SELECT_TEXT, TRANSFORM_ASPECT]) {
      if (other === root) continue;
      const path = `${other}/${_id}`;
      expect((await call('PUT', path, { title: 'x' })).status).toBe(404);
      expect((await call('DELETE', path)).status).toBe(404);
    }
    expect((await call('DELETE', `${root}/${_id}`)).status).toBe(200);
    expect((await call('GET', `/activities/${_id}`)).status).toBe(404);
  });

  it('should refuse an activity that could not be played', async () => {
    const [question] = QUESTIONS;
    const wrong = [
      { questions: [] },
      { questions: undefined },
      { questions: [{ ...question, position: 500 }] },
      { questions: [{ ...question, position: 1 }] },
      { questions: [{ ...question, position: '6' }] },
      { questions: [{ ...question, options: [] }] },
      { questions: [{ ...question, options: [{ text: 'a' }] }] },
      { scores: { scorePerQuestion: 'five', timeToComplete: 0 } },
      { text: '' },
    ];
    for (const changes of wrong) {
      const sent = { ...BEST_OPTION, ...changes };
      expect((await call('POST', ACTIVITIES, sent)).status).toBe(400);
    }
    expect((await call('GET', '/activities/all')).body).toEqual([]);
  });

  it('should not leave a question out of the text after a change', async () => {
    const created = await call('POST', ACTIVITIES, BEST_OPTION);
    const { _id } = created.body.activity;
    const path = `${ACTIVITIES}/${_id}`;
    for (const changes of [
      { text: 'One' },
      { text: null },
      { questions: null },
      { questions: [] },
    ]) {
      expect((await call('PUT', path, changes)).status).toBe(400);
    }
    const { body } = await call('GET', `/activities/${_id}`);
    expect(body.text).toBe(ACTIVITY.text);
    expect((await call('DELETE', path)).status).toBe(200);
  });

  it('should find, change and delete activities', async () => {
    const root = ACTIVITIES;
    const created = await call('POST', root, BEST_OPTION);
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

  it('should correct the answers and show the progress', async () => {
    const created = await call('POST', ACTIVITIES, BEST_OPTION);
    const activityId = created.body.activity._id;
    const play = (choices: any, changes = {}) =>
      call('POST', '/results', {
        activityId,
        seconds: 30,
        choices,
        ...changes,
      });
    expect((await call('GET', '/results/me')).body.totals.played).toBe(0);

    const wrong = await play([{ question: '1', option: 1 }], { correct: 9 });
    expect(wrong.status).toBe(201);
    expect(wrong.body).toEqual({
      correct: 0,
      incorrect: 1,
      unanswered: 0,
      points: 0,
      maxPoints: 5,
    });
    const { stuck } = (await call('GET', '/results/me')).body;
    expect(stuck).toMatchObject([{ question: '1', given: 'b', failed: 1 }]);
    expect((await play([{ question: '1', option: 0 }])).body.points).toBe(5);

    const mine = (await call('GET', '/results/me')).body;
    expect(mine.totals).toMatchObject({ played: 2, accuracy: 50, seconds: 60 });
    expect(mine.weeks.length).toBe(12);
    expect(mine.weeks[11].played).toBe(2);
    expect(mine.activities[0]).toMatchObject({ first: 0, last: 100 });
    expect(mine.recent[0]).toMatchObject({ accuracy: 100, title: 'A title' });
    expect(mine.types).toMatchObject([{ type: 'best_option', played: 2 }]);
    expect(mine.stuck).toEqual([]);

    for (const changes of [
      { activityId: 'nothing' },
      { activityId: { $ne: null } },
      { seconds: -1 },
      { choices: [{ question: '1', option: 'a' }] },
    ]) {
      expect((await play([], changes)).status).toBe(400);
    }
    expect((await play([], { activityId: UNKNOWN })).status).toBe(404);

    const own = token;
    token = otherToken;
    expect((await call('GET', '/results/me')).body.totals.played).toBe(0);
    token = own;
    await call('DELETE', `${ACTIVITIES}/${activityId}`);
    // The progress stays when the activity is deleted.
    expect((await call('GET', '/results/me')).body.totals.played).toBe(2);
  });

  it('should show to the authors how others do', async () => {
    const created = await call('POST', ACTIVITIES, BEST_OPTION);
    const activityId = created.body.activity._id;
    const play = (option: number) =>
      call('POST', '/results', {
        activityId,
        seconds: 30,
        choices: [{ question: '1', option }],
      });
    const own = token;
    // The tests of the author do not count.
    await play(0);
    token = otherToken;
    await play(1);
    await play(1);
    await play(0);
    const path = `/results/authored/${activityId}`;
    expect((await call('GET', path)).status).toBe(404);
    expect((await call('GET', '/results/authored')).body.activities).toEqual(
      [],
    );

    token = own;
    const all = await call('GET', '/results/authored?days=30');
    expect(all.body).toMatchObject({ people: 1, totals: { played: 3 } });
    expect(all.body.weeks.length).toBe(5);
    expect(all.body.hardest[0]).toMatchObject({ activity: activityId });
    expect(JSON.stringify(all.body)).not.toContain('user');
    const one = (await call('GET', path)).body;
    expect(one.title).toBe('A title');
    expect(one.questions).toMatchObject([
      { right: 'a', accuracy: 33.3, mistakes: [{ given: 'b', times: 2 }] },
    ]);
    expect((await call('GET', '/results/authored?days=no')).status).toBe(400);
    expect((await call('GET', '/results/authored/no')).status).toBe(404);
    await call('DELETE', `${ACTIVITIES}/${activityId}`);
  });

  it('should delete an account and keep the activities without an author', async () => {
    const mine = token;
    const LEAVER = { ...USER, alias: 'leaver', email: 'leaver@example.test' };
    const created = await call('POST', '/users', LEAVER);
    const leaverId = created.body.user._id;
    token = (await call('POST', '/auth', LEAVER)).body.accessToken;
    const leaving = token;
    const theirs = (await call('POST', ACTIVITIES, BEST_OPTION)).body.activity;
    await call('POST', '/records', { activitiesRecord: [] });
    await call('POST', '/results', { activityId: theirs._id, seconds: 1 });
    const users = [leaverId, userId];
    const owned = await call('POST', '/groups', { alias: 'owned', users });
    token = mine;
    const other = (
      await call('POST', SELECT_TEXT, { ...ACTIVITY, positions: POSITIONS })
    ).body.activity;
    const joined = await call('POST', '/groups', { alias: 'joined', users });
    expect(owned.status + joined.status).toBe(402);

    // Not without the right password: everything stays as it was.
    token = leaving;
    const remove = (body: any) => call('POST', '/account/delete', body);
    expect((await remove({ currentPassword: 'wrong' })).status).toBe(403);
    expect((await remove({})).status).toBe(400);
    expect((await remove({ currentPassword: { $ne: 1 } })).status).toBe(400);
    const path = `/activities/${theirs._id}`;
    expect((await call('GET', path)).body.author).toBe(leaverId);

    expect((await remove({ currentPassword: PASSWORD })).status).toBe(200);
    expect((await call('GET', `/users/${leaverId}`)).status).toBe(401);
    expect((await call('POST', '/auth', LEAVER)).status).toBe(401);

    token = mine;
    const { author, ...rest } = theirs;
    const { body } = await call('GET', path);
    expect(author).toBe(leaverId);
    expect(body).toEqual(rest);
    const own = `${ACTIVITIES}/${theirs._id}`;
    expect((await call('PUT', own, { title: 'x' })).status).toBe(403);
    expect((await call('DELETE', own)).status).toBe(403);
    expect((await call('GET', `/activities/${other._id}`)).body.author).toBe(
      userId,
    );
    const group = async ({
      body: {
        group: { _id },
      },
    }: any) => (await call('GET', `/groups/${_id}`)).body;
    expect((await group(owned)).owner).toBeUndefined();
    expect((await group(owned)).users).toEqual([userId]);
    expect((await group(joined)).owner).toBe(userId);
    expect((await group(joined)).users).toEqual([userId]);
    const records = app.get(getConnectionToken('records'));
    const { records: record, results } = records.models;
    expect(await record.countDocuments({ _id: leaverId })).toBe(0);
    expect(await results.countDocuments({ user: leaverId })).toBe(0);
    // The alias and the email are free again.
    expect((await call('POST', '/users', LEAVER)).status).toBe(201);
  });
});
