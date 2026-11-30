import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importJsx, render } from '../../helpers/renderJsx.mjs';
import { buildFixtureManifest } from '../../fixtures/mashup/fixtureLayerManifest.mjs';
import { buildLayerPool } from '../../../src/rounds/boxOnFire/layerPool.js';
import { buildBoxOnFireRound } from '../../../src/rounds/boxOnFire/buildBoxOnFireRound.js';

const DIR = 'src/features/rounds/boxOnFire';
const pool = buildLayerPool([buildFixtureManifest()]);
const players = Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` }));
const round = buildBoxOnFireRound({ players, seed: 31337, pool, hostLiarCount: 2 });
const liarId = round.imposterIds[0];
const truthId = players.find((p) => !round.imposterIds.includes(p.id)).id;
const truthBox = round.boxesByPlayerId[truthId];
const liarBox = round.boxesByPlayerId[liarId];
const panelProps = { playerName: 'Sam', onlineMode: false, isLast: false, nextPlayerName: 'Alex', passLine: 'Pass it on', preloadSources: [], onDone: () => {} };

test('MysteryBoxStage draws every layer with alt text', async () => {
  const { default: MysteryBoxStage } = await importJsx(`${DIR}/MysteryBoxStage.jsx`);
  const html = render(MysteryBoxStage, { box: truthBox });
  assert.match(html, /role="img"/);
  assert.ok(html.includes(`aria-label="${truthBox.altText}"`));
  const expected = truthBox.layerHistoryIds.length + (truthBox.render.container.frontSrc ? 1 : 0);
  assert.equal((html.match(/data-layer=/g) || []).length, expected);
});

test('closed reveal markup is identical for truth-teller and liar (parity)', async () => {
  const { default: BoxRevealPanel } = await importJsx(`${DIR}/BoxRevealPanel.jsx`);
  for (const initialStage of ['loading', 'closed']) {
    assert.equal(
      render(BoxRevealPanel, { ...panelProps, box: truthBox, initialStage }),
      render(BoxRevealPanel, { ...panelProps, box: liarBox, initialStage }),
      `stage ${initialStage} differs`,
    );
  }
});

test('open reveal: same buttons and frame, different contents', async () => {
  const { default: BoxRevealPanel } = await importJsx(`${DIR}/BoxRevealPanel.jsx`);
  const truth = render(BoxRevealPanel, { ...panelProps, box: truthBox, initialStage: 'open' });
  const liar = render(BoxRevealPanel, { ...panelProps, box: liarBox, initialStage: 'open' });
  const buttons = (html) => html.match(/<button[^>]*>.*?<\/button>/g);
  assert.deepEqual(buttons(truth), buttons(liar));
  assert.match(truth, /Close box &amp; pass to Alex/);
  assert.ok(truth.includes(truthBox.caption));
  assert.match(liar, /Your box is EMPTY/);
  const rootClass = (html) => html.match(/^<div class="([^"]*)"/)[1];
  assert.equal(rootClass(truth), rootClass(liar));
});

test('declare panel lists everyone in order with the secret hint', async () => {
  const { default: DeclareOrderPanel } = await importJsx(`${DIR}/DeclareOrderPanel.jsx`);
  const html = render(DeclareOrderPanel, { players, declareOrder: round.declareOrder, liarCountHint: 'maybe-two' });
  const first = players.find((p) => p.id === round.declareOrder[0]).name;
  const last = players.find((p) => p.id === round.declareOrder[7]).name;
  assert.ok(html.indexOf(`1. ${first}`) >= 0 && html.indexOf(`8. ${last}`) > html.indexOf(`1. ${first}`));
  assert.match(html, /might be more than one empty box/);
});

test('gallery shows real pictures and empty stamps; voided banner', async () => {
  const { default: BoxGallery } = await importJsx(`${DIR}/BoxGallery.jsx`);
  const html = render(BoxGallery, { players, round });
  assert.equal((html.match(/EMPTY: made it all up/g) || []).length, round.imposterIds.length);
  assert.ok(html.includes(truthBox.caption));
  assert.match(render(BoxGallery, { players, round: { ...round, voided: true } }), /The liar fled the scene!/);
});

test('open lid stays clear of the phone header', async () => {
  const { default: MysteryBox } = await importJsx(`${DIR}/MysteryBox.jsx`);
  const open = render(MysteryBox, { open: true, box: truthBox });
  const closed = render(MysteryBox, { open: false });
  assert.match(open, /data-lid-clearance="open"/);
  assert.match(closed, /data-lid-clearance="closed"/);
  assert.match(open, /mt-36/);
  assert.doesNotMatch(closed, /mt-36/);
});

test('source guards: no crackle, dwell constant, no framer-motion', () => {
  const panel = readFileSync(`${DIR}/BoxRevealPanel.jsx`, 'utf8');
  assert.doesNotMatch(panel, /FIRE_CRACKLE|crackle|isImposter/i);
  assert.match(panel, /REVEAL_MIN_DWELL_MS/);
  for (const file of ['MysteryBoxStage', 'MysteryBox', 'BoxRevealPanel', 'DeclareOrderPanel', 'BoxGallery']) {
    assert.doesNotMatch(readFileSync(`${DIR}/${file}.jsx`, 'utf8'), /framer-motion/);
  }
});
