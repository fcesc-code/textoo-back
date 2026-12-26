import { randomUUID } from 'node:crypto';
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

  /** With all that a new one needs, and different each time. */
  const invent = () => ['Aa', 12, '!', randomUUID()].join('');
  const PASSWORD = invent();
  const NEW_PASSWORD = invent();
  const USER = {
    alias: 'anna1',
    avatar: '',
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
    const { models } = app.get(getConnectionToken());
    await Promise.all(Object.values<any>(models).map((m) => m.init()));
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
    ['GET', `/users/${UNKNOWN}`],
    ['PUT', `/users/${UNKNOWN}`],
    ['POST', '/account/delete'],
    ['PUT', '/auth/password'],
    ['POST', '/results'],
    ['GET', '/results/me'],
    ['GET', '/classes'],
    ['POST', '/classes'],
    ['POST', '/classes/join'],
    ['GET', `/classes/${UNKNOWN}`],
    ['PUT', `/classes/${UNKNOWN}`],
    ['DELETE', `/classes/${UNKNOWN}`],
    ['GET', `/classes/${UNKNOWN}/results`],
    ['GET', `/classes/${UNKNOWN}/report`],
    ['GET', `/classes/${UNKNOWN}/results/${UNKNOWN}`],
    ['PUT', `/classes/${UNKNOWN}/activities`],
    ['DELETE', `/classes/${UNKNOWN}/members/me`],
    ['DELETE', `/classes/${UNKNOWN}/members/${UNKNOWN}`],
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
    const { status, body } = await change(PASSWORD, NEW_PASSWORD);
    expect(status).toBe(200);
    expect(Object.keys(body).sort()).toEqual(['accessToken', 'userId']);
    expect((await login(PASSWORD)).status).toBe(401);
    expect((await login(NEW_PASSWORD)).status).toBe(201);
    // The session of before is closed, and the new one is open.
    expect((await call('GET', `/users/${userId}`)).status).toBe(401);
    token = body.accessToken;
    expect((await call('GET', `/users/${userId}`)).status).toBe(200);
    expect((await change(NEW_PASSWORD, PASSWORD)).status).toBe(200);
    expect((await call('POST', '/auth', OTHER)).status).toBe(201);
  });

  it.each([
    ['a wrong current one', { currentPassword: 'wrong' }, 403],
    ['no current one', { currentPassword: undefined }, 400],
    ['an operator', { currentPassword: { $ne: null } }, 400],
    ['a short one', { password: 'short' }, 400],
    ['a long one', { password: invent().padEnd(73, 'a') }, 400],
    ['the same one', { password: PASSWORD }, 400],
  ])('should not change the password with %s', async (_, wrong, expected) => {
    const passwords = { currentPassword: PASSWORD, password: NEW_PASSWORD };
    const answer = await call('PUT', '/auth/password', {
      ...passwords,
      ...wrong,
    });
    expect(answer.status).toBe(expected);
    expect((await login(PASSWORD)).status).toBe(201);
    expect((await call('GET', `/users/${userId}`)).status).toBe(200);
  });

  it('should change the password only at its own address', async () => {
    const changes = { avatar: 'mine', password: NEW_PASSWORD };
    const { body } = await call('PUT', `/users/${userId}`, changes);
    expect(body.user.avatar).toBe('mine');
    expect((await login(PASSWORD)).status).toBe(201);
    expect((await call('GET', `/users/${userId}`)).status).toBe(200);
  });

  it('should not reach the account of someone else', async () => {
    const path = `/users/${otherId}`;
    const changes = { password: NEW_PASSWORD };
    expect((await call('GET', path)).status).toBe(403);
    expect((await call('PUT', path, changes)).status).toBe(403);
    expect((await call('DELETE', path)).status).toBe(404);
    expect((await call('POST', '/auth', OTHER)).status).toBe(201);
  });

  it('should not list the users', async () => {
    const { status, body } = await call('GET', '/users/all');
    expect(status).toBe(403);
    expect(JSON.stringify(body)).not.toContain('alias');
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
    ['a short password', { password: invent().slice(0, 9) }],
    ['no upper case', { password: invent().toLowerCase() }],
    ['no lower case', { password: invent().toUpperCase() }],
    ['only one digit', { password: invent().replace(/\d/g, 'a') + 1 }],
    ['no symbol', { password: invent().replace(/[^a-z\d]/gi, ' ') }],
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
      call('PUT', '/auth/password', {
        currentPassword,
        password: NEW_PASSWORD,
      });
    for (let i = 0; i < 10; i++) {
      expect((await attempt('wrong')).status).toBe(403);
    }
    expect((await attempt(PASSWORD)).status).toBe(429);
  });

  it('should change only the own activities', async () => {
    const mine = token;
    token = otherToken;
    const activity = await call('POST', ACTIVITIES, {
      ...BEST_OPTION,
      author: userId,
    });
    expect(activity.body.activity.author).toBe(otherId);
    const path = `${ACTIVITIES}/${activity.body.activity._id}`;
    token = mine;
    expect((await call('PUT', path, {})).status).toBe(403);
    expect((await call('DELETE', path)).status).toBe(403);
    token = otherToken;
    const changes = { author: userId, $set: { author: userId } };
    const changed = await call('PUT', path, changes);
    expect(changed.body.activity.author).toBe(otherId);
    expect(changed.body.activity.title).toBe(ACTIVITY.title);
    expect((await call('DELETE', path)).status).toBe(200);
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
    const secret = /correct|positions|validSolutions/;
    for (const path of ['all', _id, `byType/${type}`, `byUser/${userId}`]) {
      const found = await call('GET', `/activities/${path}`);
      expect(found.status).toBe(200);
      expect(JSON.stringify(found.body)).not.toMatch(secret);
    }
    const { body } = await call('GET', `/activities/${_id}/solutions`);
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

  it('should write the errors of the browsers, without who it was', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation();
    const send = (message: unknown) =>
      call('POST', '/site-errors', {
        message,
        stack:
          'at https://site.test/main.js?user=1:2:3 for some.one@mail.test\nrun@https://site.test/a.js:4:5 eyJh.eyJi.c',
        page: '/login?returnUrl=%2Fhome',
        user: 'someone',
      });
    expect((await send('It is\nbroken')).status).toBe(204);
    expect((await send('')).status).toBe(400);
    expect((await send('x'.repeat(301))).status).toBe(400);
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0][0])).toEqual({
      severity: 'ERROR',
      message: 'Site error: It is\nbroken',
      stack:
        'at https://site.test/main.js:2:3 for (email)\nrun@https://site.test/a.js:4:5 (session)',
      page: '/login',
    });
    log.mockRestore();
    const more = await Promise.all(Array.from({ length: 20 }, () => send('y')));
    expect(more.some(({ status }) => status === 429)).toBe(true);
  });

  it('should give in the lists only what they show', async () => {
    const sent = { ...ACTIVITY, questions: SOLUTIONS };
    const created = await call('POST', TRANSFORM_ASPECT, sent);
    const { _id } = created.body.activity;
    const lists = async () => [
      (await call('GET', '/activities/all')).body,
      (await call('GET', `/activities/byUser/${userId}`)).body,
    ];
    for (const [activity, ...others] of await lists()) {
      expect(others).toEqual([]);
      expect(activity).toMatchObject({ _id, title: sent.title });
      expect(activity.author).toBe(userId);
      expect(activity).not.toHaveProperty('text');
      expect(activity).not.toHaveProperty('questions');
    }

    const [listed] = (await call('GET', '/activities/all')).body;
    const { alias } = (await call('GET', `/users/${userId}`)).body;
    expect(listed.authorName).toBe(alias);
    expect(JSON.stringify(listed)).not.toContain('@');

    // As some old ones: only their author can see them, to finish them.
    const { db } = app.get(getConnectionToken());
    await db
      .collection('activities')
      .updateOne(
        { title: sent.title },
        { $unset: { 'questions.0.providedText': 1 } },
      );
    const [all, own] = await lists();
    expect(all).toEqual([]);
    expect(own.length).toBe(1);
    await call('DELETE', `${TRANSFORM_ASPECT}/${_id}`);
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
      (await call('GET', `/activities/${path}`)).body.map(
        (a: { title: string }) => a.title,
      );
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

  it('should let anybody open an activity, but not change it', async () => {
    const created = await call('POST', ACTIVITIES, BEST_OPTION);
    const { _id } = created.body.activity;
    token = '';
    const { status, body } = await call('GET', `/activities/${_id}`);
    expect([status, body.title]).toEqual([200, 'A title']);
    const solved = await call('GET', `/activities/${_id}/solutions`);
    expect(solved.body).toMatchObject({ questions: QUESTIONS });
    for (const path of [UNKNOWN, `${UNKNOWN}/solutions`]) {
      expect((await call('GET', `/activities/${path}`)).status).toBe(404);
    }
    token = 'false';
    expect((await call('GET', `/activities/${_id}/solutions`)).status).toBe(
      200,
    );
    token = '';
    const own = `${ACTIVITIES}/${_id}`;
    expect((await call('PUT', own, { title: 'x' })).status).toBe(401);
    expect((await call('DELETE', own)).status).toBe(401);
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
    expect(mine.activities[0].keywords).toEqual(['cats']);

    // Each language on its own, and all of them.
    const { body } = await call('POST', ACTIVITIES, {
      ...BEST_OPTION,
      language: 'en',
    });
    await play([], { activityId: body.activity._id });
    const of = async (filter: string) =>
      (await call('GET', `/results/me${filter}`)).body;
    expect((await of('')).totals.played).toBe(3);
    const english = await of('?language=en');
    expect(english.totals.played).toBe(1);
    expect(english.languages).toEqual(['ca', 'en']);
    expect((await of('?language=ca')).totals).toEqual(mine.totals);
    expect((await of('?language=ca&language=en')).totals.played).toBe(3);
    expect((await of('?language=es')).activities).toEqual([]);
    expect((await call('GET', '/results/me?language=xx')).status).toBe(400);
    await call('DELETE', `${ACTIVITIES}/${body.activity._id}`);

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
    expect((await call('GET', '/results/me')).body.totals.played).toBe(3);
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

  it('should let a class join with a code and follow its results', async () => {
    const teacher = token;
    const student = otherToken;
    const as = (who: string, method: string, path: string, body?: any) => {
      token = who;
      return call(method, path, body);
    };
    const { body } = await as(teacher, 'POST', ACTIVITIES, BEST_OPTION);
    const activityId = body.activity._id;
    const play = (option: number, id = activityId) =>
      as(student, 'POST', '/results', {
        activityId: id,
        seconds: 30,
        choices: [{ question: '1', option }],
      });
    expect((await as(teacher, 'POST', '/classes', { name: ' ' })).status).toBe(
      400,
    );
    const created = await as(teacher, 'POST', '/classes', { name: ' 3r B ' });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe('3r B');
    const { _id, code } = created.body;
    const path = `/classes/${_id}`;
    const setActivities = (who: string, activities: string[]) =>
      as(who, 'PUT', `${path}/activities`, { activities });
    expect((await setActivities(teacher, [activityId])).status).toBe(204);
    expect((await setActivities(teacher, [UNKNOWN])).status).toBe(400);

    // Before joining, nothing can be seen, and what was played stays private.
    await play(1);
    expect((await as(student, 'GET', path)).status).toBe(404);
    const join = (who: string, value: any) =>
      as(who, 'POST', '/classes/join', { code: value });
    expect((await join(student, { $ne: null })).status).toBe(400);
    expect((await join(student, 'ZZZZZZ')).status).toBe(404);
    expect((await join(teacher, code)).status).toBe(400);
    const people = (size: number) =>
      Array.from({ length: size }, (_, n) => ({
        user: `somebody ${n}`,
        joined: new Date(),
      }));
    const fill = (size: number) =>
      app
        .get(getConnectionToken())
        .models.classes.updateOne({ _id }, { $set: { members: people(size) } });
    await fill(50);
    expect(await join(student, code)).toMatchObject({
      status: 400,
      body: { message: 'The class is full' },
    });
    await fill(49);
    expect((await join(student, code)).status).toBe(200);
    await fill(0);
    const spaced = ` ${code.slice(0, 3)} ${code.slice(3)}`.toLowerCase();
    expect((await join(student, spaced)).body).toEqual({ _id, name: '3r B' });
    expect((await join(student, code)).status).toBe(200);
    const results = async () =>
      (await as(teacher, 'GET', `${path}/results`)).body;
    const before = await results();
    expect(before.students).toMatchObject([{ played: 0, accuracy: null }]);

    await play(1);
    await play(0);
    // Not of the class
    const other = (await as(teacher, 'POST', ACTIVITIES, BEST_OPTION)).body
      .activity._id;
    await play(1, other);
    const after = await results();
    expect(after.students).toMatchObject([
      { played: 2, accuracy: 50, done: 1 },
    ]);
    expect(after.students[0].alias).toBeTruthy();
    expect(JSON.stringify(after)).not.toMatch(/email|password/);
    expect(after.activities).toMatchObject([
      { activity: activityId, people: 1, played: 2 },
    ]);
    expect(after.hardest).toMatchObject([{ right: 'a', incorrect: 1 }]);
    const studentPath = `${path}/results/${after.students[0].user}`;
    const one = (await as(teacher, 'GET', studentPath)).body;
    expect(one).toMatchObject({ className: '3r B', totals: { played: 2 } });
    expect(
      (await as(teacher, 'GET', `${path}/results/${UNKNOWN}`)).status,
    ).toBe(404);

    // What the student can do.
    const mine = (await as(student, 'GET', '/classes')).body;
    expect(mine.teaching).toEqual([]);
    expect(mine.attending).toMatchObject([{ _id, name: '3r B' }]);
    expect(mine.attending[0].code).toBeUndefined();
    const seen = (await as(student, 'GET', path)).body;
    expect(seen.activities).toMatchObject([{ played: 2, last: 100 }]);
    expect(seen.students).toBeUndefined();
    const forbidden: [string, string, any?][] = [
      ['GET', `${path}/results`],
      ['GET', studentPath],
      ['PUT', path, { name: 'Other' }],
      ['PUT', `${path}/activities`, { activities: [] }],
      ['DELETE', path],
      ['DELETE', `${path}/members/${UNKNOWN}`],
    ];
    for (const [method, address, data] of forbidden) {
      expect((await as(student, method, address, data)).status).toBe(404);
    }
    expect((await as(student, 'DELETE', `${path}/members/me`)).status).toBe(
      204,
    );
    expect((await results()).students).toEqual([]);

    // The teacher can remove a student, change the name and delete the class.
    await join(student, code);
    await as(teacher, 'DELETE', `${path}/members/${after.students[0].user}`);
    expect((await as(student, 'GET', path)).status).toBe(404);
    expect((await as(teacher, 'PUT', path, { name: '3r C' })).status).toBe(204);
    expect((await as(teacher, 'GET', '/classes')).body.teaching).toMatchObject([
      { name: '3r C', code, members: 0, activities: 1 },
    ]);
    expect((await as(teacher, 'DELETE', path)).status).toBe(204);
    expect((await as(teacher, 'GET', `${path}/results`)).status).toBe(404);
    await as(teacher, 'DELETE', `${ACTIVITIES}/${activityId}`);
    await as(teacher, 'DELETE', `${ACTIVITIES}/${other}`);
  });

  it('should keep some activities for the classes of their author', async () => {
    const teacher = token;
    const student = otherToken;
    const as = (who: string, method: string, path: string, body?: any) => {
      token = who;
      return call(method, path, body);
    };
    const wrong = { ...BEST_OPTION, visibility: 'nobody' };
    expect((await as(teacher, 'POST', ACTIVITIES, wrong)).status).toBe(400);
    const own = { ...BEST_OPTION, visibility: 'classes' };
    const { activity } = (await as(teacher, 'POST', ACTIVITIES, own)).body;
    const path = `/activities/${activity._id}`;
    const seenBy = async (who: string) => [
      (await as(who, 'GET', path)).status,
      (await as(who, 'GET', `${path}/solutions`)).status,
    ];
    const listed = async (who: string, list: string) =>
      (await as(who, 'GET', `/activities/${list}`)).body.some(
        ({ _id }: { _id: string }) => _id === activity._id,
      );
    const play = () =>
      as(student, 'POST', '/results', {
        activityId: activity._id,
        seconds: 1,
        choices: [{ question: '1', option: 0 }],
      });
    expect(await seenBy(teacher)).toEqual([200, 200]);
    expect(await seenBy(student)).toEqual([404, 404]);
    expect(await seenBy('')).toEqual([404, 404]);
    expect((await play()).status).toBe(404);
    expect(await listed(teacher, `byUser/${userId}`)).toBe(true);
    for (const list of [
      `byUser/${userId}`,
      'all',
      'byType/best_option',
      'byLanguage/ca',
      'byKeyword/cats',
      'byTitle/A title',
    ]) {
      expect(await listed(student, list)).toBe(false);
    }

    // Nobody else can give it to a class.
    const classOf = async (who: string) => {
      const { body } = await as(who, 'POST', '/classes', { name: 'Private' });
      const activities = { activities: [activity._id] };
      const { status } = await as(
        who,
        'PUT',
        `/classes/${body._id}/activities`,
        activities,
      );
      return { ...body, status };
    };
    const theirs = await classOf(student);
    expect(theirs.status).toBe(400);
    const mine = await classOf(teacher);
    expect(mine.status).toBe(204);
    expect(await seenBy(student)).toEqual([404, 404]);
    await as(student, 'POST', '/classes/join', { code: mine.code });
    expect(await seenBy(student)).toEqual([200, 200]);
    expect((await play()).status).toBe(201);

    // Later it can be for everybody.
    const change = (visibility: string) =>
      as(teacher, 'PUT', `${ACTIVITIES}/${activity._id}`, { visibility });
    expect((await change('public')).status).toBe(200);
    expect(await listed('', 'all')).toBe(true);
    expect(await seenBy('')).toEqual([200, 200]);
    // Those who already had it do not keep it.
    await as(student, 'PUT', `/classes/${theirs._id}/activities`, {
      activities: [activity._id],
    });
    await change('classes');
    expect(
      (await as(student, 'GET', `/classes/${theirs._id}/results`)).body
        .activities,
    ).toEqual([]);
    for (const [who, id] of [
      [student, theirs._id],
      [teacher, mine._id],
    ]) {
      await as(who, 'DELETE', `/classes/${id}`);
    }
    await as(teacher, 'DELETE', `${ACTIVITIES}/${activity._id}`);
  });

  it('should say how much an activity is used, and archive it', async () => {
    const author = token;
    const as = (who: string, method: string, path: string, body?: any) => {
      token = who;
      return call(method, path, body);
    };
    const sent = { ...BEST_OPTION, level: 'secondary', variety: 'ca-balearic' };
    for (const wrong of [
      { level: 'primary' },
      { variety: 'ca-other' },
      { variety: 'es-canary' },
    ]) {
      const { status } = await call('POST', ACTIVITIES, { ...sent, ...wrong });
      expect(status).toBe(400);
    }
    const { _id } = (await call('POST', ACTIVITIES, sent)).body.activity;
    const path = `/activities/${_id}`;
    const listed = async (who: string, list = 'all') =>
      (await as(who, 'GET', `/activities/${list}`)).body.find(
        (activity: any) => activity._id === _id,
      );
    const mine = `byUser/${userId}`;
    expect(await listed('')).toMatchObject({
      level: 'secondary',
      variety: 'ca-balearic',
      plays: 0,
      favourites: 0,
      favourite: false,
      archived: false,
    });
    const play = () =>
      as(otherToken, 'POST', '/results', {
        activityId: _id,
        seconds: 1,
        choices: [{ question: '1', option: 1 }],
      });
    await play();
    await play();
    expect((await as('', 'PUT', `${path}/favourite`)).status).toBe(401);
    for (const who of [otherToken, otherToken, author]) {
      expect((await as(who, 'PUT', `${path}/favourite`)).status).toBe(204);
    }
    // The profile can have been open since before.
    await as(otherToken, 'PUT', `/users/${otherId}`, { likedActivities: [] });
    expect(await listed('')).toMatchObject({ plays: 2, favourites: 2 });
    expect((await as(author, 'DELETE', `${path}/favourite`)).status).toBe(204);
    expect(await listed(author)).toMatchObject({
      favourites: 1,
      favourite: false,
    });
    expect((await as(otherToken, 'GET', path)).body).toMatchObject({
      plays: 2,
      favourite: true,
    });

    // As one of before, without the number.
    const { db } = app.get(getConnectionToken());
    const change = (update: object) =>
      db.collection('activities').updateOne({ level: 'secondary' }, update);
    await change({ $unset: { plays: 1, lastUse: 1 } });
    expect(await listed('')).toMatchObject({ plays: 2, archived: false });
    await play();
    expect(await listed('')).toMatchObject({ plays: 3 });

    const old = new Date(Date.now() - 401 * 24 * 60 * 60 * 1000);
    await change({ $set: { lastUse: old } });
    expect(await listed('')).toBeUndefined();
    expect(await listed(otherToken, mine)).toBeUndefined();
    expect((await as(otherToken, 'GET', path)).status).toBe(404);
    expect(await listed(author, mine)).toMatchObject({ archived: true });
    expect((await as(otherToken, 'PUT', `${path}/publish`)).status).toBe(403);
    expect((await as(author, 'PUT', `${path}/publish`)).status).toBe(204);
    expect(await listed('')).toMatchObject({ archived: false });
    await as(author, 'DELETE', `${ACTIVITIES}/${_id}`);
  });

  it('should keep the dates of a class and what counts', async () => {
    const teacher = token;
    const as = (who: string, method: string, path: string, body?: any) => {
      token = who;
      return call(method, path, body);
    };
    const settings = {
      name: '1r B',
      subject: 'Català',
      course: '2026-2027',
      country: 'ES',
    };
    for (const wrong of [
      { course: '2026-2028' },
      { course: '2026' },
      { country: 'Spain' },
    ]) {
      const { status } = await call('POST', '/classes', {
        ...settings,
        ...wrong,
      });
      expect(status).toBe(400);
    }
    const { _id, code } = (await call('POST', '/classes', settings)).body;
    const path = `/classes/${_id}`;
    const ids: string[] = [];
    for (let n = 0; n < 2; n++) {
      ids.push((await call('POST', ACTIVITIES, BEST_OPTION)).body.activity._id);
    }
    const set = (activities: string[], gradable?: string[]) =>
      as(teacher, 'PUT', `${path}/activities`, { activities, gradable });
    expect((await set([ids[0]], [ids[1]])).status).toBe(400);
    expect((await set([ids[0]], [ids[0]])).status).toBe(204);
    // Without saying it, those of before stay as they were.
    expect((await set(ids)).status).toBe(204);
    await as(otherToken, 'POST', '/classes/join', { code });
    const seen = (await as(otherToken, 'GET', path)).body;
    expect(seen).toMatchObject({ ...settings });
    expect(seen.activities).toMatchObject([
      { gradable: true },
      { gradable: false },
    ]);
    const results = (await as(teacher, 'GET', `${path}/results`)).body;
    expect(results.activities[0].assigned).toMatch(/^20/);
    expect(results.activities[0].lastPlayed).toBeNull();
    expect(results.students[0].joined).toMatch(/^20/);
    // Changing the name does not empty the rest.
    await as(teacher, 'PUT', path, { name: '1r C' });
    expect((await as(teacher, 'GET', '/classes')).body.teaching).toMatchObject([
      { ...settings, name: '1r C' },
    ]);
    await as(teacher, 'DELETE', path);
    for (const id of ids) await call('DELETE', `${ACTIVITIES}/${id}`);
  });

  it('should delete an account and keep the activities without an author', async () => {
    const mine = token;
    const LEAVER = { ...USER, alias: 'leaver', email: 'leaver@example.test' };
    const created = await call('POST', '/users', LEAVER);
    const leaverId = created.body.user._id;
    token = (await call('POST', '/auth', LEAVER)).body.accessToken;
    const leaving = token;
    const theirs = (await call('POST', ACTIVITIES, BEST_OPTION)).body.activity;
    // What the first versions kept.
    const db = app.get(getConnectionToken());
    const groups = db.collection('groups');
    const records = db.collection('records');
    const users = [leaverId, userId];
    await records.insertMany([{ _id: leaverId }, { _id: userId }]);
    await groups.insertMany([
      { _id: 'owned', owner: leaverId, users },
      { _id: 'joined', owner: userId, users },
    ]);
    const hidden = { ...BEST_OPTION, visibility: 'classes' };
    const { body: kept } = await call('POST', ACTIVITIES, hidden);
    await call('POST', '/results', { activityId: theirs._id, seconds: 1 });
    const leaverClass = await call('POST', '/classes', { name: 'Theirs' });
    token = mine;
    const other = (
      await call('POST', SELECT_TEXT, { ...ACTIVITY, positions: POSITIONS })
    ).body.activity;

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
    const { body } = await call('GET', `${path}/solutions`);
    expect(author).toBe(leaverId);
    // It was played before the account was deleted.
    expect(body).toEqual({ ...rest, plays: 1, lastUse: body.lastUse });
    const own = `${ACTIVITIES}/${theirs._id}`;
    expect((await call('PUT', own, { title: 'x' })).status).toBe(403);
    expect((await call('DELETE', own)).status).toBe(403);
    expect((await call('GET', `/activities/${other._id}`)).body.author).toBe(
      userId,
    );
    expect(await groups.find().sort({ _id: 1 }).toArray()).toEqual([
      { _id: 'joined', owner: userId, users: [userId] },
      { _id: 'owned', users: [userId] },
    ]);
    expect(await records.find().toArray()).toEqual([{ _id: userId }]);
    const all = db.collection('activities');
    expect(await all.countDocuments({ visibility: 'classes' })).toBe(0);
    expect((await call('GET', `/activities/${kept.activity._id}`)).status).toBe(
      404,
    );
    const { results, classes } = db.models;
    expect(await results.countDocuments({ user: leaverId })).toBe(0);
    expect(leaverClass.status).toBe(201);
    expect(await classes.countDocuments({ owner: leaverId })).toBe(0);
    // The alias and the email are free again.
    expect((await call('POST', '/users', LEAVER)).status).toBe(201);
  });
});
