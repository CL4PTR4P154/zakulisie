import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visibleViewportBottom } from '../src/viewport.mjs';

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
