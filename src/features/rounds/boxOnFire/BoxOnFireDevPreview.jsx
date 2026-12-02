import { useEffect } from 'react';
import BoxRevealPanel from './BoxRevealPanel.jsx';
import BoxGallery from './BoxGallery.jsx';
import MysteryBoxStage from './MysteryBoxStage.jsx';
import { BOX_ON_FIRE_AVAILABLE, BOX_ON_FIRE_POOL, LAYER_SLOTS } from '../../../rounds/boxOnFire/layerPool.js';
import { makeLayerHistoryId } from '../../../rounds/boxOnFire/layerHistoryIds.js';
import { buildBoxOnFireRound } from '../../../rounds/boxOnFire/buildBoxOnFireRound.js';
import { computeBoxLayout } from '../../../rounds/boxOnFire/layerLayout.js';

const COLOURS = { background: '#1e3a8a', container: '#f59e0b', subject: '#10b981', headwear: '#ef4444', held: '#8b5cf6' };
const COUNTS = { background: 6, container: 8, subject: 14, headwear: 8, held: 8 };
const SIZES = { background: [1600, 1200], container: [800, 600], subject: [600, 800], headwear: [600, 512], held: [512, 600] };
const PLAYERS = Array.from({ length: 12 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` }));

function svgUri(slot, index, [w, h]) {
  const shape = slot === 'background'
    ? `<rect width="${w}" height="${h}" fill="${COLOURS[slot]}"/>`
    : `<rect x="${w * 0.1}" y="${h * 0.1}" width="${w * 0.8}" height="${h * 0.8}" rx="${w * 0.12}" fill="${COLOURS[slot]}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${shape}<text x="50%" y="55%" font-size="${h / 8}" text-anchor="middle" fill="#fff" font-family="Arial">${slot} ${index}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildPreviewPool() {
  const pool = Object.fromEntries(LAYER_SLOTS.map((slot) => [slot, []]));
  for (const slot of LAYER_SLOTS) {
    for (let i = 1; i <= COUNTS[slot]; i += 1) {
      const entryId = `${slot.slice(0, 2)}-preview-${i}`;
      const [width, height] = SIZES[slot];
      const id = makeLayerHistoryId(entryId);
      pool[slot].push({
        entryId, id, historyId: id, slot, src: svgUri(slot, i, SIZES[slot]), frontSrc: null, width, height,
        noun: `${slot} ${i}`, article: 'a', relation: 'sitting in', scenePhrase: `in preview place ${i}`,
        sizeClass: 'medium', holds: ['small', 'medium', 'large'], seat: { x: 0.5, y: 0.45 }, widthFrac: 0.5,
        heightFrac: 0.5, anchors: { head: { x: 0.5, y: 0.12, angle: -6 }, hold: { x: 0.3, y: 0.55 }, base: { x: 0.5, y: 0.97 } },
        grip: { x: 0.5, y: 0.9 }, scale: 0.4, normality: 1, tags: [], incompatibleTags: [], tintable: true,
      });
    }
  }
  return pool;
}

export default function BoxOnFireDevPreview({ view = 'reveal-truth' }) {
  const pool = BOX_ON_FIRE_AVAILABLE ? BOX_ON_FIRE_POOL : buildPreviewPool();
  const round = buildBoxOnFireRound({ players: PLAYERS, seed: 20261130, pool, hostLiarCount: 2 });
  const liarId = round.imposterIds[0];
  const truthId = PLAYERS.find((p) => !round.imposterIds.includes(p.id)).id;

  useEffect(() => {
    const timer = setTimeout(() => {
      const root = document.documentElement;
      root.dataset.pofOverflow = root.scrollWidth > window.innerWidth ? 'yes' : 'no';
    }, 1500);
    return () => clearTimeout(timer);
  }, [view]);

  let body;
  if (view === 'reveal-truth' || view === 'reveal-liar') {
    const box = round.boxesByPlayerId[view === 'reveal-truth' ? truthId : liarId];
    body = <BoxRevealPanel box={box} playerName="Sam" nextPlayerName="Alex" passLine="Preview" initialStage="open" />;
  } else if (view === 'gallery') {
    body = <BoxGallery players={PLAYERS} round={round} />;
  } else if (view === 'sheet') {
    body = (
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {Object.values(round.boxesByPlayerId).filter((b) => !b.empty).map((box) => <MysteryBoxStage key={box.caption} box={box} />)}
      </div>
    );
  } else {
    const box = round.boxesByPlayerId[truthId];
    body = (
      <div className="relative">
        <MysteryBoxStage box={box} />
        {computeBoxLayout(box.render).map((item) => (
          <span key={item.key} title={item.key} className="absolute h-2 w-2 rounded-full bg-yellow-300" style={{ left: `${item.leftPct}%`, top: `${item.topPct}%` }} />
        ))}
      </div>
    );
  }
  return <main className="min-h-screen bg-[#120038] p-3 text-white" data-pof-preview={view}>{body}</main>;
}
