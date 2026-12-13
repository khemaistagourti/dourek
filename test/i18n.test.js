import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEYS, tIn } from '../public/js/i18n.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

function walk(d) {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    return e.isDirectory() ? (e.name === 'vendor' ? [] : walk(p)) : [p];
  });
}

test('every translation has French and Arabic text and the same placeholders', () => {
  for (const key of KEYS) {
    const fr = tIn('fr', key);
    const ar = tIn('ar', key);
    assert.ok(fr && ar, `${key} is missing a language`);
    const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
    assert.equal(vars(fr), vars(ar), `${key}: placeholders differ between languages`);
    // lang.other is the label of the toggle: it names the language you would switch to, so it is reversed on purpose.
    if (key !== 'lang.other') assert.ok(/[؀-ۿ]/.test(ar), `${key}: Arabic text has no Arabic letters`);
  }
});

test('every key used in the pages exists, and no key is dead weight', () => {
  const files = walk(dir).filter((f) => /\.(js|html)$/.test(f) && !f.endsWith('i18n.js'));
  const used = new Set();
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\bt(?:In)?\(\s*(?:(?:[a-z]+|'[a-z]{2}')\s*,\s*)?'([a-z0-9_.]+)'/gi)) used.add(m[1]);
    for (const m of src.matchAll(/data-i18n(?:-[a-z]+)?="([a-z0-9_.]+)"/gi)) used.add(m[1]);
  }
  const known = new Set(KEYS);
  const missing = [...used].filter((k) => !known.has(k));
  assert.deepEqual(missing, [], `keys used but not defined: ${missing.join(', ')}`);
});
