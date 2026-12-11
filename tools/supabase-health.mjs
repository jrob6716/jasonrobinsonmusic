/** Read-only database availability check. Does not record analytics events. */
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export function parsePublicConfig(source) {
  const url = source.match(/supabaseUrl:\s*'([^']+)'/)?.[1];
  const key = source.match(/supabaseKey:\s*'([^']+)'/)?.[1];
  if (!url || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !key?.startsWith('sb_publishable_')) {
    throw new Error('Expected the existing Supabase HTTPS URL and public publishable key.');
  }
  return { url, key };
}

export async function checkDatabase({ url, key, fetchImpl = fetch, wait = delay, timeoutMs = 15000 }) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetchImpl(`${url}/rest/v1/rpc/freq_public_release`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        // This published-only lookup executes a database query even when it returns null.
        // It never invokes freq_track or creates a release, visit, or click.
        body: JSON.stringify({ p_slug: 'freq-health-check' }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        const error = new Error(`Database lookup returned HTTP ${response.status}.`);
        error.retryable = response.status === 429 || response.status >= 500;
        throw error;
      }
      const result = await response.json();
      if (result !== null && (typeof result !== 'object' || result.slug !== 'freq-health-check' || typeof result.title !== 'string')) {
        const error = new Error('Database lookup returned an unexpected response.');
        error.retryable = false;
        throw error;
      }
      return { ok: true, attempts: attempt };
    } catch (error) {
      // Do not echo request headers, keys, release metadata, or upstream response bodies.
      lastError = error;
      if (error.retryable === false || attempt === 3) break;
      await wait(attempt * 2000);
    }
  }
  throw new Error(`Supabase database health check failed: ${lastError?.message || 'unknown error'}`);
}

async function main() {
  const config = parsePublicConfig(await readFile(new URL('../js/private-config.js', import.meta.url), 'utf8'));
  const result = await checkDatabase(config);
  console.log(`PASS: Supabase database lookup succeeded (${result.attempts} attempt(s)); no analytics events created.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
