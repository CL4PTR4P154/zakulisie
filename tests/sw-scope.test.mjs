import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

test('offline shell stays within its Pages path and ignores remote documents', async () => {
  const script = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  for (const base of ['/', '/zakulisie/']) {
    const listeners = {}, cached = [];
    const origin = 'https://example.github.io';
    vm.runInNewContext(script, {
      URL,
      self: { registration: { scope: origin + base }, location: { origin }, addEventListener: (event, fn) => listeners[event] = fn },
      caches: { open: async () => ({ addAll: urls => cached.push(...urls) }) },
    });
    await new Promise((resolve, reject) => listeners.install({ waitUntil: p => p.then(resolve, reject) }));
    assert.ok(cached.includes(base + 'index.html'));
    assert.ok(cached.includes(base + 'assets/backstage-logo-mask.png'));
    assert.ok(cached.includes(base + 'assets/backstage-icon-180.png'));
    assert.ok(cached.every(path => path.startsWith(base)));
    for (const url of ['https://camera.example/video', origin + base + 'file.pdf?token=private', ...(base === '/' ? [] : [origin + '/other-app/assets/private.js'])]) {
      listeners.fetch({ request: { method: 'GET', url }, respondWith: () => assert.fail('private or other-app resource intercepted') });
    }
  }
});
