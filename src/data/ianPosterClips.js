const THEME_INTRO_ROWS = [
  ['Aliens', 'aliens'],
  ['Animals', 'animals'],
  ['Anime', 'anime'],
  ['Cartoons', 'cartoons'],
  ['Cops and Robbers', 'cops-and-robbers'],
  ['Cowboys', 'cowboys'],
  ['Default', 'default'],
  ['Flying Squad', 'flying-squad'],
  ['Gangsters', 'gangsters'],
  ['Ghosts and Ghouls', 'ghosts-and-ghouls'],
  ['Law and Order', 'law-and-order'],
  ['Medical', 'medical'],
  ['Medieval', 'medieval'],
  ['Military', 'military'],
  ['Murder Mystery', 'murder-mystery'],
  ['Pirates', 'pirates'],
  ['Rock Stars', 'rock-stars'],
  ['Sci-Fi', 'sci-fi'],
  ['Sports', 'sports'],
  ['Under the Sea', 'under-the-sea'],
  ['Vikings', 'vikings'],
];

const ROUND_STINGER_ROWS = [
  ['prompt', 'Hot Seat', 'HOT SEAT', 4.542],
  ['opinion', 'Truth or Twisted', 'TRUTH OR TWISTED', 4.542],
  ['picture', 'Flash Frame', 'FLASH FRAME', 4.542],
  ['pairs', 'Double Take', 'DOUBLE TAKE', 4.542],
  ['nameblame', 'Name and Blame', 'NAME AND BLAME', 4.542],
  ['noise', 'Sound Off', 'SOUND OFF', 4.542],
  ['offtopic', 'Off Topic Defence', 'OFF TOPIC DEFENCE', 4.542],
  ['chain', 'Chain Reaction', 'CHAIN REACTION', 4.542],
  ['twotruths', 'Two Truths, One Fire', 'TWO TRUTHS, ONE FIRE', 4.542],
  ['boxonfire', 'Liar Liar, Box on Fire', 'LIAR LIAR, BOX ON FIRE', 4.542],
  ['sound', 'Dodgy Audio', 'DODGY AUDIO', 4.542],
  ['video', 'Clip Trap', 'CLIP TRAP', 4.542],
];

function themeIntroClip(name, slug) {
  return {
    name,
    slug,
    mp4: `/assets/videos/themes/${slug}-intro.mp4`,
    webm: `/assets/videos/themes/${slug}-intro.webm`,
    durationSeconds: 5,
  };
}

function roundStingerClip(roundId, name, title, durationSeconds) {
  return {
    roundId,
    name,
    title,
    mp4: `/assets/videos/rounds/round-${roundId}-stinger.mp4`,
    webm: `/assets/videos/rounds/round-${roundId}-stinger.webm`,
    durationSeconds,
  };
}

export const IAN_POSTER_CLIP_MP4_PATHS = [
  '/assets/videos/themes/aliens-intro.mp4',
  '/assets/videos/themes/animals-intro.mp4',
  '/assets/videos/themes/anime-intro.mp4',
  '/assets/videos/themes/cartoons-intro.mp4',
  '/assets/videos/themes/cops-and-robbers-intro.mp4',
  '/assets/videos/themes/cowboys-intro.mp4',
  '/assets/videos/themes/default-intro.mp4',
  '/assets/videos/themes/flying-squad-intro.mp4',
  '/assets/videos/themes/gangsters-intro.mp4',
  '/assets/videos/themes/ghosts-and-ghouls-intro.mp4',
  '/assets/videos/themes/law-and-order-intro.mp4',
  '/assets/videos/themes/medical-intro.mp4',
  '/assets/videos/themes/medieval-intro.mp4',
  '/assets/videos/themes/military-intro.mp4',
  '/assets/videos/themes/murder-mystery-intro.mp4',
  '/assets/videos/themes/pirates-intro.mp4',
  '/assets/videos/themes/rock-stars-intro.mp4',
  '/assets/videos/themes/sci-fi-intro.mp4',
  '/assets/videos/themes/sports-intro.mp4',
  '/assets/videos/themes/under-the-sea-intro.mp4',
  '/assets/videos/themes/vikings-intro.mp4',
  '/assets/videos/rounds/round-prompt-stinger.mp4',
  '/assets/videos/rounds/round-opinion-stinger.mp4',
  '/assets/videos/rounds/round-picture-stinger.mp4',
  '/assets/videos/rounds/round-pairs-stinger.mp4',
  '/assets/videos/rounds/round-nameblame-stinger.mp4',
  '/assets/videos/rounds/round-noise-stinger.mp4',
  '/assets/videos/rounds/round-offtopic-stinger.mp4',
  '/assets/videos/rounds/round-chain-stinger.mp4',
  '/assets/videos/rounds/round-twotruths-stinger.mp4',
  '/assets/videos/rounds/round-boxonfire-stinger.mp4',
  '/assets/videos/rounds/round-sound-stinger.mp4',
  '/assets/videos/rounds/round-video-stinger.mp4',
];

export const IAN_POSTER_THEME_INTRO_CLIPS = Object.fromEntries(
  THEME_INTRO_ROWS.map(([name, slug]) => [name, themeIntroClip(name, slug)]),
);

export const IAN_POSTER_ROUND_STINGERS = Object.fromEntries(
  ROUND_STINGER_ROWS.map(([roundId, name, title, durationSeconds]) => [
    roundId,
    roundStingerClip(roundId, name, title, durationSeconds),
  ]),
);

const THEME_INTRO_BY_SLUG = Object.fromEntries(
  Object.values(IAN_POSTER_THEME_INTRO_CLIPS).map((clip) => [clip.slug, clip]),
);

function themeSlug(themeName = '') {
  return String(themeName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getIanPosterThemeIntroClip(themeName = '') {
  const raw = String(themeName || '').trim();
  if (!raw) return null;
  return IAN_POSTER_THEME_INTRO_CLIPS[raw] || THEME_INTRO_BY_SLUG[themeSlug(raw)] || null;
}

export function getIanPosterRoundStingerClip(roundTypeId = '') {
  const id = String(roundTypeId || '').trim().toLowerCase();
  if (!id) return null;
  return IAN_POSTER_ROUND_STINGERS[id] || null;
}

export function resolveThemeHostIntroPlayback(themeName = '', { reducedMotion = false } = {}) {
  if (reducedMotion) return { mode: 'fallback', clip: null };
  const clip = getIanPosterThemeIntroClip(themeName);
  if (!clip) return { mode: 'fallback', clip: null };
  return {
    mode: 'ian-poster-intro',
    clip,
    loop: true,
    autoPlay: true,
    muted: true,
    playsInline: true,
  };
}

export function listIanPosterClipMp4Paths() {
  return [
    ...Object.values(IAN_POSTER_THEME_INTRO_CLIPS).map((clip) => clip.mp4),
    ...Object.values(IAN_POSTER_ROUND_STINGERS).map((clip) => clip.mp4),
  ];
}
