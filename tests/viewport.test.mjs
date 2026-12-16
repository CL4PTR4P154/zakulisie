import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appViewportLayout, visibleViewportBottom } from '../src/viewport.mjs';

test('dock follows the bottom of the visible screen when browser chrome moves', () => {
  assert.equal(visibleViewportBottom({height:747,offsetTop:54,scale:1}), 801);
  assert.equal(visibleViewportBottom({height:844,offsetTop:0,scale:1}), 844);
  assert.equal(visibleViewportBottom({height:777.7,offsetTop:-22,scale:1}), 778);
});

test('native pinch zoom and unavailable dimensions do not move the dock', () => {
  assert.equal(visibleViewportBottom({height:560,offsetTop:104,scale:1.55}), null);
  assert.equal(visibleViewportBottom({height:0,offsetTop:0,scale:1}), null);
  assert.equal(visibleViewportBottom(null), null);
});

test('standalone uses the layout edge, even if WebKit reports a status-bar-sized deficit', () => {
  const view = { height: 797, offsetTop: 0, scale: 1 };
  const options = { iosHome: true, layoutHeight: 844, editing: false };
  assert.deepEqual(appViewportLayout(view, options), { bottom: null, keyboard: false });
  assert.deepEqual(appViewportLayout(view, {...options, editing:true}), { bottom: null, keyboard: false });
  assert.deepEqual(appViewportLayout(view, {...options, iosHome:false}), { bottom: 797, keyboard: false });
  assert.deepEqual(appViewportLayout({ ...view, height: 500, offsetTop: 30 }, {...options, editing:true}), { bottom: 530, keyboard: true });
  assert.deepEqual(appViewportLayout({ ...view, height: 500, scale: 1.2 }, {...options, editing:true}), { bottom: null, keyboard: false });
});
