import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDatabase, parsePublicConfig } from '../tools/supabase-health.mjs';
const config = { url: 'https://example.supabase.co', key: 'sb_publishable_test' };

test('uses public configuration and rejects nonpublic credentials or arbitrary hosts', () => {
  assert.deepEqual(parsePublicConfig("window.privateMusicConfig={supabaseUrl: 'https://example.supabase.co',supabaseKey: 'sb_publishable_test'}"), config);
  assert.throws(() => parsePublicConfig("supabaseUrl: 'http://example.com',supabaseKey: 'secret'"));
});

test('executes the read-only release lookup and accepts an unpublished/missing result', async () => {
  const result = await checkDatabase({ ...config, fetchImpl: async (url, options) => {
    assert.equal(url, `${config.url}/rest/v1/rpc/freq_public_release`);
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), { p_slug: 'freq-health-check' });
    assert.equal(options.headers.apikey, config.key);
    return new Response('null', { status: 200 });
  }});
  assert.deepEqual(result, { ok: true, attempts: 1 });
});

test('retries transient outages and fails after bounded attempts', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return new Response('', { status: 503 }); };
  await assert.rejects(checkDatabase({ ...config, fetchImpl, wait: async () => {} }), /HTTP 503/);
  assert.equal(calls, 3);
});

test('recovers from a transient network failure', async () => {
  let calls = 0;
  const result = await checkDatabase({ ...config, wait: async () => {}, fetchImpl: async () => {
    if (++calls === 1) throw new Error('Temporary network failure');
    return new Response('null', { status: 200 });
  }});
  assert.equal(result.attempts, 2);
});

test('fails immediately on denied access or an unexpected success payload', async () => {
  let calls = 0;
  await assert.rejects(checkDatabase({ ...config, fetchImpl: async () => { calls++; return new Response('', { status: 401 }); } }), /HTTP 401/);
  assert.equal(calls, 1);
  await assert.rejects(checkDatabase({ ...config, fetchImpl: async () => new Response('{}', { status: 200 }) }), /unexpected response/);
});
