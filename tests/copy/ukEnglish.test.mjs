import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { TWO_TRUTHS_AMERICANISM_RULES } from '../../src/data/twoTruthsOneFirePrompts.js';

const ROOT = process.cwd();
const EXTRA_RULES = [
  { id: 'defense', pattern: /\bdefens(e|es)\b/i },
  { id: 'organize', pattern: /\borganiz(e|ed|es|ing)\b/i },
  { id: 'behavior', pattern: /\bbehavior(al|s)?\b/i },
  { id: 'canceled', pattern: /\bcanceled\b/i },
  { id: 'pajamas', pattern: /\bpajamas\b/i },
  { id: 'rumor', pattern: /\brumors?\b/i },
  { id: 'neighbor', pattern: /\bneighbors?\b/i },
  { id: 'elevator-ding', pattern: /\belevator ding\b/i },
];

const ALLOW = new Set([
  // Proper nouns and titles that keep a US spelling on purpose.
]);

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist') continue;
      walk(full, acc);
      continue;
    }
    if (/\.(js|jsx|json|csv|html)$/.test(entry)) acc.push(full);
  }
  return acc;
}

function isCategoryIdentifierLine(line) {
  if (/import\s|from\s+['"]/.test(line)) return true;
  if (/^\s*(\/\*|\/\/|\*)/.test(line)) return true;
  if (/^\s*['"]?[a-z0-9-]+['"]?\s*:\s*(\[|[a-z_])/.test(line)) return true;
  return false;
}

function scan(files, rules, { skipIdentifiers = false } = {}) {
  const hits = [];
  for (const file of files) {
    const relative = path.relative(ROOT, file);
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      if (skipIdentifiers && isCategoryIdentifierLine(line)) return;
      if (/pattern:\s*\//.test(line)) return;
      if (line.includes('Defenses of Washington') || line.includes('Defenses%20of%20Washington')) return;
      for (const rule of rules) {
        if (!rule.pattern.test(line)) continue;
        const key = `${relative}:${index + 1}:${rule.id}`;
        if (ALLOW.has(key) || ALLOW.has(line.trim())) continue;
        hits.push(`${key}: ${line.trim().slice(0, 140)}`);
      }
    });
  }
  return hits;
}

test('user-facing copy avoids the flagged American spellings', () => {
  const files = [
    ...walk(path.join(ROOT, 'src')),
    ...walk(path.join(ROOT, 'exports')),
    path.join(ROOT, 'index.html'),
    path.join(ROOT, 'game-types-edit-sheet.csv'),
    path.join(ROOT, 'public', 'privacy', 'index.html'),
  ];
  const hits = scan(files, EXTRA_RULES);
  assert.deepEqual(hits, []);
});

test('Two Truths copy follows the existing Americanism rules', () => {
  const files = walk(path.join(ROOT, 'src', 'data', 'twoTruthsOneFire'));
  const hits = scan(files, TWO_TRUTHS_AMERICANISM_RULES, { skipIdentifiers: true });
  assert.deepEqual(hits, []);
});

test('the document language is British English', () => {
  const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /lang="en-GB"/);
});
