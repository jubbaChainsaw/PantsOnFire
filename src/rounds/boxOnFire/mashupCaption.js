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

function phraseFor(layer) {
  if (!layer) return null;
  return withArticle(layer.article ?? articleFor(layer.noun), layer.noun);
}

export function buildBoxTruth({ subject, container, headwear = null, held = null, background, tint = null }) {
  const subjectNoun = tint ? `${tint.label} ${subject.noun}` : subject.noun;
  const subjectArticle = tint ? articleFor(tint.label) : (subject.article ?? articleFor(subject.noun));
  return {
    subject: withArticle(subjectArticle, subjectNoun),
    relation: container.relation,
    container: phraseFor(container),
    headwear: phraseFor(headwear),
    held: phraseFor(held),
    scene: background?.scenePhrase || null,
  };
}

export function buildBoxCaption(truth) {
  const core = `${capitalise(truth.subject)} ${truth.relation} ${truth.container}`;
  const extras = [
    truth.headwear ? `wearing ${truth.headwear}` : null,
    truth.held ? `holding ${truth.held}` : null,
  ].filter(Boolean);
  const parts = [core, extras.length ? extras.join(' and ') : null, truth.scene].filter(Boolean);
  return `${parts.join(', ')}.`;
}
