/**
 * Checks that the published API works, only by reading.
 *
 *   node scripts/check-api.mjs https://europe-west1-textoo-backend.cloudfunctions.net/api
 */
const url = process.argv[2];
const SOMEBODY = 'a'.repeat(24);

const get = (path, headers = {}) =>
  fetch(url + path, { headers, signal: AbortSignal.timeout(60_000) });

const checks = {
  'it reads the database': async () => {
    const response = await get('/activities/all');
    return response.status === 200 && Array.isArray(await response.json());
  },
  'the activities come without the solutions': async () => {
    const list = await (await get('/activities/all')).json();
    // One of each type.
    const ids = Object.values(
      Object.fromEntries(list.map(({ type, _id }) => [type, _id])),
    );
    const texts = await Promise.all(
      ids.map(async (id) => (await get(`/activities/${id}`)).text()),
    );
    return (
      ids.length > 0 &&
      texts.every((text) => text.includes('"text"')) &&
      !/"(correct|positions|validSolutions)"/.test(
        JSON.stringify(list) + texts.join(),
      )
    );
  },
  'the users need a session': async () =>
    (await get(`/users/${SOMEBODY}`)).status === 401,
  'the classes need a session': async () =>
    (await get('/classes')).status === 401,
  'the games need a session': async () => (await get('/games')).status === 401,
  'a false session is refused': async () =>
    (await get(`/users/${SOMEBODY}`, { Authorization: 'Bearer false' }))
      .status === 401,
};

/** A new version can take a while to start. */
async function passes(check, tries = 3) {
  for (let left = tries; left > 0; left--) {
    if (await check().catch(() => false)) return true;
    if (left > 1) await new Promise((done) => setTimeout(done, 5_000));
  }
  return false;
}

for (const [name, check] of Object.entries(checks)) {
  const fine = await passes(check);
  console.log(`${fine ? 'ok' : 'WRONG'}: ${name}`);
  if (!fine) process.exitCode = 1;
}
