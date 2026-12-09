import assert from 'node:assert/strict';
import {test} from 'node:test';
import {turfBlade} from './turf-detail.mjs';

test('Quad grass detail repeats on both axes without phase reset', () => {
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const value = turfBlade(x, y);
      assert.ok(Math.abs(value - turfBlade(x + 128, y)) < 1e-12);
      assert.ok(Math.abs(value - turfBlade(x, y + 128)) < 1e-12);
      assert.ok(Math.abs(value) <= 1);
    }
  }
});

test('Quad grass wrap retains the continuous slope across both edges', () => {
  for (let i = 0; i < 128; i++) {
    for (const offset of [0.125, 0.25, 0.5, 1]) {
      assert.ok(Math.abs(turfBlade(128 - offset, i) - turfBlade(-offset, i)) < 1e-12);
      assert.ok(Math.abs(turfBlade(i, 128 - offset) - turfBlade(i, -offset)) < 1e-12);
    }
  }
});

test('Quad grass variation retains the original detail energy', () => {
  let before = 0, after = 0;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const old = Math.sin(x * .58 + y * 2.1) * Math.sin(y * .7 + x * .16);
      before += old * old;
      after += turfBlade(x, y) ** 2;
    }
  }
  assert.ok(Math.abs(after / before - 1) < .02);
});
