import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchPlanBlob, samePlanCopy, PLAN_MAX_BYTES } from '../src/plan-storage.mjs';

test('copies are equal only when their PDF bytes match', async () => {
  const blob = new Blob(['%PDF-1.7\n', new Uint8Array(1024 * 1024), 'last']);
  assert.equal(await samePlanCopy(blob, blob.slice()), true);
  assert.equal(await samePlanCopy(blob, new Blob([blob.slice(0,-1), 'x'])), false);
  assert.equal(await samePlanCopy(blob, blob.slice(0,-1)), false);
  assert.equal(await samePlanCopy(null, blob), false);
});

test('plan downloads bypass stale HTTP cache and reject HTML, partial and oversized files', async t => {
  const replies = [
    new Response('%PDF-1.7\nFresh body'),
    new Response('<html>Sign in</html>'),
    new Response('%PDF-1.7', {status:206}),
    new Response('%PDF-1.7', {headers:{'Content-Length':String(PLAN_MAX_BYTES+1)}}),
  ];
  const url = 'https://test.invalid/plan.pdf';
  const signal = new AbortController().signal;
  t.mock.method(globalThis,'fetch',async (path,options)=>{
    assert.equal(path,url);
    assert.equal(options.cache,'no-store');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.signal,signal);
    return replies.shift();
  });
  assert.equal(await (await fetchPlanBlob(url,signal)).text(),'%PDF-1.7\nFresh body');
  await assert.rejects(fetchPlanBlob(url,signal),/Not a PDF/);
  await assert.rejects(fetchPlanBlob(url,signal),/unavailable/);
  await assert.rejects(fetchPlanBlob(url,signal),/too large/);
});
