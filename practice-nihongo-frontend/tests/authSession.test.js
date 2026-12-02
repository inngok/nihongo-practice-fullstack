import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { clearSession, refreshSession, SESSION_CHANGED } from '../src/api/authSession.js';
import apiClient from '../src/api/apiClient.js';

beforeEach(() => {
  const values = new Map([
    ['nihongo_token', 'old-access'], ['nihongo_refresh_token', 'old-refresh'],
    ['nihongo_user', '{"id":1}'],
  ]);
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
  globalThis.window = new EventTarget();
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
});

const success = () => new Response(JSON.stringify({ accessToken: 'new-access', refreshToken: 'new-refresh' }));

test('concurrent consumers share one refresh and persist both rotated tokens', async () => {
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(url, '/api/auth/refresh');
    assert.deepEqual(JSON.parse(options.body), { refreshToken: 'old-refresh' });
    return success();
  };
  const results = await Promise.all(Array.from({ length: 8 }, () => refreshSession('old-access')));
  assert.equal(calls, 1);
  assert.ok(results.every(token => token === 'new-access'));
  assert.equal(localStorage.getItem('nihongo_refresh_token'), 'new-refresh');
  assert.equal(localStorage.getItem('nihongo_token'), 'new-access');
});

test('a delayed unauthorized request reuses the access token already renewed', async () => {
  localStorage.setItem('nihongo_token', 'another-tab-access');
  globalThis.fetch = () => assert.fail('must not refresh an already renewed token');
  assert.equal(await refreshSession('old-access'), 'another-tab-access');
});

for (const status of [429, 500, 503]) {
  test(`HTTP ${status} keeps the session and permits another refresh attempt`, async () => {
    globalThis.fetch = async () => new Response('', { status });
    await assert.rejects(refreshSession('old-access'));
    assert.equal(localStorage.getItem('nihongo_refresh_token'), 'old-refresh');
    assert.equal(localStorage.getItem('nihongo_user'), '{"id":1}');
    globalThis.fetch = async () => success();
    assert.equal(await refreshSession('old-access'), 'new-access');
  });
}

test('network failures keep login data', async () => {
  globalThis.fetch = async () => { throw new TypeError('Network unavailable'); };
  await assert.rejects(refreshSession('old-access'));
  assert.equal(localStorage.getItem('nihongo_refresh_token'), 'old-refresh');
  assert.equal(localStorage.getItem('nihongo_token'), 'old-access');
});

test('an expired refresh token clears state and informs React', async () => {
  let events = 0;
  window.addEventListener(SESSION_CHANGED, () => events++);
  globalThis.fetch = async () => new Response('', { status: 401 });
  await assert.rejects(refreshSession('old-access'));
  assert.equal(localStorage.getItem('nihongo_user'), null);
  assert.equal(localStorage.getItem('nihongo_refresh_token'), null);
  assert.equal(events, 1);
});

test('logout during a refresh cannot restore the old session', async () => {
  let finish;
  globalThis.fetch = () => new Promise(resolve => { finish = resolve; });
  const pending = refreshSession('old-access');
  await Promise.resolve();
  clearSession();
  finish(success());
  await assert.rejects(pending);
  assert.equal(localStorage.getItem('nihongo_token'), null);
});

test('a stale failure cannot log out a newly signed-in account', async () => {
  let finish;
  globalThis.fetch = () => new Promise(resolve => { finish = resolve; });
  const pending = refreshSession('old-access');
  await Promise.resolve();
  localStorage.setItem('nihongo_token', 'account-2-access');
  localStorage.setItem('nihongo_refresh_token', 'account-2-refresh');
  finish(new Response('', { status: 401 }));
  await assert.rejects(pending);
  assert.equal(localStorage.getItem('nihongo_refresh_token'), 'account-2-refresh');
});

test('cross-tab lock checks tokens again after acquiring the lock', async () => {
  navigator.locks = { request: async (name, callback) => {
    assert.equal(name, 'nihongo-refresh-session');
    localStorage.setItem('nihongo_token', 'tab-2-access');
    localStorage.setItem('nihongo_refresh_token', 'tab-2-refresh');
    return callback();
  } };
  globalThis.fetch = () => assert.fail('another tab already renewed the session');
  assert.equal(await refreshSession('old-access'), 'tab-2-access');
});

test('Axios retries a 401 using the same refresh as fetch callers', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return success(); };
  let attempts = 0;
  const request = apiClient.get('/profile', { adapter: async config => {
    attempts++;
    if (attempts === 1) {
      await refreshSession('old-access');
      throw Object.assign(new Error('Unauthorized'), { config, response: { status: 401 } });
    }
    assert.equal(config.headers.Authorization, 'Bearer new-access');
    return { status: 200, data: 'ok', config };
  } });
  assert.equal((await request).data, 'ok');
  assert.equal(calls, 1);
  assert.equal(attempts, 2);
});

test('a forbidden API request does not refresh or clear the session', async () => {
  globalThis.fetch = () => assert.fail('403 is a permission error, not a token expiry');
  await assert.rejects(apiClient.get('/admin', { adapter: async config => {
    throw Object.assign(new Error('Forbidden'), { config, response: { status: 403 } });
  } }));
  assert.equal(localStorage.getItem('nihongo_refresh_token'), 'old-refresh');
});
