/**
 * POF-original atmospheric backdrops. Lighting only: gradients, floor, horizon, bokeh.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.resolve('public/assets/graphic-packs/mashup/mashup-core-v1/layers');
const SOURCE = {
  provider: 'pof-original',
  contributor: 'Pants on Fire',
  license: 'POF original artwork',
  licenseType: 'pof-original',
  subjectRights: 'none',
  attributionRequired: false,
  rightsNotes: 'Original atmospheric backdrop painted for Pants on Fire. No photo and no third-party art.',
};

const scenes = [
  ['bg-neon', 'on a neon stage', '#14001f', '#3b0764', '#f500c8', '#22d3ee', '#2a0838'],
  ['bg-rooftop', 'on a starry rooftop', '#070b18', '#1e1b4b', '#fbbf24', '#818cf8', '#111827'],
  ['bg-beach', 'on a sunset beach', '#4c1d95', '#fb7185', '#fde047', '#7c3aed', '#7c2d12'],
  ['bg-pines', 'in snowy pines', '#0f172a', '#1e3a5f', '#e0f2fe', '#86efac', '#0f172a'],
  ['bg-kitchen', 'in a cozy kitchen', '#3b0764', '#7c2d12', '#fdba74', '#f500c8', '#431407'],
  ['bg-castle', 'at a misty castle', '#1e1b4b', '#312e81', '#c4b5fd', '#fde68a', '#1f2937'],
  ['bg-lagoon', 'in a tropical lagoon', '#042f2e', '#0f766e', '#5eead4', '#fde047', '#134e4a'],
  ['bg-disco', 'on a disco floor', '#090014', '#3b0764', '#f500c8', '#22d3ee', '#1e1b4b'],
  ['bg-picnic', 'on a picnic meadow', '#14532d', '#4ade80', '#fde047', '#86efac', '#166534'],
  ['bg-autumn', 'in an autumn park', '#431407', '#9a3412', '#fdba74', '#f97316', '#7c2d12'],
  ['bg-candy', 'on a candy cloud', '#4a044e', '#e879f9', '#f9a8d4', '#67e8f9', '#701a75'],
  ['bg-desert', 'at desert dusk', '#4c1d95', '#c2410c', '#fbbf24', '#fb7185', '#7c2d12'],
];

function wrap(body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 1600 1200">
  <defs>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="36"/></filter>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
  </defs>
  ${body}
</svg>`;
}

const art = {
  'bg-neon': wrap(`<rect width="1600" height="1200" fill="#120018"/>
    <rect y="700" width="1600" height="500" fill="#3b0764"/>
    <g filter="url(#soft)"><ellipse cx="800" cy="760" rx="700" ry="80" fill="#f500c8" opacity="0.85"/>
    <circle cx="220" cy="280" r="160" fill="#22d3ee" opacity="0.45"/><circle cx="1380" cy="240" r="140" fill="#f500c8" opacity="0.5"/></g>
    <path d="M0 780 H1600" stroke="#22d3ee" stroke-width="4" opacity="0.8"/>`),
  'bg-rooftop': wrap(`<rect width="1600" height="1200" fill="#070b18"/>
    ${Array.from({ length: 40 }, (_, i) => `<circle cx="${40 + (i * 97) % 1560}" cy="${30 + (i * 53) % 520}" r="${1 + (i % 3)}" fill="#e0e7ff"/>`).join('')}
    <g filter="url(#soft)"><ellipse cx="800" cy="860" rx="760" ry="180" fill="#312e81" opacity="0.9"/>
    <ellipse cx="900" cy="700" rx="280" ry="40" fill="#fbbf24" opacity="0.35"/></g>`),
  'bg-beach': wrap(`<rect width="1600" height="1200" fill="#fb7185"/>
    <rect y="620" width="1600" height="220" fill="#38bdf8"/>
    <rect y="820" width="1600" height="380" fill="#fde68a"/>
    <g filter="url(#glow)"><circle cx="1180" cy="520" r="90" fill="#fde047"/></g>`),
  'bg-pines': wrap(`<rect width="1600" height="1200" fill="#dbeafe"/>
    <rect y="680" width="1600" height="520" fill="#f8fafc"/>
    <g filter="url(#soft)"><ellipse cx="800" cy="700" rx="800" ry="90" fill="#86efac" opacity="0.45"/>
    <ellipse cx="300" cy="240" rx="200" ry="60" fill="#ffffff" opacity="0.7"/></g>`),
  'bg-kitchen': wrap(`<rect width="1600" height="1200" fill="#431407"/>
    <rect x="180" y="120" width="520" height="360" rx="24" fill="#fdba74"/>
    <g filter="url(#soft)"><rect x="180" y="120" width="520" height="360" fill="#fde68a" opacity="0.8"/>
    <rect y="760" width="1600" height="440" fill="#9a3412"/></g>`),
  'bg-castle': wrap(`<rect width="1600" height="1200" fill="#1e1b4b"/>
    <g filter="url(#soft)"><ellipse cx="800" cy="640" rx="700" ry="220" fill="#c4b5fd" opacity="0.45"/>
    <ellipse cx="1080" cy="520" rx="80" ry="40" fill="#fde68a" opacity="0.8"/>
    <rect y="860" width="1600" height="340" fill="#312e81"/></g>`),
  'bg-lagoon': wrap(`<rect width="1600" height="1200" fill="#042f2e"/>
    <rect y="480" width="1600" height="720" fill="#0f766e"/>
    <g filter="url(#glow)"><ellipse cx="400" cy="360" rx="120" ry="50" fill="#fde047" opacity="0.8"/>
    <path d="M0 560 C400 500 800 620 1600 520" fill="none" stroke="#99f6e4" stroke-width="8" opacity="0.7"/></g>`),
  'bg-disco': wrap(`<rect width="1600" height="1200" fill="#090014"/>
    <g filter="url(#soft)">${[0, 1, 2, 3, 4].map((i) => `<rect x="${i * 320}" y="780" width="300" height="420" fill="${['#f500c8', '#22d3ee', '#a855f7', '#fde047', '#fb7185'][i]}" opacity="0.55"/>`).join('')}
    <circle cx="300" cy="220" r="70" fill="#22d3ee"/><circle cx="900" cy="160" r="50" fill="#f500c8"/><circle cx="1300" cy="280" r="80" fill="#fde047" opacity="0.7"/></g>`),
  'bg-picnic': wrap(`<rect width="1600" height="520" fill="#7dd3fc"/>
    <rect y="520" width="1600" height="680" fill="#4ade80"/>
    <g filter="url(#glow)"><circle cx="280" cy="180" r="70" fill="#fde047"/>
    <ellipse cx="800" cy="700" rx="360" ry="40" fill="#fde68a" opacity="0.35"/></g>`),
  'bg-autumn': wrap(`<rect width="1600" height="1200" fill="#7c2d12"/>
    <g filter="url(#soft)"><circle cx="1100" cy="260" r="160" fill="#fdba74" opacity="0.8"/>
    <ellipse cx="800" cy="860" rx="760" ry="220" fill="#c2410c"/></g>`),
  'bg-candy': wrap(`<rect width="1600" height="1200" fill="#4a044e"/>
    <g filter="url(#soft)"><ellipse cx="400" cy="420" rx="320" ry="160" fill="#f9a8d4"/>
    <ellipse cx="1000" cy="360" rx="360" ry="180" fill="#67e8f9" opacity="0.75"/>
    <ellipse cx="780" cy="760" rx="420" ry="160" fill="#e879f9"/></g>`),
  'bg-desert': wrap(`<rect width="1600" height="1200" fill="#4c1d95"/>
    <path d="M0 760 C400 560 900 900 1600 680 L1600 1200 L0 1200 Z" fill="#c2410c"/>
    <g filter="url(#glow)"><circle cx="1180" cy="620" r="80" fill="#fbbf24"/></g>`),
};

const entries = [];
for (const scene of scenes) {
  const [id, phrase] = scene;
  const file = `layers/${id}.jpg`;
  const glow = scene[4];
  const index = scenes.indexOf(scene);
  const jpeg = await sharp(Buffer.from(wrap(`<rect width="1600" height="1200" fill="#14001f"/>
    <g filter="url(#soft)">
      <circle cx="${280 + (index % 4) * 320}" cy="${220 + (index % 3) * 80}" r="300" fill="${glow}" opacity="0.38"/>
      <circle cx="${1200 - (index % 3) * 180}" cy="860" r="240" fill="#22d3ee" opacity="0.16"/>
    </g>
    <rect y="900" width="1600" height="300" fill="#1a0530"/>`))).resize(1600, 1200).jpeg({ quality: 84 }).toBuffer();
  writeFileSync(path.join(OUT, `${id}.jpg`), jpeg);
  const meta = await sharp(jpeg).metadata();
  entries.push({
    entryId: id,
    slot: 'background',
    file,
    scenePhrase: phrase,
    normality: 1,
    tags: [],
    incompatibleTags: [],
    width: meta.width,
    height: meta.height,
    source: { ...SOURCE, providerId: `pof-art-${id}` },
  });
  console.log(id, jpeg.length, meta.width, meta.height);
}
writeFileSync(
  path.resolve('tools/mashup-art/atmosphere-manifest.json'),
  `${JSON.stringify(entries, null, 2)}\n`,
);
