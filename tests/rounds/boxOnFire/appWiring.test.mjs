import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('src/App.jsx', 'utf8');
const between = (start, end) => {
  const from = app.indexOf(start);
  assert.ok(from >= 0, `missing ${start}`);
  return app.slice(from, app.indexOf(end, from + start.length));
};

test('round type is a no-category round with a mascot and rule copy', () => {
  assert.match(app, /NO_CATEGORY_SELECTION_ROUND_TYPE_IDS = new Set\(\[[^\]]*"boxonfire"/);
  assert.match(app, /boxonfire: \{ name: "Ian Poster", face: "📦"/);
  assert.match(between('function getRoundRuleText', '\n}\n'), /"boxonfire"\) return getBoxRuleText\(\)/);
  assert.match(between('function getInstructionHostLines', '\n}\n'), /getBoxInstructionLines\(liarCountHint\)/);
  assert.match(between('function getHostExamplePrompts', '\n}\n'), /getBoxHostExamplePrompts\(\)/);
});

test('buildLocalRound branches to the shared builder; history is recorded', () => {
  assert.match(between('function buildLocalRound(', 'function calculateRoundResolutionLocal'), /=== "boxonfire"[\s\S]*buildBoxOnFireRound\(/);
  assert.match(between('function buildLocalRound(', 'function calculateRoundResolutionLocal'), /adultMode = false/);
  assert.match(between('function buildLocalRound(', 'function calculateRoundResolutionLocal'), /selectBoxOnFirePool\(adultMode\)/);
  assert.match(between('function chooseCategory(', 'setRevealIndex(0)'), /recordBoxHistory\(devicePromptHistory, built\)/);
  assert.match(between('function chooseCategory(', 'setRevealIndex(0)'), /adultMode,/);
});

test('screens branch for box rounds', () => {
  assert.match(app, /screen === "reveal" && round && round\.roundTypeId !== "boxonfire"/);
  assert.match(app, /<BoxRevealPanel[\s\S]*?preloadSources=/);
  assert.match(app, /<DeclareOrderPanel/);
  assert.match(app, /<BoxGallery/);
  assert.match(app, /screen === "liar-reveal" && round && round\.voided/);
  assert.match(app, /resultLine=\{round\.voided \? VOIDED_ROUND_LINE : copyState\.result\}/);
});

test('discussion and voting never read liar ids (secret count)', () => {
  assert.doesNotMatch(between('function DiscussionScreen(', 'function VotingScreen('), /imposterIds/);
  assert.doesNotMatch(between('function VotingScreen(', 'function LiarRevealScreen('), /imposterIds/);
});
