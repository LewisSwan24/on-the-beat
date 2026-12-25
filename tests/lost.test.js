// A dance that did not load on the floor: kept there, asked for again, and never a wall between two people.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { failed, load, lose, opens } from '../app/lib/lost.js';

test('one that did not load is said to have failed, and the next tap asks for it again without opening it', () => {
  let x = {};
  assert.equal(failed(x, 'a'), false);
  assert.equal(opens(x, 'a'), true, 'a dance that plays opens at a tap');
  x = lose(x, 'a');
  assert.equal(failed(x, 'a'), true);
  assert.equal(opens(x, 'a'), false);
  assert.equal(failed(x, 'b'), false, 'only that one');
  x = load(x, 'a');
  assert.equal(failed(x, 'a'), false, 'it is being asked for');
});

test('one this phone can never play opens all the same from the second time it failed: there is somebody behind it', () => {
  const x = lose(load(lose({}, 'a'), 'a'), 'a');
  assert.equal(failed(x, 'a'), true);
  assert.equal(opens(x, 'a'), true);
});
