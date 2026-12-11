import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importJsx, render } from '../helpers/renderJsx.mjs';
import { ROUND_TYPES } from '../../src/data/roundTypes.js';

const ROUND_IDS = [
  'prompt',
  'opinion',
  'picture',
  'pairs',
  'nameblame',
  'noise',
  'offtopic',
  'chain',
  'twotruths',
  'boxonfire',
  'sound',
  'video',
];

test('round stinger renders webm then mp4, muted, inline, autoplay, and skip for every round', async () => {
  const { default: IanRoundStinger } = await importJsx('src/components/IanRoundStinger.jsx');
  assert.equal(ROUND_IDS.length, 12);
  for (const roundId of ROUND_IDS) {
    assert.ok(ROUND_TYPES[roundId], roundId);
    const html = render(IanRoundStinger, { roundTypeId: roundId, reducedMotion: false, onDismiss: () => {} });
    assert.match(html, new RegExp(`data-testid="round-stinger"`));
    assert.match(html, new RegExp(`data-round-id="${roundId}"`));
    const webmAt = html.indexOf(`/assets/videos/rounds/round-${roundId}-stinger.webm`);
    const mp4At = html.indexOf(`/assets/videos/rounds/round-${roundId}-stinger.mp4`);
    assert.ok(webmAt > 0, `${roundId} webm source`);
    assert.ok(mp4At > webmAt, `${roundId} mp4 follows webm`);
    assert.match(html, /<video[^>]*muted/i);
    assert.match(html, /playsinline/i);
    assert.match(html, /autoplay/i);
    assert.doesNotMatch(html, /<video[^>]*\sloop/i);
    assert.match(html, /data-testid="round-stinger-skip"/);
    assert.match(html, /object-contain/);
  }
  const missing = render(IanRoundStinger, { roundTypeId: 'nope', reducedMotion: false, onDismiss: () => {} });
  assert.equal(missing, '');
});

test('reduced motion shows the round title and skip without a video', async () => {
  const { default: IanRoundStinger } = await importJsx('src/components/IanRoundStinger.jsx');
  const html = render(IanRoundStinger, {
    roundTypeId: 'prompt',
    reducedMotion: true,
    onDismiss: () => {},
  });
  assert.match(html, /data-reduced-motion="true"/);
  assert.match(html, /data-testid="round-stinger-title"/);
  assert.match(html, /HOT SEAT/);
  assert.doesNotMatch(html, /<video/);
  assert.match(html, /data-testid="round-stinger-skip"/);
});

test('intro screens opt into ian poster clips and host-intro overlays the stinger', () => {
  const app = readFileSync('src/App.jsx', 'utf8');
  for (const needle of [
    'useIanPosterIntro',
    'IanRoundStinger',
    'getIanPosterRoundStingerClip',
    'resolveThemeHostIntroPlayback',
  ]) {
    assert.ok(app.includes(needle), `App.jsx missing ${needle}`);
  }
});
