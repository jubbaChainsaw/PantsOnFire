import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ROUND_TYPES, PASS_THE_PHONE_ROUND_TYPES } from '../../src/data/roundTypes.js';
import { BOX_ON_FIRE_ID } from '../../src/rounds/boxOnFire/boxOnFireCopy.js';

function readRepo(relativePath) {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), 'utf8');
}

const DEAD_PROTOTYPE = [
  'src/rounds/boxOnFire.js',
  'src/rounds/boxOnFireLayers.js',
  'src/rounds/boxOnFireDevLayers.js',
  'src/rounds/boxOnFireSession.js',
  'src/game/caughtLiars.js',
  'src/game/liarAnnouncement.js',
];

test('Box on Fire is registered but stays out of the default pass-the-phone list', () => {
  const roundType = ROUND_TYPES[BOX_ON_FIRE_ID];
  assert.ok(roundType);
  assert.equal(roundType.name, 'Liar Liar, Box on Fire');
  assert.equal(roundType.passThePhoneReady, false);
  assert.equal(roundType.onlineOnly, false);
  assert.equal(
    PASS_THE_PHONE_ROUND_TYPES.some((entry) => entry.id === BOX_ON_FIRE_ID),
    false,
  );
});

test('the dev harness loads only in Vite dev, and both modes call the shared builder', () => {
  const app = readRepo('src/App.jsx');
  const main = readRepo('src/main.jsx');
  const server = readRepo('server/storage/lobbyStore.js');
  for (const file of DEAD_PROTOTYPE) {
    assert.equal(existsSync(file), false, `${file} is unused prototype code`);
  }
  assert.equal(app.includes('boxOnFireDevLayers.js'), false);
  assert.equal(app.includes('caughtLiarIds'), false);
  assert.equal(app.includes('liarAnnouncementNames'), false);
  assert.match(main, /import\.meta\.env\.DEV && new URLSearchParams\(window\.location\.search\)\.get\("pofDevPreview"\) === "boxonfire"/);
  assert.match(app, /buildBoxOnFireRound\(/);
  assert.match(server, /buildBoxOnFireRound\(/);
  assert.equal(server.includes('lockSingleVote'), false);
});
