import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS, overLimits } from './check-browsers.mjs';

test('overLimits passes at the limit and reports values above it or missing', () => {
  assert.deepEqual(overLimits('/', { ...LIMITS }), []);
  assert.deepEqual(overLimits('/', { ...LIMITS, lcp: 2501 }), ['/ LCP is 2501, over 2500']);
  assert.equal(overLimits('/', { ...LIMITS, cls: undefined }).length, 1);
});
