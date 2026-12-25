import test from 'node:test';
import assert from 'node:assert/strict';
import { isOpen, toScreen, assignHands } from '../hands.js';

const hand = up => {
  const p = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  [8, 12, 16, 20].forEach((tip, i) => { p[tip] = { x: 0, y: i < up ? 15 : 6, z: 0 }; p[tip - 2] = { x: 0, y: 11, z: 0 }; });
  return p;
};

test('three or more raised fingers count as open', () => {
  assert.deepEqual([0, 2, 3, 4].map(n => isOpen(hand(n))), [false, false, true, true]);
});

test('points land where the cropped, mirrored camera shows them', () => {
  const video = { width: 640, height: 480 };
  assert.deepEqual(toScreen({ x: 0.5, y: 0.5 }, video, { width: 375, height: 812 }), { x: 187.5, y: 406 });
  assert.deepEqual(toScreen({ x: 0, y: 0 }, video, { width: 640, height: 480 }), { x: 640, y: 0 });
  // A tall phone shows the full height and crops the sides.
  assert.equal(toScreen({ x: 0.5, y: 1 }, video, { width: 375, height: 812 }).y, 812);
  assert.ok(toScreen({ x: 0, y: 0.5 }, video, { width: 375, height: 812 }).x > 375);
});

test('two hands with the same label are told apart by position', () => {
  assert.deepEqual(assignHands(['Left', 'Left'], [500, 100]), ['Right', 'Left']);
  assert.deepEqual(assignHands(['Left', 'Right'], [500, 100]), ['Left', 'Right']);
});
