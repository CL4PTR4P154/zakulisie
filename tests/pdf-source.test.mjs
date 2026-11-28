import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pdfSource } from '../src/pdf-source.mjs';
test('Google Docs editor and preview links request PDF export without copying editor parameters', () => {
  assert.equal(pdfSource('https://docs.google.com/document/d/example_123/edit?usp=sharing&resourcekey=key'), 'https://docs.google.com/document/d/example_123/export?format=pdf&resourcekey=key');
  assert.equal(pdfSource('https://docs.google.com/document/d/e/published/pub'), 'https://docs.google.com/document/d/e/published/pub');
});
test('direct PDF URLs preserve access parameters, other hosts cannot impersonate Google', () => {
  assert.equal(pdfSource('https://example.com/plan.pdf?token=sample'), 'https://example.com/plan.pdf?token=sample');
  assert.equal(pdfSource('https://docs.google.com.example.com/document/d/id/edit'), 'https://docs.google.com.example.com/document/d/id/edit');
  assert.equal(pdfSource(''), '');
  assert.throws(() => pdfSource('javascript:alert(1)'));
  assert.throws(() => pdfSource('https://user:password@example.com/file'));
});
