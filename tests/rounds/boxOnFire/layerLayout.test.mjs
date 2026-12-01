import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBoxLayout, layerToStyle, collectBoxImageSources, STICKER_FILTER } from '../../../src/rounds/boxOnFire/layerLayout.js';

const render = {
  background: { entryId: 'bg', src: '/bg.jpg', width: 1600, height: 1200 },
  container: { entryId: 'ct', src: '/ct.png', frontSrc: '/ct-front.png', width: 800, height: 600, seat: { x: 0.5, y: 0.4 }, widthFrac: 0.5 },
  subject: { entryId: 'sb', src: '/sb.png', width: 600, height: 800, heightFrac: 0.5, anchors: { head: { x: 0.5, y: 0.1, angle: 8 }, hold: { x: 0.3, y: 0.5 }, base: { x: 0.5, y: 1 } } },
  headwear: { entryId: 'hw', src: '/hw.png', width: 600, height: 512, grip: { x: 0.5, y: 0.9 }, scale: 0.5 },
  held: null,
  tintFilter: 'hue-rotate(260deg)',
};
const close = (a, b) => Math.abs(a - b) < 1e-9;

test('z-order and skipped slots', () => {
  assert.deepEqual(computeBoxLayout(render).map((i) => i.key), ['background', 'container', 'subject', 'headwear', 'container-front']);
});

test('subject base sits on the container seat; hat grip sits on the head', () => {
  const items = Object.fromEntries(computeBoxLayout(render).map((i) => [i.key, i]));
  const ct = items.container; const sb = items.subject; const hw = items.headwear;
  const seatX = ct.leftPct + 0.5 * ct.widthPct;
  const seatY = ct.topPct + 0.4 * ct.heightPct;
  assert.ok(close(sb.leftPct + 0.5 * sb.widthPct, seatX));
  assert.ok(close(sb.topPct + 1 * sb.heightPct, seatY));
  assert.ok(close(hw.leftPct + 0.5 * hw.widthPct, sb.leftPct + 0.5 * sb.widthPct));
  assert.ok(close(hw.topPct + 0.9 * hw.heightPct, sb.topPct + 0.1 * sb.heightPct));
  assert.equal(hw.rotateDeg, 8);
  assert.ok(close(ct.topPct + ct.heightPct, 96));
  assert.equal(items['container-front'].src, '/ct-front.png');
  assert.equal(items['container-front'].topPct, ct.topPct);
});

test('subject filter combines tint and sticker; background is not stickered', () => {
  const items = Object.fromEntries(computeBoxLayout(render).map((i) => [i.key, i]));
  assert.equal(items.subject.filter, `hue-rotate(260deg) ${STICKER_FILTER}`);
  assert.equal(items.headwear.filter, STICKER_FILTER);
  assert.equal(items['container-front'].filter, 'none');
  assert.equal(items.background.filter, 'none');
  assert.equal(items.background.fit, 'cover');
});

test('layerToStyle produces percentage CSS', () => {
  const style = layerToStyle(computeBoxLayout(render).find((i) => i.key === 'headwear'));
  assert.equal(style.position, 'absolute');
  assert.match(style.left, /%$/);
  assert.equal(style.transform, 'rotate(8deg)');
  assert.match(style.transformOrigin, /^[\d.]+% [\d.]+%$/);
});

test('a box with no container centres the subject', () => {
  const solo = {
    ...render,
    container: null,
    held: { entryId: 'hd', src: '/hd.png', width: 512, height: 600, grip: { x: 0.5, y: 0.5 }, scale: 0.4 },
  };
  const items = Object.fromEntries(computeBoxLayout(solo).map((item) => [item.key, item]));
  assert.equal(items.container, undefined);
  const centre = items.subject.leftPct + items.subject.widthPct / 2;
  assert.ok(Math.abs(centre - 50) < 1, `centre ${centre}`);
  assert.ok(items.subject.topPct > 0);
  assert.ok(items.headwear);
  assert.ok(items.held);
});

test('two subjects sit side by side without overlapping', () => {
  const pair = {
    ...render,
    headwear: null,
    companion: {
      entryId: 'sb2', src: '/sb2.png', width: 600, height: 800, heightFrac: 0.5,
      anchors: { head: { x: 0.5, y: 0.1 }, hold: { x: 0.7, y: 0.5 }, base: { x: 0.5, y: 1 } },
    },
  };
  const items = computeBoxLayout(pair);
  const left = items.find((item) => item.key === 'subject');
  const right = items.find((item) => item.key === 'companion');
  assert.ok(left && right);
  assert.ok(left.leftPct + left.widthPct <= right.leftPct + 0.5, `${left.leftPct + left.widthPct} overlaps ${right.leftPct}`);
  assert.ok(left.topPct >= -1 && right.topPct >= -1);
});

test('collectBoxImageSources dedupes and skips empty boxes', () => {
  assert.deepEqual(
    collectBoxImageSources({ a: { empty: false, render }, b: { empty: true }, c: { empty: false, render } }),
    ['/bg.jpg', '/ct.png', '/sb.png', '/hw.png', '/ct-front.png'],
  );
});
