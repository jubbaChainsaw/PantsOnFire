import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const SPEC = 'docs/superpowers/specs/2026-11-30-liar-liar-box-on-fire-design.md';
const PLAN = 'docs/superpowers/plans/2026-11-30-liar-liar-box-on-fire-implementation-plan.md';

test('approved Box on Fire spec and plan are committed', () => {
  assert.ok(existsSync(SPEC), 'spec missing');
  assert.ok(existsSync(PLAN), 'plan missing');
  assert.match(readFileSync(SPEC, 'utf8'), /APPROVED by Jubba on 30 Nov 2026/);
});

test('game types edit sheet lists boxonfire', () => {
  const csv = readFileSync('game-types-edit-sheet.csv', 'utf8');
  assert.match(csv, /^boxonfire,"Liar Liar, Box on Fire",/m);
});
