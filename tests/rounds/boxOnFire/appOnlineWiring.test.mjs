import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('src/App.jsx', 'utf8');
const between = (start, end) => {
  const from = app.indexOf(start);
  assert.ok(from >= 0, `missing ${start}`);
  return app.slice(from, app.indexOf(end, from + start.length));
};

test('host can choose online round types when layers ship', () => {
  assert.match(between('function OnlineLobbySetupScreen(', '}) {'), /roundTypeIds/);
  assert.match(app, /Mix in Box on Fire/);
  assert.match(app, /boxOnFireAvailable=\{BOX_ON_FIRE_AVAILABLE\}/);
  assert.match(between('async function createOnlineLobby()', 'seenPromptIds:'), /roundTypeIds: BOX_ON_FIRE_AVAILABLE \? onlineRoundTypeIds : \["prompt"\]/);
});

test('private boxes and revealed galleries feed the device history', () => {
  assert.match(between('async function fetchOnlinePrivatePrompt(', 'async function syncOnlineRoundFromSnapshot('), /recordBoxHistory\(devicePromptHistory, \{ layerHistoryIds: nextPrompt\.box\.layerHistoryIds \}\)/);
  assert.match(between('async function syncOnlineRoundFromSnapshot(', 'setRoundNumber('), /collectBoxLayerHistoryIds\(serverRound\.boxesByPlayerId\)/);
});
