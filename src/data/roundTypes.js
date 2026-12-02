import {
  DOUBLE_TAKE_DISPLAY_NAME,
  DOUBLE_TAKE_ROUND_TAGLINE,
} from './doubleTakeRound.js';
import { BOX_ON_FIRE_AVAILABLE } from '../rounds/boxOnFire/layerPool.js';

export const ROUND_TYPES = {
  prompt: {
    id: 'prompt',
    name: 'Hot Seat',
    tagline: 'Classic clue-slinging. Keep it vague, keep it clean.',
    logoSrc: '/assets/images/round-types/prompt-logo.svg',
    passThePhoneReady: true,
    onlineOnly: false,
  },
  opinion: {
    id: 'opinion',
    name: 'Truth or Twisted',
    tagline: "Same scenario for everyone. Liars must argue against their own instincts.",
    logoSrc: '/assets/images/round-types/opinion-logo-top.png',
    passThePhoneReady: true,
    onlineOnly: false,
  },
  picture: {
    id: 'picture',
    name: 'Flash Frame',
    tagline: 'A picture paints a thousand lies.',
    logoSrc: '/assets/images/round-types/picture-logo.svg',
    passThePhoneReady: true,
    onlineOnly: false,
  },
  pairs: {
    id: 'pairs',
    name: DOUBLE_TAKE_DISPLAY_NAME,
    tagline: DOUBLE_TAKE_ROUND_TAGLINE,
    logoSrc: '/assets/ui/game-modes/double-take.png',
    passThePhoneReady: true,
    onlineOnly: false,
  },
  nameblame: {
    id: 'nameblame',
    name: 'Name and Blame',
    tagline: 'Everyone answers one lobby callout. Liars get a different accusation.',
    logoSrc: '/assets/images/round-types/name-and-shame.png',
    passThePhoneReady: true,
    onlineOnly: false,
  },
  noise: {
    id: 'noise',
    name: 'Sound Off',
    tagline: 'No words allowed. Make the sound and blend in.',
    logoSrc: '/assets/images/round-types/noise-logo.svg',
    passThePhoneReady: true,
    onlineOnly: false,
  },
  offtopic: {
    id: 'offtopic',
    name: 'Off Topic Defense',
    tagline: 'Liars get a rogue scenario and must argue like it belongs.',
    logoSrc: '/assets/ui/game-modes/offtopic.png',
    passThePhoneReady: true,
    onlineOnly: false,
  },
  chain: {
    id: 'chain',
    name: 'Chain Reaction',
    tagline: 'Different clue cards, one hidden topic. Find the broken link.',
    passThePhoneReady: true,
    onlineOnly: false,
  },
  twotruths: {
    id: 'twotruths',
    name: 'Two Truths, One Fire',
    tagline: 'Three items each — two truths, one lie. Spot the fib after the shuffle.',
    logoSrc: '/assets/ui/game-modes/twotruths.png',
    passThePhoneReady: true,
    onlineOnly: false,
  },
  boxonfire: {
    id: 'boxonfire',
    name: 'Liar Liar, Box on Fire',
    tagline: 'Open your box. Tell the truth, or set it alight.',
    logoSrc: '/assets/images/round-types/boxonfire-logo.svg',
    passThePhoneReady: BOX_ON_FIRE_AVAILABLE,
    onlineOnly: false,
  },
  sound: {
    id: 'sound',
    name: 'Dodgy Audio',
    tagline: 'Hear it. Bluff it. Survive it.',
    logoSrc: '/assets/images/round-types/sound-logo.svg',
    passThePhoneReady: false,
    onlineOnly: true,
  },
  video: {
    id: 'video',
    name: 'Clip Trap',
    tagline: 'A tiny clip. A huge accusation.',
    logoSrc: '/assets/images/round-types/video-logo.svg',
    passThePhoneReady: false,
    onlineOnly: true,
  },
};

export const PASS_THE_PHONE_ROUND_TYPES = Object.values(ROUND_TYPES).filter(
  (roundType) => roundType.passThePhoneReady && !roundType.onlineOnly
);
