export const BOX_ON_FIRE_ID = 'boxonfire';
export const BOX_ON_FIRE_NAME = 'Liar Liar, Box on Fire';
export const BOX_ON_FIRE_TAGLINE = 'Open your box. Tell the truth, or set it alight.';
export const EMPTY_BOX_PROMPT = 'Your box is EMPTY. Make up what is inside: weird, specific, confident.';
export const EMPTY_BOX_LABEL = 'Empty box';
export const EMPTY_GALLERY_STAMP = 'EMPTY: made it all up';
export const VOIDED_ROUND_LINE = 'The liar fled the scene! No points this round.';
export const REVEAL_MIN_DWELL_MS = 6000;
export const REVEAL_COUNTDOWN_FROM = 3;

export function getDeclareHintText(liarCountHint = 'one') {
  if (liarCountHint === 'maybe-two') return 'Careful: there might be more than one empty box tonight.';
  if (liarCountHint === 'host-set') return 'The host set the number of liars for this game.';
  return 'One of these boxes is empty. Find who made theirs up.';
}

export function getBoxRuleText() {
  return 'Liar Liar, Box on Fire: everyone opens a private box with a weird picture inside. Liars got an empty box and must invent theirs.';
}

export function getBoxInstructionLines(liarCountHint = 'one') {
  const lines = [
    'Everyone opens a private mystery box with a weird mashup picture inside.',
    'Liars get an empty box and must make up what was inside.',
    'Declare your box in order, grill each other, then vote for the liar.',
  ];
  if (liarCountHint === 'maybe-two') lines.push(getDeclareHintText('maybe-two'));
  return lines;
}

export function getBoxHostExamplePrompts() {
  return {
    normal: 'A purple dinosaur standing in a bowl of custard, wearing a top hat',
    liar: 'Empty box: make it up',
  };
}

export function getBoxRevealCopy({ box, onlineMode = false, isLast = false, nextPlayerName = '' } = {}) {
  let closeLabel = `Close box & pass to ${nextPlayerName}`;
  if (onlineMode) closeLabel = 'Close my box';
  else if (isLast) closeLabel = 'Close box & start discussion';
  return {
    openLabel: 'Open my box',
    closeLabel,
    bodyText: !box ? '' : box.empty ? EMPTY_BOX_PROMPT : box.caption,
  };
}
