import assert from 'node:assert/strict';
import test from 'node:test';
import { shouldShowFestiveFlyby } from '../src/festive-chance.mjs';
test('the festive flyby only runs for the first 5% of rolls',()=>{
  assert.equal(shouldShowFestiveFlyby(0),true);
  assert.equal(shouldShowFestiveFlyby(.0499999),true);
  assert.equal(shouldShowFestiveFlyby(.05),false);
  assert.equal(shouldShowFestiveFlyby(.99999),false);
});
