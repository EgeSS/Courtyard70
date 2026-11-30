import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Gestures} from '../src/gestures.mjs';
import {config, toModel, toWorld} from '../src/config.mjs';

function hand(id, contacts, size = .1) {
  const p = ratio => ({x: ratio * size, y: 0, z: 0});
  return {id, wrist: {x: 0, y: -size, z: 0}, palm: p(0), thumb: p(0),
    tips: {forward: p(contacts.forward ?? 1), left: p(contacts.left ?? 1), right: p(contacts.right ?? 1)}};
}

test('all three gestures work at two hand sizes', () => {
  for (const action of ['forward', 'left', 'right']) {
    for (const size of [.06, .11]) {
      const engine = new Gestures();
      assert.deepEqual(engine.update([hand('a', {[action]: .15}, size)]), {tracked: 1, action});
    }
  }
});

test('press, hysteresis, release, and tracking loss', () => {
  const engine = new Gestures();
  const read = forward => engine.update([hand('a', {forward})]).action;
  assert.equal(read(.33), null);
  assert.equal(read(.20), 'forward');
  assert.equal(read(.33), 'forward');
  assert.equal(read(.41), null);
  assert.equal(read(.20), 'forward');
  assert.deepEqual(engine.update([]), {tracked: 0, action: null});
  assert.equal(read(.33), null);
});

test('one gesture wins both overlapping contacts and cross-hand conflicts', () => {
  const engine = new Gestures();
  assert.equal(engine.update([hand('a', {forward: .1, right: .1, left: .1})]).action, 'left');
  assert.equal(engine.update([hand('a', {left: .32, right: .1})]).action, 'left');
  assert.equal(engine.update([hand('a', {left: .48, right: .1}), hand('b', {forward: .1})]).action, 'right');
  assert.equal(engine.update([hand('b', {forward: .1})]).action, 'forward');
});

test('invalid joint samples clear a held gesture', () => {
  const engine = new Gestures();
  const tracked = hand('a', {forward: .1});
  assert.equal(engine.update([tracked]).action, 'forward');
  tracked.tips.right = undefined;
  assert.deepEqual(engine.update([tracked]), {tracked: 0, action: null});
});

test('source-model meters round-trip to world meters', () => {
  assert.ok(Math.abs(toModel(config.eyeHeight) - .022857142857142857) < 1e-10);
  assert.ok(Math.abs(toWorld(toModel(config.eyeHeight)) - config.eyeHeight) < 1e-10);
  assert.equal(toWorld(toModel(1)), 1);
});
