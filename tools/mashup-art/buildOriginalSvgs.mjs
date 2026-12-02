import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'svg');
const BG_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'svg-backgrounds');

const INK = '#241433';
const CREAM = '#fff6e4';
const PINK = '#f500c8';
const YELLOW = '#ffd400';
const ORANGE = '#ff7a00';
const TEAL = '#2ec4b6';
const BLUE = '#3b82f6';
const GREEN = '#3ddc6a';
const LILAC = '#c4b5fd';
const RED = '#fb7185';

const source = (slug) => ({
  provider: 'pof-original',
  providerId: `pof-art-${slug}`,
  contributor: 'Pants on Fire',
  license: 'POF original artwork',
  licenseType: 'pof-original',
  subjectRights: 'none',
  attributionRequired: false,
  rightsNotes: 'Drawn flat for Pants on Fire. No background to remove, no source photo.',
});

function svg(w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`;
}
const e = (cx, cy, rx, ry, fill) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const r = (x, y, w, h, fill, rx = 18) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const c = (cx, cy, rad, fill) => `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}"/>`;

function subjectSvg(draw) {
  return svg(600, 800, `${draw}<ellipse cx="300" cy="752" rx="70" ry="16" fill="${INK}" opacity="0.18"/>`);
}

const SUBJECTS = [
  ['sb-dinosaur', 'dinosaur', 'a', 'large', 0, ['animal'], ['hot'], (k) => `${e(250, 470, 150, 90, GREEN)}${e(430, 520, 90, 28, GREEN)}${r(250, 250, 46, 180, GREEN, 20)}${e(300, 140, 78, 58, GREEN)}${c(250, 150, 10, INK)}${r(300, 620, 28, 90, GREEN, 10)}${r(380, 620, 28, 70, GREEN, 10)}`],
  ['sb-penguin', 'penguin', 'a', 'medium', 1, ['animal'], ['hot'], () => `${e(300, 460, 120, 180, INK)}${e(300, 500, 70, 130, CREAM)}${e(300, 180, 70, 62, INK)}${e(300, 200, 36, 22, ORANGE)}${c(270, 170, 8, CREAM)}${c(330, 170, 8, CREAM)}`],
  ['sb-octopus', 'octopus', 'an', 'medium', 0, ['animal'], ['hot'], () => `${e(300, 280, 130, 110, PINK)}${c(250, 260, 12, CREAM)}${c(340, 260, 12, CREAM)}${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${180 + i * 34} 360 C${160 + i * 34} 520 ${220 + i * 30} 640 ${190 + i * 36} 720" stroke="${PINK}" stroke-width="28" fill="none" stroke-linecap="round"/>`).join('')}`],
  ['sb-robot', 'robot', 'a', 'medium', 0, [], [], () => `${r(210, 220, 180, 150, TEAL, 24)}${r(250, 90, 100, 90, TEAL, 16)}${c(280, 130, 12, YELLOW)}${c(330, 130, 12, YELLOW)}${r(255, 40, 12, 50, INK, 4)}${r(180, 280, 30, 120, TEAL, 10)}${r(390, 280, 30, 120, TEAL, 10)}${r(250, 560, 40, 140, INK, 12)}${r(330, 560, 40, 140, INK, 12)}`],
  ['sb-gnome', 'garden gnome', 'a', 'medium', 1, [], [], () => `${e(300, 520, 110, 140, RED)}${e(300, 250, 90, 80, CREAM)}${pathTri(300, 40, 150, 180, RED)}${e(300, 250, 70, 24, CREAM)}`],
  ['sb-sloth', 'sloth', 'a', 'medium', 1, ['animal'], ['hot'], () => `${e(300, 420, 130, 160, '#c4a574')}${e(300, 200, 80, 70, '#c4a574')}${e(250, 190, 28, 22, INK)}${e(350, 190, 28, 22, INK)}${c(250, 190, 8, CREAM)}${c(350, 190, 8, CREAM)}${r(120, 80, 22, 260, '#c4a574', 10)}${r(460, 80, 22, 260, '#c4a574', 10)}`],
  ['sb-goose', 'goose', 'a', 'medium', 1, ['animal'], ['hot'], () => `${e(300, 520, 120, 100, CREAM)}${pathNeck(300, 430, 300, 160, 36, CREAM)}${e(300, 140, 50, 40, CREAM)}${pathTri(360, 150, 80, 24, ORANGE)}`],
  ['sb-flamingo', 'flamingo', 'a', 'medium', 0, ['animal'], ['hot'], () => `${e(280, 500, 90, 70, PINK)}${pathNeck(250, 450, 340, 140, 22, PINK)}${e(360, 130, 36, 28, PINK)}${pathTri(400, 130, 50, 16, ORANGE)}${r(270, 560, 12, 180, PINK, 6)}`],
  ['sb-tortoise', 'tortoise', 'a', 'medium', 1, ['animal'], ['hot'], () => `${e(300, 420, 170, 110, GREEN)}${e(300, 400, 120, 70, '#166534')}${e(300, 250, 60, 46, GREEN)}${r(180, 500, 28, 40, GREEN, 8)}${r(400, 500, 28, 40, GREEN, 8)}`],
  ['sb-snowman', 'snowman', 'a', 'medium', 1, [], [], () => `${c(300, 560, 120, CREAM)}${c(300, 360, 90, CREAM)}${c(300, 190, 64, CREAM)}${c(270, 180, 6, INK)}${c(320, 180, 6, INK)}${pathTri(340, 190, 40, 12, ORANGE)}`],
  ['sb-cactus', 'cactus', 'a', 'medium', 1, [], [], () => `${r(250, 180, 100, 480, GREEN, 40)}${r(120, 300, 140, 46, GREEN, 20)}${r(340, 240, 140, 46, GREEN, 20)}${c(280, 280, 6, INK)}${c(320, 280, 6, INK)}`],
  ['sb-owl', 'owl', 'an', 'medium', 1, ['animal'], ['hot'], () => `${e(300, 440, 130, 170, '#a16207')}${e(300, 220, 90, 80, '#a16207')}${c(260, 210, 28, CREAM)}${c(340, 210, 28, CREAM)}${c(260, 210, 10, INK)}${c(340, 210, 10, INK)}${pathTri(300, 40, 40, 50, '#a16207')}${pathTri(360, 40, 40, 50, '#a16207')}`],
  ['sb-llama', 'llama', 'a', 'medium', 1, ['animal'], ['hot'], () => `${e(280, 540, 110, 90, CREAM)}${r(300, 180, 40, 280, CREAM, 16)}${e(330, 160, 50, 40, CREAM)}${e(300, 130, 16, 28, CREAM)}`],
  ['sb-crab', 'crab', 'a', 'small', 0, ['animal'], ['hot'], () => `${e(300, 420, 150, 80, RED)}${c(250, 390, 10, INK)}${c(340, 390, 10, INK)}${pathClaw(120, 300, RED)}${pathClaw(480, 300, RED)}`],
  ['sb-frog', 'frog', 'a', 'small', 1, ['animal'], ['hot'], () => `${e(300, 460, 140, 90, GREEN)}${c(230, 340, 36, GREEN)}${c(370, 340, 36, GREEN)}${c(230, 340, 12, INK)}${c(370, 340, 12, INK)}`],
  ['sb-cat', 'cat', 'a', 'medium', 2, ['animal'], ['hot'], () => `${e(300, 500, 110, 130, ORANGE)}${e(300, 250, 70, 60, ORANGE)}${pathTri(240, 140, 50, 70, ORANGE)}${pathTri(360, 140, 50, 70, ORANGE)}${c(280, 245, 6, INK)}${c(320, 245, 6, INK)}${pathTail()}`],
  ['sb-fish', 'fish', 'a', 'small', 1, ['animal'], ['hot'], () => `${e(300, 400, 160, 80, BLUE)}${pathTri(120, 400, 80, 90, BLUE)}${c(400, 380, 8, INK)}`],
  ['sb-mouse', 'mouse', 'a', 'small', 2, ['animal'], ['hot'], () => `${e(300, 460, 100, 80, '#d6d3d1')}${c(240, 300, 40, '#d6d3d1')}${c(360, 300, 40, '#d6d3d1')}${c(250, 300, 8, PINK)}${c(350, 300, 8, PINK)}${pathTail()}`],
  ['sb-elephant', 'elephant', 'an', 'large', 1, ['animal'], ['hot'], () => `${e(320, 420, 150, 130, '#94a3b8')}${e(250, 220, 80, 70, '#94a3b8')}${pathTrunk()}${e(180, 180, 30, 46, '#94a3b8')}`],
  ['sb-bear', 'bear', 'a', 'large', 2, ['animal'], ['hot'], () => `${e(300, 480, 140, 150, '#92400e')}${e(300, 230, 90, 80, '#92400e')}${c(220, 150, 28, '#92400e')}${c(380, 150, 28, '#92400e')}${e(300, 250, 24, 16, CREAM)}`],
  ['sb-fox', 'fox', 'a', 'medium', 1, ['animal'], ['hot'], () => `${e(300, 500, 100, 120, ORANGE)}${e(300, 250, 64, 56, ORANGE)}${pathTri(230, 140, 46, 80, ORANGE)}${pathTri(370, 140, 46, 80, ORANGE)}${e(300, 270, 20, 12, CREAM)}${pathTail()}`],
  ['sb-rabbit', 'rabbit', 'a', 'medium', 1, ['animal'], ['hot'], () => `${e(300, 500, 100, 130, CREAM)}${e(300, 280, 60, 50, CREAM)}${e(250, 120, 18, 70, CREAM)}${e(340, 120, 18, 70, CREAM)}`],
  ['sb-duck', 'duck', 'a', 'small', 1, ['animal'], ['hot'], () => `${e(300, 480, 120, 80, YELLOW)}${e(380, 360, 50, 40, YELLOW)}${pathTri(430, 360, 50, 16, ORANGE)}`],
  ['sb-snail', 'snail', 'a', 'small', 0, ['animal'], ['hot'], () => `${c(340, 400, 90, LILAC)}${c(340, 400, 40, CREAM)}${e(200, 460, 80, 36, GREEN)}`],
  ['sb-bee', 'bee', 'a', 'small', 0, ['animal'], ['hot'], () => `${e(300, 420, 70, 90, YELLOW)}${r(240, 400, 120, 16, INK, 4)}${r(250, 440, 100, 16, INK, 4)}${e(220, 360, 50, 24, CREAM)}${e(380, 360, 50, 24, CREAM)}`],
  ['sb-whale', 'whale', 'a', 'large', 1, ['animal'], ['hot'], () => `${e(320, 430, 200, 110, BLUE)}${pathTri(140, 400, 70, 80, BLUE)}${c(450, 400, 8, INK)}`],
  ['sb-parrot', 'parrot', 'a', 'medium', 0, ['animal'], ['hot'], () => `${e(300, 460, 90, 120, GREEN)}${e(340, 250, 50, 46, GREEN)}${pathTri(390, 250, 60, 28, ORANGE)}${e(220, 420, 70, 30, RED)}`],
  ['sb-hedgehog', 'hedgehog', 'a', 'small', 1, ['animal'], ['hot'], () => `${e(300, 460, 130, 80, '#a16207')}${[0, 1, 2, 3, 4, 5, 6].map((i) => pathTri(180 + i * 36, 360, 20, 50, INK)).join('')}${e(400, 430, 36, 28, CREAM)}`],
  ['sb-seal', 'seal', 'a', 'medium', 1, ['animal'], ['hot'], () => `${e(300, 460, 160, 90, '#64748b')}${e(420, 360, 50, 40, '#64748b')}${c(440, 350, 6, INK)}`],
  ['sb-panda', 'panda', 'a', 'medium', 1, ['animal'], ['hot'], () => `${e(300, 480, 130, 140, CREAM)}${e(300, 240, 80, 70, CREAM)}${c(220, 170, 26, INK)}${c(380, 170, 26, INK)}${e(270, 240, 22, 18, INK)}${e(340, 240, 22, 18, INK)}`],
];

function pathTri(x, y, w, h, fill) {
  return `<polygon points="${x},${y + h} ${x + w / 2},${y} ${x + w},${y + h}" fill="${fill}"/>`;
}
function pathNeck(x1, y1, x2, y2, sw, fill) {
  return `<path d="M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}" stroke="${fill}" stroke-width="${sw}" fill="none" stroke-linecap="round"/>`;
}
function pathTail() {
  return `<path d="M400 560 C480 520 500 400 440 340" stroke="${ORANGE}" stroke-width="18" fill="none" stroke-linecap="round"/>`;
}
function pathTrunk() {
  return `<path d="M220 250 C140 320 160 460 220 500" stroke="#94a3b8" stroke-width="28" fill="none" stroke-linecap="round"/>`;
}
function pathClaw(x, y, fill) {
  return `<path d="M${x} ${y + 80} C${x - 40} ${y} ${x + 40} ${y} ${x} ${y + 40}" stroke="${fill}" stroke-width="22" fill="none" stroke-linecap="round"/>`;
}

const CONTAINERS = [
  ['ct-custard', 'bowl of custard', 'a', 'sitting in', ['small', 'medium', 'large'], [], 1, YELLOW],
  ['ct-bathtub', 'bathtub', 'a', 'floating in', ['small', 'medium', 'large'], ['wet'], 2, BLUE],
  ['ct-trolley', 'shopping trolley', 'a', 'standing in', ['small', 'medium', 'large'], [], 1, TEAL],
  ['ct-teacup', 'teacup', 'a', 'sitting in', ['small'], ['hot'], 2, CREAM],
  ['ct-boot', 'wellington boot', 'a', 'standing in', ['small', 'medium'], ['wet'], 0, GREEN],
  ['ct-barrow', 'wheelbarrow', 'a', 'sitting in', ['medium', 'large'], [], 1, ORANGE],
  ['ct-pool', 'paddling pool', 'a', 'floating in', ['small', 'medium', 'large'], ['wet'], 1, BLUE],
  ['ct-shoe', 'giant shoe', 'a', 'sitting in', ['small', 'medium'], [], 0, RED],
  ['ct-box', 'cardboard box', 'a', 'sitting in', ['small', 'medium', 'large'], [], 2, '#d6b48a'],
  ['ct-basket', 'balloon basket', 'a', 'standing in', ['small', 'medium', 'large'], [], 0, '#a16207'],
  ['ct-pot', 'flowerpot', 'a', 'standing in', ['small', 'medium'], [], 2, ORANGE],
  ['ct-bucket', 'bucket', 'a', 'sitting in', ['small', 'medium', 'large'], [], 1, TEAL],
  ['ct-nest', 'nest', 'a', 'sitting in', ['small'], [], 1, '#a16207'],
  ['ct-case', 'suitcase', 'a', 'sitting in', ['small', 'medium', 'large'], [], 1, PINK],
  ['ct-canoe', 'canoe', 'a', 'floating in', ['medium', 'large'], ['wet'], 1, RED],
  ['ct-hammock', 'hammock', 'a', 'lying in', ['small', 'medium', 'large'], [], 1, LILAC],
  ['ct-tank', 'fish tank', 'a', 'floating in', ['small', 'medium'], ['wet'], 0, BLUE],
  ['ct-picnic', 'picnic basket', 'a', 'sitting in', ['small', 'medium'], ['food'], 2, '#a16207'],
  ['ct-pan', 'saucepan', 'a', 'sitting in', ['small', 'medium'], ['hot'], 1, INK],
  ['ct-tub', 'wooden tub', 'a', 'standing in', ['small', 'medium', 'large'], [], 1, '#d6b48a'],
];

const HATS = [
  ['hw-top-hat', 'top hat', 'a', 1, INK],
  ['hw-crown', 'crown', 'a', 0, YELLOW],
  ['hw-cone', 'traffic cone', 'a', 0, ORANGE],
  ['hw-party', 'party hat', 'a', 1, PINK],
  ['hw-cosy', 'tea cosy', 'a', 1, RED],
  ['hw-sun', 'sun hat', 'a', 2, CREAM],
  ['hw-bobble', 'bobble hat', 'a', 1, TEAL],
  ['hw-chef', 'chef hat', 'a', 1, CREAM],
  ['hw-swim', 'swimming cap', 'a', 2, BLUE],
  ['hw-flowers', 'flower crown', 'a', 0, PINK],
  ['hw-beret', 'beret', 'a', 2, RED],
  ['hw-lamp', 'lampshade', 'a', 0, YELLOW],
  ['hw-colander', 'colander', 'a', 0, TEAL],
  ['hw-boat', 'paper boat', 'a', 0, BLUE],
  ['hw-propeller', 'propeller cap', 'a', 0, GREEN],
  ['hw-nightcap', 'nightcap', 'a', 1, LILAC],
  ['hw-hardhat', 'hard hat', 'a', 2, YELLOW],
  ['hw-bowler', 'bowler hat', 'a', 2, INK],
  ['hw-mortar', 'mortarboard', 'a', 1, INK],
  ['hw-shower', 'shower cap', 'a', 0, PINK],
];

const HELD = [
  ['hd-trumpet', 'trumpet', 'a', 1, [], YELLOW],
  ['hd-duck', 'rubber duck', 'a', 0, [], YELLOW],
  ['hd-balloon', 'balloon', 'a', 1, [], PINK],
  ['hd-baguette', 'baguette', 'a', 1, ['food'], '#d6b48a'],
  ['hd-can', 'watering can', 'a', 1, [], TEAL],
  ['hd-kite', 'kite', 'a', 0, [], RED],
  ['hd-brolly', 'umbrella', 'an', 1, [], BLUE],
  ['hd-duster', 'feather duster', 'a', 1, [], PINK],
  ['hd-spoon', 'giant spoon', 'a', 0, [], CREAM],
  ['hd-lolly', 'lollipop', 'a', 0, ['food'], RED],
  ['hd-brush', 'toothbrush', 'a', 2, [], BLUE],
  ['hd-racket', 'tennis racket', 'a', 2, [], GREEN],
  ['hd-book', 'book', 'a', 2, [], ORANGE],
  ['hd-flower', 'flower', 'a', 1, [], PINK],
  ['hd-lantern', 'lantern', 'a', 1, [], YELLOW],
  ['hd-mug', 'mug', 'a', 2, [], CREAM],
  ['hd-maraca', 'maraca', 'a', 0, [], RED],
  ['hd-scope', 'telescope', 'a', 1, [], INK],
  ['hd-pillow', 'pillow', 'a', 2, [], LILAC],
  ['hd-broom', 'broom', 'a', 1, [], '#a16207'],
];

const BACKGROUNDS = [
  ['bg-moon', 'on the Moon', 0, `${r(0, 0, 1600, 1200, '#0f172a', 0)}${c(1100, 280, 180, '#e2e8f0')}${c(400, 700, 40, '#334155')}${c(700, 860, 70, '#334155')}`],
  ['bg-beach', 'at the beach', 1, `${r(0, 0, 1600, 700, '#7dd3fc', 0)}${r(0, 700, 1600, 500, '#fde68a', 0)}${c(300, 220, 70, YELLOW)}`],
  ['bg-carpark', 'in a car park', 2, `${r(0, 0, 1600, 1200, '#64748b', 0)}${r(120, 200, 1360, 18, YELLOW, 4)}${r(120, 560, 1360, 18, YELLOW, 4)}${r(120, 920, 1360, 18, YELLOW, 4)}`],
  ['bg-library', 'in a library', 1, `${r(0, 0, 1600, 1200, '#7c2d12', 0)}${r(80, 160, 1440, 900, '#92400e', 12)}${[0, 1, 2, 3, 4].map((i) => r(140, 240 + i * 150, 1320, 28, '#d6b48a', 4)).join('')}`],
  ['bg-bowling', 'in a bowling alley', 1, `${r(0, 0, 1600, 1200, '#3b0764', 0)}${[0, 1, 2, 3].map((i) => r(180 + i * 340, 200, 200, 800, '#d6b48a', 8)).join('')}`],
  ['bg-forest', 'in a snowy forest', 1, `${r(0, 0, 1600, 1200, '#e0f2fe', 0)}${[200, 500, 800, 1100, 1400].map((x) => `${pathTri(x - 80, 200, 160, 500, '#166534')}${r(x - 16, 700, 32, 280, '#78350f', 4)}`).join('')}`],
  ['bg-kitchen', 'in a kitchen', 2, `${r(0, 0, 1600, 1200, '#ffedd5', 0)}${r(0, 800, 1600, 400, '#fdba74', 0)}${r(200, 160, 360, 280, '#bae6fd', 8)}`],
  ['bg-jungle', 'in a jungle', 0, `${r(0, 0, 1600, 1200, '#14532d', 0)}${e(300, 200, 220, 80, GREEN)}${e(900, 280, 260, 90, '#166534')}${e(1300, 180, 200, 70, GREEN)}`],
  ['bg-snow', 'on a snowfield', 1, `${r(0, 0, 1600, 1200, '#f8fafc', 0)}${e(800, 900, 700, 180, '#e2e8f0')}${c(400, 200, 40, '#bae6fd')}`],
  ['bg-courtyard', 'in a castle courtyard', 1, `${r(0, 0, 1600, 1200, '#d6d3d1', 0)}${r(0, 0, 1600, 280, '#78716c', 0)}${r(80, 40, 80, 240, '#57534e', 0)}${r(1440, 40, 80, 240, '#57534e', 0)}`],
  ['bg-sea', 'under the sea', 0, `${r(0, 0, 1600, 1200, '#1d4ed8', 0)}${c(300, 300, 30, '#bfdbfe')}${c(900, 500, 20, '#bfdbfe')}${e(1200, 900, 180, 40, GREEN)}`],
  ['bg-picnic', 'at a picnic', 2, `${r(0, 0, 1600, 520, '#7dd3fc', 0)}${r(0, 520, 1600, 680, '#4ade80', 0)}${c(1280, 160, 60, YELLOW)}`],
];

function bowl(fill) {
  return `${e(400, 360, 280, 150, fill)}${e(400, 340, 240, 90, CREAM)}`;
}
function bowlFront(fill) {
  return `<ellipse cx="400" cy="300" rx="280" ry="48" fill="none" stroke="${fill}" stroke-width="36"/>`;
}

function hatSvg(kind, fill) {
  if (kind.includes('crown')) return `${pathTri(80, 360, 80, 160, fill)}${pathTri(200, 360, 80, 200, fill)}${pathTri(320, 360, 80, 160, fill)}${pathTri(440, 360, 80, 180, fill)}`;
  if (kind.includes('cone') || kind.includes('party')) return pathTri(120, 420, 360, 340, fill);
  if (kind.includes('sun') || kind.includes('lamp')) return `${e(300, 300, 220, 40, fill)}${e(300, 220, 80, 50, fill)}`;
  if (kind.includes('bobble') || kind.includes('night')) return `${e(300, 260, 120, 90, fill)}${c(300, 80, 36, fill)}`;
  if (kind.includes('chef')) return `${e(300, 280, 140, 80, fill)}${r(180, 340, 240, 50, fill, 8)}`;
  if (kind.includes('flowers')) return [0, 1, 2, 3, 4, 5].map((i) => c(80 + i * 90, 300, 36, i % 2 ? PINK : YELLOW)).join('');
  if (kind.includes('mortar')) return `${r(40, 220, 520, 36, fill, 4)}${c(520, 180, 16, YELLOW)}`;
  return `${e(300, 250, 110, 80, fill)}${r(140, 320, 320, 36, fill, 8)}`;
}

function heldSvg(id, fill) {
  if (id.includes('trumpet')) return `<rect x="40" y="250" width="300" height="36" rx="12" fill="${fill}"/><ellipse cx="380" cy="268" rx="70" ry="80" fill="${fill}"/>`;
  if (id.includes('duck')) return `${e(256, 300, 90, 60, fill)}${pathTri(340, 280, 50, 20, ORANGE)}`;
  if (id.includes('balloon')) return `${c(256, 220, 90, fill)}<path d="M256 310 L256 520" stroke="${INK}" stroke-width="6"/>`;
  if (id.includes('baguette')) return `<rect x="80" y="250" width="360" height="70" rx="30" fill="${fill}" transform="rotate(-20 256 300)"/>`;
  if (id.includes('brolly') || id.includes('kite')) return `${pathTri(80, 280, 360, 200, fill)}<rect x="246" y="280" width="16" height="260" fill="${INK}"/>`;
  if (id.includes('spoon') || id.includes('brush') || id.includes('broom') || id.includes('scope')) return `<rect x="230" y="80" width="28" height="420" rx="10" fill="${INK}"/><ellipse cx="244" cy="120" rx="70" ry="40" fill="${fill}"/>`;
  if (id.includes('book')) return r(140, 160, 220, 280, fill, 8);
  if (id.includes('flower')) return `${c(256, 240, 30, YELLOW)}${c(200, 200, 28, fill)}${c(310, 200, 28, fill)}${c(210, 290, 28, fill)}${c(300, 290, 28, fill)}<rect x="246" y="300" width="16" height="200" fill="${GREEN}"/>`;
  return `${e(256, 280, 90, 110, fill)}<rect x="230" y="380" width="50" height="40" rx="8" fill="${INK}"/>`;
}

const SUBJECT_ANCHORS = {
  'sb-dinosaur': { head: { x: 0.5, y: 0.18, angle: -6 }, hold: { x: 0.32, y: 0.5 }, base: { x: 0.5, y: 0.89 } },
  'sb-penguin': { head: { x: 0.5, y: 0.23, angle: 4 }, hold: { x: 0.32, y: 0.5 }, base: { x: 0.5, y: 0.8 } },
  'sb-octopus': { head: { x: 0.5, y: 0.35, angle: -4 }, hold: { x: 0.32, y: 0.5 }, base: { x: 0.5, y: 0.9 } },
  'sb-robot': { head: { x: 0.5, y: 0.17, angle: 0 }, hold: { x: 0.3, y: 0.45 }, base: { x: 0.5, y: 0.88 } },
  'sb-gnome': { head: { x: 0.5, y: 0.31, angle: 0 }, hold: { x: 0.32, y: 0.55 }, base: { x: 0.5, y: 0.82 } },
  'sb-sloth': { head: { x: 0.5, y: 0.25, angle: -6 }, hold: { x: 0.28, y: 0.45 }, base: { x: 0.5, y: 0.73 } },
  'sb-goose': { head: { x: 0.5, y: 0.18, angle: 6 }, hold: { x: 0.35, y: 0.5 }, base: { x: 0.5, y: 0.78 } },
  'sb-flamingo': { head: { x: 0.6, y: 0.16, angle: -8 }, hold: { x: 0.35, y: 0.5 }, base: { x: 0.45, y: 0.92 } },
  'sb-tortoise': { head: { x: 0.5, y: 0.31, angle: 0 }, hold: { x: 0.32, y: 0.48 }, base: { x: 0.5, y: 0.66 } },
  'sb-snowman': { head: { x: 0.5, y: 0.24, angle: 0 }, hold: { x: 0.32, y: 0.45 }, base: { x: 0.5, y: 0.85 } },
  'sb-cactus': { head: { x: 0.5, y: 0.35, angle: 0 }, hold: { x: 0.62, y: 0.33 }, base: { x: 0.5, y: 0.82 } },
  'sb-owl': { head: { x: 0.5, y: 0.28, angle: 0 }, hold: { x: 0.32, y: 0.5 }, base: { x: 0.5, y: 0.76 } },
  'sb-llama': { head: { x: 0.55, y: 0.2, angle: 4 }, hold: { x: 0.35, y: 0.55 }, base: { x: 0.47, y: 0.79 } },
  'sb-crab': { head: { x: 0.5, y: 0.49, angle: 0 }, hold: { x: 0.22, y: 0.42 }, base: { x: 0.5, y: 0.63 } },
  'sb-frog': { head: { x: 0.5, y: 0.42, angle: 0 }, hold: { x: 0.32, y: 0.52 }, base: { x: 0.5, y: 0.69 } },
  'sb-cat': { head: { x: 0.5, y: 0.31, angle: -4 }, hold: { x: 0.3, y: 0.55 }, base: { x: 0.5, y: 0.79 } },
  'sb-fish': { head: { x: 0.67, y: 0.48, angle: 0 }, hold: { x: 0.4, y: 0.5 }, base: { x: 0.5, y: 0.6 } },
  'sb-mouse': { head: { x: 0.5, y: 0.38, angle: 0 }, hold: { x: 0.32, y: 0.52 }, base: { x: 0.5, y: 0.68 } },
  'sb-elephant': { head: { x: 0.42, y: 0.28, angle: -6 }, hold: { x: 0.3, y: 0.45 }, base: { x: 0.53, y: 0.69 } },
  'sb-bear': { head: { x: 0.5, y: 0.29, angle: 0 }, hold: { x: 0.32, y: 0.5 }, base: { x: 0.5, y: 0.79 } },
  'sb-fox': { head: { x: 0.5, y: 0.31, angle: 4 }, hold: { x: 0.32, y: 0.52 }, base: { x: 0.5, y: 0.78 } },
  'sb-rabbit': { head: { x: 0.5, y: 0.35, angle: 0 }, hold: { x: 0.32, y: 0.55 }, base: { x: 0.5, y: 0.79 } },
  'sb-duck': { head: { x: 0.63, y: 0.45, angle: 6 }, hold: { x: 0.4, y: 0.55 }, base: { x: 0.5, y: 0.7 } },
  'sb-snail': { head: { x: 0.33, y: 0.55, angle: 0 }, hold: { x: 0.4, y: 0.55 }, base: { x: 0.5, y: 0.62 } },
  'sb-bee': { head: { x: 0.5, y: 0.48, angle: 0 }, hold: { x: 0.32, y: 0.55 }, base: { x: 0.5, y: 0.64 } },
  'sb-whale': { head: { x: 0.7, y: 0.5, angle: 0 }, hold: { x: 0.4, y: 0.52 }, base: { x: 0.5, y: 0.68 } },
  'sb-parrot': { head: { x: 0.57, y: 0.31, angle: 6 }, hold: { x: 0.35, y: 0.52 }, base: { x: 0.5, y: 0.73 } },
  'sb-hedgehog': { head: { x: 0.67, y: 0.54, angle: 0 }, hold: { x: 0.4, y: 0.55 }, base: { x: 0.5, y: 0.68 } },
  'sb-seal': { head: { x: 0.7, y: 0.45, angle: -4 }, hold: { x: 0.4, y: 0.55 }, base: { x: 0.5, y: 0.69 } },
  'sb-panda': { head: { x: 0.5, y: 0.3, angle: 0 }, hold: { x: 0.32, y: 0.52 }, base: { x: 0.5, y: 0.78 } },
};

mkdirSync(ROOT, { recursive: true });
mkdirSync(BG_ROOT, { recursive: true });

const catalog = { subjects: [], containers: [], headwear: [], held: [], backgrounds: [] };

for (const [entryId, noun, article, sizeClass, normality, tags, incompatibleTags, draw] of SUBJECTS) {
  writeFileSync(path.join(ROOT, `${entryId}.svg`), subjectSvg(draw()));
  catalog.subjects.push({
    entryId, slot: 'subject', noun, article, sizeClass, normality, tags, incompatibleTags,
    tintable: true, heightFrac: sizeClass === 'large' ? 0.62 : sizeClass === 'small' ? 0.42 : 0.52,
    anchors: SUBJECT_ANCHORS[entryId],
  });
}

for (const [entryId, noun, article, relation, holds, tags, normality, fill] of CONTAINERS) {
  writeFileSync(path.join(ROOT, `${entryId}.svg`), svg(800, 600, bowl(fill)));
  writeFileSync(path.join(ROOT, `${entryId}-front.svg`), svg(800, 600, bowlFront(fill)));
  catalog.containers.push({
    entryId, slot: 'container', noun, article, relation, holds, tags, incompatibleTags: [],
    normality, seat: { x: 0.5, y: 0.55 }, widthFrac: holds.includes('large') ? 0.7 : 0.55,
    frontFile: `layers/${entryId}-front.png`,
  });
}

for (const [entryId, noun, article, normality, fill] of HATS) {
  writeFileSync(path.join(ROOT, `${entryId}.svg`), svg(600, 512, hatSvg(entryId, fill)));
  catalog.headwear.push({
    entryId, slot: 'headwear', noun, article, normality, tags: [], incompatibleTags: [],
    grip: { x: 0.5, y: 0.7 }, scale: 0.55,
  });
}

for (const [entryId, noun, article, normality, tags, fill] of HELD) {
  writeFileSync(path.join(ROOT, `${entryId}.svg`), svg(512, 600, heldSvg(entryId, fill)));
  catalog.held.push({
    entryId, slot: 'held', noun, article, normality, tags, incompatibleTags: [],
    grip: { x: 0.5, y: 0.42 }, scale: 0.32,
  });
}

for (const [entryId, scenePhrase, normality, body] of BACKGROUNDS) {
  writeFileSync(path.join(BG_ROOT, `${entryId}.svg`), svg(1600, 1200, body));
  catalog.backgrounds.push({
    entryId, slot: 'background', scenePhrase, normality, tags: [], incompatibleTags: [],
  });
}

writeFileSync(path.join(path.dirname(ROOT), 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`[buildOriginalSvgs] ${SUBJECTS.length + CONTAINERS.length * 2 + HATS.length + HELD.length} cut-out svgs, ${BACKGROUNDS.length} backgrounds`);
