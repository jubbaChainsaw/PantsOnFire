export function articleFor(word) {
  return /^[aeiou]/i.test(String(word || '').trim()) ? 'an' : 'a';
}

export function withArticle(article, phrase) {
  const text = String(phrase || '').trim();
  if (!text) return '';
  return article ? `${article} ${text}` : text;
}

function capitalise(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

const BARE_NOUNS = new Set(['sunglasses', 'goggles', 'headphones', 'eyeglasses']);

function phraseFor(layer) {
  if (!layer) return null;
  const noun = String(layer.noun || '').trim();
  if (BARE_NOUNS.has(noun.toLowerCase())) return noun;
  return withArticle(layer.article ?? articleFor(noun), noun);
}

export function buildBoxTruth({ subject, container = null, headwear = null, held = null, companion = null }) {
  return {
    subject: phraseFor(subject),
    companion: phraseFor(companion),
    relation: container?.relation || null,
    container: phraseFor(container),
    headwear: phraseFor(headwear),
    held: phraseFor(held),
    scene: null,
  };
}

export function buildBoxCaption(truth) {
  if (truth.companion && truth.container) {
    return `${capitalise(truth.subject)} and ${truth.companion} sharing ${truth.container}.`;
  }
  if (truth.companion && truth.held) {
    return `${capitalise(truth.subject)} and ${truth.companion} with ${truth.held}.`;
  }
  if (!truth.container) {
    const worn = [
      truth.headwear ? `wearing ${truth.headwear}` : null,
      truth.held ? `holding ${truth.held}` : null,
    ].filter(Boolean);
    return `${capitalise(truth.subject)}${worn.length ? ` ${worn.join(' and ')}` : ''}.`;
  }
  const accessory = truth.headwear ? `wearing ${truth.headwear}` : (truth.held ? `holding ${truth.held}` : null);
  const core = `${capitalise(truth.subject)} ${truth.relation} ${truth.container}`;
  return accessory ? `${core}, ${accessory}.` : `${core}.`;
}
