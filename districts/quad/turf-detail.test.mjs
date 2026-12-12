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

test('Quad grass breaks uniform blade bands while preserving the tile energy', () => {
  let varied = 0, mean = 0;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const step = 2 * Math.PI / 128;
    const uniform = Math.sin(step*(12*x+43*y))*Math.sin(step*(3*x+14*y));
    const value = turfBlade(x,y);
    if (Math.abs(value-uniform) > .05) varied++;
    mean += value;
  }
  assert.ok(varied > 8192);
  assert.ok(Math.abs(mean / 16384) < .01);
});

test('phase variation wraps at fractional coordinates and alternate tile sizes', () => {
  for (const size of [64,128,256]) for (let i = -16; i < 32; i++) {
    const x = i*size/19+.125, y = i*size/13-.25;
    const value = turfBlade(x,y,size);
    assert.ok(Math.abs(value) <= 1);
    assert.ok(Math.abs(value-turfBlade(x+size,y,size)) < 1e-11);
    assert.ok(Math.abs(value-turfBlade(x,y-size,size)) < 1e-11);
  }
});
