const POF_SOURCE = Object.freeze({
  provider: 'pof-original',
  providerId: 'pof-art-fixture',
  contributor: 'Pants on Fire',
  license: 'POF original artwork',
  licenseType: 'pof-original',
  subjectRights: 'none',
  attributionRequired: false,
  rightsNotes: 'Test fixture, no file on disk.',
});

const pad = (n) => String(n).padStart(2, '0');

export function buildFixtureManifest({
  subjects = 14, containers = 8, headwear = 8, held = 8, backgrounds = 6,
  id = 'mashup-fixture', enabled = true,
} = {}) {
  const entries = [];
  for (let i = 1; i <= backgrounds; i += 1) {
    entries.push({ entryId: `bg-fx-${pad(i)}`, slot: 'background', file: `layers/bg-fx-${pad(i)}.jpg`, scenePhrase: `in fixture place ${i}`, normality: 1, tags: [], incompatibleTags: [], width: 1600, height: 1200, source: { ...POF_SOURCE } });
  }
  for (let i = 1; i <= containers; i += 1) {
    entries.push({ entryId: `ct-fx-${pad(i)}`, slot: 'container', file: `layers/ct-fx-${pad(i)}.png`, noun: `fixture tub ${i}`, article: 'a', relation: 'sitting in', holds: ['small', 'medium', 'large'], seat: { x: 0.5, y: 0.45 }, widthFrac: 0.5, normality: 1, tags: i === 1 ? ['hot'] : [], incompatibleTags: [], width: 800, height: 600, source: { ...POF_SOURCE } });
  }
  for (let i = 1; i <= subjects; i += 1) {
    const animal = i % 2 === 1;
    entries.push({ entryId: `sb-fx-${pad(i)}`, slot: 'subject', file: `layers/sb-fx-${pad(i)}.png`, noun: `fixture critter ${i}`, article: 'a', sizeClass: 'medium', normality: 1, tags: animal ? ['animal'] : [], incompatibleTags: animal ? ['hot'] : [], tintable: true, heightFrac: 0.5, anchors: { head: { x: 0.5, y: 0.1 }, hold: { x: 0.35, y: 0.55 }, base: { x: 0.5, y: 0.98 } }, width: 600, height: 800, source: { ...POF_SOURCE } });
  }
  for (let i = 1; i <= headwear; i += 1) {
    entries.push({ entryId: `hw-fx-${pad(i)}`, slot: 'headwear', file: `layers/hw-fx-${pad(i)}.png`, noun: `fixture hat ${i}`, article: 'a', grip: { x: 0.5, y: 0.9 }, scale: 0.35, normality: 1, tags: [], incompatibleTags: [], width: 600, height: 512, source: { ...POF_SOURCE } });
  }
  for (let i = 1; i <= held; i += 1) {
    entries.push({ entryId: `hd-fx-${pad(i)}`, slot: 'held', file: `layers/hd-fx-${pad(i)}.png`, noun: `fixture thing ${i}`, article: 'a', grip: { x: 0.5, y: 0.6 }, scale: 0.3, normality: 1, tags: [], incompatibleTags: [], width: 512, height: 600, source: { ...POF_SOURCE } });
  }
  return { id, label: `Fixture ${id}`, category: 'mashup-layers', basePath: `/assets/graphic-packs/mashup/${id}`, enabled, entries };
}
