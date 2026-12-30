import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const template = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const build = { id: 'test-build', version: '1.2.3', shell: 'offline-shell-test.html',
  assets: ['assets/index-test.js', 'assets/index-test.css', 'assets/PdfPlan-test.js', 'assets/pdf.worker-test.mjs'] };
const origin = 'https://example.github.io';

for (const base of ['/', '/zakulisie/']) {
  test(`fresh offline launch serves only its precached build (${base})`, async () => {
    const listeners = {}, cached = new Map(), network = [];
    let claimed = false, activated = false;
    const cache = {
      addAll: async requests => {
        for (const request of requests) {
          assert.equal(request.cache, 'reload');
          cached.set(request.url, new Response(request.url));
        }
      },
      match: async key => cached.get(key.url || key)?.clone(),
    };
    vm.runInNewContext(template.replace('const BUILD = null;', `const BUILD = ${JSON.stringify(build)};`), {
      URL, Request,
      self: {
        registration: { scope: origin + base },
        addEventListener: (event, fn) => { listeners[event] = fn; },
        clients: { claim: async () => { claimed = true; } },
        skipWaiting: () => { activated = true; },
      },
      caches: { open: async () => cache, keys: async () => [] },
      fetch: async request => { network.push(request.url); throw new Error('Offline'); },
    });
    function lifecycle(event) {
      return new Promise((resolve, reject) => listeners[event]({ waitUntil: p => p.then(resolve, reject) }));
    }
    function fetch(path, mode = 'same-origin', headers = new Headers(), method = 'GET') {
      let response;
      listeners.fetch({ request: { method, url: new URL(path, origin + base).href, mode, headers },
        respondWith: p => { response = p; } });
      return response;
    }
    await lifecycle('install');
    let updateDetails;
    listeners.message({data:'GET_UPDATE_VERSION',ports:[{postMessage:data=>{updateDetails=data;}}]});
    assert.equal(updateDetails.version,build.version);
    assert.equal(updateDetails.id,build.id);
    assert.equal(activated,false);
    listeners.message({data:'ACTIVATE_UPDATE'});
    assert.equal(activated,true);
    await lifecycle('activate');
    assert.equal(claimed, true);
    assert.deepEqual([...cached.keys()], [build.shell, ...build.assets].map(path => origin + base + path));
    assert.equal(await (await fetch('?start=installed', 'navigate')).text(), origin + base + build.shell);
    assert.equal(await (await fetch('index.html', 'navigate')).text(), origin + base + build.shell);
    for (const path of build.assets) assert.equal(await (await fetch(path)).text(), origin + base + path);
    assert.equal(network.length, 0, 'shell launch does not wait on a network request');
    for (const path of ['https://camera.example/video', 'work-plan.pdf', 'assets/internal-plan.pdf', 'assets/index-test.js?token=private', '/other-app/assets/index-test.js']) {
      assert.equal(fetch(path), undefined);
      assert.equal(fetch(path, 'navigate'), undefined);
    }
    assert.equal(fetch(build.assets[0], 'same-origin', new Headers({ range: 'bytes=0-5' })), undefined);
    assert.equal(fetch('', 'navigate', new Headers(), 'POST'), undefined);
  });
}
