import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BrowserStorageRepository } from '../src/game/storage.mjs';

function makeStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(String(key), String(value)); },
    removeItem(key) { values.delete(key); },
    key(index) { return [...values.keys()][index] ?? null; },
    get length() { return values.size; },
  };
}

test('storage repository preserves browser save key and string semantics', () => {
  const storage = makeStorage({ arrows_puzzle_progress_v3: '{"unlockedLevel":8}' });
  const repository = new BrowserStorageRepository(() => storage);
  assert.equal(repository.getItem('arrows_puzzle_progress_v3'), '{"unlockedLevel":8}');
  repository.setItem('setting', 60);
  assert.equal(repository.getItem('setting'), '60');
  assert.equal(repository.length, 2);
  assert.equal(repository.key(0), 'arrows_puzzle_progress_v3');
  repository.removeItem('setting');
  assert.equal(repository.getItem('setting'), null);
});

test('storage repository degrades safely when browser storage is unavailable', () => {
  const repository = new BrowserStorageRepository(() => { throw new Error('storage unavailable'); });
  assert.equal(repository.getItem('save'), null);
  assert.equal(repository.length, 0);
  assert.equal(repository.key(0), null);
  assert.doesNotThrow(() => repository.setItem('save', 'value'));
  assert.doesNotThrow(() => repository.removeItem('save'));
});
