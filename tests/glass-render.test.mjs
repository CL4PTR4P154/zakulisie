import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('the original glass JSX renders the bottom navigation even without a GPU', async () => {
  const vite=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});
  try {
    const {ReferenceTabs}=await vite.ssrLoadModule('/src/GlassNavigation.jsx');
    const items=[{id:'one',label:'Камеры',icon:React.createElement('svg')},{id:'two',label:'Настройки'}];
    const dock=renderToStaticMarkup(React.createElement(ReferenceTabs,{items,active:0,onSelect(){}}));
    assert.match(dock,/<canvas\b/);
    assert.match(dock,/aria-label="Камеры"/);
  } finally { await vite.close(); }
});
