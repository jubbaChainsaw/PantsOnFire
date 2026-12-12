import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldAlert,
  Users,
  EyeOff,
  Trophy,
  TimerReset,
  PlusCircle,
  Vote,
  SkipForward,
  Star,
  Flame,
  Dice6,
  Minus,
  Settings,
  ShoppingBag,
  Play,
  ChevronUp,
  ChevronDown,
  CheckCircle2,
  XCircle,
  X,
  Wifi,
  KeyRound,
  LogOut,
  Copy,
  Mic,
  MicOff,
  Radio,
  UserCircle2,
  UserRound,
  UsersRound,
  Bell,
  Upload,
  Bug,
  Pause,
} from "lucide-react";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Label } from "./components/ui/label";
import { Badge } from "./components/ui/badge";
import { Progress } from "./components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./components/ui/dialog";
import { Switch } from "./components/ui/switch";
import { PASS_THE_PHONE_ROUND_TYPES, ROUND_TYPES } from "./data/roundTypes";
import { MASHUP_LAYER_MANIFESTS } from "./data/generatedMashupLayerManifests";
import { buildBoxOnFireRound } from "./rounds/boxOnFire/buildBoxOnFireRound.js";
import { recordBoxHistory } from "./rounds/boxOnFire/recordBoxHistory.js";
import { collectBoxLayerHistoryIds } from "./rounds/boxOnFire/layerHistoryIds.js";
import { collectBoxImageSources } from "./rounds/boxOnFire/layerLayout.js";
import { makeClientRoundSeed } from "./rounds/boxOnFire/seededRng.js";
import { BOX_ON_FIRE_AVAILABLE, selectBoxOnFirePool } from "./rounds/boxOnFire/layerPool.js";
import {
  getBoxRuleText, getBoxInstructionLines, getBoxHostExamplePrompts, VOIDED_ROUND_LINE,
} from "./rounds/boxOnFire/boxOnFireCopy.js";
import BoxRevealPanel from "./features/rounds/boxOnFire/BoxRevealPanel.jsx";
import DeclareOrderPanel from "./features/rounds/boxOnFire/DeclareOrderPanel.jsx";
import BoxGallery from "./features/rounds/boxOnFire/BoxGallery.jsx";
import { THEME_META } from "./data/themes";
import { getThemeHostAssets, THEME_ASSETS } from "./data/themeAssets";
import {
  getPersonaCalloutLineTextForPlayer,
  shouldPlayPersonaCalloutForPlayer,
} from "./data/hostPersonaCallouts";
import { getPersonaCalloutSrcCandidates } from "./data/hostVoiceLineMap";
import { NAME_POOLS, randomNameFromTheme } from "./data/names";
import { toCanonicalThemeName } from "./data/themeAliases";
import { getThemePersonas, pickRandomThemePersona } from "./data/themePersonas";
import {
  buildThemeIntroDialogue,
  getIanPosterHostDisplayPersona,
  pickThemeHostRoundStinger,
} from "./data/themeHosts";
import {
  getUiCardBackSrc,
  getUiCardFrontSrc,
  getUiCategoryIconSrc,
  getUiGameModeIconSrc,
  listUiPreloadSources,
  UI_CARD_LIAR_FRONT_SRC,
  UI_CUSTOM_CATEGORY_META,
  UI_LOGO_18PLUS_SRC,
  UI_LOGO_MAIN_SRC,
  UI_PRIMARY_BUTTON_CLASS,
  UI_WALLPAPER_HOME_SRC,
  UI_WALLPAPER_IN_GAME_SRC,
} from "./data/uiAssets";

import {
  DLC_THEME_PACKS,
  getThemeOptions,
  normalizeUnlockedThemePackIds,
} from "./data/themeCatalog";
import {
  THEME_ALT_CARD_UNLOCKS_STORAGE_KEY,
  THEME_CARD_STYLE_ALT,
  THEME_CARD_STYLE_BY_THEME_STORAGE_KEY,
  THEME_CARD_STYLE_CLASSIC,
  THEME_CARD_STYLE_LABELS,
  getSelectedThemeCardStyle,
  isAltCardStyleUnlocked,
  normalizeThemeCardStyle,
  normalizeThemeCardStyleByTheme,
  normalizeUnlockedAltCardThemeKeys,
  resolveActiveThemeCardStyle,
} from "./data/themeCardStyles";
import {
  readLocalPlayerProfile,
  writeLocalPlayerProfile,
  mergeRemotePlayerProfile,
} from "./data/playerProfile/profileStorage.js";
import {
  recordCompletedGame,
  recordHostedGame,
  recordRoundOutcome,
} from "./data/playerProfile/profileProgress.js";
import {
  fetchRemotePlayerProfile,
  pushRemotePlayerProfile,
} from "./lib/playerProfileApi.js";
import { fetchMyReferral, attributeReferralCode } from "./lib/referralApi.js";
import {
  parseReferralCodeFromLocation,
  storePendingReferralCode,
  readPendingReferralCode,
  clearPendingReferralCode,
} from "./lib/referralAttribution.js";
import { completeHostedOnlineGameOnServer } from "./lib/altCardUnlockApi.js";
const NeonPlayerProfileScreen = lazy(() => import("./components/neon/NeonPlayerProfileScreen.jsx"));
import LobbyPlayerModerationMenu from "./components/online/LobbyPlayerModerationMenu.jsx";
import { DeleteAccountSettingsPanel } from "./components/DeleteAccountSettingsPanel.jsx";
import { SiteLegalLinks } from "./components/SiteLegalLinks.jsx";
import {
  blockPlayerKeyLocally,
  isPlayerBlocked,
  moderationKeyForPlayer,
  readLocalBlockedPlayerKeys,
  unblockPlayerKeyLocally,
  writeLocalBlockedPlayerKeys,
} from "./lib/playerModeration.js";
import {
  kickLobbyPlayer,
  reportLobbyPlayer,
  fetchAccountBlocks,
  syncAccountBlock,
} from "./lib/lobbyModerationApi.js";
import { deletePoFCloudAccount } from "./lib/pofCloudAuthClient.js";
import { filterProfanity } from "./lib/profanityFilter.js";
import {
  ADDON_TWIST_TRUTH,
  computeEntitlements,
  DLC_STORE_BLURB,
  effectiveUnlockedThemePackIds,
  SUBSCRIPTION_TIERS,
  TIER_FIBBER,
  TIER_HOST_MOST,
  TIER_RANK,
} from "./account/tierModel";
import {
  clearAccountSession,
  loginAccount,
  purchaseAddonTwistTruthDemo,
  purchaseDlcPackDemo,
  purchaseTierDemo,
  readAccountSession,
  registerAccount,
  syncSessionPackIds,
  syncSessionAltCardUnlocks,
} from "./account/accountStorage";
import { isCloudAuthProvider } from "./account/cloudAuth.js";
import { buildSessionFromRemote, fetchRemoteEntitlements } from "./account/remoteEntitlements";
import {
  isNativeStorePurchaseAvailable,
  notifyNativePurchasesUser,
  requestNativeEntitlementsRefresh,
  requestNativeStorePurchase,
} from "./billing/nativePurchasesBridge";
import { googlePlayProductIdForPurchase } from "./billing/googlePlayProductCatalog.js";
import { useAuth } from "./auth/AuthProvider.jsx";
import { getThemePackRedeemOffer } from "./data/dlc/themeRedeemCodes";
import {
  COPY_BANK,
  createCopyPicker,
  THEME_STINGER_KEY_OVERRIDES,
} from "./data/gameTextContent";
import {
  DEFAULT_CATEGORIES,
  CHAIN_REACTION_ROUNDS,
  NAME_AND_BLAME_ROUNDS,
  SOUND_CLUES_ROUNDS,
  OFFTOPIC_DEFENSE_ROUNDS,
  OPINION_ROUNDS,
  MEDIA_ROUNDS,
  TWO_TRUTHS_ONE_FIRE_ROUNDS,
  BANNED_WORD_BANK,
  sanitizeBannedWords,
  loadPictureAndPairsRounds,
} from "./data/categories";
import {
  buildPresentationsFromSubmissions,
  calculateTwoTruthsRoundResolution,
  createEmptyTwoTruthsData,
} from "./lib/twoTruthsOneFire.js";
import { buildOnlineRoundLiveSyncSignature } from "./lib/onlineRoundLiveSync.js";
import { onlinePhaseAllowsPartyVoice } from "./lib/onlineVoicePolicy.js";
import { shouldPlayAmbientBundledHostBanter } from "./lib/hostBanterPlaybackPolicy.js";
import NeonTwoTruthsInputScreen from "./components/neon/NeonTwoTruthsInputScreen.jsx";
import NeonTwoTruthsVotingScreen from "./components/neon/NeonTwoTruthsVotingScreen.jsx";
import NeonTwoTruthsRevealScreen from "./components/neon/NeonTwoTruthsRevealScreen.jsx";
import DoubleTakeSquareRevealCard from "./components/neon/DoubleTakeSquareRevealCard.jsx";
import { hasConfirmedOnlineAge, confirmOnlineAge } from "./lib/onlineAgeGate.js";
import { readStoredReducedMotionMode, storeReducedMotionMode } from "./lib/prefersReducedMotion.js";
import {
  getHostVoiceSrcCandidatesForLine,
  buildHostIntroSpeechSteps,
  TWO_TRUTHS_HOST_NARRATION,
} from "./data/hostVoiceLineMap";
import {
  useIanPosterHostVoicePlayback,
  useHostSpeechAutoAdvance,
  useModularHostBanterQueue,
} from "./lib/hostSpeechPlayback.js";
import { useHostCommentary } from "./context/HostCommentaryContext.js";
import {
  planFinalWrapBanter,
  planLiarRevealPluralBanter,
  planLiarRevealSingularBanter,
  planPickerTurnBanter,
  planResultBanter,
} from "./lib/modularHostBanterEngine.js";
import { buildSettingsCreditItems } from "./data/pictureLicenseCredits.js";
import {
  buildIanPosterGreetingLine,
  buildIanPosterRoundsLine,
  buildIanPosterThemeCopyBank,
  getIanPosterHostNameLine,
  getIanPosterThemeVoice,
  IAN_POSTER_VOICE_THEME_NAMES,
} from "./data/ianPosterThemeVoice";
import {
  getIanPosterRoundStingerClip,
  resolveThemeHostIntroPlayback,
} from "./data/ianPosterClips";
import { normalizeThemeSelection } from "./data/themeSelection";
import IanRoundStinger from "./components/IanRoundStinger.jsx";
import { usePrefersReducedMotion } from "./lib/prefersReducedMotion";
import {
  createLobbyTransport,
  createNextRoundOnServer,
  createLobbyOnServer,
  createOnlinePlayer,
  advanceRoundPhaseOnServer,
  configureRoundOnServer,
  submitRoundVotesOnServer,
  submitTwoTruthsAuthorVoteOnServer,
  submitTwoTruthsSubmissionOnServer,
  joinLobbyOnServer,
  leaveLobbyOnServer,
  readLobbySnapshot,
  readPrivateRoundOnServer,
  resumeLobbySessionOnServer,
  setLobbyReadyOnServer,
  startLobbyOnServer,
  submitOneWordTurnOnServer,
  toGamePlayers,
} from "./online/lobbyTransport";
import NeonHomeScreen from "./components/neon/NeonHomeScreen.jsx";
const NeonStoreScreen = lazy(() => import("./components/neon/NeonStoreScreen.jsx"));
import {
  isWebJoinOnlyMode,
  parseJoinCodeFromLocation,
} from "./lib/webPlayerMode.js";
import { startWebStripeCheckout } from "./billing/webStripeCheckout.js";
import {
  isWebBillingSimulateEnabled,
  simulateWebPurchase,
} from "./billing/webBillingSimulate.js";
import {
  drawTurnOptions,
  drawCategoriesForRoundChoice,
  pickRandomFromShown,
} from "./lib/turnDraw.js";
import { usePofViewportHeight } from "./hooks/usePofViewportHeight.js";
import { resolveBundledAssetSrc } from "./lib/publicAssetUrl.js";
import { useTimedChoice } from "./hooks/useTimedChoice.js";
import {
  loadFx,
  music,
  saveFx,
  syncMusicForScreen,
  tapFx,
} from "./lib/pofFx.js";
import { playGameSfx } from "./lib/playGameSfx.js";
import {
  EXCLUDED_PLAYER_ROUND_TYPE_IDS,
  NEON_ASSETS,
  neonThemeVars,
  ONLINE_SELECTION_TIMER_SEC,
} from "./data/uiNeonAssets.js";
import NeonTimerBar from "./components/neon/NeonTimerBar.jsx";
import { useContentPacks } from "./hooks/useContentPacks.js";
import {
  ContentPackPromptModal,
  ContentPackSettingsPanel,
} from "./components/ContentPackDownloadUI.jsx";
const BugReportScreen = lazy(() =>
  import("./components/BugReportScreen.jsx").then((mod) => ({ default: mod.BugReportScreen })),
);
import {
  ONE_WORD_HINT,
  OneWordRoundPanel,
  buildOneWordHostLine,
} from "./components/OneWordRoundScreen.jsx";
import { anonymizeLobbyId } from "./lib/bugReportClient.js";
import { installNativeDiagnosticsBridge } from "./lib/nativeDiagnosticsBridge.js";
import { formatNativeShellBuildLabel, getWebBuildStamp, formatHomeBuildStampLine } from "./lib/buildStamp.js";
import {
  canShowGameSourceControls,
  GAME_SOURCE_OPTIONS,
  readGameSourceMode,
  writeGameSourceMode,
} from "./lib/gameSourcePreference.js";

const E2E_FORCE_ROUND_TYPE = String(
  import.meta.env.VITE_E2E_FORCE_ROUND_TYPE || "",
).trim();

function getE2eForcedRoundTypeId() {
  if (typeof window !== "undefined") {
    const fromStorage = window.localStorage?.getItem(
      "pof-e2e-force-round-type",
    );
    if (fromStorage) return String(fromStorage || "").trim();
  }
  return E2E_FORCE_ROUND_TYPE;
}

/** E2E / harness only: cap lobby size so multi-context Playwright stays within MIN_PLAYERS. */
function readE2eOnlineLobbyMaxPlayers() {
  const envRaw = String(import.meta.env.VITE_E2E_ONLINE_MAX_PLAYERS || "").trim();
  const envNum = Number(envRaw);
  if (Number.isFinite(envNum) && envNum >= MIN_PLAYERS && envNum <= MAX_PLAYERS) {
    return Math.floor(envNum);
  }
  if (typeof window !== "undefined") {
    const fromStorage = window.localStorage?.getItem(
      "pof-e2e-online-max-players",
    );
    const n = Number(String(fromStorage || "").trim());
    if (Number.isFinite(n) && n >= MIN_PLAYERS && n <= MAX_PLAYERS) {
      return Math.floor(n);
    }
  }
  return null;
}

function withE2eRoundTypeDraw(drawn) {
  const forcedId = getE2eForcedRoundTypeId();
  if (!forcedId) return drawn;
  const match = PASS_THE_PHONE_ROUND_TYPES.find(
    (type) => type.id === forcedId,
  );
  if (!match) return drawn;
  return { ...drawn, roundTypeOptions: [match] };
}
import { createPromptHistoryStore } from "./prompts/promptHistoryStore";
import { selectPromptFromOptions } from "./prompts/selectPromptFromOptions";

const LOGO_SRC = "/assets/images/logo.png";
const LOGO_18PLUS_SRC = "/assets/images/logo-18plus.png";
const FIRE_FRAME_VIDEO_SRC = "/assets/videos/fire-frame.mp4";
const FLAME_SRC = "/assets/images/flames/flame-8.png";
const CARD_FIRE_FLAME_SOURCES = [
  "/assets/images/flames/flame-4.png",
  "/assets/images/flames/flame-6.png",
  "/assets/images/flames/flame-7.png",
  "/assets/images/flames/flame-9.png",
];
const HEARTBEAT_SFX_SRC = "/assets/sfx/heartbeat.mp3";
const FIRE_CRACKLE_SFX_SRC = "/assets/sfx/fire-crackle.wav";
const IMPOSTER_FOUND_SFX_SRC = "/assets/sfx/imposter-found.wav";
const IMPOSTER_ANNOUNCED_SFX_SRC = "/assets/sfx/imposter-announced.wav";
const CARD_FLIP_SFX_SRC = "/assets/sfx/card-flip.wav";
const INTRO_THEME_BGM_SCREENS = new Set([
  "home",
  "setup",
  "online-setup",
  "online-join",
  "online-lobby-created",
  "online-lobby-waiting",
  "online-match-waiting",
  "game-intro",
]);
const UI_ICON_BOXERS_RED_SRC = "/assets/images/ui-icons/boxers-red.png";
const UI_ICON_BOXERS_GREEN_SRC = "/assets/images/ui-icons/boxers-green.png";
const UI_ICON_FLAME_RED_SRC = "/assets/images/ui-icons/flame-red.png";
const UI_ICON_FLAME_GREEN_SRC = "/assets/images/ui-icons/flame-green.png";
const UI_ICON_CROWN_GOLD_SRC = "/assets/images/ui-icons/crown-gold.png";
const UI_ICON_BADGE_18_PLUS_SRC = "/assets/images/ui-icons/badge-18-plus.png";
const UI_ICON_BADGE_LIAR_SRC = "/assets/images/ui-icons/badge-liar.png";
const UI_ICON_MAGNIFIER_FIRE_SRC = "/assets/images/ui-icons/magnifier-fire.png";
const MIN_PLAYERS = 3;
const MAX_PLAYERS = 12;
const ONLINE_CONNECTION_ACTIVE_SCREENS = new Set([
  "online-lobby-created",
  "online-lobby-waiting",
  "online-match-waiting",
  "rules",
  "host-intro",
  "reveal",
  "one-word",
  "discussion",
  "voting",
  "twotruths-input",
  "twotruths-voting",
  "twotruths-reveal",
  "liar-reveal",
  "results",
  "final",
]);
const ONLINE_IN_SESSION_LEAVE_SCREENS = new Set([
  "game-intro",
  "rules",
  "online-match-waiting",
  "host-intro",
  "reveal",
  "one-word",
  "discussion",
  "voting",
  "twotruths-input",
  "twotruths-voting",
  "twotruths-reveal",
  "liar-reveal",
  "results",
  "final",
]);
const ONLINE_PARTY_CHAT_ACTIVE_SCREENS = new Set([
  "online-lobby-created",
  "online-lobby-waiting",
  "online-match-waiting",
  "game-intro",
  "rules",
  "host-intro",
  "reveal",
  "one-word",
  "discussion",
  "voting",
  "twotruths-input",
  "twotruths-voting",
  "twotruths-reveal",
  "liar-reveal",
  "results",
  "final",
]);
const LOCAL_GAME_PAUSE_SCREENS = new Set([
  "game-intro",
  "rules",
  "online-match-waiting",
  "host-intro",
  "category-choice",
  "round-type-choice",
  "reveal",
  "one-word",
  "discussion",
  "voting",
  "twotruths-input",
  "twotruths-voting",
  "twotruths-reveal",
  "liar-reveal",
  "results",
]);

const DESKTOP_LANDSCAPE_MIN_WIDTH = 1100;
const DESKTOP_LANDSCAPE_MIN_HEIGHT = 700;
const DESKTOP_LANDSCAPE_SCREENS = new Set([
  "setup",
  "category-choice",
  "round-type-choice",
  "online-setup",
  "online-join",
  "online-lobby-created",
  "online-lobby-waiting",
  "online-match-waiting",
]);
const NO_CATEGORY_SELECTION_ROUND_TYPE_IDS = new Set([
  "noise",
  "nameblame",
  "pairs",
  "boxonfire",
]);
const IN_GAME_PERSONA_BIO_MAX = 140;
const PERSONA_PROFILE_STORAGE_KEY = "imposter-persona-profile-v1";
const FRIENDS_STORAGE_KEY = "imposter-friends-v1";
const ALLOW_FRIENDS_LOBBY_STORAGE_KEY = "imposter-allow-friends-lobby-v1";
const FRIEND_INVITE_TARGETS_STORAGE_KEY = "imposter-friend-invite-targets-v1";
const DEFAULT_PERSONA_PROFILE = Object.freeze({
  realName: "",
  username: "",
  avatarSrc: "",
  inGameName: "Player 1",
  inGameBio: "",
});

function normalizePersonaProfile(raw = {}) {
  const realName = String(raw?.realName || "")
    .trim()
    .slice(0, 48);
  const username = String(raw?.username || "")
    .replace(/\s+/g, "")
    .replace(/^@+/, "")
    .trim()
    .slice(0, 24);
  const avatarSrc = String(raw?.avatarSrc || "").trim();
  const inGameName =
    String(raw?.inGameName || "")
      .trim()
      .slice(0, 28) || "Player 1";
  const inGameBio = String(raw?.inGameBio || "")
    .trim()
    .slice(0, IN_GAME_PERSONA_BIO_MAX);
  return {
    realName,
    username,
    avatarSrc,
    inGameName,
    inGameBio,
  };
}

function normalizeFriendUsername(raw = "") {
  return String(raw || "")
    .replace(/\s+/g, "")
    .replace(/^@+/, "")
    .trim()
    .slice(0, 24);
}

function normalizeFriendRecord(raw = {}) {
  const username = normalizeFriendUsername(raw?.username || "");
  if (!username) return null;
  const fallbackRealName = username.charAt(0).toUpperCase() + username.slice(1);
  const status =
    raw?.status === "pending-incoming"
      ? "pending-incoming"
      : raw?.status === "pending-outgoing"
        ? "pending-outgoing"
        : "accepted";
  return {
    id: String(raw?.id || `friend-${username.toLowerCase()}`),
    username,
    realName:
      String(raw?.realName || "")
        .trim()
        .slice(0, 48) || fallbackRealName,
    avatarSrc: String(raw?.avatarSrc || "").trim(),
    status,
    isActive: Boolean(raw?.isActive),
    allowFriendsJoinLobby: Boolean(raw?.allowFriendsJoinLobby),
    hostingLobbyCode: String(raw?.hostingLobbyCode || "")
      .trim()
      .toUpperCase(),
    latestInviteMessage: String(raw?.latestInviteMessage || "").trim(),
    latestInviteAt: Number(raw?.latestInviteAt || 0),
  };
}

function normalizeInviteUsernames(raw = []) {
  const source = Array.isArray(raw) ? raw : [];
  const seen = new Set();
  const next = [];
  source.forEach((value) => {
    const username = normalizeFriendUsername(value);
    if (!username) return;
    const key = username.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    next.push(username);
  });
  return next;
}

function normalizeFriendsList(raw = []) {
  const next = [];
  const seen = new Set();
  const input = Array.isArray(raw) ? raw : [];
  input.forEach((item) => {
    const friend = normalizeFriendRecord(item);
    if (!friend) return;
    const key = friend.username.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    next.push(friend);
  });
  return next;
}

function sortFriendsByRealName(friends = []) {
  return [...friends].sort((left, right) => {
    const nameCompare = String(left?.realName || "").localeCompare(
      String(right?.realName || ""),
      undefined,
      { sensitivity: "base" },
    );
    if (nameCompare !== 0) return nameCompare;
    return String(left?.username || "").localeCompare(
      String(right?.username || ""),
      undefined,
      { sensitivity: "base" },
    );
  });
}

function buildInviteMessage(hostDisplayName = "", code = "") {
  const hostName = String(hostDisplayName || "").trim() || "Host";
  const normalizedCode = String(code || "")
    .trim()
    .toUpperCase();
  return `${hostName} has invited you to an online game. Join now with the code ${normalizedCode}`;
}

function shuffle(arr) {
  const clone = [...arr];
  for (let i = clone.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [clone[i], clone[j]] = [clone[j], clone[i]];
  }
  return clone;
}
function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
const DEFAULT_PLAYER_COLOR_OPTIONS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
];
function getThemePlayerColorOptions(themeName = "Default") {
  const canonicalThemeName = toCanonicalThemeName(themeName);
  const themeColorOptions = THEME_META[canonicalThemeName]?.playerColorOptions;
  if (Array.isArray(themeColorOptions) && themeColorOptions.length)
    return themeColorOptions;
  return DEFAULT_PLAYER_COLOR_OPTIONS;
}
function normalizePlayerColor(color, fallbackIndex = 0, themeName = "Default") {
  const options = getThemePlayerColorOptions(themeName);
  const fallback =
    options[fallbackIndex % options.length] || DEFAULT_PLAYER_COLOR_OPTIONS[0];
  if (!color) return fallback;
  const normalized = String(color).trim().toLowerCase();
  return (
    options.find((option) => option.toLowerCase() === normalized) || fallback
  );
}
function getPlayerColor(player, fallbackIndex = 0, themeName = "Default") {
  return normalizePlayerColor(player?.color, fallbackIndex, themeName);
}
function getHostSizeConfig(themeName = "Default") {
  return {
    intro: "w-28 sm:w-36 md:w-44",
    hostIntro: "w-28 sm:w-36 md:w-44",
    liarReveal: "w-34 sm:w-48 md:w-54",
    introBubbleMargin: "ml-[5rem] sm:ml-[8rem] md:ml-[10rem]",
    hostIntroBubbleMargin: "ml-[5rem] sm:ml-[8rem] md:ml-[10rem]",
    liarBubbleMargin: "ml-[6rem] sm:ml-[10.5rem] md:ml-[12.5rem]",
  };
}
function getPlayerInitials(name = "P") {
  return String(name || "P")
    .trim()
    .split(/\s+/)
    .map((chunk) => chunk.slice(0, 1))
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
function clearPlayerPersonaData(player = {}) {
  const { personaId, personaBio, personaImageSrc, ...rest } = player;
  return rest;
}
function buildRandomizedPlayerIdentity(
  themeName,
  excludeNames = [],
  { personaOnly = false, preferPersona = true } = {},
) {
  if (preferPersona) {
    const persona = pickRandomThemePersona(themeName, excludeNames);
    if (persona) {
      return {
        name: persona.name,
        personaId: persona.id,
        personaBio: persona.bio,
        personaImageSrc: resolveBundledAssetSrc(persona.imageSrc || ""),
      };
    }
  }
  if (personaOnly) {
    return {
      name: randomNameFromTheme(themeName, excludeNames),
      personaId: "",
      personaBio: "",
      personaImageSrc: "",
    };
  }
  return {
    name: randomNameFromTheme(themeName, excludeNames),
    personaId: "",
    personaBio: "",
    personaImageSrc: "",
  };
}
function speakHostLine(text = "") {
  if (typeof window === "undefined") return;
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  const trimmed = String(text || "").trim();
  if (!trimmed) return;
  try {
    const utterance = new window.SpeechSynthesisUtterance(trimmed);
    utterance.rate = 0.96;
    utterance.pitch = 1.02;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis failures on unsupported browsers.
  }
}
const VOTING_STINGER_BY_ROUND_TYPE = {
  prompt: [
    "Time to vote. Pass the phone and call your suspect.",
    "One tap, one accusation. Keep it spicy.",
    "Vote quietly, accuse loudly.",
  ],
  opinion: [
    "Truth or Twisted verdict time. Pick your chaos agent.",
    "Debate is over. Suspicion is in session.",
    "Cast your vote and protect your alibi.",
  ],
  picture: [
    "Picture perfect? Time to expose the fake frame.",
    "Pass the phone and spot the wrong snapshot.",
    "Vote for the player whose details felt staged.",
  ],
  pairs: [
    "Double Take verdict: whose description did not match the room?",
    "Pass the phone and vote for the odd detail out.",
    "Same round, different eyes — call the bluff.",
  ],
  nameblame: [
    "Name and Blame is over. Point at the fake accusation.",
    "Pass the phone and vote for the dodgiest callout.",
    "Who dodged the blame too smoothly? Vote now.",
  ],
  noise: [
    "Noisy round, quiet judgement. Pass and vote.",
    "Vote for the sound that felt least believable.",
    "Keep it moving: one phone, one vote, one suspect.",
  ],
  offtopic: [
    "Off-topic defence complete. Time to call it.",
    "Vote for whoever never truly fit the topic.",
    "Pass the phone and lock your accusation.",
  ],
  chain: [
    "Chain check: who broke the link? Vote now.",
    "Pass the phone and choose the weakest link.",
    "One vote each. Find the decoy clue.",
  ],
  twotruths: [
    "Three items, one lie. Pass the phone and pick the fib.",
    "Shuffle complete — vote for the lie in each list.",
    "Spot the blaze: which line was the lie?",
  ],
};
function pickVotingStinger(roundTypeId = "prompt") {
  const pool =
    VOTING_STINGER_BY_ROUND_TYPE[roundTypeId] ||
    VOTING_STINGER_BY_ROUND_TYPE.prompt;
  return (
    pool[Math.floor(Math.random() * pool.length)] ||
    VOTING_STINGER_BY_ROUND_TYPE.prompt[0]
  );
}
function normalizePlayerRecord(player = {}) {
  const next = {
    id: player.id,
    name: String(player?.name || "").trim() || "Player",
    score: Math.max(0, Number(player?.score || 0)),
  };
  if (typeof player?.color === "string") next.color = player.color;
  if (typeof player?.personaId === "string") next.personaId = player.personaId;
  if (typeof player?.personaBio === "string")
    next.personaBio = player.personaBio;
  if (typeof player?.personaImageSrc === "string")
    next.personaImageSrc = player.personaImageSrc;
  return next;
}
function playersStateSignature(players = []) {
  if (!Array.isArray(players) || !players.length) return "";
  return players
    .map((player) => {
      const id = String(player?.id || "");
      const name = String(player?.name || "");
      const score = Math.max(0, Number(player?.score || 0));
      return `${id}:${name}:${score}`;
    })
    .join("|");
}
function createPlayers(count = 3, themeName = "Default") {
  return Array.from({ length: count }, (_, i) => ({
    id: `p-${Date.now()}-${i + 1}`,
    name: `Player ${i + 1}`,
    score: 0,
    color: normalizePlayerColor("", i, themeName),
  }));
}
function getStored(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    return JSON.parse(
      window.localStorage.getItem(key) || JSON.stringify(fallback),
    );
  } catch {
    return fallback;
  }
}
function setStored(key, value) {
  if (typeof window !== "undefined")
    window.localStorage.setItem(key, JSON.stringify(value));
}
const devicePromptHistory = createPromptHistoryStore();
function getOrCreatePersistentClientId() {
  if (typeof window === "undefined")
    return `ocl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const storageKey = "imposter-online-client-id-v1";
  const existing = String(window.localStorage.getItem(storageKey) || "").trim();
  if (existing) return existing;
  const created = `ocl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  window.localStorage.setItem(storageKey, created);
  return created;
}
function getStoredOnlineSession() {
  return getStored("imposter-online-session-v1", null);
}
function setStoredOnlineSession(session) {
  if (!session) {
    if (typeof window !== "undefined")
      window.localStorage.removeItem("imposter-online-session-v1");
    return;
  }
  setStored("imposter-online-session-v1", session);
}
function normalizeStoredOnlineSession(raw) {
  if (!raw || typeof raw !== "object") return null;
  const lobbyCode = String(raw.lobbyCode || "")
    .trim()
    .toUpperCase();
  const playerId = String(raw.playerId || "").trim();
  const role =
    raw.role === "host" ? "host" : raw.role === "player" ? "player" : "";
  if (!lobbyCode || !playerId || !role) return null;
  const sessionToken = String(raw.sessionToken || "").trim();
  return {
    lobbyCode,
    role,
    playerId,
    playerName: String(raw.playerName || "").trim(),
    hostName: String(raw.hostName || "").trim(),
    sessionToken: sessionToken || "",
  };
}
function applyPersonaProfileToPlayer(
  player = {},
  profile = DEFAULT_PERSONA_PROFILE,
) {
  const normalizedProfile = normalizePersonaProfile(profile);
  const existingName = String(player?.name || "").trim();
  const existingBio = String(player?.personaBio || "").trim();
  const existingAvatar = String(player?.personaImageSrc || "").trim();
  return {
    ...player,
    name: normalizedProfile.inGameName || existingName || "Player 1",
    personaBio: normalizedProfile.inGameBio || existingBio || "",
    personaImageSrc: resolveBundledAssetSrc(
      normalizedProfile.avatarSrc || existingAvatar || "",
    ),
  };
}
function mapLobbyErrorToMessage(
  error,
  fallback = "Unable to complete online lobby request.",
) {
  const code = error?.code || error?.payload?.error || "";
  if (code === "lobby-server-url-missing") {
    return "Lobby server URL is not configured for this build.";
  }
  if (code === "lobby-not-found")
    return "Lobby not found. Ask the host to regenerate and share a fresh code.";
  if (code === "lobby-already-started")
    return "This lobby already started. Ask the host for a new code.";
  if (code === "session-token-required")
    return "Session token missing. Rejoin the lobby from a fresh code.";
  if (code === "invalid-session-token")
    return "Session expired or invalid. Rejoin the lobby from a fresh code.";
  if (code === "session-token-expired")
    return "Session expired due to inactivity. Rejoin the lobby from a fresh code.";
  if (code === "resume-token-missing")
    return "Session restore token missing. Rejoin the lobby from a fresh code.";
  if (code === "lobby-session-expired" || code === "session-player-missing")
    return "Session expired because this player left the lobby.";
  if (code === "token-rotation-required")
    return "Match state already advanced on server. Tap Resume Match to sync.";
  if (code === "host-only") {
    return "Only the host can advance the round or start the lobby.";
  }
  if (code === "hosting-web-only" || code === "app-hosting-required") {
    return "Hosting is only available in the mobile app. Download the app to host a lobby.";
  }
  if (code === "invalid-app-install-token") {
    return "App verification expired. Force-close and reopen the app, then try again.";
  }
  if (code === "lobby-not-started") return "Lobby has not started yet.";
  if (code === "round-not-found") return "Round data is not ready yet.";
  if (code === "round-player-missing")
    return "Your player slot is no longer active in this lobby.";
  if (code === "round-phase-not-advanceable")
    return "Round cannot advance from the current phase.";
  if (code === "round-phase-not-voting") return "Voting is not active yet.";
  if (code === "vote-target-required")
    return "Select a player before submitting your vote.";
  if (code === "invalid-vote-target")
    return "That vote target is invalid for this round.";
  if (code === "round-generation-failed")
    return "Server could not generate a new round. Try again.";
  if (code === "round-type-unavailable")
    return "That round is not available until its cards are ready.";
  if (code === "vote-already-cast")
    return "You already voted. The first vote stands.";
  if (code === "not-enough-players")
    return `Need at least ${MIN_PLAYERS} players before starting.`;
  if (code === "lobby-full") {
    const maxPlayers = Number(error?.payload?.maxPlayers || 0);
    if (Number.isFinite(maxPlayers) && maxPlayers > 0) {
      return `Lobby is full (${maxPlayers}/${maxPlayers}). Ask the host to raise the player limit or start a new lobby.`;
    }
    return "Lobby is full. Ask the host to raise the player limit or start a new lobby.";
  }
  if (code === "client-id-in-use")
    return "This device already has a player in the lobby. Wait a moment for the old slot to clear, then try again.";
  if (code === "rate-limited")
    return "Too many attempts. Wait a few seconds and try again.";
  if (code === "player-id-required")
    return "Unable to leave lobby: missing player identity.";
  if (code === "voice-not-configured")
    return "Voice chat is not configured on the lobby server yet.";
  if (code === "livekit-token-failed")
    return "Voice chat token generation failed. Try again in a moment.";
  if (code === "voice-token-invalid")
    return "Voice chat token was invalid. Please rejoin the lobby.";
  if (code === "lobby-ended") {
    const endedWinnerName = String(
      error?.payload?.lobby?.endedWinnerName || "",
    ).trim();
    if (endedWinnerName) {
      return `Game ended due to insufficient players. Winner: ${endedWinnerName}.`;
    }
    return "Game ended due to insufficient players. Rejoin with a fresh lobby code.";
  }
  return fallback;
}

function shouldUseDesktopLandscapeLayout() {
  if (typeof window === "undefined") return false;
  const viewportWidth = Number(window.innerWidth || 0);
  const viewportHeight = Number(window.innerHeight || 0);
  if (!viewportWidth || !viewportHeight) return false;
  const hasTouchPoints = Number(window.navigator?.maxTouchPoints || 0) > 0;
  const coarsePointer =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(pointer: coarse)").matches
      : false;
  const supportsHover =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(hover: hover)").matches
      : false;
  const likelyDesktop =
    viewportWidth >= 1100 && supportsHover && !hasTouchPoints && !coarsePointer;
  const isLandscape = viewportWidth >= viewportHeight;
  return likelyDesktop && isLandscape;
}

function toClientRoundFromServer(round) {
  if (!round || typeof round !== "object") return null;
  return {
    ...round,
    promptsByPlayerId: {},
    mediaByPlayerId: {},
  };
}
function getCombinedCategories(customCategories) {
  return [...DEFAULT_CATEGORIES, ...customCategories];
}
function assignChainCardForPlayer(deck, index, fallbackLabel, fallbackTopic) {
  if (!deck || !deck.length) return `${fallbackLabel}: ${fallbackTopic}`;
  return `${fallbackLabel}: ${deck[index % deck.length]}`;
}

function generateLobbyCode(length = 6) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function normalizePackWeights(rawWeights = {}, manifests = []) {
  const result = {};
  manifests.forEach((manifest) => {
    const id = manifest?.id;
    if (!id) return;
    const fallback = manifest.releaseChannel === "base" ? 3 : 1;
    const value = Number(rawWeights?.[id]);
    result[id] = Number.isFinite(value) && value >= 0 ? value : fallback;
  });
  return result;
}

function normalizeEnabledPicturePacks(rawEnabled = {}, manifests = []) {
  const result = {};
  manifests.forEach((manifest) => {
    const id = manifest?.id;
    if (!id) return;
    const enabledByManifest = manifest.enabled !== false;
    result[id] =
      rawEnabled?.[id] === undefined
        ? enabledByManifest
        : Boolean(rawEnabled[id]);
  });
  return result;
}

function normalizeEnabledPictureReleaseChannels(raw = {}, manifests = []) {
  const channels = new Set(
    manifests
      .map((manifest) => manifest?.releaseChannel || "unknown")
      .filter(Boolean),
  );
  const result = {};
  channels.forEach((channel) => {
    result[channel] =
      raw?.[channel] === undefined ? true : Boolean(raw[channel]);
  });
  return result;
}

function applyPicturePackSelection(
  promptOptions,
  selectedRoundTypeId,
  enabledPicturePacks,
  picturePackWeights,
  enabledPictureReleaseChannels,
  picturePackReleaseChannelsById,
) {
  if (selectedRoundTypeId !== "picture" && selectedRoundTypeId !== "pairs") {
    return promptOptions;
  }
  const enabled = promptOptions.filter((item) => {
    const packId = item.prompt?.picturePackId;
    const releaseChannel =
      picturePackReleaseChannelsById?.[packId] || "unknown";
    const channelEnabled =
      enabledPictureReleaseChannels?.[releaseChannel] !== false;
    return enabledPicturePacks[packId] !== false && channelEnabled;
  });
  const source = enabled.length ? enabled : promptOptions;
  const atLeastOnePositiveWeight = source.some((item) => {
    const packId = item.prompt?.picturePackId;
    const weight = Math.max(0, Number(picturePackWeights?.[packId] ?? 1));
    return weight > 0;
  });
  const weighted = source.flatMap((item) => {
    const packId = item.prompt?.picturePackId;
    const weight = Math.max(0, Number(picturePackWeights?.[packId] ?? 1));
    const copies = Math.min(
      8,
      atLeastOnePositiveWeight ? Math.round(weight) : 1,
    );
    if (copies <= 0) return [];
    return Array.from({ length: copies }, () => item);
  });
  return weighted.length ? weighted : source;
}

function isPictureOnlyCategory(categoryId) {
  return categoryId === "pic-mix";
}

function usesNoCategorySelection(roundTypeId = "") {
  return NO_CATEGORY_SELECTION_ROUND_TYPE_IDS.has(
    String(roundTypeId || "").trim(),
  );
}

function categoriesAllowedForRoundType(categories, roundTypeId) {
  if (!Array.isArray(categories)) return [];
  const selectedType = String(roundTypeId || "");
  if (usesNoCategorySelection(selectedType)) return categories;
  if (selectedType === "picture") return categories;
  return categories.filter((category) => !isPictureOnlyCategory(category?.id));
}

function hasAllowedCategoriesForRoundType(categories, roundTypeId) {
  return categoriesAllowedForRoundType(categories, roundTypeId).length > 0;
}

function getCompatibleRoundTypes(
  categories,
  { excludeRoundTypeId = null } = {},
) {
  return PASS_THE_PHONE_ROUND_TYPES.filter(
    (roundType) => !EXCLUDED_PLAYER_ROUND_TYPE_IDS.has(roundType.id),
  )
    .filter((roundType) => roundType.id !== excludeRoundTypeId)
    .filter((roundType) =>
      hasAllowedCategoriesForRoundType(categories, roundType.id),
    );
}

function pickCompatibleRoundTypeId(
  categories,
  { excludeRoundTypeId = null } = {},
) {
  const compatibleRoundTypes = getCompatibleRoundTypes(categories, {
    excludeRoundTypeId,
  });
  if (compatibleRoundTypes.length) return pickRandom(compatibleRoundTypes).id;
  const fallbackRoundType = pickRandom(PASS_THE_PHONE_ROUND_TYPES);
  return fallbackRoundType?.id || null;
}

function buildLocalRound(
  players,
  category,
  roundNumber,
  liarCount = 1,
  promptHistory = {},
  selectedRoundTypeId = null,
  picturePackConfig = {
    enabledPacks: {},
    weights: {},
    enabledReleaseChannels: {},
    releaseChannelsByPackId: {},
  },
  currentGameIndex = 1,
  adultMode = false,
) {
  const selectedRoundType = selectedRoundTypeId
    ? ROUND_TYPES[selectedRoundTypeId]
    : pickRandom(PASS_THE_PHONE_ROUND_TYPES);
  if (selectedRoundType?.id === "boxonfire") {
    const core = buildBoxOnFireRound({
      players,
      roundNumber,
      seed: makeClientRoundSeed(),
      pool: selectBoxOnFirePool(adultMode),
      history: promptHistory,
      currentGameIndex,
      hostLiarCount: liarCount,
    });
    if (!core) return null;
    return {
      ...core,
      chooserId: pickRandom(players).id,
      leaderId: pickRandom(players).id,
      grillData: {
        questionsPerPlayer: 0, micEnabled: false, ttsEnabled: false, transcript: [], askedCounts: {},
        cheatStrikesByPlayerId: {}, disqualifiedPlayerIds: [], scoreAdjustmentsByPlayerId: {},
        guessWinnerId: "", endedByCorrectGuess: false,
      },
    };
  }
  const effectiveCategory = usesNoCategorySelection(selectedRoundType?.id)
    ? {
        id: "global",
        name: selectedRoundType?.name || "Global",
        emoji: "🎯",
      }
    : category;
  let promptOptions = [];

  if (selectedRoundType.id === "prompt") {
    promptOptions = (effectiveCategory.prompts || []).map((prompt, index) => ({
      prompt,
      key: `prompt::${effectiveCategory.id}::${index}`,
    }));
  } else if (selectedRoundType.id === "chain") {
    promptOptions = (CHAIN_REACTION_ROUNDS[effectiveCategory.id] || []).map(
      (prompt, index) => ({
        prompt,
        key: `chain::${effectiveCategory.id}::${index}`,
      }),
    );
  } else if (selectedRoundType.id === "nameblame") {
    promptOptions = NAME_AND_BLAME_ROUNDS.map((prompt, index) => ({
      prompt,
      key: `nameblame::global::${index}`,
    }));
  } else if (selectedRoundType.id === "noise") {
    promptOptions = SOUND_CLUES_ROUNDS.map((prompt, index) => ({
      prompt,
      key: `noise::global::${index}`,
    }));
  } else if (selectedRoundType.id === "offtopic") {
    promptOptions = (OFFTOPIC_DEFENSE_ROUNDS[effectiveCategory.id] || []).map(
      (prompt, index) => ({
        prompt,
        key: `offtopic::${effectiveCategory.id}::${index}`,
      }),
    );
  } else if (selectedRoundType.id === "opinion") {
    promptOptions = OPINION_ROUNDS.map((prompt, index) => ({
      prompt,
      key: `opinion::global::${index}`,
    }));
  } else if (selectedRoundType.id === "twotruths") {
    promptOptions = (TWO_TRUTHS_ONE_FIRE_ROUNDS[effectiveCategory.id] || []).map(
      (prompt, index) => ({
        prompt,
        key: `twotruths::${effectiveCategory.id}::${index}`,
      }),
    );
  } else {
    promptOptions = (MEDIA_ROUNDS[selectedRoundType.id] || []).map(
      (prompt, index) => ({
        prompt,
        key: prompt.entryId
          ? `${selectedRoundType.id}::${prompt.entryId}`
          : `${selectedRoundType.id}::global::${index}`,
      }),
    );
  }
  promptOptions = applyPicturePackSelection(
    promptOptions,
    selectedRoundType.id,
    picturePackConfig.enabledPacks,
    picturePackConfig.weights,
    picturePackConfig.enabledReleaseChannels,
    picturePackConfig.releaseChannelsByPackId,
  );

  const ageFilteredOptions = adultMode
    ? promptOptions
    : promptOptions.filter((item) => !item.prompt?.adultOnly);
  if (!ageFilteredOptions.length) return null;
  const selected = selectPromptFromOptions(ageFilteredOptions, {
    packId: effectiveCategory.id,
    history: promptHistory,
    currentGameIndex,
  });
  if (!selected?.prompt) return null;
  const isTwoTruthsRound = selectedRoundType.id === "twotruths";
  const isPairsRound = selectedRoundType.id === "pairs";
  const neutralPairsPrompt =
    selected.prompt.previewLabel ||
    "Describe your picture without giving it away.";
  const liarIds = isTwoTruthsRound
    ? []
    : shuffle(players)
        .slice(0, Math.max(1, Math.min(liarCount, players.length - 1)))
        .map((p) => p.id);
  const bannedWords = sanitizeBannedWords(
    effectiveCategory.name,
    selected.prompt.hint,
    isPairsRound ? neutralPairsPrompt : selected.prompt.main,
    isPairsRound || isTwoTruthsRound ? "" : selected.prompt.imposter,
    BANNED_WORD_BANK[selected.key] || [],
  );
  const truthDeck = shuffle(selected.prompt.mainWords || []);
  const liarDeck = shuffle(selected.prompt.imposterWords || []);
  let truthCursor = 0;
  let liarCursor = 0;
  const isPictureLikeRound =
    selectedRoundType.id === "picture" || isPairsRound;
  const mediaByPlayerId = isPictureLikeRound
      ? Object.fromEntries(
          players.map((player) => [
            player.id,
            liarIds.includes(player.id)
              ? selected.prompt.imposterImageSrc || null
              : selected.prompt.mainImageSrc || null,
          ]),
        )
      : {};

  const pairsRevealImages =
    isPairsRound &&
    selected.prompt.mainImageSrc &&
    selected.prompt.imposterImageSrc
      ? {
          truthImageSrc: selected.prompt.mainImageSrc,
          liarImageSrc: selected.prompt.imposterImageSrc,
        }
      : null;

  return {
    roundNumber,
    roundTypeId: selectedRoundType.id,
    roundTypeName: selectedRoundType.name,
    roundTypeTagline: selectedRoundType.tagline,
    categoryId: effectiveCategory.id,
    categoryLabel: effectiveCategory.name,
    categoryEmoji: effectiveCategory.emoji,
    promptKey: selected.key,
    hint: selected.prompt.hint,
    commonPrompt: selected.prompt.main,
    imposterPrompt:
      selectedRoundType.id === "opinion" || isPairsRound
        ? null
        : selected.prompt.imposter,
    aiPrompt: selected.prompt.aiPrompt || null,
    mediaPreviewLabel: selected.prompt.previewLabel || null,
    mediaPackId: selected.prompt.picturePackId || null,
    isAdultPrompt: Boolean(selected.prompt.adultOnly),
    bannedWords,
    mode: "classic",
    imposterIds: liarIds,
    chooserId: pickRandom(players).id,
    leaderId: pickRandom(players).id,
    mediaByPlayerId,
    pairsRevealImages,
    promptsByPlayerId: Object.fromEntries(
      players.map((player) => {
        if (selectedRoundType.id === "opinion")
          return [player.id, selected.prompt.main];
        if (isPairsRound) return [player.id, neutralPairsPrompt];
        if (selectedRoundType.id === "chain") {
          if (liarIds.includes(player.id)) {
            const value = assignChainCardForPlayer(
              liarDeck,
              liarCursor,
              "Decoy link",
              selected.prompt.imposter,
            );
            liarCursor += 1;
            return [player.id, value];
          }
          const value = assignChainCardForPlayer(
            truthDeck,
            truthCursor,
            "Anchor link",
            selected.prompt.main,
          );
          truthCursor += 1;
          return [player.id, value];
        }
        return [
          player.id,
          liarIds.includes(player.id)
            ? selected.prompt.imposter
            : selected.prompt.main,
        ];
      }),
    ),
    ...(isTwoTruthsRound
      ? {
          twoTruthsData: {
            ...createEmptyTwoTruthsData(),
            promptText: selected.prompt.main,
          },
        }
      : {}),
  };
}

function calculateRoundResolutionLocal(players, round, votesByPlayerId = {}) {
  if (round?.roundTypeId === "twotruths") {
    return calculateTwoTruthsRoundResolution(
      players,
      round,
      votesByPlayerId,
    );
  }
  const validPlayerIds = new Set(players.map((player) => player.id));
  const normalizedVotes = Object.fromEntries(
    Object.entries(votesByPlayerId || {}).filter(([voterId, targetId]) => {
      if (!validPlayerIds.has(voterId)) return false;
      if (!targetId || !validPlayerIds.has(targetId)) return false;
      return voterId !== targetId;
    }),
  );
  const tally = {};
  Object.values(normalizedVotes).forEach((targetId) => {
    tally[targetId] = (tally[targetId] || 0) + 1;
  });
  const liarIds = round?.imposterIds || [];
  const topVotes = Math.max(0, ...Object.values(tally));
  const caughtLiars = liarIds.filter(
    (id) => (tally[id] || 0) > 0 && (tally[id] || 0) === topVotes,
  );
  const imposterCaught =
    liarIds.length > 0 ? caughtLiars.length === liarIds.length : false;
  const roundGains = {};
  const roundBreakdown = {};
  const nextPlayers = players.map((player) => {
    let gain = 0;
    let voteHit = 0;
    let liarSurvived = 0;
    if (liarIds.includes(normalizedVotes[player.id])) {
      gain += 1;
      voteHit = 1;
    }
    if (liarIds.includes(player.id) && !imposterCaught) {
      gain += 2;
      liarSurvived = 2;
    }
    roundGains[player.id] = gain;
    roundBreakdown[player.id] = {
      voteHit,
      liarSurvived,
    };
    return {
      ...player,
      score: Math.max(0, Number(player.score || 0) + gain),
    };
  });
  return {
    normalizedVotes,
    tally,
    imposterCaught,
    roundGains,
    roundBreakdown,
    nextPlayers,
  };
}


function GlassPanel({ children, className = "", ...rest }) {
  return (
    <div className={`pof-glass rounded-[1.4rem] ${className}`} {...rest}>
      {children}
    </div>
  );
}
function ZanyAccentBurst({ className = "", glowClass = "bg-fuchsia-500/25" }) {
  return (
    <div className={`pointer-events-none absolute ${className}`}>
      <div className="relative h-16 w-16">
        <div
          className={`absolute inset-0 rotate-12 rounded-[30%] ${glowClass} blur-xl`}
        />
        <div className="absolute left-6 top-0 h-16 w-2 rounded-full bg-yellow-300" />
        <div className="absolute left-0 top-6 h-16 w-2 rounded-full bg-cyan-300 rotate-90 origin-top-left" />
      </div>
    </div>
  );
}
function LightningBolt({ className = "", boltClass = "text-yellow-300" }) {
  return (
    <div className={`pointer-events-none absolute ${className}`}>
      <div
        className={`${boltClass} drop-shadow-[0_0_12px_rgba(255,220,0,0.95)] text-4xl font-black`}
      >
        ⚡
      </div>
    </div>
  );
}
function TopFrame({ children, theme = "Default", allowScroll = false }) {
  const wallSrc = resolveBundledAssetSrc(UI_WALLPAPER_IN_GAME_SRC);
  return (
    <div
      className={`relative min-h-screen min-h-[100dvh] overflow-x-hidden text-white ${allowScroll ? "overflow-y-auto pof-scroll" : "overflow-y-hidden"}`}
      style={neonThemeVars()}
    >
      <div
        className="pof-wall fixed inset-0"
        style={{
          backgroundImage: wallSrc ? `url("${wallSrc}")` : undefined,
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center top",
        }}
      />
      <div className="fixed inset-0 bg-gradient-to-b from-black/40 via-black/25 to-black/55" />
      <div className="relative z-10 pof-safe-frame md:p-8">
        {children}
      </div>
    </div>
  );
}
function resolvePlayerPersonaImageSrc(player = {}, themeName = "Default") {
  const raw = String(player?.personaImageSrc || "").trim();
  if (raw) return resolveBundledAssetSrc(raw);
  const personaId = String(player?.personaId || "").trim();
  if (!personaId) return "";
  const canonical = toCanonicalThemeName(themeName);
  const match = getThemePersonas(canonical).find((entry) => entry.id === personaId);
  if (match?.imageSrc) return resolveBundledAssetSrc(match.imageSrc);
  return "";
}
function PlayerPersonaAvatar({
  player,
  fallbackIndex = 0,
  className = "",
  sizeClass = "h-8 w-8",
  initialsClass = "text-xs",
  useColorFallback = false,
  themeName = "Default",
}) {
  const [failed, setFailed] = useState(false);
  const resolvedTheme = toCanonicalThemeName(themeName);
  const imageSrc = !failed ? resolvePlayerPersonaImageSrc(player, resolvedTheme) : "";
  const initials = getPlayerInitials(player?.name);
  const color = getPlayerColor(player, fallbackIndex, themeName);
  return (
    <div
      className={`relative overflow-hidden rounded-full border border-white/30 bg-black/30 ${sizeClass} ${className}`}
      style={{
        backgroundColor: useColorFallback ? color : "rgba(17,24,39,0.7)",
      }}
      aria-hidden="true"
    >
      {imageSrc ? (
        <img
          src={imageSrc}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center font-black text-white ${initialsClass}`}
        >
          {initials || "P"}
        </div>
      )}
    </div>
  );
}
function PersonaScorePill({
  player,
  fallbackIndex = 0,
  isLeader = false,
  themeName = "Default",
}) {
  const score = Math.max(0, Number(player?.score || 0));
  return (
    <div
      className={`flex items-center gap-2 rounded-full border border-white/15 bg-black/20 px-2.5 py-1 ${isLeader ? "shadow-[0_0_10px_rgba(250,204,21,0.45)]" : ""}`}
    >
      <PlayerPersonaAvatar
        player={player}
        fallbackIndex={fallbackIndex}
        sizeClass="h-7 w-7"
        initialsClass="text-[0.55rem]"
        useColorFallback={false}
        themeName={themeName}
      />
      <div className="text-sm font-black text-white">{score}</div>
      {isLeader && (
        <img
          src={UI_ICON_CROWN_GOLD_SRC}
          alt=""
          aria-hidden="true"
          className="h-4 w-4 object-contain"
        />
      )}
    </div>
  );
}
function CustomFireScoreIcon({
  player,
  fallbackIndex = 0,
  isLeader = false,
  themeName = "Default",
}) {
  const score = Math.max(0, Number(player?.score || 0));
  return (
    <div className="flex min-w-[2.8rem] flex-col items-center gap-0.5">
      <PlayerPersonaAvatar
        player={player}
        fallbackIndex={fallbackIndex}
        sizeClass="h-9 w-9"
        initialsClass="text-[0.55rem]"
        themeName={themeName}
      />
      <div className="text-sm font-black text-white leading-none">{score}</div>
      {isLeader && (
        <img
          src={UI_ICON_CROWN_GOLD_SRC}
          alt=""
          aria-hidden="true"
          className="h-3.5 w-3.5 object-contain"
        />
      )}
    </div>
  );
}
function ScoreStrip({
  players,
  roundNumber,
  totalRounds,
  scoreStyleMode = "persona",
  themeName = "Default",
}) {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const useCustomStyle = scoreStyleMode === "custom";
  const scoreThemeMeta = THEME_META[themeName] || THEME_META.Default;
  const scoreStripBorderClass =
    scoreThemeMeta.scoreStripBorderClass ||
    THEME_META.Default.scoreStripBorderClass ||
    "border-fuchsia-400/20";
  const scoreProgressLabelClass =
    scoreThemeMeta.scoreProgressLabelClass ||
    THEME_META.Default.scoreProgressLabelClass ||
    "text-cyan-200/80";
  const scoreProgressValueClass =
    scoreThemeMeta.scoreProgressValueClass ||
    THEME_META.Default.scoreProgressValueClass ||
    "text-yellow-300";
  return (
    <GlassPanel
      className={`rounded-[1.6rem] ${scoreStripBorderClass} bg-black/25 p-3`}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <div
            className={`text-[0.62rem] uppercase tracking-[0.26em] ${scoreProgressLabelClass}`}
          >
            Match progress
          </div>
          <div className={`text-base font-black ${scoreProgressValueClass}`}>
            Round {roundNumber} of {totalRounds}
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {sorted.map((player, index) =>
            useCustomStyle ? (
              <CustomFireScoreIcon
                key={player.id}
                player={player}
                fallbackIndex={index}
                isLeader={index === 0}
                themeName={themeName}
              />
            ) : (
              <PersonaScorePill
                key={player.id}
                player={player}
                fallbackIndex={index}
                isLeader={index === 0}
                themeName={themeName}
              />
            ),
          )}
        </div>
      </div>
    </GlassPanel>
  );
}
function BoxerToggle({
  checked = false,
  onCheckedChange = () => {},
  disabled = false,
  className = "",
  label = "Toggle option",
}) {
  const active = Boolean(checked);
  const shellClass = active
    ? "border-emerald-300/75 bg-emerald-500/28"
    : "border-red-300/70 bg-red-500/24";
  const iconSrc = resolveBundledAssetSrc(
    active ? UI_ICON_BOXERS_GREEN_SRC : UI_ICON_BOXERS_RED_SRC,
  );
  return (
    <button
      type="button"
      className={`relative inline-flex h-14 w-20 items-center justify-center rounded-2xl border-2 shadow-[0_6px_16px_rgba(0,0,0,0.35)] transition-transform ${disabled ? "cursor-not-allowed opacity-45" : "hover:scale-[1.04] active:scale-[0.98]"} ${shellClass} ${className}`}
      aria-pressed={active}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        onCheckedChange(!active);
      }}
    >
      <img
        src={iconSrc}
        alt=""
        className="h-10 w-12 object-contain"
        aria-hidden="true"
      />
      <span className="pointer-events-none absolute bottom-1 text-[0.55rem] font-black uppercase tracking-[0.15em] text-white/90">
        {active ? "On" : "Off"}
      </span>
    </button>
  );
}
function ThemedIcon({ src, alt = "", className = "" }) {
  const resolvedSrc = useMemo(
    () => resolveBundledAssetSrc(String(src || "").trim()),
    [src],
  );
  if (!resolvedSrc) return null;
  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      onError={(event) => {
        event.currentTarget.style.display = "none";
      }}
    />
  );
}
function ThemeArt({ src, alt, className = "", ...rest }) {
  const [isBroken, setIsBroken] = useState(false);
  const resolvedSrc = useMemo(
    () => resolveBundledAssetSrc(String(src || "").trim()),
    [src],
  );
  useEffect(() => {
    setIsBroken(false);
  }, [resolvedSrc]);
  if (!resolvedSrc || isBroken) return null;
  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      onError={() => setIsBroken(true)}
      {...rest}
    />
  );
}
function toWebmSrc(src = "") {
  const normalized = String(src || "").trim();
  if (!normalized || !normalized.toLowerCase().endsWith(".mp4")) return "";
  return `${normalized.slice(0, -4)}.webm`;
}
function MultiSourceVideo({
  src = "",
  className = "",
  poster = "",
  autoPlay = false,
  loop = false,
  muted = true,
  playsInline = true,
  preload = "metadata",
  ariaHidden = true,
  onLoadedData,
  onTimeUpdate,
  onEnded,
  onError,
}) {
  const [isBroken, setIsBroken] = useState(false);
  const videoRef = useRef(null);
  const normalizedSrc = String(src || "").trim();
  const resolvedSrc = resolveBundledAssetSrc(normalizedSrc);
  const isWebmSrc = resolvedSrc.toLowerCase().endsWith(".webm");
  const webmSrc = isWebmSrc ? resolvedSrc : toWebmSrc(resolvedSrc);
  const mp4Src = isWebmSrc ? "" : resolvedSrc;
  useEffect(() => {
    setIsBroken(false);
  }, [resolvedSrc, webmSrc, mp4Src, poster]);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !autoPlay || isBroken) return;
    video.play().catch(() => {
      setIsBroken(true);
      if (typeof onError === "function") onError();
    });
  }, [autoPlay, isBroken, resolvedSrc, webmSrc, mp4Src]);
  if (!resolvedSrc || isBroken) return null;
  return (
    <video
      ref={videoRef}
      className={className}
      autoPlay={autoPlay}
      loop={loop}
      muted={muted}
      playsInline={playsInline}
      preload={preload}
      poster={poster || undefined}
      aria-hidden={ariaHidden ? "true" : undefined}
      onLoadedData={onLoadedData}
      onTimeUpdate={onTimeUpdate}
      onEnded={onEnded}
      onError={(event) => {
        setIsBroken(true);
        if (typeof onError === "function") onError(event);
      }}
    >
      {webmSrc && <source src={webmSrc} type="video/webm" />}
      {mp4Src && <source src={mp4Src} type="video/mp4" />}
    </video>
  );
}
function ThemeHostVisual({
  themeName = "Default",
  isTalking = false,
  alt = "host",
  className = "",
  testId = "theme-host-visual",
  preferVideo = false,
  useIanPosterIntro = false,
}) {
  const reducedMotion = usePrefersReducedMotion();
  const introPlayback = useIanPosterIntro
    ? resolveThemeHostIntroPlayback(themeName, { reducedMotion })
    : { mode: "fallback", clip: null };
  const introActive = introPlayback.mode === "ian-poster-intro";
  const hostAssets = useMemo(() => getThemeHostAssets(themeName), [themeName]);
  const animatedHostRaw = useTalkingAnimation({
    enabled: isTalking,
    themeName,
  });
  const animatedHostSrc = resolveBundledAssetSrc(animatedHostRaw);
  const idlePosterSrc = resolveBundledAssetSrc(
    hostAssets?.idle || getThemeHostFrameSources(themeName, "idle")[0] || "",
  );
  const talkingVideoSrc = resolveBundledAssetSrc(
    introActive
      ? introPlayback.clip.mp4
      : hostAssets?.talkingVideoWebm ||
          hostAssets?.talkingVideo ||
          hostAssets?.talkingVideoMp4 ||
          "",
  );
  const fallbackHostPoster = resolveBundledAssetSrc(
    "/assets/themes/default/hosts/persona-host-idle.png",
  );
  const posterImgSrc =
    idlePosterSrc || fallbackHostPoster || animatedHostSrc || "";
  const [videoBroken, setVideoBroken] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoHasPaintedFrame, setVideoHasPaintedFrame] = useState(false);
  const shouldTryVideo =
    Boolean(talkingVideoSrc) && (isTalking || preferVideo || introActive);
  const showVideoLayer =
    shouldTryVideo &&
    !videoBroken &&
    videoReady &&
    videoHasPaintedFrame &&
    (isTalking || introActive);

  useEffect(() => {
    setVideoBroken(false);
    setVideoReady(false);
    setVideoHasPaintedFrame(false);
  }, [talkingVideoSrc, themeName]);

  return (
    <div
      data-testid={testId}
      data-ian-poster-intro={introActive ? introPlayback.clip.slug : undefined}
      className={`relative h-full w-full overflow-hidden bg-black ${className}`}
    >
      {posterImgSrc ? (
        <img
          src={posterImgSrc}
          alt={alt}
          data-testid="host-idle-image"
          className={`absolute inset-0 z-20 h-full w-full object-cover object-top transition-opacity duration-200 ${showVideoLayer ? "opacity-0" : "opacity-100"}`}
          onError={(event) => {
            const img = event.currentTarget;
            if (
              fallbackHostPoster &&
              img.src !== fallbackHostPoster &&
              !img.dataset.fallbackTried
            ) {
              img.dataset.fallbackTried = "1";
              img.src = fallbackHostPoster;
            }
          }}
        />
      ) : null}
      {shouldTryVideo && !videoBroken ? (
        <MultiSourceVideo
          src={talkingVideoSrc}
          className={`absolute inset-0 z-10 h-full w-full object-cover object-top transition-opacity duration-200 ${showVideoLayer ? "opacity-100" : "opacity-0"}`}
          autoPlay={isTalking || preferVideo || introActive}
          loop={isTalking || preferVideo || introActive}
          muted
          playsInline
          preload="auto"
          poster={posterImgSrc || undefined}
          ariaHidden
          onLoadedData={() => setVideoReady(true)}
          onTimeUpdate={(event) => {
            const video = event.currentTarget;
            if (video?.currentTime > 0.05) setVideoHasPaintedFrame(true);
          }}
          onError={() => {
            setVideoBroken(true);
            setVideoReady(false);
            setVideoHasPaintedFrame(false);
          }}
        />
      ) : !posterImgSrc ? (
        <ThemeArt
          src={animatedHostSrc}
          alt={alt}
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
      ) : null}
    </div>
  );
}
function RoundTypeLogo({ src, alt, className = "" }) {
  const resolvedSrc = useMemo(
    () => resolveBundledAssetSrc(String(src || "").trim()),
    [src],
  );
  if (!resolvedSrc) return null;
  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      onError={(event) => {
        event.currentTarget.style.display = "none";
      }}
    />
  );
}
const MASCOT_BY_ROUND_TYPE = {
  prompt: { name: "Ian Poster", face: "🎤", blurb: "Classic chaos host." },
  opinion: { name: "Ian Poster", face: "🎭", blurb: "Debate instigator." },
  picture: { name: "Ian Poster", face: "🖼️", blurb: "Flash-frame ringmaster." },
  pairs: { name: "Ian Poster", face: "👀", blurb: "Spot-the-difference host." },
  nameblame: {
    name: "Ian Poster",
    face: "👉",
    blurb: "Callouts, accusations, and one fake blame.",
  },
  noise: {
    name: "Ian Poster",
    face: "🔊",
    blurb: "No words. Pure noise. Maximum suspicion.",
  },
  offtopic: {
    name: "Ian Poster",
    face: "🛡️",
    blurb: "Defend the topic like your life depends on it.",
  },
  chain: {
    name: "Ian Poster",
    face: "🧩",
    blurb: "Connect the clues, expose the break.",
  },
  twotruths: {
    name: "Ian Poster",
    face: "🔥",
    blurb: "Two truths, one lie — blend it or burn.",
  },
  boxonfire: { name: "Ian Poster", face: "📦", blurb: "Mystery-box ringmaster." },
};
function RoundMascot({ roundTypeId }) {
  const mascot =
    MASCOT_BY_ROUND_TYPE[roundTypeId] || MASCOT_BY_ROUND_TYPE.prompt;
  return (
    <GlassPanel className="rounded-[1.5rem] p-4 border-cyan-400/20 bg-black/25">
      <div className="flex items-center gap-3">
        <div className="text-3xl">{mascot.face}</div>
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-white/55">
            Host mascot
          </div>
          <div className="pof-preserve-heading-case text-lg font-black text-yellow-300">
            {mascot.name}
          </div>
          <div className="text-sm text-cyan-200">{mascot.blurb}</div>
        </div>
      </div>
    </GlassPanel>
  );
}
function ThemeIconStrip({ src, alt }) {
  return (
    <ThemeArt
      src={src}
      alt={alt}
      className="w-full rounded-xl border border-white/15 bg-black/20 p-1.5"
    />
  );
}
function getThemeHostFrameSources(themeName = "Default", state = "idle") {
  const hostAssets = getThemeHostAssets(themeName);
  const idleFrame = hostAssets?.idle || "";
  const talkingFrames = Array.isArray(hostAssets?.talkingFrames)
    ? hostAssets.talkingFrames.filter(Boolean)
    : [];
  if (state !== "talking")
    return [idleFrame || talkingFrames[0]].filter(Boolean);
  if (!talkingFrames.length) return [idleFrame].filter(Boolean);
  return talkingFrames;
}
function useTalkingAnimation({ enabled = false, themeName = "Default" } = {}) {
  const [talkIndex, setTalkIndex] = useState(0);
  const idleFrames = useMemo(
    () => getThemeHostFrameSources(themeName, "idle"),
    [themeName],
  );
  const talkingFrames = useMemo(
    () => getThemeHostFrameSources(themeName, "talking"),
    [themeName],
  );
  useEffect(() => {
    setTalkIndex(0);
  }, [themeName, enabled]);
  useEffect(() => {
    if (!enabled) return undefined;
    if (talkingFrames.length <= 1) return undefined;
    const timer = setInterval(() => {
      setTalkIndex((current) => (current + 1) % talkingFrames.length);
    }, 760);
    return () => clearInterval(timer);
  }, [enabled, talkingFrames.length]);
  if (enabled && talkingFrames.length > 0) {
    return talkingFrames[talkIndex] || talkingFrames[0];
  }
  return idleFrames[0] || "";
}
function isIanPosterVoiceTheme(themeName = "Default") {
  return IAN_POSTER_VOICE_THEME_NAMES.includes(toCanonicalThemeName(themeName));
}

function HostDialogueScreenLayout({ hostSlot, dialogueSlot, footerSlot }) {
  return (
    <div className="pof-host-dialogue-screen mx-auto h-full min-h-0 w-full max-w-[28rem] pb-[max(0.35rem,var(--pof-safe-bottom))]">
      <div className="pof-host-dialogue-host-slot">{hostSlot}</div>
      <div className="pof-host-dialogue-lower-slot">
        {dialogueSlot}
        {footerSlot}
      </div>
    </div>
  );
}

function fitTextToBubble(
  textElement,
  containerElement,
  { maxSize = 34, minSize = 12, lineHeight = 1.1 } = {},
) {
  if (!textElement || !containerElement) return maxSize;
  let nextSize = maxSize;
  textElement.style.fontSize = `${nextSize}px`;
  textElement.style.lineHeight = String(lineHeight);
  textElement.style.whiteSpace = "normal";
  textElement.style.wordBreak = "normal";
  textElement.style.overflowWrap = "break-word";
  textElement.style.hyphens = "manual";
  textElement.style.WebkitHyphens = "manual";

  const fits = () =>
    textElement.scrollHeight <= containerElement.clientHeight &&
    textElement.scrollWidth <= containerElement.clientWidth;

  while (nextSize > minSize && !fits()) {
    nextSize -= 1;
    textElement.style.fontSize = `${nextSize}px`;
  }
  if (!fits()) {
    textElement.style.wordBreak = "break-word";
    textElement.style.overflowWrap = "anywhere";
  }
  return nextSize;
}
const HOST_DIALOGUE_TIMINGS = {
  gameIntroAdvanceMs: 6000,
  roundIntroAdvanceMs: 2000,
  liarRevealAdvanceMs: 6000,
  liarRevealCompleteMs: 6000,
};
const POF_VIEWPORT_HEIGHT_CLASS =
  "h-[calc(var(--pof-vh,1vh)*100)] max-h-[calc(var(--pof-vh,1vh)*100)]";
const HOST_DIALOGUE_PANEL_CLASS =
  "pof-host-dialogue rounded-[1.5rem] border border-fuchsia-200/35 bg-[#b8007a] text-white shadow-[0_18px_38px_rgba(0,0,0,0.55)] text-base sm:text-lg leading-relaxed [background-color:#b8007a]";
const HOST_DIALOGUE_BUTTON_CLASS =
  "h-16 flex-1 rounded-[1.25rem] bg-[#e60096] px-4 text-xl font-black uppercase tracking-[0.04em] text-white shadow-[0_12px_24px_rgba(0,0,0,0.5)] hover:bg-[#ff16ac]";

function GameIntroScreen({
  theme,
  onContinue,
  isOnlineMode = false,
  totalRounds = 1,
  playerCount = 0,
  bundledHostBanterAllowed = true,
}) {
  const themedHostPersona = useMemo(() => getIanPosterHostDisplayPersona(theme), [theme]);
  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  })();
  const resolvedRoundCount = Math.max(1, Number(totalRounds) || 1);
  const resolvedPlayerCount = Math.max(1, Number(playerCount) || 1);
  const introLines = useMemo(
    () =>
      buildThemeIntroDialogue({
        themeName: theme,
        greeting,
        totalRounds: resolvedRoundCount,
        playerCount: resolvedPlayerCount,
        isOnlineMode,
      }),
    [theme, greeting, resolvedRoundCount, resolvedPlayerCount, isOnlineMode],
  );
  const introSteps = useMemo(
    () =>
      introLines.map((line, index) => ({
        id: `game-intro-${index}`,
        display: line,
        voice: line,
      })),
    [introLines],
  );
  const [lineIndex, setLineIndex] = useState(0);
  const introSpeechTextRef = useRef(null);
  const introSpeechBubbleRef = useRef(null);
  const [introLineFontSize, setIntroLineFontSize] = useState(30);
  const currentStep = introSteps[lineIndex] || {
    id: "game-intro-empty",
    display: "",
    voice: "",
  };
  const nextStep = introSteps[lineIndex + 1];
  const voicePlaybackEnabled = isIanPosterVoiceTheme(theme);
  const advanceIntroLine = useCallback(() => {
    setLineIndex((current) => Math.min(current + 1, introSteps.length - 1));
  }, [introSteps.length]);
  const { isPlaying, bumpSession, clearAdvanceTimer } = useHostSpeechAutoAdvance({
    stepIndex: lineIndex,
    stepCount: introSteps.length,
    lineKey: currentStep.id,
    voiceEnabled: voicePlaybackEnabled && bundledHostBanterAllowed,
    voiceLine: currentStep.voice,
    nextVoiceLine: nextStep?.voice || "",
    themeName: theme,
    fallbackDurationMs: HOST_DIALOGUE_TIMINGS.gameIntroAdvanceMs,
    onAdvanceStep: advanceIntroLine,
  });
  const isTalking = lineIndex < introLines.length - 1 || isPlaying;
  useEffect(() => {
    setLineIndex(0);
  }, [theme, isOnlineMode, introSteps.length]);
  useLayoutEffect(() => {
    const nextSize = fitTextToBubble(
      introSpeechTextRef.current,
      introSpeechBubbleRef.current,
      {
        maxSize: 28,
        minSize: 12,
        lineHeight: 1.12,
      },
    );
    setIntroLineFontSize((current) =>
      current === nextSize ? current : nextSize,
    );
  }, [lineIndex, introLines]);
  const canContinue = lineIndex >= introLines.length - 1;
  function handleNextIntroAction() {
    bumpSession();
    clearAdvanceTimer();
    if (canContinue) {
      onContinue();
      return;
    }
    advanceIntroLine();
  }
  function handleSkipIntro() {
    bumpSession();
    clearAdvanceTimer();
    onContinue();
  }
  return (
    <BrandedScreen
      wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
      overlayClassName="bg-black/65"
      lockViewport
      contentClassName="!min-h-0 !py-2 !px-3 flex flex-col"
    >
      <HostDialogueScreenLayout
        hostSlot={
          <div className="flex h-full min-h-0 w-full flex-col rounded-[1.65rem] bg-[#e60096] p-2.5 shadow-[0_20px_45px_rgba(0,0,0,0.7)]">
            <div className="min-h-0 flex-1 overflow-hidden rounded-[1.15rem] bg-black">
              <ThemeHostVisual
                themeName={theme}
                isTalking={isTalking}
                useIanPosterIntro
                alt="host"
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>
        }
        dialogueSlot={
          <motion.div
            key={`intro-line-${lineIndex}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className={`${HOST_DIALOGUE_PANEL_CLASS} flex min-h-[5.5rem] flex-1 items-center justify-center px-5 py-4 text-center sm:min-h-[6.5rem]`}
          >
            <div
              ref={introSpeechBubbleRef}
              className="flex h-full max-h-[30dvh] w-full items-center justify-center overflow-hidden"
            >
              <p
                ref={introSpeechTextRef}
                className="pof-host-dialogue w-full uppercase tracking-[0.03em] text-white"
                style={{
                  fontSize: `${introLineFontSize}px`,
                  lineHeight: 1.12,
                  whiteSpace: "normal",
                  wordBreak: "normal",
                  overflowWrap: "break-word",
                  hyphens: "manual",
                  WebkitHyphens: "manual",
                }}
              >
                {currentStep.display}
              </p>
            </div>
          </motion.div>
        }
        footerSlot={
          <div className="flex shrink-0 gap-3">
            <Button
              className={HOST_DIALOGUE_BUTTON_CLASS}
              onClick={handleNextIntroAction}
            >
              Next
            </Button>
            <Button
              className={HOST_DIALOGUE_BUTTON_CLASS}
              data-testid="intro-skip"
              onClick={handleSkipIntro}
            >
              Skip
            </Button>
          </div>
        }
      />
    </BrandedScreen>
  );
}
function getRoundRuleText(roundTypeId = "prompt") {
  if (roundTypeId === "boxonfire") return getBoxRuleText();
  if (roundTypeId === "opinion") {
    return "Truth or Twisted: everyone got the same scenario. Liars must ragebait and argue opposite to their natural take.";
  }
  if (roundTypeId === "nameblame") {
    return "Name and Blame: answer the lobby callout naturally. Liars get a different accusation and must blend into the blame.";
  }
  if (roundTypeId === "noise") {
    return "Sound Off: perform your clue as a sound only. No words, no letters, no humming lyrics.";
  }
  if (roundTypeId === "offtopic") {
    return "Off Topic Defence: truth players share one scenario. Liars got an irrelevant prompt and must argue like it still fits.";
  }
  if (roundTypeId === "chain") {
    return "Chain Reaction: everyone gets one clue card. Liars were fed decoy links, so listen for players describing the wrong chain.";
  }
  if (roundTypeId === "twotruths") {
    return "Two Truths, One Fire: everyone lists three related items — two truths and one lie. After the shuffle, spot each player's lie to score.";
  }
  if (roundTypeId === "pairs") {
    return "Double Take: everyone sees a picture and describes it. Liars see a slightly different image but get the same instructions — spot who is describing the wrong scene.";
  }
  if (roundTypeId === "boxonfire") {
    return "Liar Liar, Box on Fire: most players see the same layered box. An empty box means invent what is inside. The number of empty boxes stays secret until the reveal. One vote each.";
  }
  return "Give one clue, blend in, and avoid revealing your exact prompt.";
}
function getCategoryIconSrc(categoryId = "") {
  return getUiCategoryIconSrc(categoryId);
}
function getRoundTypeIconSrc(roundTypeId = "") {
  const normalizedId = String(roundTypeId || "").trim().toLowerCase();
  if (!normalizedId) return "";
  const uiIcon = getUiGameModeIconSrc(normalizedId);
  if (uiIcon) return resolveBundledAssetSrc(uiIcon);
  const logoSrc = ROUND_TYPES[normalizedId]?.logoSrc;
  if (logoSrc) return resolveBundledAssetSrc(logoSrc);
  return "";
}

function getPairsRevealImages(round) {
  if (!round || round.roundTypeId !== "pairs") return null;
  const payload = round.pairsRevealImages;
  if (!payload || typeof payload !== "object") return null;
  const truthImageSrc = String(payload.truthImageSrc || "").trim();
  const liarImageSrc = String(payload.liarImageSrc || "").trim();
  if (!truthImageSrc || !liarImageSrc) return null;
  return {
    truthImageSrc: resolveBundledAssetSrc(truthImageSrc),
    liarImageSrc: resolveBundledAssetSrc(liarImageSrc),
  };
}

function DoubleTakePairsRevealPanel({ round, className = "" }) {
  const images = getPairsRevealImages(round);
  if (!images) return null;
  return (
    <div
      className={`rounded-[1.2rem] border border-cyan-300/35 bg-black/35 p-3 sm:p-4 ${className}`}
      data-testid="double-take-pairs-reveal"
    >
      <div className="pof-heading text-xs tracking-[0.28em] text-cyan-200/90">
        Double Take — the two pictures
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="text-center">
          <div className="pof-heading text-[0.65rem] text-emerald-200">
            Everyone saw
          </div>
          <img
            src={images.truthImageSrc}
            alt=""
            className="mt-2 w-full rounded-xl border border-emerald-400/40 object-cover"
          />
        </div>
        <div className="text-center">
          <div className="pof-heading text-[0.65rem] text-orange-200">
            The liar saw
          </div>
          <img
            src={images.liarImageSrc}
            alt=""
            className="mt-2 w-full rounded-xl border border-orange-400/40 object-cover"
          />
        </div>
      </div>
    </div>
  );
}

function getRoundCardBackSrc(
  themeName = "Default",
  { cardStyle = "classic", defaultBackSlug = "classic" } = {},
) {
  return getUiCardBackSrc(themeName, { cardStyle, defaultBackSlug });
}
function getRoundCardFrontSrc(
  themeName = "Default",
  { cardStyle = "classic", defaultBackSlug = "classic" } = {},
) {
  return getUiCardFrontSrc(themeName, { cardStyle, defaultBackSlug });
}
function getImposterCardFrontSrc() {
  return UI_CARD_LIAR_FRONT_SRC;
}
function resolvePreloadImageSrc(source = "") {
  return resolveBundledAssetSrc(String(source || "").trim());
}
function preloadImageSources(sources = []) {
  if (typeof window === "undefined" || typeof window.Image === "undefined")
    return;
  const sourceList = Array.isArray(sources) ? sources : [sources];
  const seenCache = (window.__pofPreloadedImageSources =
    window.__pofPreloadedImageSources || new Set());
  sourceList
    .map((source) => resolvePreloadImageSrc(source))
    .filter(Boolean)
    .forEach((resolved) => {
      if (seenCache.has(resolved)) return;
      seenCache.add(resolved);
      const image = new window.Image();
      image.decoding = "async";
      image.src = resolved;
    });
}
function preloadImageSourcesWithPromise(
  sources = [],
  { perImageTimeoutMs = 2200 } = {},
) {
  if (typeof window === "undefined" || typeof window.Image === "undefined") {
    return Promise.resolve();
  }
  const sourceList = Array.from(
    new Set(
      (Array.isArray(sources) ? sources : [sources])
        .map((source) => resolvePreloadImageSrc(source))
        .filter(Boolean),
    ),
  );
  if (!sourceList.length) return Promise.resolve();
  const seenCache = (window.__pofPreloadedImageSources =
    window.__pofPreloadedImageSources || new Set());
  const waitForSource = (source) =>
    new Promise((resolve) => {
      if (seenCache.has(source)) {
        resolve();
        return;
      }
      seenCache.add(source);
      const image = new window.Image();
      image.decoding = "async";
      const finish = () => {
        clearTimeout(timeoutRef);
        image.onload = null;
        image.onerror = null;
        resolve();
      };
      image.onload = finish;
      image.onerror = finish;
      const timeoutRef = setTimeout(finish, perImageTimeoutMs);
      image.src = source;
    });
  return Promise.allSettled(sourceList.map((source) => waitForSource(source)));
}
function useCategoryAndModeIconPreload({
  screen = "",
  roundTypeOptions = [],
  categoryOptions = [],
  canonicalThemeName = "Default",
} = {}) {
  useEffect(() => {
    const allRoundTypeIconSources = listUiPreloadSources()
      .filter((source) => source.includes("/game-modes/"))
      .map((source) => String(source || "").trim())
      .filter(Boolean);
    preloadImageSources(allRoundTypeIconSources);
  }, []);
  useEffect(() => {
    if (screen !== "round-type-choice" && screen !== "category-choice") return;
    const roundTypeIconSources = (Array.isArray(roundTypeOptions)
      ? roundTypeOptions
      : []
    )
      .map((type) => getRoundTypeIconSrc(type?.id))
      .filter(Boolean);
    const categoryIconSources = (Array.isArray(categoryOptions)
      ? categoryOptions
      : []
    )
      .map(
        (category) =>
          category?.iconSrc ||
          getCategoryIconSrc(category?.id) ||
          resolveCategoryChoiceCardArt(category, canonicalThemeName),
      )
      .filter(Boolean);
    preloadImageSources([...roundTypeIconSources, ...categoryIconSources]);
  }, [screen, roundTypeOptions, categoryOptions, canonicalThemeName]);
}
function useGlobalGraphicsPreload() {
  const [isReady, setIsReady] = useState(() =>
    typeof window === "undefined",
  );
  useEffect(() => {
    if (typeof window === "undefined") {
      setIsReady(true);
      return;
    }
    let cancelled = false;
    const startedAtMs = Date.now();
    const coreUiSources = [
      ...listUiPreloadSources(),
      ...UI_CUSTOM_CATEGORY_META.map((entry) => entry?.iconSrc),
      ...CARD_FIRE_FLAME_SOURCES.map((source) => resolveBundledAssetSrc(source)),
      UI_ICON_BOXERS_RED_SRC,
      UI_ICON_BOXERS_GREEN_SRC,
      UI_ICON_FLAME_RED_SRC,
      UI_ICON_FLAME_GREEN_SRC,
      UI_ICON_CROWN_GOLD_SRC,
      UI_ICON_BADGE_18_PLUS_SRC,
      UI_ICON_BADGE_LIAR_SRC,
      UI_ICON_MAGNIFIER_FIRE_SRC,
    ]
      .map((source) => String(source || "").trim())
      .filter(Boolean);
    const themeSources = Object.values(THEME_ASSETS || {})
      .flatMap((entry) =>
        Object.values(entry || {}).map((source) => String(source || "").trim()),
      )
      .filter(Boolean);
    const allSources = [...coreUiSources, ...themeSources];
    preloadImageSources(allSources);
    const fastBoot =
      String(import.meta.env?.VITE_E2E_FAST_TIMERS || '').trim() === '1';
    const maxOverlayMs = fastBoot ? 150 : 3000;
    const minOverlayMs = fastBoot ? 0 : 700;
    Promise.race([
      preloadImageSourcesWithPromise(allSources),
      new Promise((resolve) => setTimeout(resolve, maxOverlayMs)),
    ])
      .then(async () => {
        const elapsedMs = Date.now() - startedAtMs;
        const remainingMinMs = minOverlayMs - elapsedMs;
        if (remainingMinMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, remainingMinMs));
        }
      })
      .finally(() => {
        if (cancelled) return;
        setIsReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return isReady;
}
function StartupPreloadOverlay({ show = false }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="startup-preload-overlay"
          data-testid="startup-loading-overlay"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: "easeOut" }}
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/85 backdrop-blur-[2px]"
        >
          <div className="flex flex-col items-center justify-center gap-5 text-center text-white">
            <motion.img
              src={UI_LOGO_MAIN_SRC}
              alt="Pants on Fire loading logo"
              className="h-32 w-32 sm:h-40 sm:w-40 object-contain drop-shadow-[0_10px_30px_rgba(255,120,0,0.55)]"
              animate={{ rotate: 360 }}
              transition={{
                duration: 1.6,
                ease: "linear",
                repeat: Infinity,
              }}
            />
            <div className="text-sm sm:text-base font-black uppercase tracking-[0.26em] text-yellow-300">
              Loading the heat...
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
function getCustomCategoryMetaById() {
  return Object.fromEntries(
    UI_CUSTOM_CATEGORY_META.map((entry) => [entry.id, entry]),
  );
}
function applyUiCategoryMetaToList(list = []) {
  const byId = getCustomCategoryMetaById();
  return list.map((category) => {
    const meta = byId[category?.id];
    if (!meta) return category;
    return {
      ...category,
      name: meta.name || category.name,
      iconSrc: meta.iconSrc || category.iconSrc,
      categoryBackCardSrc:
        meta.iconSrc || category.categoryBackCardSrc || category.iconSrc,
    };
  });
}
function getInstructionHostLines(roundTypeId = "prompt", { liarCountHint = "one" } = {}) {
  if (roundTypeId === "boxonfire") return getBoxInstructionLines(liarCountHint);
  if (roundTypeId === "opinion") {
    return [
      "Everyone got the same scenario this round.",
      "If you are the liar, argue the opposite side confidently and do not break character.",
      "Drop one clue during discussion, then vote out whoever sounds fake.",
    ];
  }
  if (roundTypeId === "picture") {
    return [
      "You will see a private picture-based prompt card.",
      "Describe just enough detail to sound real without revealing your exact prompt.",
      "Watch for players forcing random image details that do not fit.",
    ];
  }
  if (roundTypeId === "pairs") {
    return [
      "You will see a private picture card — same instructions for every player.",
      "Describe what you see without giving away too much detail.",
      "If someone's story does not line up with the rest of the table, vote accordingly.",
    ];
  }
  if (roundTypeId === "nameblame") {
    return [
      "Name and Blame means answering one lobby callout.",
      "Liars get a different accusation and must make it sound like it belongs.",
      "During voting, target whoever sounds like they are forcing the blame.",
    ];
  }
  if (roundTypeId === "noise") {
    return [
      "Sound Off means clueing with sound only.",
      "No words, no spelling, no lyric humming. Commit to your sound.",
      "Find the player whose sound feels most disconnected from the round.",
    ];
  }
  if (roundTypeId === "offtopic") {
    return [
      "Most players share one scenario. Liars receive an off-topic one.",
      "Defend your prompt like it belongs in the same conversation.",
      "Vote for whoever feels persuasive but never fully relevant.",
    ];
  }
  if (roundTypeId === "chain") {
    return [
      "Chain Reaction gives everyone one clue card tied to a hidden topic.",
      "Liars are fed broken links and must blend into the chain.",
      "Listen for the player whose clue almost fits but never locks in.",
    ];
  }
  if (roundTypeId === "boxonfire") {
    return [
      "Everyone else can see the same box. Describe it without unpacking every layer.",
      "If your box is empty, invent something and commit to it.",
      "You get one vote. The number of empty boxes is revealed at the end.",
    ];
  }
  return [
    "Classic Hot Seat round. Keep your clue short, natural, and indirect.",
    "Liars have a different prompt and must blend into normal clues.",
    "After discussion, vote for the player who sounds most suspicious.",
  ];
}
function getHostExamplePrompts(roundTypeId = "prompt") {
  if (roundTypeId === "boxonfire") return getBoxHostExamplePrompts();
  if (roundTypeId === "picture") {
    return {
      normal: "Eiffel Tower at sunset",
      liar: "Great Wall at sunrise",
    };
  }
  if (roundTypeId === "pairs") {
    return {
      normal: "A busy beach scene",
      liar: "A busy beach scene",
    };
  }
  if (roundTypeId === "opinion") {
    return {
      normal: "Pineapple belongs on pizza",
      liar: "Pineapple ruins every pizza",
    };
  }
  if (roundTypeId === "nameblame") {
    return {
      normal: "Who is most likely to start a group chat argument?",
      liar: "Who is most likely to dodge their round?",
    };
  }
  if (roundTypeId === "noise") {
    return {
      normal: "A buzzing bee",
      liar: "A squeaky shopping trolley",
    };
  }
  if (roundTypeId === "offtopic") {
    return {
      normal: "Beach holiday plans",
      liar: "Fixing a broken printer",
    };
  }
  if (roundTypeId === "chain") {
    return {
      normal: "Road trip playlist",
      liar: "Hospital waiting room",
    };
  }
  if (roundTypeId === "twotruths") {
    return {
      normal: "Name three martial arts",
      liar: "Name three bands",
    };
  }
  if (roundTypeId === "boxonfire") {
    return {
      normal: "a rubber duck + a library stamp + a power cut",
      liar: "The box is empty. Invent what is inside.",
    };
  }
  return {
    normal: "Street market in Bangkok",
    liar: "Souk in Marrakech",
  };
}
function resolveCategoryChoiceCardArt(category, themeName = "Default") {
  const categoryIconSrc = category?.iconSrc || getCategoryIconSrc(category?.id);
  if (categoryIconSrc) return categoryIconSrc;
  return getRoundCardBackSrc(themeName);
}
function HostIntroScreen({
  round,
  stingerLine,
  onContinue,
  theme,
  phaseAdvanceEnabled = true,
  bundledHostBanterAllowed = true,
}) {
  const themedHostPersona = useMemo(() => getIanPosterHostDisplayPersona(theme), [theme]);
  const speechSteps = useMemo(
    () =>
      buildHostIntroSpeechSteps({
        themeName: theme,
        roundTypeId: round.roundTypeId,
        roundTypeName: round.roundTypeName,
        ruleText: getRoundRuleText(round.roundTypeId),
        stingerLine,
        hostPersonaName: themedHostPersona.name,
      }),
    [
      theme,
      round.roundTypeId,
      round.roundTypeName,
      stingerLine,
      themedHostPersona.name,
    ],
  );
  const [speechIndex, setSpeechIndex] = useState(0);
  const speechBubbleTextRef = useRef(null);
  const speechBubbleFitRef = useRef(null);
  const [speechBubbleFontSize, setSpeechBubbleFontSize] = useState(28);
  const currentStep = speechSteps[speechIndex] || {
    id: "host-intro-empty",
    display: "",
    voice: "",
  };
  const nextStep = speechSteps[speechIndex + 1];
  const voicePlaybackEnabled = isIanPosterVoiceTheme(theme);
  const advanceSpeechLine = useCallback(() => {
    setSpeechIndex((current) =>
      Math.min(current + 1, speechSteps.length - 1),
    );
  }, [speechSteps.length]);
  const stingerClip = getIanPosterRoundStingerClip(round.roundTypeId);
  const [stingerDismissed, setStingerDismissed] = useState(false);
  const stingerBlocking = Boolean(stingerClip) && !stingerDismissed;
  const dismissStinger = useCallback(() => {
    setStingerDismissed(true);
  }, []);
  const { isPlaying, bumpSession, clearAdvanceTimer } = useHostSpeechAutoAdvance({
    stepIndex: speechIndex,
    stepCount: speechSteps.length,
    lineKey: `${round.id || round.roundNumber}-${currentStep.id}`,
    voiceEnabled: !stingerBlocking && voicePlaybackEnabled && bundledHostBanterAllowed && Boolean(currentStep.voice),
    voiceLine: currentStep.voice,
    nextVoiceLine: nextStep?.voice || "",
    themeName: theme,
    fallbackDurationMs: HOST_DIALOGUE_TIMINGS.roundIntroAdvanceMs,
    onAdvanceStep: advanceSpeechLine,
  });
  const canContinue = speechIndex >= speechSteps.length - 1;
  const isTalking = speechIndex < speechSteps.length - 1 || isPlaying;
  useEffect(() => {
    setSpeechIndex(0);
  }, [round.id, round.roundNumber, round.roundTypeId, speechSteps.length]);
  useEffect(() => {
    setStingerDismissed(false);
  }, [round.id, round.roundNumber, round.roundTypeId]);
  useLayoutEffect(() => {
    const nextSize = fitTextToBubble(
      speechBubbleTextRef.current,
      speechBubbleFitRef.current,
      {
        maxSize: 26,
        minSize: 15,
        lineHeight: 1.12,
      },
    );
    setSpeechBubbleFontSize((current) =>
      current === nextSize ? current : nextSize,
    );
  }, [speechIndex, speechSteps]);
  function handleNextSpeechAction() {
    bumpSession();
    clearAdvanceTimer();
    if (canContinue) {
      if (phaseAdvanceEnabled) {
        onContinue();
      }
      return;
    }
    advanceSpeechLine();
  }
  function handleSkipSpeech() {
    bumpSession();
    clearAdvanceTimer();
    if (phaseAdvanceEnabled) {
      onContinue();
      return;
    }
    setSpeechIndex(speechSteps.length - 1);
  }
  function handleCaptionTap() {
    if (canContinue) return;
    bumpSession();
    clearAdvanceTimer();
    advanceSpeechLine();
  }
  return (
    <BrandedScreen
      wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
      overlayClassName="bg-black/65"
      lockViewport
      contentClassName="!min-h-0 !py-2 !px-3 flex flex-col"
    >
      <HostDialogueScreenLayout
        hostSlot={
          <div className="flex h-full min-h-0 w-full flex-col rounded-[1.65rem] bg-[#e60096] p-2 shadow-[0_20px_45px_rgba(0,0,0,0.7)]">
            <div className="relative min-h-0 flex-1 overflow-hidden rounded-[1.15rem] bg-black">
              {!stingerBlocking ? (
                <ThemeHostVisual
                  themeName={theme}
                  isTalking={isTalking}
                  preferVideo
                  useIanPosterIntro
                  testId="host-intro-visual"
                  alt="host"
                  className="h-full w-full object-cover object-top"
                />
              ) : null}
              {stingerClip && !stingerDismissed ? (
                <div className="absolute inset-0 z-30">
                  <IanRoundStinger
                    roundTypeId={round.roundTypeId}
                    onDismiss={dismissStinger}
                  />
                </div>
              ) : null}
            </div>
          </div>
        }
        dialogueSlot={
          <div
            role={canContinue ? undefined : "button"}
            tabIndex={canContinue ? undefined : 0}
            data-testid="host-intro-caption"
            className={`pof-host-intro-caption-panel ${HOST_DIALOGUE_PANEL_CLASS} relative z-20 flex min-h-[5rem] flex-1 cursor-pointer items-center justify-center rounded-[1.15rem] border-t border-fuchsia-200/35 px-4 py-3 text-center sm:min-h-[5.5rem] ${canContinue ? "" : "pof-focus"}`}
            style={{
              backgroundColor: "#b8007a",
              backgroundImage: "none",
            }}
            onClick={handleCaptionTap}
            onKeyDown={(event) => {
              if (canContinue) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                handleCaptionTap();
              }
            }}
          >
            <div
              ref={speechBubbleFitRef}
              className="flex h-full max-h-[30dvh] w-full items-center justify-center overflow-hidden"
            >
              <motion.p
                key={`${round.id || round.roundNumber}-${speechIndex}`}
                ref={speechBubbleTextRef}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="pof-host-intro-caption-text w-full"
                style={{
                  color: "#ffffff",
                  fontSize: `${speechBubbleFontSize}px`,
                  lineHeight: 1.12,
                  wordBreak: "normal",
                  overflowWrap: "break-word",
                  whiteSpace: "normal",
                  hyphens: "manual",
                  WebkitHyphens: "manual",
                }}
              >
                {currentStep.display}
              </motion.p>
            </div>
          </div>
        }
        footerSlot={
          <div className="flex shrink-0 flex-col gap-2">
            {canContinue && !phaseAdvanceEnabled ? (
              <p className="text-center text-sm text-white/70">
                Waiting for the host to continue…
              </p>
            ) : null}
            <div className="flex gap-3">
            <Button
              className={HOST_DIALOGUE_BUTTON_CLASS}
              onClick={handleNextSpeechAction}
            >
              Next
            </Button>
            <Button
              className={HOST_DIALOGUE_BUTTON_CLASS}
              data-testid="host-intro-skip"
              onClick={handleSkipSpeech}
              disabled={canContinue && !phaseAdvanceEnabled}
            >
              Skip
            </Button>
            </div>
          </div>
        }
      />
    </BrandedScreen>
  );
}
function RulesSplashScreen({ onContinue, theme, isOnlineMode = false }) {
  return (
    <TopFrame theme={theme} allowScroll={false}>
      <div className="mx-auto max-w-3xl space-y-6">
        <GlassPanel className="rounded-[2.5rem] p-8 border-cyan-400/20 bg-black/25 text-center">
          <div className="text-xs uppercase tracking-[0.3em] text-white/50">
            How to Play
          </div>
          <h2 className="text-4xl font-black mt-3 text-yellow-300">
            Quick Rules
          </h2>
          <div className="mt-6 grid gap-3 text-center">
            <div className="pof-ui-copy rounded-2xl border border-white/15 bg-black/35 p-4 text-base leading-relaxed">
              {isOnlineMode
                ? "Online mode: each player checks prompts on their own device. No phone passing."
                : "Pass the phone one player at a time so only that player sees their card."}
            </div>
            <div className="pof-ui-copy rounded-2xl border border-white/15 bg-black/35 p-4 text-base leading-relaxed">
              Give one related clue out loud during discussion, but never say
              your exact prompt.
            </div>
            {isOnlineMode && (
              <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4">
                Voice party chat is active during clue/discussion phases, then
                auto-pauses during prompt/instruction phases.
              </div>
            )}
            <div className="pof-ui-copy rounded-2xl border border-white/15 bg-black/35 p-4 text-base leading-relaxed">
              You cannot use any words from the{" "}
              <span className="font-semibold text-cyan-200">category</span>,{" "}
              your exact prompt, or any of the{" "}
              <span className="font-semibold text-cyan-200">5 banned words</span>{" "}
              shown on your reveal card.
            </div>
            <div className="pof-ui-copy rounded-2xl border border-white/15 bg-black/35 p-4 text-base leading-relaxed">
              Vote for the liar. Correct votes score points. Uncaught liars
              score extra.
            </div>
          </div>
          <button
            type="button"
            className="pof-btn pof-btn-fire pof-focus mt-8"
            data-testid="rules-continue"
            onClick={onContinue}
          >
            Start Round One
          </button>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}
function AccountGateScreen({ onSignedIn }) {
  const {
    cloudConfigured,
    loading: authLoading,
    signInWithEmail,
    signUpWithEmail,
  } = useAuth();
  const [mode, setMode] = useState("register");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [cloudMode, setCloudMode] = useState("login");
  const [cloudEmail, setCloudEmail] = useState("");
  const [cloudPassword, setCloudPassword] = useState("");
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudError, setCloudError] = useState("");
  const resetError = () => setError("");
  const submitRegister = (event) => {
    event.preventDefault();
    resetError();
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    const result = registerAccount({ displayName, password });
    if (!result.ok) {
      setError(result.error || "Could not create account.");
      return;
    }
    onSignedIn(result.session);
  };
  const submitLogin = (event) => {
    event.preventDefault();
    resetError();
    const result = loginAccount({ displayName, password });
    if (!result.ok) {
      setError(result.error || "Could not sign in.");
      return;
    }
    onSignedIn(result.session);
  };
  const submitCloud = async (event) => {
    event.preventDefault();
    setCloudError("");
    setCloudBusy(true);
    const action =
      cloudMode === "register" ? signUpWithEmail : signInWithEmail;
    const { error: cloudErr } = await action(
      cloudEmail.trim(),
      cloudPassword,
    );
    setCloudBusy(false);
    if (cloudErr) {
      setCloudError(String(cloudErr.message || cloudErr));
      return;
    }
    // Supabase session is picked up by App; optional email-confirm flow may require no session yet
  };
  const webJoinOnly = isWebJoinOnlyMode();
  if (webJoinOnly) {
    return (
      <BrandedScreen allowScroll overlayClassName="bg-black/45">
        <div className="flex flex-col gap-5">
          <header className="text-center">
            <p className="pof-heading text-xs tracking-[0.35em] text-cyan-200/80">
              Account
            </p>
            <h1 className="pof-heading mt-2 text-2xl text-yellow-300">
              Sign in to play
            </h1>
            <p className="pof-body mt-2 text-sm text-white/75">
              New players start as{" "}
              <span className="font-semibold text-cyan-100">Fibber</span> (free)
              so you can join online lobbies. Upgrade in the store to host local
              or online games.
            </p>
            {cloudConfigured && authLoading && (
              <p className="pof-body mt-2 text-xs text-cyan-100/90">
                Checking cloud session…
              </p>
            )}
          </header>
          {!cloudConfigured ? (
            <div className="pof-body rounded-2xl border border-red-400/30 bg-red-500/15 px-4 py-3 text-sm text-red-100">
              Cloud sign-in is not available on this site yet. Try again later or
              use the mobile app.
            </div>
          ) : (
            <div className="pof-glass rounded-3xl p-5 text-left">
              <p className="pof-heading text-xs tracking-[0.28em] text-cyan-200/90">
                Cloud account
              </p>
              <p className="pof-body mt-2 text-sm text-white/70">
                Use the same email and password on the website and in the mobile
                app. Purchases from the web shop sync through the Pants on Fire
                lobby server.
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  className={`pof-chip flex-1 text-sm ${cloudMode === "login" ? "border-fuchsia-300 bg-fuchsia-500/25" : ""}`}
                  onClick={() => {
                    setCloudMode("login");
                    setCloudError("");
                  }}
                >
                  Log in
                </button>
                <button
                  type="button"
                  className={`pof-chip flex-1 text-sm ${cloudMode === "register" ? "border-fuchsia-300 bg-fuchsia-500/25" : ""}`}
                  onClick={() => {
                    setCloudMode("register");
                    setCloudError("");
                  }}
                >
                  Register
                </button>
              </div>
              <form className="mt-4 space-y-3" onSubmit={submitCloud}>
                <div>
                  <Label className="pof-heading text-xs text-cyan-200/80">
                    Email
                  </Label>
                  <input
                    type="email"
                    value={cloudEmail}
                    onChange={(event) => setCloudEmail(event.target.value)}
                    autoComplete="email"
                    className="pof-field mt-2 text-left font-sans text-base tracking-normal"
                  />
                </div>
                <div>
                  <Label className="pof-heading text-xs text-cyan-200/80">
                    Password
                  </Label>
                  <input
                    type="password"
                    value={cloudPassword}
                    onChange={(event) => setCloudPassword(event.target.value)}
                    autoComplete={
                      cloudMode === "register"
                        ? "new-password"
                        : "current-password"
                    }
                    className="pof-field mt-2 text-left font-sans text-base tracking-normal"
                  />
                </div>
                {cloudError && (
                  <div className="pof-body rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-sm text-red-100">
                    {cloudError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={cloudBusy}
                  className="pof-btn pof-btn-blue pof-btn-sm pof-focus w-full disabled:opacity-60"
                >
                  {cloudBusy
                    ? "Please wait…"
                    : cloudMode === "register"
                      ? "Create cloud account"
                      : "Cloud log in"}
                </button>
              </form>
            </div>
          )}
        </div>
      </BrandedScreen>
    );
  }
  return (
    <TopFrame theme="Default" allowScroll>
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col gap-6 px-4 py-10">
        <div className="text-center">
          <div className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">
            Account
          </div>
          <h1 className="mt-2 text-2xl font-black text-yellow-300">
            Sign in to play
          </h1>
          <p className="mt-2 text-sm text-white/75">
            New players start as{" "}
            <span className="font-semibold text-cyan-100">Fibber</span> (free)
            so you can join online lobbies. Upgrade in the store to host local
            or online games.
          </p>
          {cloudConfigured && authLoading && (
            <p className="mt-2 text-xs text-cyan-100/90">Checking cloud session…</p>
          )}
        </div>
        {cloudConfigured && (
          <GlassPanel className="rounded-[2rem] border border-cyan-400/25 bg-black/35 p-6">
            <div className="text-xs uppercase tracking-[0.28em] text-cyan-200/90">
              Cloud account
            </div>
            <p className="mt-2 text-sm text-white/70">
              Use the same email and password on the website and in the mobile
              app. Purchases from the web shop, App Store, or Play Store sync
              through the Pants on Fire lobby server.
            </p>
            <div className="mt-4 flex gap-2 rounded-2xl border border-white/10 bg-black/30 p-1">
              <button
                type="button"
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-black uppercase tracking-[0.12em] ${cloudMode === "login" ? "bg-cyan-300 text-zinc-950" : "text-white/70"}`}
                onClick={() => {
                  setCloudMode("login");
                  setCloudError("");
                }}
              >
                Log in
              </button>
              <button
                type="button"
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-black uppercase tracking-[0.12em] ${cloudMode === "register" ? "bg-cyan-300 text-zinc-950" : "text-white/70"}`}
                onClick={() => {
                  setCloudMode("register");
                  setCloudError("");
                }}
              >
                Register
              </button>
            </div>
            <form className="mt-4 space-y-3" onSubmit={submitCloud}>
              <div>
                <Label className="text-xs uppercase tracking-[0.2em] text-cyan-200/80">
                  Email
                </Label>
                <Input
                  type="email"
                  value={cloudEmail}
                  onChange={(event) => setCloudEmail(event.target.value)}
                  autoComplete="email"
                  className="mt-1 rounded-2xl border border-white/15 bg-white/10 text-white"
                />
              </div>
              <div>
                <Label className="text-xs uppercase tracking-[0.2em] text-cyan-200/80">
                  Password
                </Label>
                <Input
                  type="password"
                  value={cloudPassword}
                  onChange={(event) => setCloudPassword(event.target.value)}
                  autoComplete={
                    cloudMode === "register" ? "new-password" : "current-password"
                  }
                  className="mt-1 rounded-2xl border border-white/15 bg-white/10 text-white"
                />
              </div>
              {cloudError && (
                <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-sm text-red-100">
                  {cloudError}
                </div>
              )}
              <Button
                type="submit"
                disabled={cloudBusy}
                className="h-12 w-full rounded-2xl border-2 border-white bg-cyan-300 text-zinc-950 disabled:opacity-60"
              >
                {cloudBusy
                  ? "Please wait…"
                  : cloudMode === "register"
                    ? "Create cloud account"
                    : "Cloud log in"}
              </Button>
            </form>
          </GlassPanel>
        )}
        <GlassPanel className="rounded-[2rem] border border-fuchsia-400/25 bg-black/35 p-6">
          <div className="text-xs uppercase tracking-[0.28em] text-fuchsia-200/90">
            Device account (offline demo)
          </div>
          <div className="mt-3 flex gap-2 rounded-2xl border border-white/10 bg-black/30 p-1">
            <button
              type="button"
              className={`flex-1 rounded-xl px-3 py-2 text-sm font-black uppercase tracking-[0.12em] ${mode === "register" ? "bg-yellow-300 text-zinc-950" : "text-white/70"}`}
              onClick={() => {
                setMode("register");
                resetError();
              }}
            >
              Create account
            </button>
            <button
              type="button"
              className={`flex-1 rounded-xl px-3 py-2 text-sm font-black uppercase tracking-[0.12em] ${mode === "login" ? "bg-yellow-300 text-zinc-950" : "text-white/70"}`}
              onClick={() => {
                setMode("login");
                resetError();
              }}
            >
              Log in
            </button>
          </div>
          <form
            className="mt-6 space-y-4"
            onSubmit={mode === "register" ? submitRegister : submitLogin}
          >
            <div>
              <Label className="text-xs uppercase tracking-[0.2em] text-cyan-200/80">
                Display name
              </Label>
              <Input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="username"
                className="mt-1 rounded-2xl border border-white/15 bg-white/10 text-white"
              />
            </div>
            <div>
              <Label className="text-xs uppercase tracking-[0.2em] text-cyan-200/80">
                Password
              </Label>
              <Input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                className="mt-1 rounded-2xl border border-white/15 bg-white/10 text-white"
              />
            </div>
            {mode === "register" && (
              <div>
                <Label className="text-xs uppercase tracking-[0.2em] text-cyan-200/80">
                  Confirm password
                </Label>
                <Input
                  type="password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  autoComplete="new-password"
                  className="mt-1 rounded-2xl border border-white/15 bg-white/10 text-white"
                />
              </div>
            )}
            {error && (
              <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-sm text-red-100">
                {error}
              </div>
            )}
            <Button
              type="submit"
              className="h-12 w-full rounded-2xl border-2 border-white bg-yellow-300 text-zinc-950"
            >
              {mode === "register" ? "Create Fibber account" : "Log in"}
            </Button>
          </form>
          <p className="mt-4 text-center text-xs text-white/80">
            Device accounts stay on this browser. Use a cloud account to sync
            with mobile and server-driven entitlements.
          </p>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}
function HomeScreen({
  onNavigate,
  homeLine,
  adultMode,
  joinOnlyMode = false,
  personaProfile = DEFAULT_PERSONA_PROFILE,
  profileMenuOpen = false,
  onToggleProfileMenu = () => {},
  onSelectProfileMenu = () => {},
  accountTierLabel = "",
  canCreateLocalGame = true,
  canCreateOnlineLobby = true,
}) {
  const logoSrc = UI_LOGO_MAIN_SRC;
  const displayName =
    personaProfile?.realName || personaProfile?.inGameName || "Player 1";
  const username = normalizeFriendUsername(personaProfile?.username || "");
  const avatarPlayer = {
    name: displayName,
    personaImageSrc: personaProfile?.avatarSrc || "",
  };
  return (
    <BrandedScreen
      wallpaperSrc={UI_WALLPAPER_HOME_SRC}
      overlayClassName="bg-black/35"
    >
      <div className="mx-auto h-[calc(100dvh-2rem)] w-full max-w-[28rem] px-4 pt-4 pb-6">
        <div className="flex items-start justify-between">
          <div className="min-w-[2.75rem]" />
          <div className="relative">
            <button
              type="button"
              className="rounded-full border border-white/25 bg-black/35 p-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.5)]"
              onClick={onToggleProfileMenu}
              aria-label="Open profile menu"
            >
              <PlayerPersonaAvatar
                player={avatarPlayer}
                fallbackIndex={0}
                sizeClass="h-8 w-8"
                initialsClass="text-[0.62rem]"
                themeName="Default"
              />
            </button>
            {profileMenuOpen && (
              <div className="absolute right-0 z-40 mt-2 w-52 rounded-2xl border border-white/15 bg-[#1a0337]/95 p-2 backdrop-blur">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-white/90 transition hover:bg-white/10"
                  onClick={() => onSelectProfileMenu("persona")}
                >
                  <UserRound className="h-4 w-4 text-cyan-200" />
                  My Persona
                </button>
                <button
                  type="button"
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-white/90 transition hover:bg-white/10"
                  onClick={() => onSelectProfileMenu("friends")}
                >
                  <UsersRound className="h-4 w-4 text-cyan-200" />
                  Friends
                </button>
                <button
                  type="button"
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-white/90 transition hover:bg-white/10"
                  onClick={() => onSelectProfileMenu("settings")}
                >
                  <Settings className="h-4 w-4 text-cyan-200" />
                  Settings
                </button>
                <button
                  type="button"
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-rose-100 transition hover:bg-white/10"
                  onClick={() => onSelectProfileMenu("sign-out")}
                >
                  <LogOut className="h-4 w-4 text-rose-200" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="mt-1 flex flex-col items-center">
          <ThemeArt
            src={logoSrc}
            alt="Pants On Fire logo"
            className="w-[78%] max-w-[17rem] drop-shadow-[0_10px_22px_rgba(0,0,0,0.8)]"
          />
          <p className="mt-2 text-center text-xs text-white/80">{homeLine}</p>
          <div className="mt-2 flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.16em] text-cyan-100/90">
            <UserCircle2 className="h-3.5 w-3.5" />
            <span>{displayName}</span>
            {username && <span className="text-white/65">(@{username})</span>}
          </div>
          {accountTierLabel && (
            <div className="mt-1 text-center text-xs font-semibold uppercase tracking-[0.22em] text-amber-200/90">
              {accountTierLabel}
            </div>
          )}
          <div className="mt-6 flex w-full flex-1 flex-col justify-center gap-4">
            {!joinOnlyMode && (
              <Button
                className={UI_PRIMARY_BUTTON_CLASS}
                onClick={() => onNavigate("setup")}
                disabled={!canCreateLocalGame}
                title={
                  !canCreateLocalGame
                    ? "Upgrade to Local Liar or higher in the store to host local pass-the-phone games."
                    : undefined
                }
              >
                <Play className="mr-2 h-5 w-5" />
                Setup Game
              </Button>
            )}
            {!joinOnlyMode && (
              <Button
                className={UI_PRIMARY_BUTTON_CLASS}
                onClick={() => onNavigate("online-setup")}
                disabled={!canCreateOnlineLobby}
                title={
                  !canCreateOnlineLobby
                    ? "Upgrade to Suspect or higher in the store to create online lobbies."
                    : undefined
                }
              >
                <Wifi className="mr-2 h-5 w-5" />
                Create Online Lobby
              </Button>
            )}
            <Button
              className={UI_PRIMARY_BUTTON_CLASS}
              onClick={() => onNavigate("online-join")}
            >
              <KeyRound className="mr-2 h-5 w-5" />
              Join Online Lobby
            </Button>
            <Button
              className={UI_PRIMARY_BUTTON_CLASS}
              onClick={() => onNavigate("store")}
            >
              <ShoppingBag className="mr-2 h-5 w-5" />
              Store
            </Button>
          </div>
          {joinOnlyMode && (
            <div className="mt-2 w-full rounded-2xl border border-cyan-300/25 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-100">
              Website mode supports joining lobbies only. Creating games and
              local play are available in the mobile app versions.
            </div>
          )}
        </div>
      </div>
    </BrandedScreen>
  );
}
function PersonaScreen({
  personaProfile = DEFAULT_PERSONA_PROFILE,
  onSave = () => {},
  onBack = () => {},
  theme = "Default",
}) {
  const [draft, setDraft] = useState(() =>
    normalizePersonaProfile(personaProfile),
  );
  const [saveNote, setSaveNote] = useState("");
  const fileInputRef = useRef(null);
  useEffect(() => {
    setDraft(normalizePersonaProfile(personaProfile));
  }, [personaProfile]);
  const avatarPlayer = {
    name: draft.realName || draft.inGameName || "Player 1",
    personaImageSrc: draft.avatarSrc || "",
  };
  const handleAvatarFile = (event) => {
    const file = event?.target?.files?.[0];
    if (!file) return;
    if (!String(file.type || "").startsWith("image/")) {
      setSaveNote("Please choose a valid image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDraft((current) => ({
        ...current,
        avatarSrc: String(reader.result || ""),
      }));
      setSaveNote("Avatar updated. Save persona to keep it.");
    };
    reader.onerror = () => {
      setSaveNote("Could not read that image. Please try another one.");
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };
  return (
    <TopFrame theme={theme} allowScroll>
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Button
            className="rounded-[1.2rem] border border-white/10 bg-white/5 px-4 py-2 text-white"
            onClick={onBack}
          >
            Back
          </Button>
          <div className="text-center">
            <div className="text-xs uppercase tracking-[0.28em] text-cyan-200/80">
              My Persona
            </div>
            <div className="mt-1 text-xs text-white/75">
              Set your public profile and in-game identity.
            </div>
          </div>
          <div className="w-[72px]" />
        </div>
        <GlassPanel className="rounded-[2rem] border-cyan-400/20 bg-black/25 p-5">
          <div className="grid gap-5 md:grid-cols-[0.75fr_1.25fr]">
            <GlassPanel className="rounded-[1.5rem] border-white/15 bg-white/5 p-4 text-center">
              <div className="text-xs uppercase tracking-[0.2em] text-white/60">
                Profile avatar
              </div>
              <div className="mt-3 flex justify-center">
                <PlayerPersonaAvatar
                  player={avatarPlayer}
                  fallbackIndex={0}
                  sizeClass="h-24 w-24"
                  initialsClass="text-lg"
                  themeName={theme}
                />
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarFile}
              />
              <Button
                className="mt-4 rounded-xl border border-cyan-300/35 bg-cyan-500/15 px-4 py-2 text-cyan-100"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mr-2 h-4 w-4" />
                Upload picture
              </Button>
            </GlassPanel>
            <div className="grid gap-3">
              <div>
                <Label className="text-white/80">
                  Real Name (friends only)
                </Label>
                <Input
                  value={draft.realName}
                  onChange={(event) =>
                    setDraft((cur) => ({
                      ...cur,
                      realName: event.target.value.slice(0, 48),
                    }))
                  }
                  className="mt-2 rounded-2xl border border-white/10 bg-white/5 text-white"
                />
              </div>
              <div>
                <Label className="text-white/80">Username</Label>
                <Input
                  value={draft.username}
                  onChange={(event) =>
                    setDraft((cur) => ({
                      ...cur,
                      username: normalizeFriendUsername(event.target.value),
                    }))
                  }
                  className="mt-2 rounded-2xl border border-white/10 bg-white/5 text-white"
                />
              </div>
              <div>
                <Label className="text-white/80">
                  My In Game Persona (Name field)
                </Label>
                <Input
                  value={draft.inGameName}
                  onChange={(event) =>
                    setDraft((cur) => ({
                      ...cur,
                      inGameName: event.target.value.slice(0, 28),
                    }))
                  }
                  className="mt-2 rounded-2xl border border-white/10 bg-white/5 text-white"
                />
              </div>
              <div>
                <Label className="text-white/80">My In Game Persona Bio</Label>
                <textarea
                  value={draft.inGameBio}
                  onChange={(event) =>
                    setDraft((cur) => ({
                      ...cur,
                      inGameBio: event.target.value.slice(
                        0,
                        IN_GAME_PERSONA_BIO_MAX,
                      ),
                    }))
                  }
                  rows={4}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none"
                />
                <div className="mt-1 text-right text-[0.68rem] uppercase tracking-[0.1em] text-white/50">
                  {draft.inGameBio.length}/{IN_GAME_PERSONA_BIO_MAX}
                </div>
              </div>
            </div>
          </div>
          {saveNote && (
            <div className="mt-3 rounded-xl border border-cyan-300/25 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100">
              {saveNote}
            </div>
          )}
          <div className="mt-4 flex justify-end">
            <Button
              className="rounded-[1.3rem] border-2 border-white bg-yellow-300 px-5 py-2 text-zinc-950"
              onClick={() => {
                const normalized = normalizePersonaProfile(draft);
                onSave(normalized);
                setSaveNote("Persona saved.");
              }}
            >
              Save Persona
            </Button>
          </div>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}
function FriendsScreen({
  friends = [],
  onBack = () => {},
  onAddFriendRequest = () => ({ ok: false, message: "" }),
  onAcceptFriendRequest = () => {},
  onJoinFriendLobby = () => {},
  theme = "Default",
}) {
  const [usernameInput, setUsernameInput] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const sortedFriends = useMemo(
    () => sortFriendsByRealName(friends),
    [friends],
  );
  const incomingRequests = sortedFriends.filter(
    (friend) => friend.status === "pending-incoming",
  );
  const acceptedFriends = sortedFriends.filter(
    (friend) => friend.status === "accepted",
  );
  return (
    <TopFrame theme={theme} allowScroll>
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Button
            className="rounded-[1.2rem] border border-white/10 bg-white/5 px-4 py-2 text-white"
            onClick={onBack}
          >
            Back
          </Button>
          <div className="text-center">
            <div className="text-xs uppercase tracking-[0.28em] text-cyan-200/80">
              Friends
            </div>
            <div className="mt-1 text-xs text-white/75">
              Add by username, accept requests, and join hosted lobbies.
            </div>
          </div>
          <div className="w-[72px]" />
        </div>
        <GlassPanel className="rounded-[2rem] border-cyan-400/20 bg-black/25 p-5">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-xs uppercase tracking-[0.2em] text-white/60">
              Add friend by username
            </div>
            <div className="mt-2 flex gap-2">
              <Input
                value={usernameInput}
                onChange={(event) => setUsernameInput(event.target.value)}
                placeholder="@username"
                className="rounded-2xl border border-white/10 bg-white/5 text-white"
              />
              <Button
                className="rounded-2xl border border-cyan-300/30 bg-cyan-500/15 px-4 text-cyan-100"
                onClick={() => {
                  const result = onAddFriendRequest(usernameInput);
                  setStatusMessage(result?.message || "");
                  if (result?.ok) setUsernameInput("");
                }}
              >
                Request
              </Button>
            </div>
            {statusMessage && (
              <div className="mt-2 text-xs text-cyan-100/90">
                {statusMessage}
              </div>
            )}
          </div>
          {incomingRequests.length > 0 && (
            <div className="mt-4 rounded-2xl border border-amber-300/30 bg-amber-500/10 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-amber-200">
                Incoming requests
              </div>
              <div className="mt-2 space-y-2">
                {incomingRequests.map((friend) => (
                  <div
                    key={friend.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 p-2"
                  >
                    <div className="text-sm text-white">
                      {friend.realName} ({friend.username})
                    </div>
                    <Button
                      className="rounded-xl border border-emerald-300/35 bg-emerald-500/20 px-3 py-1 text-xs font-black uppercase text-emerald-100"
                      onClick={() => onAcceptFriendRequest(friend.username)}
                    >
                      Accept
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mt-4">
            <div className="text-xs uppercase tracking-[0.2em] text-white/60">
              Friends (A-Z by real name)
            </div>
            <div className="mt-2 space-y-2">
              {acceptedFriends.length === 0 && (
                <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/70">
                  No accepted friends yet.
                </div>
              )}
              {acceptedFriends.map((friend, index) => (
                <div
                  key={friend.id}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                >
                  <div className="relative">
                    <PlayerPersonaAvatar
                      player={{
                        name: friend.realName || friend.username,
                        personaImageSrc: friend.avatarSrc || "",
                      }}
                      fallbackIndex={index}
                      sizeClass="h-9 w-9"
                      initialsClass="text-[0.62rem]"
                      themeName={theme}
                    />
                    {friend.isActive && (
                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-sm text-white">
                    <div className="truncate font-semibold">
                      {friend.realName}{" "}
                      <span className="text-white/70">({friend.username})</span>
                    </div>
                    {friend.latestInviteMessage && (
                      <div className="truncate text-[0.68rem] uppercase tracking-[0.06em] text-cyan-100/80">
                        {friend.latestInviteMessage}
                      </div>
                    )}
                  </div>
                  {friend.allowFriendsJoinLobby && friend.hostingLobbyCode ? (
                    <Button
                      className="rounded-xl border border-cyan-300/30 bg-cyan-500/15 px-3 py-1 text-xs font-black uppercase text-cyan-100"
                      onClick={() => onJoinFriendLobby(friend.hostingLobbyCode)}
                    >
                      Join Lobby
                    </Button>
                  ) : (
                    <Badge className="rounded-full border border-white/20 bg-white/10 px-2 py-1 text-[0.62rem] uppercase tracking-[0.08em] text-white/70">
                      {friend.isActive ? "Active" : "Offline"}
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          </div>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}
function UiCategoryBadge({
  categoryId = "",
  fallbackEmoji = "🎲",
  fallbackName = "",
}) {
  const iconSrc = getCategoryIconSrc(categoryId);
  if (iconSrc) {
    return (
      <ThemeArt
        src={iconSrc}
        alt={fallbackName || categoryId}
        className="h-8 w-8 rounded-lg border border-white/20 bg-black/30 object-cover"
      />
    );
  }
  return <span className="text-lg">{fallbackEmoji}</span>;
}
function DevelopmentProgressScreen({
  onBack,
  onlineLobbyLine,
  theme = "Default",
}) {
  return (
    <TopFrame theme={theme} allowScroll={false}>
      <div className="mx-auto flex h-[calc(100dvh-2rem)] w-full max-w-4xl flex-col justify-center">
        <GlassPanel className="rounded-[2.2rem] border-cyan-400/20 bg-black/30 p-6 sm:p-8 text-center">
          <div className="text-xs uppercase tracking-[0.32em] text-cyan-200/80">
            Development Progress
          </div>
          <h2 className="mt-3 text-3xl sm:text-4xl font-black text-yellow-300">
            Current Beta Snapshot
          </h2>
          <p className="mt-3 text-sm sm:text-base text-white/80">
            We are in active beta testing with rapid UI and gameplay iteration.
          </p>
          <div className="mt-5 grid gap-3 text-left">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-cyan-200">
                Currently testing
              </div>
              <div className="mt-2 text-sm text-white/85">
                Host-guided round flow and full-screen mobile UI fitting without scroll.
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-cyan-200">
                Online beta focus
              </div>
              <div className="mt-2 text-sm text-white/85">
                {onlineLobbyLine}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-cyan-200">
                Coming soon
              </div>
              <div className="mt-2 text-sm text-white/85">
                More polished multiplayer progression, expanded themed assets,
                deeper round balancing, and improved QA coverage.
              </div>
            </div>
          </div>
          <Button
            className="mt-6 rounded-[1.5rem] h-12 px-7 bg-yellow-300 text-zinc-950 border-2 border-white"
            onClick={onBack}
          >
            Back to home
          </Button>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}
function OnlineLobbySetupScreen({
  hostName,
  setHostName,
  maxPlayers,
  setMaxPlayers,
  nameTheme,
  setNameTheme,
  winCondition,
  setWinCondition,
  pointsToWin,
  setPointsToWin,
  roundsPerPlayer,
  setRoundsPerPlayer,
  themeOptions = [],
  friends = [],
  allowFriendsJoinLobby = false,
  setAllowFriendsJoinLobby = () => {},
  selectedFriendInviteUsernames = [],
  onToggleInviteFriend = () => {},
  themeCardStyleByTheme = {},
  unlockedAltCardThemeKeys = [],
  onSelectThemeCardStyle = () => {},
  onBack,
  onContinue,
  setupError = "",
  roundTypeIds = ["prompt"],
  setRoundTypeIds = () => {},
  boxOnFireAvailable = false,
}) {
  const selectableThemeOptions = themeOptions.length
    ? themeOptions.filter((themeOption) => themeOption?.isUnlocked !== false)
    : [{ name: "Default", isDlc: false }];
  const canContinue = hostName.trim().length > 0;
  const acceptedFriends = useMemo(
    () =>
      sortFriendsByRealName(
        (friends || []).filter((friend) => friend.status === "accepted"),
      ),
    [friends],
  );
  return (
    <BrandedScreen
      wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
      overlayClassName="bg-black/45"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <GlassPanel className="rounded-[2.1rem] p-5 sm:p-6 border-cyan-400/20 bg-black/25">
          <div className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">
            Online Host Setup
          </div>
          <h2 className="text-3xl sm:text-4xl font-black mt-2 text-yellow-300">
            Create your lobby
          </h2>
          <p className="text-white/75 mt-1 text-sm">
            Pick your game settings first, then generate lobby code.
          </p>
          <div className="mt-4 grid gap-3">
            <div>
              <Label className="text-white/80">Host display name</Label>
              <div className="mt-2 flex gap-2">
                <Input
                  value={hostName}
                  data-testid="online-setup-host-name"
                  onChange={(event) => setHostName(event.target.value)}
                  className="rounded-2xl bg-white/5 border border-white/10 text-white"
                />
                <Button
                  className="rounded-2xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-100 px-4"
                  onClick={() =>
                    setHostName(randomNameFromTheme(nameTheme, []))
                  }
                >
                  <Dice6 className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div>
              <Label className="text-white/80">Theme</Label>
              <select
                value={nameTheme}
                onChange={(event) => setNameTheme(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-white"
              >
                {selectableThemeOptions.map((themeOption) => (
                  <option
                    key={themeOption.name}
                    value={themeOption.name}
                    className="text-black"
                  >
                    {themeOption.name}
                    {themeOption.isDlc ? " 🔥" : ""}
                  </option>
                ))}
              </select>
              <ThemeCardStylePicker
                themeName={nameTheme}
                selectedStyle={getSelectedThemeCardStyle(
                  nameTheme,
                  themeCardStyleByTheme,
                )}
                unlockedAltKeys={unlockedAltCardThemeKeys}
                onSelectStyle={(style) => onSelectThemeCardStyle(nameTheme, style)}
              />
            </div>
            <div>
              <Label className="text-white/80">Max players in lobby</Label>
              <Input
                type="number"
                min={MIN_PLAYERS}
                max={MAX_PLAYERS}
                value={maxPlayers}
                data-testid="online-setup-max-players"
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (!Number.isFinite(next)) return;
                  setMaxPlayers(
                    Math.max(
                      MIN_PLAYERS,
                      Math.min(MAX_PLAYERS, Math.floor(next)),
                    ),
                  );
                }}
                className="mt-2 rounded-2xl bg-white/5 border border-white/10 text-white"
              />
            </div>
            <div>
              <Label className="text-white/80">Win condition</Label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Button
                  className={`rounded-2xl px-4 py-3 ${winCondition === "points" ? "bg-yellow-300 text-zinc-950" : "border border-white/10 bg-white/5 text-white"}`}
                  onClick={() => setWinCondition("points")}
                >
                  Points
                </Button>
                <Button
                  className={`rounded-2xl px-4 py-3 ${winCondition === "rounds" ? "bg-fuchsia-500 text-white" : "border border-white/10 bg-white/5 text-white"}`}
                  onClick={() => setWinCondition("rounds")}
                >
                  Rounds
                </Button>
              </div>
              {winCondition === "points" ? (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {[10, 15, 20].map((value) => (
                    <Button
                      key={value}
                      className={`rounded-2xl px-4 py-3 ${pointsToWin === value ? "bg-yellow-300 text-zinc-950" : "border border-white/10 bg-white/5 text-white"}`}
                      onClick={() => setPointsToWin(value)}
                    >
                      {value}
                    </Button>
                  ))}
                </div>
              ) : (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {[1, 2, 3].map((value) => (
                    <Button
                      key={value}
                      className={`rounded-2xl px-4 py-3 ${roundsPerPlayer === value ? "bg-fuchsia-500 text-white" : "border border-white/10 bg-white/5 text-white"}`}
                      onClick={() => setRoundsPerPlayer(value)}
                    >
                      {value}
                    </Button>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-cyan-200/85">
                    Allow Friends to Join lobby
                  </div>
                  <div className="mt-1 text-xs text-white/65">
                    When enabled, friends can use Join Lobby from their friends
                    list.
                  </div>
                </div>
                <Switch
                  checked={allowFriendsJoinLobby}
                  onCheckedChange={(next) =>
                    setAllowFriendsJoinLobby(Boolean(next))
                  }
                />
              </div>
            </div>
            <div className="rounded-2xl border border-fuchsia-300/25 bg-fuchsia-500/10 p-3">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-fuchsia-100">
                <Bell className="h-4 w-4" />
                Invite friends to the game
              </div>
              {acceptedFriends.length === 0 ? (
                <div className="mt-2 text-xs text-white/65">
                  No accepted friends yet.
                </div>
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {acceptedFriends.map((friend, index) => {
                    const username = normalizeFriendUsername(friend.username);
                    const selected =
                      selectedFriendInviteUsernames.includes(username);
                    return (
                      <button
                        key={friend.id}
                        type="button"
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                          selected
                            ? "border-fuchsia-200/40 bg-fuchsia-500/20 text-white"
                            : "border-white/10 bg-black/25 text-white/80"
                        }`}
                        onClick={() => onToggleInviteFriend(username)}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold">
                            {friend.realName}
                          </div>
                          <div className="truncate text-[0.64rem] uppercase tracking-[0.08em] text-white/60">
                            @{friend.username}
                          </div>
                        </div>
                        <Badge
                          className={`rounded-full border px-2 py-0.5 text-[0.6rem] uppercase tracking-[0.08em] ${selected ? "border-fuchsia-200/40 bg-fuchsia-400/20 text-fuchsia-100" : "border-white/20 bg-white/10 text-white/75"}`}
                        >
                          {selected ? "Inviting" : "Invite"}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          {boxOnFireAvailable && (
            <div className="mt-4 space-y-2">
              <Label className="text-white">Round types</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  { label: "Hot Seat only", ids: ["prompt"] },
                  { label: "Mix in Box on Fire", ids: ["prompt", "boxonfire"] },
                  { label: "Box on Fire only", ids: ["boxonfire"] },
                ].map((option) => {
                  const active = option.ids.join() === roundTypeIds.join();
                  return (
                    <button
                      key={option.label}
                      type="button"
                      className={`rounded-2xl px-4 py-3 ${active ? "bg-[#f500c8] text-white" : "border border-white/10 bg-white/5 text-white"}`}
                      onClick={() => setRoundTypeIds(option.ids)}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              className="rounded-[1.4rem] bg-white/5 border border-white/10 px-4 py-2 text-white"
              onClick={onBack}
            >
              Back
            </Button>
            <Button
              className="rounded-[1.4rem] bg-yellow-300 text-zinc-950 border-2 border-white px-6 py-2"
              disabled={!canContinue}
              onClick={onContinue}
              data-testid="online-setup-generate-code"
            >
              Generate Lobby Code
            </Button>
          </div>
          {setupError && (
            <div className="mt-4 rounded-2xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">
              {setupError}
            </div>
          )}
        </GlassPanel>
      </div>
    </BrandedScreen>
  );
}
function BrandedScreen({
  children,
  wallpaperSrc = NEON_ASSETS.wallGame,
  overlayClassName = "bg-black/35",
  frameClassName = "",
  contentClassName = "",
  allowScroll = false,
  lockViewport = false,
}) {
  const resolvedWallpaperSrc = resolveBundledAssetSrc(
    String(wallpaperSrc || UI_WALLPAPER_IN_GAME_SRC || NEON_ASSETS.wallGame).trim(),
  );
  const viewportClass = lockViewport || !allowScroll ? POF_VIEWPORT_HEIGHT_CLASS : "min-h-screen min-h-[100dvh]";
  return (
    <div
      className={`relative overflow-hidden bg-[#05010f] text-white ${viewportClass} ${frameClassName}`}
      style={neonThemeVars()}
    >
      <div
        className="pof-wall fixed inset-0"
        style={{
          backgroundImage: `url(${resolvedWallpaperSrc})`,
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center",
        }}
      />
      <div className={`fixed inset-0 ${overlayClassName}`} />
      <div
        className={`relative z-10 mx-auto flex w-full max-w-[460px] flex-col px-3 py-3 pof-safe-frame sm:px-5 sm:py-4 ${viewportClass} ${allowScroll ? "overflow-y-auto pof-scroll" : "overflow-hidden"} ${contentClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
function RoundTypeChoiceGrid({
  roundTypeOptions,
  onlineMode,
  onSelectRoundType,
}) {
  const optionIds = useMemo(
    () => roundTypeOptions.map((type) => type.id),
    [roundTypeOptions],
  );
  const timed = useTimedChoice({
    enabled: Boolean(onlineMode),
    optionIds,
    onPick: (id) => onSelectRoundType(id),
  });
  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 pt-2"
      data-testid="round-type-choice-grid"
    >
      {onlineMode && optionIds.length > 0 && (
        <div className="shrink-0">
          <NeonTimerBar
            secondsLeft={timed.secondsLeft}
            totalSeconds={ONLINE_SELECTION_TIMER_SEC}
          />
        </div>
      )}
      {roundTypeOptions.map((type) => {
        const roundTypeLogoSrc = getRoundTypeIconSrc(type.id);
        const highlighted =
          onlineMode &&
          timed.highlightedId === type.id &&
          (timed.isFlashing || timed.secondsLeft <= 3);
        return (
          <button
            key={type.id}
            type="button"
            className={`flex min-h-0 flex-1 flex-col items-stretch overflow-hidden rounded-[1.75rem] border-2 border-white/25 bg-black/40 p-1.5 text-left shadow-[0_16px_34px_rgba(0,0,0,0.55)] transition-transform duration-200 hover:scale-[1.01] ${highlighted ? "pof-choice-flash" : ""}`}
            onClick={() => {
              if (onlineMode) timed.pick(type.id);
              else onSelectRoundType(type.id);
            }}
            aria-label={`Choose ${type.name}`}
            data-testid={`round-type-${type.id}`}
            data-round-type-id={type.id}
            data-round-type-name={type.name}
          >
            <div className="relative min-h-0 flex-1 overflow-hidden rounded-[1.35rem] bg-black/50">
              <ThemeArt
                src={roundTypeLogoSrc}
                alt={`${type.name} mode icon`}
                data-testid={`round-type-icon-${type.id}`}
                className="h-full w-full object-cover object-center scale-[1.03]"
              />
            </div>
            <div className="shrink-0 px-1 pb-1 pt-1.5 text-center text-base font-black uppercase tracking-wide text-yellow-300 [text-shadow:0_2px_10px_rgba(0,0,0,0.75)] sm:text-lg">
              {type.name}
            </div>
          </button>
        );
      })}
    </div>
  );
}
function CategoryChoiceGrid({
  categoryOptions,
  categoryChoiceGridClass,
  onlineMode,
  canonicalThemeName,
  onChooseCategory,
  rouletteHighlightId = null,
}) {
  const optionIds = useMemo(
    () => categoryOptions.map((category) => category.id),
    [categoryOptions],
  );
  const timed = useTimedChoice({
    enabled: Boolean(onlineMode),
    optionIds,
    onPick: (id) => onChooseCategory(id),
  });
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {onlineMode && optionIds.length > 0 && (
        <div className="shrink-0 pb-2">
          <NeonTimerBar
            secondsLeft={timed.secondsLeft}
            totalSeconds={ONLINE_SELECTION_TIMER_SEC}
          />
        </div>
      )}
      <div
        data-testid="category-choice-scroll"
        className="flex min-h-0 flex-1 flex-col overflow-hidden justify-center px-0.5"
        style={{
          paddingBottom:
            "max(0.5rem, calc(env(safe-area-inset-bottom, 0px) + 0.25rem))",
        }}
      >
        <div
          className={categoryChoiceGridClass}
          data-testid="category-choice-grid"
          data-category-count={categoryOptions.length}
        >
        {categoryOptions.map((category) => {
          const categoryIconSrc =
            category?.iconSrc ||
            getCategoryIconSrc(category.id) ||
            resolveCategoryChoiceCardArt(category, canonicalThemeName);
          const highlighted =
            rouletteHighlightId === category.id ||
            (onlineMode &&
              timed.highlightedId === category.id &&
              (timed.isFlashing || timed.secondsLeft <= 3));
          return (
            <button
              key={category.id}
              type="button"
              className={`block w-full transition-transform duration-200 hover:scale-[1.02] ${highlighted ? "pof-choice-flash rounded-2xl scale-[1.06]" : ""}`}
              onClick={() => {
                if (rouletteHighlightId) return;
                if (onlineMode) timed.pick(category.id);
                else onChooseCategory(category.id);
              }}
              aria-label={`Choose ${category.name}`}
              data-testid={`category-${category.id}`}
            >
              <div className="aspect-square w-full max-h-[7.25rem] sm:max-h-[9rem] mx-auto">
                <ThemeArt
                  src={categoryIconSrc}
                  alt={`${category.name} category icon`}
                  className="h-full w-full object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.65)]"
                />
              </div>
            </button>
          );
        })}
        </div>
      </div>
    </div>
  );
}
function OnlineJoinLobbyScreen({
  step = "code",
  joinCode,
  setJoinCode,
  playerName,
  setPlayerName,
  onBack,
  onContinueCode,
  onJoin,
  onRandomizeName,
  joinError = "",
  nameTheme,
  hostName = "",
  playerCount = 0,
  maxPlayers = MAX_PLAYERS,
}) {
  const canContinueCode = joinCode.trim().length >= 4;
  const canJoin = playerName.trim().length > 0;
  const webJoinOnly = isWebJoinOnlyMode();
  if (webJoinOnly) {
    return (
      <BrandedScreen
        wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
        overlayClassName="bg-black/45"
      >
        <div className="pof-glass rounded-3xl p-5 text-left">
          <p className="pof-heading text-xs tracking-[0.35em] text-indigo-200/80">
            Join Online Lobby
          </p>
          <h2 className="pof-heading mt-3 text-2xl text-yellow-300 sm:text-3xl">
            {step === "code" ? "Enter lobby code" : "Choose your player name"}
          </h2>
          <p className="pof-body mt-2 text-sm text-white/75">
            Join from your own device. Prompts stay private to your screen.
          </p>
          <div className="mt-6 grid gap-4">
            {step === "code" ? (
              <div>
                <Label className="pof-heading text-xs text-white/80">
                  Lobby code
                </Label>
                <input
                  value={joinCode}
                  data-testid="online-join-code-input"
                  onChange={(event) =>
                    setJoinCode(event.target.value.toUpperCase())
                  }
                  className="pof-field mt-2 uppercase tracking-[0.25em]"
                />
              </div>
            ) : (
              <>
                <div className="pof-body rounded-2xl border border-cyan-300/25 bg-cyan-500/10 p-3 text-sm text-cyan-100">
                  Host:{" "}
                  <span className="pof-heading text-sm text-white">
                    {hostName || "Host"}
                  </span>{" "}
                  • Theme:{" "}
                  <span className="pof-heading text-sm text-white">
                    {nameTheme}
                  </span>{" "}
                  • Players: {playerCount}/{maxPlayers}
                </div>
                <div>
                  <Label className="pof-heading text-xs text-white/80">
                    Your player name
                  </Label>
                  <div className="mt-2 flex gap-2">
                    <input
                      value={playerName}
                      data-testid="online-join-player-name"
                      onChange={(event) => setPlayerName(event.target.value)}
                      className="pof-field min-w-0 flex-1 text-left font-sans text-base tracking-normal"
                    />
                    <button
                      type="button"
                      className="pof-sq cyan pof-focus shrink-0"
                      onClick={onRandomizeName}
                      aria-label="Randomise name"
                    >
                      <Dice6 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              className="pof-btn pof-btn-steel pof-btn-sm pof-focus sm:flex-1"
              onClick={onBack}
            >
              Back
            </button>
            {step === "code" ? (
              <button
                type="button"
                className="pof-btn pof-btn-fire pof-btn-sm pof-focus sm:flex-1"
                disabled={!canContinueCode}
                onClick={onContinueCode}
                data-testid="online-join-code-continue"
              >
                Continue
              </button>
            ) : (
              <button
                type="button"
                className="pof-btn pof-btn-fire pof-btn-sm pof-focus sm:flex-1"
                disabled={!canJoin}
                onClick={onJoin}
                data-testid="online-join-submit"
              >
                Join Game
              </button>
            )}
          </div>
          {joinError && (
            <div className="pof-body mt-4 rounded-2xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">
              {joinError}
            </div>
          )}
        </div>
      </BrandedScreen>
    );
  }
  return (
    <BrandedScreen
      wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
      overlayClassName="bg-black/45"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <GlassPanel className="rounded-[2.5rem] p-8 border-indigo-400/25 bg-black/25">
          <div className="text-xs uppercase tracking-[0.35em] text-indigo-200/80">
            Join Online Lobby
          </div>
          <h2 className="text-4xl font-black mt-3 text-yellow-300">
            {step === "code" ? "Enter lobby code" : "Choose your player name"}
          </h2>
          <p className="text-white/75 mt-2">
            Join from your own device. Prompts stay private to your screen.
          </p>
          <div className="mt-6 grid gap-4">
            {step === "code" ? (
              <div>
                <Label className="text-white/80">Lobby code</Label>
                <Input
                  value={joinCode}
                  data-testid="online-join-code-input"
                  onChange={(event) =>
                    setJoinCode(event.target.value.toUpperCase())
                  }
                  className="mt-2 rounded-2xl bg-white/5 border border-white/10 text-white uppercase tracking-[0.25em]"
                />
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-cyan-300/25 bg-cyan-500/10 p-3 text-sm text-cyan-100">
                  Host:{" "}
                  <span className="font-black text-white">
                    {hostName || "Host"}
                  </span>{" "}
                  • Theme:{" "}
                  <span className="font-black text-white">{nameTheme}</span> •
                  Players: {playerCount}/{maxPlayers}
                </div>
                <div>
                  <Label className="text-white/80">Your player name</Label>
                  <div className="mt-2 flex gap-2">
                    <Input
                      value={playerName}
                      data-testid="online-join-player-name"
                      onChange={(event) => setPlayerName(event.target.value)}
                      className="rounded-2xl bg-white/5 border border-white/10 text-white"
                    />
                    <Button
                      className="rounded-2xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-100 px-4"
                      onClick={onRandomizeName}
                    >
                      <Dice6 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              className="rounded-[1.4rem] bg-white/5 border border-white/10 px-4 py-2 text-white"
              onClick={onBack}
            >
              Back
            </Button>
            {step === "code" ? (
              <Button
                className="rounded-[1.4rem] bg-yellow-300 text-zinc-950 border-2 border-white px-6 py-2"
                disabled={!canContinueCode}
                onClick={onContinueCode}
                data-testid="online-join-code-continue"
              >
                Continue
              </Button>
            ) : (
              <Button
                className="rounded-[1.4rem] bg-yellow-300 text-zinc-950 border-2 border-white px-6 py-2"
                disabled={!canJoin}
                onClick={onJoin}
                data-testid="online-join-submit"
              >
                Join Game
              </Button>
            )}
          </div>
          {joinError && (
            <div className="mt-4 rounded-2xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">
              {joinError}
            </div>
          )}
        </GlassPanel>
      </div>
    </BrandedScreen>
  );
}
function OnlineLobbyCodeScreen({
  lobbyCode,
  hostName,
  players,
  lobbyStatus,
  onlineStatusNote = "",
  onCopyCode,
  onBack,
  onStartMatch,
  onToggleReady,
  nameTheme,
  maxPlayers = MAX_PLAYERS,
  onlineJoinedPlayerId = "",
  allowFriendsJoinLobby = false,
  selectedInviteUsernames = [],
  friends = [],
  onToggleInviteFriend = () => {},
  blockedPlayerKeys = null,
  onReportPlayer = () => {},
  onBlockPlayer = () => {},
  onKickPlayer = () => {},
  localPlayerIsHost = false,
  sessionRecovery = false,
  onRejoin = () => {},
  onStartNewLobby = () => {},
}) {
  const readyCount = players.filter((player) =>
    Boolean(player?.isReady),
  ).length;
  const canStart = players.length >= MIN_PLAYERS && readyCount >= MIN_PLAYERS;
  const localPlayerReady =
    players.find((player) => player.id === onlineJoinedPlayerId)?.isReady ===
    true;
  const pendingReadyNames = players
    .filter((player) => !player?.isReady)
    .map((player) => String(player?.name || "").trim())
    .filter(Boolean);
  return (
    <BrandedScreen
      wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
      overlayClassName="bg-black/45"
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <GlassPanel className="rounded-[2.5rem] p-8 border-cyan-400/25 bg-black/25">
          <div className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">
            Lobby Generated
          </div>
          <h2 className="text-4xl font-black mt-3 text-yellow-300">
            Share this code
          </h2>
          <p className="text-white/75 mt-2">
            Host:{" "}
            <span className="font-semibold text-cyan-200">
              {hostName || "Host"}
            </span>
          </p>
          <div className="mt-6 rounded-[1.8rem] border border-cyan-300/40 bg-cyan-500/10 p-5 flex items-center justify-between gap-4">
            <div
              className="pof-countdown-digit text-4xl tracking-widest text-cyan-100"
              data-testid="online-lobby-code"
            >
              {lobbyCode || "------"}
            </div>
            <Button
              className="rounded-2xl bg-white/10 border border-white/15 text-white px-4"
              onClick={onCopyCode}
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy
            </Button>
          </div>
          <div className="mt-6 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-sm text-emerald-100">
            Voice chat is available when enabled in Settings and during clue/discussion
            phases. It auto-pauses during instructions and private prompt phases.
          </div>
          <div className="mt-6">
            <div className="text-xs uppercase tracking-[0.25em] text-white/60">
              Connected players ({players.length}/{maxPlayers})
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {players.map((player, index) => (
                <div
                  key={player.id}
                  className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 flex items-center gap-2"
                >
                  <PlayerPersonaAvatar
                    player={player}
                    fallbackIndex={index}
                    themeName={nameTheme}
                    sizeClass="h-8 w-8"
                    initialsClass="text-xs"
                  />
                  <div className="text-white text-sm min-w-0 truncate flex-1">
                    {player.name}
                  </div>
                  {player?.isReady ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-500/20 px-2 py-0.5 text-[0.62rem] font-black uppercase tracking-[0.08em] text-emerald-100">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ready
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[0.62rem] font-black uppercase tracking-[0.08em] text-white/70">
                      Pending
                    </span>
                  )}
                  <LobbyPlayerModerationMenu
                    player={player}
                    isSelf={player.id === onlineJoinedPlayerId}
                    isHost={localPlayerIsHost}
                    blocked={isPlayerBlocked(player, blockedPlayerKeys)}
                    onReport={(payload) => onReportPlayer(player, payload)}
                    onBlock={() => onBlockPlayer(player)}
                    onKick={() => onKickPlayer(player)}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 text-xs text-cyan-100/80">
              Ready players: {readyCount}/{players.length}
            </div>
          </div>
          {allowFriendsJoinLobby && (
            <div className="mt-5 rounded-2xl border border-fuchsia-300/25 bg-fuchsia-500/10 p-3">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-fuchsia-100">
                <Bell className="h-4 w-4" />
                Invite friends to the game
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {friends.length === 0 && (
                  <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs text-white/70">
                    No accepted friends to invite yet.
                  </div>
                )}
                {friends.map((friend, index) => {
                  const normalizedUsername = normalizeFriendUsername(
                    friend.username,
                  );
                  const selected =
                    selectedInviteUsernames.includes(normalizedUsername);
                  return (
                    <button
                      key={friend.id}
                      type="button"
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                        selected
                          ? "border-fuchsia-200/40 bg-fuchsia-500/20 text-white"
                          : "border-white/10 bg-black/25 text-white/80"
                      }`}
                      onClick={() => onToggleInviteFriend(normalizedUsername)}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <PlayerPersonaAvatar
                          player={{
                            name: friend.realName || friend.username,
                            personaImageSrc: friend.avatarSrc || "",
                          }}
                          fallbackIndex={index}
                          sizeClass="h-7 w-7"
                          initialsClass="text-[0.55rem]"
                          themeName={nameTheme}
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold">
                            {friend.realName}
                          </div>
                          <div className="truncate text-[0.64rem] uppercase tracking-[0.08em] text-white/60">
                            @{friend.username}
                          </div>
                        </div>
                      </div>
                      <Badge
                        className={`rounded-full border px-2 py-0.5 text-[0.6rem] uppercase tracking-[0.08em] ${selected ? "border-fuchsia-200/40 bg-fuchsia-400/20 text-fuchsia-100" : "border-white/20 bg-white/10 text-white/75"}`}
                      >
                        {selected ? "Inviting" : "Invite"}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              className="rounded-[1.4rem] bg-white/5 border border-white/10 px-4 py-2 text-white"
              onClick={onBack}
            >
              Back to home
            </Button>
            <Button
              className="rounded-[1.4rem] bg-emerald-400 text-zinc-950 border-2 border-white px-6 py-2"
              onClick={onToggleReady}
              disabled={!onlineJoinedPlayerId}
              data-testid="online-lobby-toggle-ready"
            >
              {localPlayerReady ? "Ready ✓" : "I'm Ready"}
            </Button>
            <Button
              className="rounded-[1.4rem] bg-yellow-300 text-zinc-950 border-2 border-white px-6 py-2"
              disabled={!canStart}
              onClick={onStartMatch}
              data-testid="online-lobby-start-match"
            >
              {lobbyStatus === "started" ? "Resume Match" : "Let's Start"}
            </Button>
          </div>
          {pendingReadyNames.length > 0 && (
            <div className="mt-3 rounded-2xl border border-amber-300/30 bg-amber-500/10 p-3 text-xs text-amber-100">
              Waiting for ready: {pendingReadyNames.join(", ")}
            </div>
          )}
          {onlineStatusNote && (
            <div role="alert" className="mt-3 rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-3 text-xs text-cyan-100">
              {onlineStatusNote}
              {sessionRecovery ? (
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    className="rounded-full bg-white px-4 py-2 text-sm font-black text-zinc-950"
                    onClick={onRejoin}
                  >
                    Rejoin
                  </Button>
                  <Button
                    type="button"
                    className="rounded-full border border-white/30 bg-transparent px-4 py-2 text-sm font-black text-white"
                    onClick={onStartNewLobby}
                  >
                    New lobby
                  </Button>
                </div>
              ) : null}
            </div>
          )}
          {!canStart && (
            <div className="mt-3 text-xs text-white/60">
              Need at least {MIN_PLAYERS} ready players to start.
            </div>
          )}
        </GlassPanel>
      </div>
    </BrandedScreen>
  );
}
function SetupScreen(props) {
  const {
    players,
    setPlayers,
    liarCount,
    setLiarCount,
    nameTheme,
    setNameTheme,
    winCondition,
    setWinCondition,
    pointsToWin,
    setPointsToWin,
    roundsPerPlayer,
    setRoundsPerPlayer,
    enabledCategories,
    onToggleCategory,
    themeCardStyleByTheme,
    unlockedAltCardThemeKeys,
    onSelectThemeCardStyle,
    categoryCount,
    onOpenAdmin,
    canOpenAdminDialog = true,
    onStart,
    onBack,
    setupLine,
    personaOnlyMode,
    setPersonaOnlyMode,
    allCategories = [],
    themeOptions = [],
    startLabel = "Start Match",
    requiredMinPlayers = MIN_PLAYERS,
    desktopLandscape = false,
  } = props;
  const canStart =
    players.length >= requiredMinPlayers &&
    players.every((p) => p.name.trim().length > 0);
  const maxLiars = Math.max(1, Math.floor(players.length / 2));
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const hasThemePersonas = useMemo(
    () => getThemePersonas(nameTheme).length > 0,
    [nameTheme],
  );
  const usePersonaOnlyForTheme = hasThemePersonas && Boolean(personaOnlyMode);
  const setupThemeMeta = THEME_META[nameTheme] || THEME_META.Default;
  const setupThemeLabelClass =
    setupThemeMeta.setupThemeLabelClass ||
    THEME_META.Default.setupThemeLabelClass ||
    "text-cyan-200";
  const setupThemeButtonClass =
    setupThemeMeta.setupThemeButtonClass ||
    THEME_META.Default.setupThemeButtonClass ||
    "border-cyan-400/30 bg-cyan-500/15 text-cyan-100";
  const setupPlayerIconClass =
    setupThemeMeta.setupPlayerIconClass ||
    THEME_META.Default.setupPlayerIconClass ||
    "text-cyan-300";
  const setupRulesIconClass =
    setupThemeMeta.setupRulesIconClass ||
    THEME_META.Default.setupRulesIconClass ||
    "text-yellow-300";
  useEffect(() => {
    if (!hasThemePersonas && personaOnlyMode) setPersonaOnlyMode(false);
  }, [hasThemePersonas, personaOnlyMode, setPersonaOnlyMode]);
  const assignRandomPlayerIdentity = useCallback(
    (targetPlayerId) => {
      setPlayers((currentPlayers) => {
        const excludeNames = currentPlayers
          .filter((x) => x.id !== targetPlayerId)
          .map((x) => x.name);
        return currentPlayers.map((item) => {
          if (item.id !== targetPlayerId) return item;
          return {
            ...item,
            ...buildRandomizedPlayerIdentity(nameTheme, excludeNames, {
              personaOnly: usePersonaOnlyForTheme,
            }),
          };
        });
      });
    },
    [nameTheme, setPlayers, usePersonaOnlyForTheme],
  );
  const randomizeAllPlayersForTheme = useCallback(() => {
    setPlayers((currentPlayers) => {
      const nextPlayers = [];
      for (const currentPlayer of currentPlayers) {
        const excludeNames = nextPlayers.map((player) => player.name);
        nextPlayers.push({
          ...currentPlayer,
          ...buildRandomizedPlayerIdentity(nameTheme, excludeNames, {
            personaOnly: usePersonaOnlyForTheme,
          }),
        });
      }
      return nextPlayers;
    });
  }, [nameTheme, setPlayers, usePersonaOnlyForTheme]);
  const allThemeOptions = themeOptions.length
    ? themeOptions
    : Object.keys(NAME_POOLS).map((themeName) => ({
        name: themeName,
        isDlc: false,
        isUnlocked: true,
        packId: null,
      }));
  const visibleThemeOptions = allThemeOptions.filter(
    (themeOption) => themeOption?.isUnlocked !== false,
  );
  const selectableThemeOptions = visibleThemeOptions.length
    ? visibleThemeOptions
    : [
        {
          name: "Default",
          isDlc: false,
          isUnlocked: true,
          packId: null,
        },
      ];
  return (
    <BrandedScreen
      allowScroll
      wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
      overlayClassName="bg-black/45"
      contentClassName={desktopLandscape ? "max-w-[1320px]" : "max-w-[1120px]"}
    >
      <div
        className={
          desktopLandscape
            ? "mx-auto max-w-[1400px] space-y-5"
            : "mx-auto max-w-7xl space-y-5"
        }
      >
        <div className="flex items-center justify-between gap-4">
          <Button
            className="rounded-[1.4rem] border border-white/10 bg-white/5 px-4 py-2 text-white"
            onClick={onBack}
          >
            Back
          </Button>
          <div className="text-center">
            <div className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">
              Create Pass the Phone Game
            </div>
            <div className="mt-1 text-sm text-white/80">{setupLine}</div>
          </div>
          <div className="w-[72px]" />
        </div>
        <div
          className={
            desktopLandscape
              ? "grid gap-5 xl:grid-cols-[1.2fr_0.8fr]"
              : "grid gap-5 lg:grid-cols-[1.1fr_0.9fr]"
          }
        >
          <GlassPanel className="rounded-[2.5rem] border-fuchsia-400/25 bg-black/25 p-5">
            <div className="mb-4 rounded-[1.7rem] border border-white/15 bg-black/25 p-4">
              <div
                className={`text-xs uppercase tracking-[0.3em] ${setupThemeLabelClass}`}
              >
                Game Theme
              </div>
              <p className="mt-2 text-sm text-white/75">
                This impacts randomised names, card styling and in-game dialogue.
              </p>
              <select
                value={nameTheme}
                onChange={(event) => {
                  const nextThemeName = event.target.value;
                  const nextTheme = selectableThemeOptions.find(
                    (option) => option.name === nextThemeName,
                  );
                  if (!nextTheme) return;
                  setNameTheme(nextThemeName);
                  setPlayers((currentPlayers) =>
                    currentPlayers.map((player, playerIndex) => ({
                      ...clearPlayerPersonaData(player),
                      color: normalizePlayerColor(
                        player.color,
                        playerIndex,
                        nextThemeName,
                      ),
                    })),
                  );
                }}
                className="mt-3 w-full rounded-2xl border border-white/15 bg-white/5 px-3 py-3 text-white"
              >
                {selectableThemeOptions.map((themeOption) => (
                  <option
                    key={themeOption.name}
                    value={themeOption.name}
                    className="text-black"
                  >
                    {themeOption.name}
                    {themeOption.isDlc ? " 🔥" : ""}
                  </option>
                ))}
              </select>
              <ThemeCardStylePicker
                themeName={nameTheme}
                selectedStyle={getSelectedThemeCardStyle(
                  nameTheme,
                  themeCardStyleByTheme,
                )}
                unlockedAltKeys={unlockedAltCardThemeKeys}
                onSelectStyle={(style) => onSelectThemeCardStyle(nameTheme, style)}
                labelClassName={setupThemeLabelClass}
              />
              {hasThemePersonas && (
                <Button
                  type="button"
                  className={`mt-3 rounded-2xl border px-4 ${setupThemeButtonClass}`}
                  onClick={randomizeAllPlayersForTheme}
                >
                  <Dice6 className="mr-2 h-4 w-4" />
                  Randomise all personas for this theme
                </Button>
              )}
              <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs uppercase tracking-[0.2em] text-white/60">
                      Persona only mode
                    </div>
                    <div className="mt-1 text-xs text-white/70">
                      {hasThemePersonas
                        ? "Lock randomisation to this theme's persona pool and matching portraits."
                        : "No persona pack is available for this theme yet."}
                    </div>
                  </div>
                  <BoxerToggle
                    checked={usePersonaOnlyForTheme}
                    onCheckedChange={(next) =>
                      setPersonaOnlyMode(Boolean(next))
                    }
                    disabled={!hasThemePersonas}
                    label="Toggle persona-only mode"
                  />
                </div>
              </div>
            </div>
            <div className="mb-4 flex items-center justify-center gap-2">
              <Users className={`h-5 w-5 ${setupPlayerIconClass}`} />
              <h2 className="text-xl font-black">Player Setup</h2>
            </div>
            <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
              <Badge className="rounded-full border border-cyan-300/35 bg-cyan-500/15 px-3 py-1 text-cyan-100">
                Players: {players.length}
              </Badge>
              <Badge className="rounded-full border border-orange-300/35 bg-orange-500/15 px-3 py-1 text-orange-100">
                Liars: {liarCount}
              </Badge>
            </div>
            <div className="grid gap-3">
              {players.map((player, index) => (
                <div
                  key={player.id}
                  className="rounded-[1.5rem] border border-white/10 bg-white/5 p-3"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <Label className="font-semibold text-white/75">
                      Player {index + 1}
                    </Label>
                    <div className="flex gap-2">
                      <Button
                        className="rounded-xl border border-cyan-400/20 bg-cyan-500/10 p-2 text-cyan-100"
                        onClick={() => assignRandomPlayerIdentity(player.id)}
                      >
                        <Dice6 className="h-4 w-4" />
                      </Button>
                      <Button
                        className="rounded-xl border border-fuchsia-400/20 bg-fuchsia-500/10 p-2 text-fuchsia-100 disabled:opacity-40"
                        disabled={players.length <= MIN_PLAYERS}
                        onClick={() =>
                          setPlayers((currentPlayers) =>
                            currentPlayers.filter(
                              (item) => item.id !== player.id,
                            ),
                          )
                        }
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <Input
                    value={player.name}
                    onChange={(event) =>
                      setPlayers((currentPlayers) =>
                        currentPlayers.map((item) =>
                          item.id === player.id
                            ? {
                                ...clearPlayerPersonaData(item),
                                name: event.target.value,
                              }
                            : item,
                        ),
                      )
                    }
                    className="rounded-2xl border border-white/10 bg-white/5 text-white"
                    disabled={usePersonaOnlyForTheme}
                  />
                  {usePersonaOnlyForTheme && (
                    <div className="mt-1 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-cyan-200/85">
                      Name locked to selected persona
                    </div>
                  )}
                  {(player.personaImageSrc || player.personaBio) && (
                    <div className="mt-3 rounded-2xl border border-cyan-300/20 bg-cyan-500/5 p-3">
                      <div className="flex items-start gap-3">
                        {player.personaImageSrc && (
                          <ThemeArt
                            src={resolvePlayerPersonaImageSrc(player, nameTheme)}
                            alt={`${player.name} persona portrait`}
                            className="h-16 w-16 shrink-0 rounded-xl border border-white/20 bg-black/30 object-cover"
                          />
                        )}
                        <div>
                          <div className="text-xs uppercase tracking-[0.18em] text-cyan-200/80">
                            Persona profile
                          </div>
                          {player.personaBio && (
                            <p className="mt-1 text-xs leading-relaxed text-white/75">
                              {player.personaBio}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4">
              <Button
                className="rounded-[1.5rem] border border-cyan-400/20 bg-cyan-500/10 px-4 py-3 text-cyan-100"
                disabled={players.length >= MAX_PLAYERS}
                onClick={() =>
                  setPlayers((currentPlayers) => [
                    ...currentPlayers,
                    {
                      id: `p-${Date.now()}-${currentPlayers.length + 1}`,
                      name: `Player ${currentPlayers.length + 1}`,
                      score: 0,
                      color: normalizePlayerColor(
                        "",
                        currentPlayers.length,
                        nameTheme,
                      ),
                    },
                  ])
                }
              >
                <PlusCircle className="mr-2 inline h-4 w-4" />
                Add Player
              </Button>
            </div>
          </GlassPanel>
          <GlassPanel className="rounded-[2.5rem] border-yellow-300/20 bg-black/25 p-5">
            <div className="mb-4 flex items-center justify-center gap-2">
              <ShieldAlert className={`h-5 w-5 ${setupRulesIconClass}`} />
              <h2 className="text-xl font-black">Rules</h2>
            </div>
            <div className="space-y-4">
              <GlassPanel className="rounded-[1.5rem] bg-white/5 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold">Liar Count</div>
                    <div className="mt-1 text-xs text-white/55">
                      Recommended: 1 liar per 4 people.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      className="rounded-xl border border-white/10 bg-white/5 p-2 text-white"
                      onClick={() =>
                        setLiarCount((count) => Math.max(1, count - 1))
                      }
                    >
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                    <div className="w-14 text-center text-2xl font-black text-yellow-300">
                      {liarCount}
                    </div>
                    <Button
                      className="rounded-xl border border-white/10 bg-white/5 p-2 text-white"
                      onClick={() =>
                        setLiarCount((count) => Math.min(maxLiars, count + 1))
                      }
                    >
                      <ChevronUp className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </GlassPanel>
              <GlassPanel className="rounded-[1.5rem] bg-white/5 p-4">
                <div className="mb-3 font-semibold">Game Rules</div>
                <div className="mb-2 text-xs text-white/55">
                  Win condition (choose one)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    className={`rounded-2xl px-4 py-3 ${winCondition === "points" ? "bg-yellow-300 text-zinc-950" : "border border-white/10 bg-white/5 text-white"}`}
                    onClick={() => setWinCondition("points")}
                  >
                    Points
                  </Button>
                  <Button
                    className={`rounded-2xl px-4 py-3 ${winCondition === "rounds" ? "bg-fuchsia-500 text-white" : "border border-white/10 bg-white/5 text-white"}`}
                    onClick={() => setWinCondition("rounds")}
                  >
                    Rounds
                  </Button>
                </div>
                {winCondition === "points" ? (
                  <>
                    <div className="mb-2 mt-4 text-xs text-white/55">
                      Points to win
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[10, 15, 20].map((value) => (
                        <Button
                          key={value}
                          className={`rounded-2xl px-4 py-3 ${pointsToWin === value ? "bg-yellow-300 text-zinc-950" : "border border-white/10 bg-white/5 text-white"}`}
                          onClick={() => setPointsToWin(value)}
                        >
                          {value}
                        </Button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mb-2 mt-4 text-xs text-white/55">
                      Rounds per player
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[1, 2, 3].map((value) => (
                        <Button
                          key={value}
                          className={`rounded-2xl px-4 py-3 ${roundsPerPlayer === value ? "bg-fuchsia-500 text-white" : "border border-white/10 bg-white/5 text-white"}`}
                          onClick={() => setRoundsPerPlayer(value)}
                        >
                          {value}
                        </Button>
                      ))}
                    </div>
                    <div className="mt-3 text-xs text-cyan-200">
                      Total rounds: {players.length * roundsPerPlayer}
                    </div>
                  </>
                )}
              </GlassPanel>
              <GlassPanel className="rounded-[1.5rem] bg-white/5 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold">Category Edit</div>
                    <div className="mt-1 text-xs text-white/55">
                      {categoryCount} categories enabled.
                    </div>
                  </div>
                  <Button
                    className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-white"
                    onClick={() => setCategoryDialogOpen(true)}
                  >
                    Edit
                  </Button>
                </div>
              </GlassPanel>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  className="pof-btn pof-btn-fire pof-focus"
                  data-testid="start-match"
                  onClick={onStart}
                  disabled={!canStart}
                >
                  {startLabel}
                </button>
                <Button
                  className="h-14 rounded-[1.5rem] border border-fuchsia-400/30 bg-fuchsia-500/10 text-white disabled:opacity-40"
                  onClick={onOpenAdmin}
                  disabled={!canOpenAdminDialog}
                  title={
                    !canOpenAdminDialog
                      ? "Unlock Host with the Most or the Twist the Truth add-on to edit custom categories."
                      : undefined
                  }
                >
                  Open Admin
                </Button>
              </div>
            </div>
          </GlassPanel>
        </div>
      </div>
      <Dialog open={categoryDialogOpen}>
        <DialogContent className="max-w-2xl rounded-[2rem] border border-fuchsia-400/20 bg-[#13002d] p-6 text-white">
          <DialogHeader>
            <DialogTitle className="text-2xl text-yellow-300">
              Category Edit
            </DialogTitle>
            <DialogDescription className="text-white/60">
              Tap categories to enable or disable them for this lobby.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {Object.keys(enabledCategories).map((id) => {
              const enabled = enabledCategories[id];
              const category = allCategories.find((item) => item.id === id) || {
                name: id,
                emoji: "🎲",
                iconSrc: "",
              };
              const categoryIconSrc =
                category.iconSrc || getCategoryIconSrc(id);
              return (
                <button
                  key={id}
                  onClick={() => onToggleCategory(id)}
                  className={
                    enabled
                      ? "rounded-[1.5rem] border border-white/20 bg-gradient-to-r from-fuchsia-500/20 to-cyan-500/20 p-4 text-center"
                      : "rounded-[1.5rem] border border-white/10 bg-white/5 p-4 text-center opacity-45"
                  }
                >
                  <div className="flex flex-col items-center gap-2">
                    {categoryIconSrc ? (
                      <ThemeArt
                        src={categoryIconSrc}
                        alt={category.name}
                        className="h-14 w-14 rounded-xl border border-white/20 bg-black/30 object-cover"
                      />
                    ) : (
                      <div className="text-lg">{category.emoji || "🎲"}</div>
                    )}
                    <div className="pof-preserve-heading-case text-lg font-black">{category.name}</div>
                    <div className="text-xs text-white/60">
                      {enabled ? "Enabled" : "Disabled"}
                    </div>
                    {enabled ? (
                      <CheckCircle2 className="h-5 w-5 text-cyan-300" />
                    ) : (
                      <XCircle className="h-5 w-5 text-white/45" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          <DialogFooter>
            <Button
              className="rounded-2xl bg-yellow-300 px-4 py-2 text-zinc-950"
              onClick={() => setCategoryDialogOpen(false)}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </BrandedScreen>
  );
}
function RevealScreen({
  players,
  currentRevealIndex,
  round,
  totalRounds,
  onNext,
  passLine,
  normalLine,
  liarLine,
  theme,
  personaOnlyMode = false,
  onlineMode = false,
  localPlayerName = "",
  onlinePrivatePrompt = null,
  onlinePrivatePromptError = "",
  privatePromptLoading = false,
  playSfx = () => {},
  cardStyle = THEME_CARD_STYLE_CLASSIC,
  defaultBackSlug = "classic",
  phaseAdvanceEnabled = true,
  bundledHostBanterAllowed = true,
}) {
  const player = players[currentRevealIndex];
  const personaCalloutLine = getPersonaCalloutLineTextForPlayer(player, theme);
  const personaCalloutSrcCandidates = getPersonaCalloutSrcCandidates(
    theme,
    player?.personaId,
  );
  const shouldPlayPersonaCallout = shouldPlayPersonaCalloutForPlayer(
    player,
    theme,
    personaOnlyMode,
  );
  useIanPosterHostVoicePlayback({
    enabled:
      bundledHostBanterAllowed &&
      shouldPlayPersonaCallout &&
      isIanPosterVoiceTheme(theme) &&
      Boolean(personaCalloutLine),
    line: personaCalloutLine,
    lineKey: `reveal-persona-${player?.id || currentRevealIndex}`,
    themeName: theme,
    audioSrcCandidates: personaCalloutSrcCandidates,
    fallbackDurationMs: 2200,
  });
  const prompt = onlineMode
    ? onlinePrivatePrompt?.prompt || ""
    : round.promptsByPlayerId[player.id];
  const mediaSrc = onlineMode
    ? onlinePrivatePrompt?.mediaSrc || null
    : round.mediaByPlayerId?.[player.id] || null;
  const resolvedMediaSrc = useMemo(
    () => (mediaSrc ? resolveBundledAssetSrc(mediaSrc) : ""),
    [mediaSrc],
  );
  const isLast = currentRevealIndex === players.length - 1;
  const isImposter = onlineMode
    ? Boolean(onlinePrivatePrompt?.isImposter)
    : (round.imposterIds || []).includes(player.id);
  const isPairsRound = round.roundTypeId === "pairs";
  const showImposterRevealUi = isImposter && !isPairsRound;
  const bannedWords = Array.isArray(round.bannedWords)
    ? round.bannedWords
    : Array.isArray(onlinePrivatePrompt?.bannedWords)
      ? onlinePrivatePrompt.bannedWords
      : [];
  const [cardFace, setCardFace] = useState("back");
  const [countdownValue, setCountdownValue] = useState(null);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const [readyToReveal, setReadyToReveal] = useState(false);
  const [promptFontSize, setPromptFontSize] = useState(50);
  const fireAudioRef = useRef(null);
  const promptTextRef = useRef(null);
  const promptFitContainerRef = useRef(null);
  const cardBackSrc = useMemo(
    () =>
      resolveBundledAssetSrc(
        getRoundCardBackSrc(theme, { cardStyle, defaultBackSlug }),
      ),
    [theme, cardStyle, defaultBackSlug],
  );
  const themedCardFrontSrc = useMemo(
    () =>
      resolveBundledAssetSrc(
        getRoundCardFrontSrc(theme, { cardStyle, defaultBackSlug }),
      ),
    [theme, cardStyle, defaultBackSlug],
  );
  const cardFrontSrc = showImposterRevealUi
    ? resolveBundledAssetSrc(getImposterCardFrontSrc())
    : themedCardFrontSrc;
  const roundTypeLogoSrc = getRoundTypeIconSrc(round.roundTypeId);

  useEffect(() => {
    if (!isCountingDown) return undefined;
    if (countdownValue === 0) {
      playSfx(CARD_FLIP_SFX_SRC, { volume: 0.58 });
      setIsCountingDown(false);
      setCardFace("front");
      return undefined;
    }
    const timer = setTimeout(() => {
      setCountdownValue((value) => (typeof value === "number" ? value - 1 : 0));
    }, 700);
    return () => clearTimeout(timer);
  }, [isCountingDown, countdownValue, playSfx]);
  useEffect(() => {
    if (cardFace !== "front") {
      try {
        fireAudioRef.current?.pause();
      } catch {}
      return undefined;
    }
    if (!showImposterRevealUi) return undefined;
    try {
      const audio = new Audio(FIRE_CRACKLE_SFX_SRC);
      audio.volume = 0.4;
      audio.loop = true;
      fireAudioRef.current = audio;
      audio.play().catch(() => {});
    } catch {}
    return () => {
      try {
        fireAudioRef.current?.pause();
      } catch {}
      fireAudioRef.current = null;
    };
  }, [cardFace, showImposterRevealUi]);

  useLayoutEffect(() => {
    if (isPairsRound || cardFace !== "front") {
      setPromptFontSize((current) => (current === 50 ? current : 50));
      return;
    }
    const promptElement = promptTextRef.current;
    const fitContainer = promptFitContainerRef.current;
    if (!promptElement || !fitContainer) return;

    const maxSize = 50;
    const minSize = 10;
    let nextSize = maxSize;
    promptElement.style.fontSize = `${nextSize}px`;
    promptElement.style.lineHeight = "1.08";

    const fits = () =>
      promptElement.scrollHeight <= fitContainer.clientHeight &&
      promptElement.scrollWidth <= fitContainer.clientWidth;

    while (nextSize > minSize && !fits()) {
      nextSize -= 1;
      promptElement.style.fontSize = `${nextSize}px`;
    }

    setPromptFontSize((current) => (current === nextSize ? current : nextSize));
  }, [prompt, mediaSrc, cardFace, showImposterRevealUi, isPairsRound]);

  const imposterEmberParticles = useMemo(
    () =>
      Array.from({ length: 16 }, (_, index) => {
        const left = `${6 + ((index * 17) % 84)}%`;
        const delay = `${(index % 8) * 0.23}s`;
        const duration = `${2.4 + ((index * 0.19) % 1.9)}s`;
        const size = `${4 + ((index * 5) % 10)}px`;
        return {
          id: `ember-${index}`,
          left,
          delay,
          duration,
          size,
        };
      }),
    [],
  );

  function startRevealCountdown() {
    if (readyToReveal || isCountingDown || cardFace !== "back") return;
    setReadyToReveal(true);
    setCountdownValue(3);
    setIsCountingDown(true);
  }

  return (
    <TopFrame theme={theme} allowScroll={false}>
      <div className="mx-auto flex h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col">
        <div className="flex-1 px-3 py-3 sm:px-4 sm:py-4 text-center">
          <h2 className="pof-preserve-heading-case text-2xl sm:text-3xl font-black mt-1 text-yellow-300 leading-tight">
            {onlineMode
              ? `Reveal for ${localPlayerName || player.name}`
              : `Pass the phone to ${player.name}`}
          </h2>
          <div className="pof-ui-copy mt-2 rounded-[1.5rem] border border-fuchsia-200/50 bg-fuchsia-950/75 px-4 py-3 text-sm sm:text-base font-semibold shadow-[0_8px_20px_rgba(0,0,0,0.28)]">
            {passLine}
          </div>
          {onlineMode && onlinePrivatePromptError && (
            <div className="mt-4 rounded-2xl border border-red-300/30 bg-red-500/10 p-3 text-sm text-red-100">
              {onlinePrivatePromptError}
            </div>
          )}

          <div className="mt-3 mx-auto w-full max-w-[24.25rem] sm:max-w-[26rem]">
            {isPairsRound ? (
              <>
                <DoubleTakeSquareRevealCard
                  cardFace={cardFace}
                  mediaSrc={mediaSrc}
                  isLiar={isImposter}
                  isCountingDown={isCountingDown}
                  countdownValue={countdownValue}
                />
                {cardFace === "front" && (
                  <p
                    className={`mt-3 text-center pof-heading text-xs tracking-[0.28em] ${
                      isImposter ? "text-orange-200" : "text-emerald-200"
                    }`}
                    data-testid="double-take-reveal-label"
                  >
                    {isImposter ? "You're the liar" : "Your picture"}
                  </p>
                )}
              </>
            ) : (
              <div className="[perspective:1200px]" data-testid="themed-prompt-card">
            <motion.div
              animate={{ rotateY: cardFace === "front" ? 180 : 0 }}
              transition={{ duration: 0.75, ease: "easeInOut" }}
              className="relative w-full aspect-[2/3] overflow-visible [transform-style:preserve-3d]"
            >
              <div className="absolute inset-0 overflow-visible rounded-[1.7rem] [backface-visibility:hidden]">
                {cardBackSrc && (
                  <img
                    src={cardBackSrc}
                    alt="Prompt card back"
                    className="absolute inset-0 h-full w-full object-contain object-center drop-shadow-[0_16px_34px_rgba(0,0,0,0.55)]"
                  />
                )}
                {isCountingDown &&
                  typeof countdownValue === "number" &&
                  countdownValue > 0 && (
                    <div className="absolute inset-0 z-20 grid place-items-center">
                      <div className="pof-countdown-digit text-7xl sm:text-8xl text-yellow-300">
                        {countdownValue}
                      </div>
                    </div>
                  )}
              </div>

              <div
                className={`absolute inset-0 overflow-visible rounded-[1.7rem] [backface-visibility:hidden] [transform:rotateY(180deg)] ${showImposterRevealUi ? "shadow-[0_0_42px_rgba(255,94,0,0.62)]" : ""}`}
              >
                {cardFrontSrc && (
                  <img
                    src={cardFrontSrc}
                    alt=""
                    aria-hidden
                    className={`pointer-events-none absolute inset-0 z-0 h-full w-full object-contain object-center ${showImposterRevealUi ? "scale-[1.25]" : ""}`}
                  />
                )}
                {showImposterRevealUi && (
                  <>
                    <div className="pointer-events-none absolute -inset-2 z-[5] rounded-[2rem] border-2 border-orange-300/45 shadow-[inset_0_0_30px_rgba(255,97,24,0.45)]" />
                    <div className="pointer-events-none absolute inset-0 z-[5] rounded-[1.7rem] bg-[radial-gradient(circle_at_50%_90%,rgba(255,150,0,0.38)_0%,rgba(255,70,0,0.24)_35%,rgba(0,0,0,0)_68%)]" />
                    <img
                      src={resolveBundledAssetSrc(
                        CARD_FIRE_FLAME_SOURCES[0] || FLAME_SRC,
                      )}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-4 -left-2 z-[6] h-14 w-14 opacity-95 animate-pulse drop-shadow-[0_0_12px_rgba(255,98,0,0.95)]"
                    />
                    <img
                      src={resolveBundledAssetSrc(
                        CARD_FIRE_FLAME_SOURCES[1] || FLAME_SRC,
                      )}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-4 -right-2 z-[6] h-14 w-14 opacity-95 animate-pulse drop-shadow-[0_0_12px_rgba(255,98,0,0.95)]"
                    />
                    <img
                      src={resolveBundledAssetSrc(
                        CARD_FIRE_FLAME_SOURCES[2] || FLAME_SRC,
                      )}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-3 -right-2 z-[6] h-14 w-14 opacity-90 animate-pulse drop-shadow-[0_0_12px_rgba(255,98,0,0.95)]"
                    />
                    <img
                      src={resolveBundledAssetSrc(
                        CARD_FIRE_FLAME_SOURCES[3] || FLAME_SRC,
                      )}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-3 -left-2 z-[6] h-14 w-14 opacity-90 animate-pulse drop-shadow-[0_0_12px_rgba(255,98,0,0.95)]"
                    />
                    {imposterEmberParticles.map((particle) => (
                      <span
                        key={particle.id}
                        className="pointer-events-none absolute z-[6] rounded-full bg-orange-300/90 shadow-[0_0_8px_rgba(255,143,46,0.95)]"
                        style={{
                          left: particle.left,
                          bottom: "-10%",
                          width: particle.size,
                          height: particle.size,
                          animation: `imposter-ember-rise ${particle.duration} ease-out ${particle.delay} infinite`,
                        }}
                      />
                    ))}
                  </>
                )}
                <div
                  className={`absolute left-[10%] top-[14%] z-10 flex h-[72%] w-[80%] flex-col overflow-hidden text-center text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.85)] ${showImposterRevealUi ? "bg-gradient-to-b from-orange-400/20 via-red-600/12 to-red-950/22" : ""}`}
                >
                  <RoundTypeLogo
                    src={roundTypeLogoSrc}
                    alt={`${round.roundTypeName} logo`}
                    className="mx-auto h-14 w-auto shrink-0 sm:h-16"
                  />
                  <div
                    className={`mt-3 inline-flex items-center justify-center gap-2 rounded-xl border border-fuchsia-200/40 bg-fuchsia-500/35 px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] ${showImposterRevealUi ? "text-orange-100" : "text-cyan-100"}`}
                  >
                    <img
                      src={resolveBundledAssetSrc(
                        showImposterRevealUi
                          ? UI_ICON_BADGE_LIAR_SRC
                          : UI_ICON_MAGNIFIER_FIRE_SRC,
                      )}
                      alt=""
                      aria-hidden="true"
                      className="h-4 w-4 object-contain"
                    />
                    <span>
                      {isPairsRound
                        ? "YOUR CARD"
                        : showImposterRevealUi
                          ? "LIAR CARD"
                          : "YOUR CARD"}
                    </span>
                  </div>
                  {round.mediaPreviewLabel && (
                    <div className="mt-2 text-sm text-white/85">
                      {round.mediaPreviewLabel}
                    </div>
                  )}
                  {resolvedMediaSrc && (
                    <img
                      src={resolvedMediaSrc}
                      alt="Visual clue"
                      className="mt-2 w-full rounded-2xl"
                    />
                  )}
                  <div
                    ref={promptFitContainerRef}
                    className="mt-2 min-h-0 flex-1 overflow-hidden px-1"
                  >
                    <div
                      ref={promptTextRef}
                      className={`pof-preserve-heading-case font-black ${showImposterRevealUi ? "text-yellow-300" : "text-white"}`}
                      style={{
                        fontSize: `${promptFontSize}px`,
                        wordBreak: "normal",
                        overflowWrap: "normal",
                        whiteSpace: "normal",
                        hyphens: "manual",
                        WebkitHyphens: "manual",
                        lineHeight: 1.06,
                      }}
                    >
                      {round.roundTypeId === "boxonfire" &&
                      !String(prompt || "").trim() &&
                      (onlineMode
                        ? Boolean(onlinePrivatePrompt?.isImposter)
                        : isImposter)
                        ? "The box is empty. Invent what is inside."
                        : prompt}
                    </div>
                  </div>
                  {onlineMode && privatePromptLoading && (
                    <div className="mt-3 text-sm text-cyan-100/90">
                      Loading your private prompt...
                    </div>
                  )}
                  <div
                    className={`mt-2 rounded-xl border border-fuchsia-200/40 bg-fuchsia-500/35 px-3 py-2 text-sm font-semibold ${showImposterRevealUi ? "text-orange-100" : "text-white/95"}`}
                  >
                    {isPairsRound
                      ? normalLine
                      : showImposterRevealUi
                        ? `🔥 ${liarLine} 🔥`
                        : normalLine}
                  </div>
                  {bannedWords.length > 0 && (
                    <div className="mt-4 rounded-xl border border-fuchsia-200/40 bg-fuchsia-500/35 px-3 py-2">
                      <div className="pof-ui-copy text-xs font-bold uppercase tracking-[0.2em] text-red-200">
                        Banned Words
                      </div>
                      <div className="pof-ui-copy mt-1 text-sm font-medium text-red-100">
                        {bannedWords.join(" • ")}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
              </div>
            )}
          </div>

          {cardFace === "back" && !readyToReveal && !isCountingDown && (
            <button
              type="button"
              className="pof-btn pof-btn-fire pof-btn-sm pof-focus mt-3"
              data-testid="reveal-ready"
              onClick={startRevealCountdown}
            >
              I&apos;m Ready
            </button>
          )}

          {cardFace === "front" && (
            phaseAdvanceEnabled || !onlineMode || !isLast ? (
            <button
              type="button"
              className="pof-btn pof-btn-blue pof-btn-sm pof-btn-wrap pof-focus mt-3 max-w-full"
              data-testid="reveal-next"
              onClick={onNext}
            >
              <EyeOff className="mr-2 h-5 w-5 inline" />
              {onlineMode
                ? "Hide my prompt"
                : isLast
                  ? "Start one word round"
                  : `Hide & pass to ${players[currentRevealIndex + 1].name}`}
            </button>
            ) : (
              <p className="mt-3 text-center text-sm text-white/75">
                Waiting for the host to continue the round…
              </p>
            )
          )}
        </div>
      </div>
    </TopFrame>
  );
}
function VoicePartyStatusStrip({
  onlineVoiceEnabled,
  onlineVoiceMuted,
  setOnlineVoiceMuted,
  canTalk,
  talkingPlayers = {},
  players = [],
  localPlayerId = "",
  onToggleChat = () => {},
  themeName = "Default",
}) {
  if (!onlineVoiceEnabled) return null;
  const resolvedThemeName = toCanonicalThemeName(themeName || "Default");
  const activeTalkerIds = Object.keys(talkingPlayers).filter((playerId) =>
    Boolean(talkingPlayers[playerId]),
  );
  const activeTalkers = activeTalkerIds
    .map((playerId) => players.find((player) => player.id === playerId))
    .filter(Boolean)
    .slice(0, 4);
  const localTalking = Boolean(localPlayerId && talkingPlayers[localPlayerId]);
  return (
    <GlassPanel className="rounded-[1.4rem] p-3 border-cyan-400/20 bg-cyan-500/10">
      <div className="flex flex-col gap-3">
        <div className="text-sm">
          <div className="font-black text-cyan-100 flex items-center gap-2">
            <Radio className="h-4 w-4" />
            Voice Party Chat
          </div>
          <div className="text-xs text-white/75 mt-1">
            {canTalk
              ? "Live for clue/discussion phases."
              : "Muted automatically while instructions/prompts are on screen."}
          </div>
        </div>
        {activeTalkers.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {activeTalkers.map((player, index) => (
              <div
                key={player.id}
                className="rounded-full border border-emerald-300/50 bg-emerald-400/15 px-2 py-1 flex items-center gap-2"
              >
                <PlayerPersonaAvatar
                  player={player}
                  fallbackIndex={index}
                  sizeClass="h-6 w-6"
                  initialsClass="text-[0.6rem]"
                  themeName={resolvedThemeName}
                />
                <span className="text-xs text-emerald-100">
                  {player.name} talking
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button
            className={`rounded-2xl px-4 py-2 ${
              onlineVoiceMuted
                ? "bg-red-500/25 border border-red-400/40 text-red-100"
                : "bg-emerald-500/20 border border-emerald-400/40 text-emerald-100"
            }`}
            disabled={!canTalk}
            onClick={() => setOnlineVoiceMuted((cur) => !cur)}
          >
            {onlineVoiceMuted ? (
              <MicOff className="mr-2 h-4 w-4" />
            ) : (
              <Mic className="mr-2 h-4 w-4" />
            )}
            {onlineVoiceMuted ? "Unmute Me" : "Mute Me"}
          </Button>
          <div
            className={`text-xs px-3 py-2 rounded-xl border ${
              localTalking
                ? "border-emerald-300/60 bg-emerald-500/20 text-emerald-100"
                : "border-white/10 bg-white/5 text-white/70"
            }`}
          >
            {localTalking ? "You are speaking" : "Voice monitor idle"}
          </div>
          <Button
            className="rounded-2xl px-4 py-2 bg-fuchsia-500/15 border border-fuchsia-300/35 text-fuchsia-100"
            onClick={onToggleChat}
          >
            Open Chat
          </Button>
        </div>
      </div>
    </GlassPanel>
  );
}

function PartyChatDrawer({
  open,
  onClose,
  messages = [],
  inputValue = "",
  onInputChange = () => {},
  onSend = () => {},
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-end p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
        aria-label="Close chat drawer"
      />
      <GlassPanel className="relative w-full max-w-md rounded-[2rem] border-fuchsia-400/25 bg-black/70 p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm uppercase tracking-[0.25em] text-fuchsia-200">
            Party Chat
          </div>
          <Button
            className="rounded-xl bg-white/10 border border-white/15 text-white px-3 py-1"
            onClick={onClose}
          >
            Close
          </Button>
        </div>
        <div className="mt-3 h-64 overflow-y-auto space-y-2 pr-1">
          {messages.length === 0 && (
            <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/70">
              No chat messages yet.
            </div>
          )}
          {messages.map((message) => (
            <div
              key={message.id}
              className="rounded-xl border border-white/10 bg-white/5 p-2"
            >
              <div className="text-xs text-cyan-200 font-semibold">
                {message.playerName}
              </div>
              <div className="text-sm text-white mt-1">{message.text}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <Input
            value={inputValue}
            onChange={(event) => onInputChange(event.target.value)}
            className="rounded-xl bg-white/10 border border-white/15 text-white"
            placeholder="Type a message..."
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onSend();
              }
            }}
          />
          <Button
            className="rounded-xl bg-yellow-300 text-zinc-950 border border-white"
            onClick={onSend}
            disabled={!String(inputValue || "").trim()}
          >
            Send
          </Button>
        </div>
      </GlassPanel>
    </div>
  );
}

function PartySpeakerOverlay({
  onlineMode = false,
  talkingPlayers = {},
  players = [],
  themeName = "Default",
}) {
  if (!onlineMode) return null;
  const activeTalkers = Object.keys(talkingPlayers || {})
    .filter((playerId) => Boolean(talkingPlayers[playerId]))
    .map((playerId) => players.find((player) => player.id === playerId))
    .filter(Boolean)
    .slice(0, 3);
  if (!activeTalkers.length) return null;
  return (
    <div className="pointer-events-none fixed z-50 flex flex-col gap-2 pof-fixed-safe-tl">
      {activeTalkers.map((player, index) => (
        <div
          key={player.id}
          className="flex items-center gap-2 rounded-full border border-emerald-300/70 bg-emerald-500/20 px-2 py-1 shadow-[0_0_18px_rgba(16,185,129,0.9)] animate-pulse"
        >
          <PlayerPersonaAvatar
            player={player}
            fallbackIndex={index}
            themeName={themeName}
            sizeClass="h-7 w-7"
            initialsClass="text-[0.62rem]"
          />
          <span className="text-[0.65rem] uppercase tracking-[0.12em] text-emerald-50">
            Talking
          </span>
        </div>
      ))}
    </div>
  );
}

function DiscussionScreen({
  players,
  round,
  totalRounds,
  onContinue,
  line,
  theme,
  topSlot = null,
  onlineVoiceEnabled = false,
  onlineVoiceMuted = false,
  setOnlineVoiceMuted = () => {},
  canTalk = true,
  submitPending = false,
  talkingPlayers = {},
  localPlayerId = "",
  onToggleChat = () => {},
  phaseAdvanceEnabled = true,
}) {
  return (
    <TopFrame theme={theme}>
      <div className="mx-auto max-w-3xl space-y-6">
        <ScoreStrip
          players={players}
          roundNumber={round.roundNumber}
          totalRounds={totalRounds}
          themeName={theme}
        />
        <VoicePartyStatusStrip
          onlineVoiceEnabled={onlineVoiceEnabled}
          onlineVoiceMuted={onlineVoiceMuted}
          setOnlineVoiceMuted={setOnlineVoiceMuted}
          canTalk={canTalk}
          talkingPlayers={talkingPlayers}
          players={players}
          localPlayerId={localPlayerId}
          onToggleChat={onToggleChat}
          themeName={theme}
        />
        {topSlot}
        <GlassPanel className="rounded-[2.5rem] border-emerald-400/20 bg-black/25 p-8 text-center">
          <Badge className="rounded-full border border-emerald-400/20 bg-emerald-500/20 px-4 py-1.5 text-emerald-100">
            All prompts delivered
          </Badge>
          <div className="mt-4 text-xs uppercase tracking-[0.3em] text-white/50">
            {round.roundTypeName}
          </div>
          <h2 className="mt-3 text-4xl font-black text-yellow-300">
            Discussion
          </h2>
          <div className="mt-8 flex justify-center">
            {phaseAdvanceEnabled ? (
            <button
              type="button"
              className="pof-btn pof-btn-fire pof-btn-wrap pof-focus w-full max-w-[20rem] px-3"
              data-testid="discussion-continue"
              onClick={onContinue}
              disabled={submitPending}
            >
              <SkipForward className="mr-2 inline h-5 w-5" />
              {submitPending ? "Syncing..." : "Finish discussion and vote"}
            </button>
            ) : (
              <p className="text-center text-sm text-white/75">
                Waiting for the host to start voting…
              </p>
            )}
          </div>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}
function VotingScreen({
  players,
  round,
  totalRounds,
  votesByPlayerId,
  setVotesByPlayerId,
  onSubmitVotes,
  line,
  theme,
  onlineMode = false,
  onlinePlayerId = "",
  onlineVoiceEnabled = false,
  onlineVoiceMuted = false,
  setOnlineVoiceMuted = () => {},
  canTalk = true,
  submitPending = false,
  playSfx = () => {},
  talkingPlayers = {},
  onToggleChat = () => {},
  votingPlayerOrder = [],
  canCloseVoting = false,
  onCloseVoting = () => {},
}) {
  const leader = players.find((p) => p.id === round.leaderId);
  const localVoters = useMemo(() => {
    if (Array.isArray(votingPlayerOrder) && votingPlayerOrder.length) {
      const byId = new Map(players.map((player) => [player.id, player]));
      return votingPlayerOrder
        .map((playerId) => byId.get(playerId))
        .filter(Boolean);
    }
    return players.filter((player) => player.id);
  }, [players, votingPlayerOrder]);
  const activeLocalVoter = useMemo(
    () => localVoters.find((player) => !votesByPlayerId[player.id]) || null,
    [localVoters, votesByPlayerId],
  );
  const votersToRender = onlineMode
    ? onlinePlayerId
      ? players.filter((player) => player.id === onlinePlayerId)
      : []
    : activeLocalVoter
      ? [activeLocalVoter]
      : [];
  const localVoteCount = Object.values(votesByPlayerId).filter(Boolean).length;
  const completeCount = onlineMode
    ? Number(round.voteCompletionCount || 0)
    : localVoteCount;
  const voteTargetCount = onlineMode
    ? Math.max(1, Number(round.voteTargetCount || players.length || 1))
    : Math.max(1, players.length || 1);
  const onlineVoteReady = onlineMode
    ? Boolean(onlinePlayerId && votesByPlayerId[onlinePlayerId])
    : false;
  const allComplete = onlineMode
    ? onlineVoteReady
    : players.every((player) => votesByPlayerId[player.id]);
  const canRevealResults = !onlineMode && allComplete;
  const canSubmitOnlineVote = onlineMode && onlineVoteReady;
  const progressValue = Math.max(
    0,
    Math.min(100, (completeCount / voteTargetCount) * 100),
  );
  return (
    <TopFrame theme={theme}>
      <div className="mx-auto max-w-5xl space-y-6">
        <ScoreStrip
          players={players}
          roundNumber={round.roundNumber}
          totalRounds={totalRounds}
          themeName={theme}
        />
        {onlineMode && (
          <VoicePartyStatusStrip
            onlineVoiceEnabled={onlineVoiceEnabled}
            onlineVoiceMuted={onlineVoiceMuted}
            setOnlineVoiceMuted={setOnlineVoiceMuted}
            canTalk={canTalk}
            talkingPlayers={talkingPlayers}
            players={players}
            localPlayerId={onlinePlayerId}
            onToggleChat={onToggleChat}
            themeName={theme}
          />
        )}
        <GlassPanel className="rounded-[2.5rem] p-8 border-fuchsia-400/20 bg-black/25">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.3em] text-white/50">
                {round.roundTypeName}
              </div>
              <h2 className="text-4xl font-black mt-3 text-yellow-300">
                Vote now
              </h2>
              <p className="pof-ui-copy mt-2 text-base">
                {onlineMode ? (
                  "Vote from your own device. Pick one suspect and submit."
                ) : activeLocalVoter ? (
                  <>
                    Pass the phone to{" "}
                    <span className="font-semibold text-cyan-200">
                      {activeLocalVoter.name}
                    </span>
                    .{" "}
                  </>
                ) : (
                  <>All votes are in. Get ready to reveal the results. </>
                )}
              </p>
            </div>
            <GlassPanel className="rounded-[1.75rem] p-4 min-w-[220px] border-cyan-400/20 bg-black/20">
              <div className="text-sm text-white/70">Votes completed</div>
              <div className="text-3xl font-black mt-1 text-yellow-300">
                {completeCount}/{voteTargetCount}
              </div>
              <Progress value={progressValue} className="mt-3" />
            </GlassPanel>
          </div>

          <div className="grid gap-4 mt-8 md:grid-cols-2 xl:grid-cols-3">
            {votersToRender.map((voter) => (
              <GlassPanel
                key={voter.id}
                className="rounded-[1.75rem] p-4 border-white/10 bg-black/20"
              >
                <div className="pof-preserve-heading-case font-black text-lg">{voter.name}</div>
                <div className="pof-ui-muted mt-1 text-sm font-medium">
                  Who do they vote for?
                </div>
                <div className="grid grid-cols-2 gap-2 mt-4">
                  {players
                    .filter((player) => player.id !== voter.id)
                    .map((target) => (
                      <button
                        type="button"
                        key={target.id}
                        data-testid={`vote-for-${target.id}`}
                        className={`pof-chip pof-vote-chip pof-focus ${votesByPlayerId[voter.id] === target.id ? "!border-yellow-300 !bg-yellow-300/90 !text-zinc-950" : ""}`}
                        onClick={() =>
                          setVotesByPlayerId((cur) => {
                            if (
                              round.roundTypeId === "boxonfire" &&
                              cur[voter.id]
                            ) {
                              return cur;
                            }
                            return {
                              ...cur,
                              [voter.id]: target.id,
                            };
                          })
                        }
                        disabled={submitPending}
                      >
                        {target.name}
                      </button>
                    ))}
                </div>
              </GlassPanel>
            ))}
            {!onlineMode && !activeLocalVoter && (
              <GlassPanel className="rounded-[1.75rem] p-5 border-emerald-300/25 bg-emerald-500/10">
                <div className="text-sm uppercase tracking-[0.2em] text-emerald-200">
                  All votes submitted
                </div>
                <div className="mt-2 text-xl font-black text-yellow-200">
                  Reveal the results when ready.
                </div>
              </GlassPanel>
            )}
            {onlineMode && !votersToRender.length && (
              <GlassPanel className="rounded-[1.75rem] p-5 border-cyan-300/25 bg-cyan-500/10">
                <div className="text-sm uppercase tracking-[0.2em] text-cyan-200">
                  Other players are voting
                </div>
                <div className="mt-2 text-base text-white/85">
                  Please wait for your turn to submit your vote.
                </div>
              </GlassPanel>
            )}
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {onlineMode ? (
              <>
                <Button
                  className="rounded-[1.5rem] h-14 px-8 bg-yellow-300 text-zinc-950 border-2 border-white"
                  disabled={!canSubmitOnlineVote || submitPending}
                  onClick={onSubmitVotes}
                >
                  <Vote className="mr-2 h-5 w-5 inline" />
                  {submitPending ? "Submitting vote..." : "Submit my vote"}
                </Button>
                {canCloseVoting ? (
                  <Button
                    type="button"
                    className="rounded-[1.5rem] h-14 px-8 border-2 border-white/40 bg-transparent text-white"
                    disabled={submitPending}
                    onClick={onCloseVoting}
                  >
                    Close voting
                  </Button>
                ) : null}
              </>
            ) : (
              <button
                type="button"
                className="pof-btn pof-btn-fire pof-btn-wrap pof-focus max-w-full px-4"
                data-testid="submit-votes"
                disabled={!canRevealResults || submitPending}
                onClick={onSubmitVotes}
              >
                <Vote className="mr-2 h-5 w-5 inline" />
                Reveal results
              </button>
            )}
          </div>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}
function LiarRevealModularBanter({
  theme,
  personaOnlyMode,
  round,
  liars,
  announcementIndex,
  banterAllowed = true,
}) {
  const plan = useMemo(() => {
    if (
      !banterAllowed ||
      announcementIndex !== 1 ||
      !isIanPosterVoiceTheme(theme)
    ) {
      return null;
    }
    if (liars.length > 1) {
      return planLiarRevealPluralBanter({
        themeName: theme,
        round,
        liars,
        personaOnlyMode,
      });
    }
    if (liars.length === 1) {
      return planLiarRevealSingularBanter({
        themeName: theme,
        round,
        liar: liars[0],
        personaOnlyMode,
      });
    }
    return null;
  }, [banterAllowed, theme, personaOnlyMode, round, liars, announcementIndex]);
  useModularHostBanterQueue({
    plan,
    themeName: theme,
    lineKeyPrefix: "banter-liar-reveal",
  });
  return null;
}

function LiarRevealScreen({
  players,
  round,
  onComplete,
  theme,
  personaOnlyMode = false,
  playSfx = () => {},
  bundledHostBanterAllowed = true,
}) {
  const liars = players.filter((p) => (round.imposterIds || []).includes(p.id));
  const [announcementIndex, setAnnouncementIndex] = useState(0);
  const audioRef = useRef(null);
  const hasCompletedRef = useRef(false);
  const announcementBubbleTextRef = useRef(null);
  const announcementBubbleFitRef = useRef(null);
  const [announcementBubbleFontSize, setAnnouncementBubbleFontSize] =
    useState(34);
  useEffect(() => {
    playSfx(IMPOSTER_ANNOUNCED_SFX_SRC, { volume: 0.72 });
  }, [playSfx]);
  const announcementLines = [
    liars.length > 1 ? "The Liars are......" : "The Liar was......",
    liars.length > 0
      ? `${liars.map((player) => player.name).join(", ")}`
      : "No liar data available.",
    "Hearts pounding. Friendships wobbling. Truth incoming.",
  ];
  const isTalking = announcementIndex < announcementLines.length - 1;
  const finishReveal = useCallback(() => {
    if (hasCompletedRef.current) return;
    hasCompletedRef.current = true;
    try {
      audioRef.current?.pause();
    } catch {}
    onComplete();
  }, [onComplete]);
  useEffect(() => {
    try {
      audioRef.current = new Audio(HEARTBEAT_SFX_SRC);
      audioRef.current.volume = 0.5;
      audioRef.current.play().catch(() => {});
    } catch {}
    return () => {
      try {
        audioRef.current?.pause();
      } catch {}
    };
  }, []);
  useEffect(() => {
    if (announcementIndex >= announcementLines.length - 1) return undefined;
    const timer = setTimeout(() => {
      setAnnouncementIndex((current) =>
        Math.min(current + 1, announcementLines.length - 1),
      );
    }, HOST_DIALOGUE_TIMINGS.liarRevealAdvanceMs);
    return () => clearTimeout(timer);
  }, [announcementIndex, announcementLines.length]);
  useEffect(() => {
    if (announcementIndex < announcementLines.length - 1) return undefined;
    const timer = setTimeout(() => {
      finishReveal();
    }, HOST_DIALOGUE_TIMINGS.liarRevealCompleteMs);
    return () => clearTimeout(timer);
  }, [announcementIndex, announcementLines.length, finishReveal]);
  useLayoutEffect(() => {
    const nextSize = fitTextToBubble(
      announcementBubbleTextRef.current,
      announcementBubbleFitRef.current,
      {
        maxSize: 34,
        minSize: 14,
        lineHeight: 1.1,
      },
    );
    setAnnouncementBubbleFontSize((current) =>
      current === nextSize ? current : nextSize,
    );
  }, [announcementIndex, announcementLines]);
  function advanceAnnouncementLine() {
    if (announcementIndex >= announcementLines.length - 1) {
      finishReveal();
      return;
    }
    setAnnouncementIndex((current) =>
      Math.min(current + 1, announcementLines.length - 1),
    );
  }
  return (
    <TopFrame theme={theme} allowScroll>
      <LiarRevealModularBanter
        theme={theme}
        personaOnlyMode={personaOnlyMode}
        round={round}
        liars={liars}
        announcementIndex={announcementIndex}
        banterAllowed={bundledHostBanterAllowed}
      />
      <div className="mx-auto flex w-full max-w-3xl flex-col py-2">
        <GlassPanel className="relative overflow-visible rounded-[2.5rem] border-red-400/25 bg-black/35 p-5 sm:p-7 text-center">
          <div className="absolute inset-0 animate-pulse bg-[radial-gradient(circle,_rgba(255,0,80,0.16)_0%,_rgba(255,0,80,0.08)_35%,_transparent_70%)]" />
          <div className="relative z-10">
            <div className="text-xs uppercase tracking-[0.35em] text-white/50">
              Final accusation
            </div>
            <div className="relative mx-auto mt-3 w-full max-w-xl">
              <ThemeHostVisual
                themeName={theme}
                isTalking={isTalking}
                alt="host"
                className="pointer-events-none mx-auto mb-3 h-28 w-24 object-contain sm:h-32 sm:w-28"
              />
              <motion.div
                key={`liar-announce-${announcementIndex}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="text-white"
              >
                <div
                  ref={announcementBubbleFitRef}
                  className="relative mx-auto flex w-full max-w-lg flex-col items-center justify-center overflow-hidden rounded-[2rem] border-2 border-red-300/70 bg-[#2a0f2e] px-4 py-4 shadow-[0_12px_24px_rgba(0,0,0,0.42)]"
                >
                  <p
                    ref={announcementBubbleTextRef}
                    className="pof-host-dialogue w-full text-center text-red-100"
                    style={{
                      fontSize: `${announcementBubbleFontSize}px`,
                      lineHeight: 1.12,
                      whiteSpace: "normal",
                      wordBreak: "normal",
                      overflowWrap: "break-word",
                      hyphens: "manual",
                      WebkitHyphens: "manual",
                    }}
                  >
                    {
                      announcementLines[
                        Math.min(
                          announcementIndex,
                          announcementLines.length - 1,
                        )
                      ]
                    }
                  </p>
                  {announcementIndex >= 1 && liars.length > 0 && (
                    <div className="mt-3 flex w-full flex-col items-center gap-2">
                      {liars.map((player, liarIndex) => (
                        <div
                          key={player.id}
                          className="inline-flex max-w-full items-center gap-2 rounded-full border border-red-300/35 bg-red-500/15 px-3 py-1.5"
                        >
                          <PlayerPersonaAvatar
                            player={player}
                            fallbackIndex={liarIndex}
                            sizeClass="h-8 w-8"
                            initialsClass="text-[0.55rem]"
                            themeName={theme}
                          />
                          <span className="pof-heading truncate text-sm text-yellow-200 sm:text-base">
                            {player.name}
                          </span>
                          <img
                            src={resolveBundledAssetSrc(UI_ICON_BADGE_LIAR_SRC)}
                            alt=""
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0 object-contain"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                className="pof-btn pof-btn-pink pof-btn-sm pof-btn-wrap pof-focus max-w-full px-5"
                onClick={advanceAnnouncementLine}
              >
                {announcementIndex >= announcementLines.length - 1
                  ? "Continue"
                  : "Next"}
              </button>
            </div>
            {announcementIndex >= announcementLines.length - 1 && (
              <DoubleTakePairsRevealPanel round={round} className="relative z-10 mt-4" />
            )}
          </div>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}
function ResultsScreen({
  players,
  round,
  totalRounds,
  tally,
  roundGains,
  roundBreakdown,
  imposterCaught,
  onNextRound,
  onEndGame,
  resultLine,
  theme,
  bundledHostBanterAllowed = true,
  gallery = null,
}) {
  const [resultsStage, setResultsStage] = useState("summary");
  const lastRound = round.roundNumber >= totalRounds;
  const rankedPlayers = [...players].sort((a, b) => b.score - a.score);
  const sortedVoteRows = [...players].sort(
    (a, b) => (tally?.[b.id] || 0) - (tally?.[a.id] || 0),
  );
  const ctaLabel =
    resultsStage === "summary"
      ? "Show round details"
      : resultsStage === "details"
        ? "Show leaderboard"
        : lastRound
          ? "View final winner"
          : "Start next round";

  useEffect(() => {
    setResultsStage("summary");
  }, [round.id, round.roundNumber]);

  function handleResultsAction() {
    if (resultsStage === "summary") {
      setResultsStage("details");
      return;
    }
    if (resultsStage === "details") {
      setResultsStage("leaderboard");
      return;
    }
    if (lastRound) {
      onEndGame();
      return;
    }
    onNextRound();
  }

  return (
    <TopFrame theme={theme} allowScroll={resultsStage !== "details"}>
      <div
        className="mx-auto flex w-full max-w-5xl flex-col"
        data-testid="results-screen-root"
      >
        <GlassPanel className="rounded-[2.3rem] border-white/15 bg-black/25 p-4 sm:p-6">
          {resultsStage === "summary" ? (
            <div className="flex flex-col">
              {gallery}
              <div className="text-center">
                <h2 className="text-3xl leading-tight sm:text-4xl font-black text-[#ff7d87] [text-shadow:0_4px_16px_rgba(0,0,0,0.45)]">
                  🔥 WHO WAS THE LIAR? 🔥
                </h2>
                <div
                  className={`mt-2 text-2xl sm:text-3xl font-black tracking-tight ${imposterCaught ? "text-yellow-300" : "text-fuchsia-400"}`}
                  data-testid={imposterCaught ? "results-liar-caught" : "results-liar-escaped"}
                >
                  {round.roundTypeId === "boxonfire" &&
                  (round.imposterIds || []).length > 1
                    ? imposterCaught
                      ? "THE LIARS WERE CAUGHT 😤"
                      : "THE LIARS ESCAPED 😈"
                    : imposterCaught
                      ? "THE LIAR WAS CAUGHT 😤"
                      : "THE LIAR ESCAPED 😈"}
                </div>
                {round.roundTypeId === "boxonfire" && (
                  <div className="mt-1 text-sm font-black uppercase tracking-[0.14em] text-white/80">
                    {(round.imposterIds || []).length === 1
                      ? "1 liar this round"
                      : `${(round.imposterIds || []).length} liars this round`}
                  </div>
                )}
                {(round.departedPlayers || []).some((player) =>
                  (round.imposterIds || []).includes(player.id),
                ) && (
                  <p className="mx-auto mt-2 max-w-3xl text-sm font-semibold text-white/75">
                    Left the round:{" "}
                    {(round.departedPlayers || [])
                      .filter((player) =>
                        (round.imposterIds || []).includes(player.id),
                      )
                      .map((player) => player.name)
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                )}
                <p className="mx-auto mt-2 max-w-3xl text-sm sm:text-base font-semibold text-white/75">
                  {resultLine}
                </p>
                <ResultsBanterSubtitle
                  themeName={theme}
                  round={round}
                  imposterCaught={imposterCaught}
                  banterAllowed={bundledHostBanterAllowed}
                />
              </div>
              <DoubleTakePairsRevealPanel round={round} className="mt-4" />
              <div className="mt-4 grid gap-2 content-start sm:grid-cols-2 lg:grid-cols-3">
                {players.map((player, index) => {
                  const isLiar = (round.imposterIds || []).includes(player.id);
                  const breakdown = roundBreakdown?.[player.id] || {
                    voteHit: 0,
                    liarSurvived: 0,
                  };
                  const roundGain = roundGains?.[player.id] || 0;
                  const centeredOnSm =
                    players.length % 2 === 1 && index === players.length - 1;
                  const centeredOnLg =
                    players.length % 3 === 1 && index === players.length - 1;
                  return (
                    <div
                      key={player.id}
                      className={`relative rounded-[1.2rem] border p-3 text-center transition-all duration-300 ${
                        isLiar
                          ? "border-red-300/75 bg-gradient-to-b from-red-500/12 to-white/5 shadow-[0_0_22px_rgba(255,62,62,0.55)]"
                          : "border-white/10 bg-white/5"
                      } ${centeredOnSm ? "sm:col-span-2 sm:mx-auto sm:w-full sm:max-w-[22rem] lg:col-span-1 lg:max-w-none" : ""} ${centeredOnLg ? "lg:col-start-2" : ""}`}
                    >
                      {isLiar && (
                        <div className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full border border-red-200/70 bg-red-500 px-2.5 py-0.5 text-[0.6rem] font-black uppercase tracking-[0.1em] text-white">
                          🔥 The Liar
                        </div>
                      )}
                      <div className="flex items-center justify-center gap-2">
                        <PlayerPersonaAvatar
                          player={player}
                          fallbackIndex={index}
                          sizeClass="h-8 w-8"
                          initialsClass="text-[0.58rem]"
                          themeName={theme}
                        />
                        <div
                          className={`pof-preserve-heading-case text-lg sm:text-xl font-black leading-tight ${isLiar ? "text-[#ffc0ab]" : "text-white"}`}
                        >
                          {player.name}
                        </div>
                      </div>
                      <div className="mt-1.5 text-base sm:text-lg font-black uppercase leading-none text-cyan-200">
                        {`${roundGain >= 0 ? "+" : ""}${roundGain} THIS ROUND`}
                      </div>
                      <div className="mt-1 text-[0.62rem] font-bold uppercase leading-tight text-white/65">
                        {`VOTE HIT +${breakdown.voteHit} • LIAR SURVIVED +${breakdown.liarSurvived}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : resultsStage === "details" ? (
            <div className="grid content-start grid-cols-1 gap-2">
              <GlassPanel className="rounded-[1.2rem] border border-white/10 bg-black/25 p-2.5 text-center">
                <div className="text-xs font-black uppercase tracking-[0.14em] text-white/55">
                  Scoring Rules
                </div>
                <div className="mx-auto mt-1 max-w-3xl text-[0.82rem] sm:text-sm font-black uppercase leading-tight text-cyan-100">
                  Correct liar vote: +1 point. Liar survives: +2 points to that
                  liar.
                </div>
              </GlassPanel>

              <GlassPanel className="rounded-[1.2rem] border border-white/10 bg-black/25 p-2.5">
                <div className="text-center text-sm font-black uppercase tracking-[0.14em] text-white/65">
                  Vote Tally
                </div>
                <div className="mt-1.5 space-y-1.5">
                  {sortedVoteRows.map((player) => {
                    const votes = tally?.[player.id] || 0;
                    const voteLabel = `${votes} ${votes === 1 ? "VOTE" : "VOTES"}`;
                    return (
                      <div
                        key={player.id}
                        className="flex items-center justify-between rounded-[0.9rem] border border-white/10 bg-white/5 px-3 py-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <PlayerPersonaAvatar
                            player={player}
                            fallbackIndex={players.findIndex(
                              (entry) => entry.id === player.id,
                            )}
                            sizeClass="h-7 w-7"
                            initialsClass="text-[0.5rem]"
                            themeName={theme}
                          />
                          <div className="pof-preserve-heading-case text-sm font-black text-white">
                            {player.name}
                          </div>
                        </div>
                        <div className="rounded-full border border-white/15 bg-white/15 px-3 py-1 text-xs font-black uppercase text-white/90">
                          {voteLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassPanel>
            </div>
          ) : (
            <GlassPanel className="rounded-[1.2rem] border border-yellow-300/20 bg-black/25 p-3 sm:p-4">
              <div className="flex items-center gap-3 text-yellow-200">
                <Trophy className="h-5 w-5" />
                <div className="text-xl font-black uppercase tracking-[0.06em]">
                  Scoreboard
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {rankedPlayers.map((player, index) => (
                  <div
                    key={player.id}
                    className="rounded-[0.95rem] border border-white/12 bg-white/5 px-3 py-2"
                  >
                    <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                      <div className="flex items-center gap-3">
                        <PlayerPersonaAvatar
                          player={player}
                          fallbackIndex={index}
                          sizeClass="h-10 w-10"
                          initialsClass="text-[0.65rem]"
                          themeName={theme}
                        />
                        <div>
                          <div className="text-[0.7rem] sm:text-xs font-black uppercase tracking-[0.08em] text-white/55">{`Place ${index + 1}`}</div>
                          <div className="pof-preserve-heading-case mt-0.5 text-lg sm:text-xl font-black leading-tight text-white">
                            {player.name}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl sm:text-3xl font-black leading-none text-white">
                          {player.score}
                        </div>
                        <div className="mt-0.5 text-[0.7rem] sm:text-xs font-black uppercase leading-tight text-cyan-200">
                          {`${(roundGains?.[player.id] || 0) >= 0 ? "+" : ""}${roundGains?.[player.id] || 0} THIS ROUND`}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </GlassPanel>
          )}

          <div className="mt-4">
            <Button
              className="h-14 w-full rounded-[1.5rem] border-2 border-white bg-yellow-300 text-zinc-950"
              onClick={handleResultsAction}
            >
              {resultsStage !== "leaderboard" ? (
                <SkipForward className="mr-2 inline h-5 w-5" />
              ) : lastRound ? (
                <Trophy className="mr-2 inline h-5 w-5" />
              ) : (
                <TimerReset className="mr-2 inline h-5 w-5" />
              )}
              {ctaLabel}
            </Button>
          </div>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}
function FinalScreen({
  players,
  onRestart,
  line,
  theme,
  unlockToast = false,
  bundledHostBanterAllowed = true,
}) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  const winner = ranked[0];
  return (
    <TopFrame theme={theme}>
      {unlockToast ? (
        <div
          className="fixed bottom-6 left-1/2 z-[130] w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 rounded-2xl border border-emerald-300/45 bg-emerald-500/20 px-4 py-3 text-center shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
          data-testid="card-style-unlock-toast"
        >
          <div className="pof-heading text-sm text-emerald-100">
            New card style unlocked!
          </div>
        </div>
      ) : null}
      <div className="mx-auto max-w-4xl space-y-6">
        <GlassPanel className="rounded-[2.5rem] border-yellow-300/20 bg-black/25 p-8 text-center">
          <div className="text-xs uppercase tracking-[0.3em] text-white/50">
            Match complete
          </div>
          <h2 className="pof-preserve-heading-case mt-3 text-5xl font-black text-yellow-300">
            Winner: {winner?.name}
          </h2>
          <FinalWrapHostBanter
            themeName={theme}
            winnerName={winner?.name || ""}
            banterAllowed={bundledHostBanterAllowed}
          />
          <p className="mt-3 text-white/75">{line}</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {ranked.map((player, index) => (
              <GlassPanel
                key={player.id}
                className="rounded-[1.75rem] border-white/10 bg-black/20 p-5"
              >
                <div className="mx-auto flex w-fit items-center gap-2">
                  <PlayerPersonaAvatar
                    player={player}
                    fallbackIndex={index}
                    sizeClass="h-9 w-9"
                    initialsClass="text-[0.6rem]"
                  />
                  <div className="text-sm text-white/55">{`Place ${index + 1}`}</div>
                </div>
                <div className="pof-preserve-heading-case mt-2 text-2xl font-black">{player.name}</div>
                <div className="mt-3 text-4xl font-black">{player.score}</div>
              </GlassPanel>
            ))}
          </div>
          <Button
            className="mt-8 h-14 rounded-[1.5rem] border-2 border-white bg-yellow-300 px-8 text-zinc-950"
            onClick={onRestart}
          >
            <Star className="mr-2 inline h-5 w-5" />
            New match
          </Button>
        </GlassPanel>
      </div>
    </TopFrame>
  );
}

function ThemeCardStylePicker({
  themeName,
  selectedStyle,
  onSelectStyle,
  unlockedAltKeys = [],
  labelClassName = "text-white/80",
}) {
  const altUnlocked = isAltCardStyleUnlocked(themeName, unlockedAltKeys);
  const activeStyle = normalizeThemeCardStyle(selectedStyle);
  const pickStyle = (style) => {
    if (
      style === THEME_CARD_STYLE_ALT &&
      !isAltCardStyleUnlocked(themeName, unlockedAltKeys)
    ) {
      return;
    }
    onSelectStyle(normalizeThemeCardStyle(style));
  };
  return (
    <div
      className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3"
      data-testid="theme-card-style-picker"
    >
      <Label className={`text-xs uppercase tracking-[0.2em] ${labelClassName}`}>
        Card style
      </Label>
      <p className="mt-1 text-xs text-white/60">
        Classic is the default look. Alt unlocks after you finish a full game
        with this theme.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[THEME_CARD_STYLE_CLASSIC, THEME_CARD_STYLE_ALT].map((style) => {
          const isAlt = style === THEME_CARD_STYLE_ALT;
          const locked = isAlt && !altUnlocked;
          const selected = activeStyle === style;
          return (
            <button
              key={style}
              type="button"
              data-testid={`theme-card-style-${style}${locked ? "-locked" : ""}`}
              disabled={locked}
              className={`rounded-2xl border px-3 py-3 text-left transition ${
                selected
                  ? "border-yellow-300/70 bg-yellow-400/20 text-yellow-100"
                  : "border-white/15 bg-black/20 text-white/85"
              } ${locked ? "cursor-not-allowed opacity-55" : "hover:border-cyan-300/40"}`}
              onClick={() => pickStyle(style)}
            >
              <div className="pof-heading text-sm">
                {THEME_CARD_STYLE_LABELS[style]}
              </div>
              {locked ? (
                <div className="mt-1 text-[0.65rem] text-white/50">
                  Finish a game to unlock
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function cloneOnlineLobbySettingsTemplate({
  themeName = "Default",
  winCondition = "rounds",
  pointsToWin = 15,
  roundsPerPlayer = 1,
  themeCardStyle = THEME_CARD_STYLE_CLASSIC,
  maxPlayers = MAX_PLAYERS,
} = {}) {
  const normalizedThemeName = toCanonicalThemeName(themeName || "Default");
  return {
    themeName: normalizedThemeName,
    mode: "classic",
    winCondition: winCondition === "points" ? "points" : "rounds",
    pointsToWin: Number.isFinite(Number(pointsToWin))
      ? Number(pointsToWin)
      : 15,
    roundsPerPlayer: Number.isFinite(Number(roundsPerPlayer))
      ? Number(roundsPerPlayer)
      : 1,
    themeCardStyle: normalizeThemeCardStyle(themeCardStyle),
    maxPlayers: Math.max(
      MIN_PLAYERS,
      Math.min(MAX_PLAYERS, Number(maxPlayers) || MAX_PLAYERS),
    ),
  };
}

function unlockThemePackIds(currentPackIds = [], packId = "") {
  const next = new Set(normalizeUnlockedThemePackIds(currentPackIds));
  if (packId) next.add(packId);
  return [...next];
}

function redeemThemePackIds(currentPackIds = [], rawCode = "") {
  const current = normalizeUnlockedThemePackIds(currentPackIds);
  const offer = getThemePackRedeemOffer(rawCode);
  if (!offer) {
    return {
      status: "invalid-code",
      offer: null,
      newlyUnlockedPackIds: [],
      nextPackIds: current,
    };
  }
  const unlocked = new Set(current);
  const redeemablePackIds = (offer.packIds || []).filter(
    (packId) => !unlocked.has(packId),
  );
  if (!redeemablePackIds.length) {
    return {
      status: "already-unlocked",
      offer,
      newlyUnlockedPackIds: [],
      nextPackIds: current,
    };
  }
  return {
    status: "unlocked",
    offer,
    newlyUnlockedPackIds: redeemablePackIds,
    nextPackIds: normalizeUnlockedThemePackIds([
      ...current,
      ...redeemablePackIds,
    ]),
  };
}

function SettingsToggleRow({
  title,
  description,
  checked,
  onCheckedChange,
  testId = "",
}) {
  return (
    <div
      className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5"
      data-testid={testId || undefined}
    >
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1 text-left">
          <div className="pof-heading text-lg text-white">{title}</div>
          {description ? (
            <p className="pof-desc mt-1 text-sm text-white/65">{description}</p>
          ) : null}
        </div>
        <div className="pof-settings-toggle-col">
          <Switch checked={checked} onCheckedChange={onCheckedChange} />
        </div>
      </div>
    </div>
  );
}

function ReducedMotionSettingsRow() {
  const [mode, setMode] = useState(() => readStoredReducedMotionMode());
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5">
      <div className="pof-heading text-lg text-white">Reduced motion</div>
      <p className="pof-desc mt-1 text-sm text-white/75">
        Follow your device, always reduce motion, or keep animations on.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[
          ['system', 'Match device'],
          ['on', 'Reduce'],
          ['off', 'Allow'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`min-h-11 rounded-full px-4 py-2 text-sm font-black ${
              mode === value ? 'bg-yellow-300 text-zinc-950' : 'bg-white/10 text-white'
            }`}
            onClick={() => setMode(storeReducedMotionMode(value))}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function SettingsSliderRow({ title, description, value, onChange, suffix }) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 text-left">
          <div className="pof-heading text-lg text-white">{title}</div>
          {description ? (
            <p className="pof-desc mt-1 text-sm text-white/65">{description}</p>
          ) : null}
        </div>
        {suffix ? (
          <div className="pof-settings-toggle-col pof-desc text-sm text-white/70">
            {suffix}
          </div>
        ) : (
          <div className="pof-settings-toggle-col" aria-hidden="true" />
        )}
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={onChange}
        className="pof-range mt-3 w-full"
      />
    </div>
  );
}

function SettingsScreen({
  onBack,
  premiumEnabled,
  setPremiumEnabled,
  audioSettings,
  setAudioSettings,
  hostCommentaryEnabled,
  setHostCommentaryEnabled,
  theme,
  picturePackManifests,
  enabledPicturePacks,
  setEnabledPicturePacks,
  picturePackWeights,
  setPicturePackWeights,
  enabledPictureReleaseChannels,
  setEnabledPictureReleaseChannels,
  releaseChannelSummary,
  allCategories = [],
  enabledCategories = {},
  onToggleCategory = () => {},
  defaultTab = "general",
  contentPacks = null,
  onReportBug = () => {},
  cloudSignedIn = false,
  onDeleteAccount = () => {},
  pictureDlcManifests = [],
}) {
  const [effectsEnabled, setEffectsEnabled] = useState(true);
  const [largeText, setLargeText] = useState(false);
  const [gameSourceMode, setGameSourceMode] = useState(() => readGameSourceMode());
  const [showGameSourceControls, setShowGameSourceControls] = useState(() =>
    canShowGameSourceControls(),
  );
  const [activeTab, setActiveTab] = useState(
    defaultTab === "downloads"
      ? "downloads"
      : defaultTab === "categories"
        ? "categories"
        : "general",
  );
  useEffect(() => {
    setActiveTab(
      defaultTab === "downloads"
        ? "downloads"
        : defaultTab === "categories"
          ? "categories"
          : "general",
    );
  }, [defaultTab]);
  useEffect(() => {
    const refreshDevTools = () => setShowGameSourceControls(canShowGameSourceControls());
    refreshDevTools();
    window.addEventListener('pof-native-host-ready', refreshDevTools);
    window.addEventListener('storage', refreshDevTools);
    return () => {
      window.removeEventListener('pof-native-host-ready', refreshDevTools);
      window.removeEventListener('storage', refreshDevTools);
    };
  }, []);
  const categoryRows = useMemo(
    () =>
      (Array.isArray(allCategories) ? allCategories : []).map((category) => ({
        ...category,
        iconSrc: category.iconSrc || getCategoryIconSrc(category.id),
      })),
    [allCategories],
  );
  const creditItems = buildSettingsCreditItems([...(pictureDlcManifests || []), ...MASHUP_LAYER_MANIFESTS], [
    {
      name: "Pexels",
      blurb: "Royalty-free photo provider used by the picture-pack importer.",
      url: "https://www.pexels.com/",
    },
    {
      name: "Pixabay",
      blurb: "Royalty-free media provider used by the picture-pack importer.",
      url: "https://pixabay.com/",
    },
    {
      name: "OpenAI",
      blurb: "AI services used in experimental gameplay workflows.",
      url: "https://openai.com/",
    },
    {
      name: "Anthropic",
      blurb: "AI services used in experimental gameplay workflows.",
      url: "https://www.anthropic.com/",
    },
  ]);
  return (
    <TopFrame theme={theme} allowScroll>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex justify-between items-center gap-4">
          <Button
            className="rounded-[1.4rem] bg-white/5 border border-white/10 px-4 py-2 text-white"
            onClick={onBack}
          >
            Back
          </Button>
          <div className="flex-1 text-center">
            <div className="pof-heading text-sm text-cyan-200/90">Settings</div>
            <p className="pof-desc mt-1 text-sm text-white/70">
              UI and app behaviour options live here.
            </p>
          </div>
          <div className="w-[72px]" />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            className={`rounded-xl px-4 py-2 text-xs font-black uppercase tracking-[0.12em] ${activeTab === "general" ? "border border-cyan-300/35 bg-cyan-500/20 text-cyan-100" : "border border-white/10 bg-white/5 text-white/80"}`}
            onClick={() => setActiveTab("general")}
          >
            General
          </Button>
          <Button
            className={`rounded-xl px-4 py-2 text-xs font-black uppercase tracking-[0.12em] ${activeTab === "categories" ? "border border-fuchsia-300/35 bg-fuchsia-500/20 text-fuchsia-100" : "border border-white/10 bg-white/5 text-white/80"}`}
            onClick={() => setActiveTab("categories")}
          >
            Categories
          </Button>
          <Button
            className={`rounded-xl px-4 py-2 text-xs font-black uppercase tracking-[0.12em] ${activeTab === "downloads" ? "border border-yellow-300/35 bg-yellow-500/20 text-yellow-100" : "border border-white/10 bg-white/5 text-white/80"}`}
            onClick={() => setActiveTab("downloads")}
          >
            Downloads
          </Button>
        </div>
        {activeTab === "downloads" && contentPacks ? (
          <ContentPackSettingsPanel
            packs={contentPacks.downloadablePacks}
            installedPackIds={contentPacks.installedPackIds}
            downloadByPackId={contentPacks.downloadByPackId}
            onDownload={contentPacks.downloadPack}
            onDelete={contentPacks.deletePack}
            onRetry={contentPacks.retryPack}
            onOpenDownloadOffer={contentPacks.reopenPrompt}
            missingPackCount={contentPacks.missingPacks.length}
            isNativeBridge={contentPacks.isNativeBridge}
          />
        ) : null}
        {activeTab === "categories" ? (
          <GlassPanel className="rounded-[2.2rem] p-5 border-fuchsia-300/25 bg-black/25">
            <div className="text-xs uppercase tracking-[0.3em] text-fuchsia-200/90">
              Category Edit
            </div>
            <div className="mt-2 text-sm text-white/80">
              Click on a Category logo to Disable/Enable it.
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {categoryRows.map((category) => {
                const enabled = enabledCategories[category.id] !== false;
                return (
                  <button
                    key={category.id}
                    type="button"
                    className={`relative overflow-hidden rounded-2xl border p-2 transition ${enabled ? "border-white/20 bg-white/10" : "border-white/10 bg-white/5"}`}
                    onClick={() => onToggleCategory(category.id)}
                    aria-label={`Toggle ${category.name}`}
                  >
                    {category.iconSrc ? (
                      <ThemeArt
                        src={category.iconSrc}
                        alt={category.name}
                        className="h-20 w-full rounded-xl object-contain"
                      />
                    ) : (
                      <div className="grid h-20 w-full place-items-center text-lg">
                        {category.emoji || "🎲"}
                      </div>
                    )}
                    {!enabled && (
                      <div className="absolute inset-0 bg-slate-700/65" />
                    )}
                  </button>
                );
              })}
            </div>
          </GlassPanel>
        ) : activeTab === "general" ? (
          <GlassPanel className="rounded-[2.5rem] p-8 border-cyan-400/20 bg-black/25 space-y-5">
            <div
              className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-center"
              data-testid="pof-settings-build-stamp"
            >
              <div className="pof-label text-xs uppercase tracking-[0.16em] text-cyan-200/80">
                Build info
              </div>
              <p className="pof-body mt-1 text-sm text-white/85">
                {formatHomeBuildStampLine()}
              </p>
              {formatNativeShellBuildLabel() ? (
                <p className="pof-body mt-1 text-xs text-white/60">
                  {formatNativeShellBuildLabel()}
                </p>
              ) : null}
              {showGameSourceControls ? (
                <div className="mt-3 text-left">
                  <label
                    htmlFor="pof-game-source-mode"
                    className="pof-label block text-xs uppercase tracking-[0.14em] text-cyan-200/80"
                  >
                    Game source
                  </label>
                  <select
                    id="pof-game-source-mode"
                    value={gameSourceMode}
                    onChange={(event) => {
                      const next = writeGameSourceMode(event.target.value);
                      setGameSourceMode(next);
                    }}
                    className="mt-2 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
                  >
                    {GAME_SOURCE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value} className="text-black">
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <p className="pof-body mt-2 text-xs text-white/55">
                    Auto picks the newest compatible copy (live, cached offline, or APK bundled).
                    Debug APK builds default to bundled when set to Auto.
                  </p>
                </div>
              ) : null}
            </div>
            <SettingsToggleRow
              title="Premium Mode Toggle"
              description="Prototype switch for premium/admin features."
              checked={premiumEnabled}
              onCheckedChange={setPremiumEnabled}
            />
            <SettingsToggleRow
              title="Background Music"
              description="Menu vocal and in-game instrumental tracks."
              checked={audioSettings.musicEnabled}
              onCheckedChange={(next) =>
                setAudioSettings((cur) => ({ ...cur, musicEnabled: next }))
              }
            />
            <SettingsSliderRow
              title="Music Volume"
              description="Loudness for menu and in-game music."
              suffix={`${audioSettings.musicVol ?? 60}%`}
              value={audioSettings.musicVol ?? 60}
              onChange={(event) =>
                setAudioSettings((cur) => ({
                  ...cur,
                  musicVol: Number(event.target.value),
                }))
              }
            />
            <SettingsToggleRow
              title="Sound Effects"
              description="Fire, card flip, liar, and ByteBlitz cue SFX."
              checked={audioSettings.sfxEnabled}
              onCheckedChange={(next) =>
                setAudioSettings((cur) => ({ ...cur, sfxEnabled: next }))
              }
            />
            <SettingsSliderRow
              title="SFX Volume"
              description="Loudness for sound effects."
              suffix={`${audioSettings.sfxVol ?? 80}%`}
              value={audioSettings.sfxVol ?? 80}
              onChange={(event) =>
                setAudioSettings((cur) => ({
                  ...cur,
                  sfxVol: Number(event.target.value),
                }))
              }
            />
            <SettingsToggleRow
              title="Haptics"
              description="Vibration on taps and timed selections."
              checked={audioSettings.hapticsEnabled !== false}
              onCheckedChange={(next) =>
                setAudioSettings((cur) => ({ ...cur, hapticsEnabled: next }))
              }
            />
            <SettingsToggleRow
              title="Voice chat (online)"
              description="Off until you switch it on. Text chat still works."
              checked={audioSettings.voiceChatEnabled === true}
              onCheckedChange={(next) =>
                setAudioSettings((cur) => ({ ...cur, voiceChatEnabled: next }))
              }
            />
            <ReducedMotionSettingsRow />
            <SettingsToggleRow
              title="IAN HOST COMMENTARY"
              description="When off, Ian’s voice lines stay silent. Music, sound effects, and party voice chat are unchanged. You’ll still see on-screen text."
              checked={hostCommentaryEnabled !== false}
              onCheckedChange={(next) => setHostCommentaryEnabled(next)}
              testId="settings-host-commentary-toggle"
            />
            <SettingsToggleRow
              title="Visual Effects"
              description="Motion, glows, and extra juice."
              checked={effectsEnabled}
              onCheckedChange={setEffectsEnabled}
            />
            <SettingsToggleRow
              title="Large Text"
              description="Accessibility-focused sizing option placeholder."
              checked={largeText}
              onCheckedChange={setLargeText}
            />
            <div className="rounded-[1.75rem] border border-rose-400/25 bg-rose-500/10 p-5">
              <div className="font-black text-lg text-rose-100">Support</div>
              <p className="pof-ui-copy mt-2 text-sm text-white/80">
                Something broken? Send a report with diagnostics and an optional
                screenshot.
              </p>
              <Button
                type="button"
                className="mt-4 w-full rounded-2xl border border-rose-200/40 bg-rose-500/20 px-4 py-3 text-sm font-bold text-rose-50"
                onClick={onReportBug}
                data-testid="settings-report-bug"
              >
                <Bug className="mr-2 inline h-4 w-4" />
                Report a bug
              </Button>
            </div>
            <div className="rounded-[1.75rem] border border-cyan-400/25 bg-cyan-500/10 p-5">
              <div className="font-black text-lg text-cyan-100">
                Picture Release Channels
              </div>
              <div className="text-sm text-white/70 mt-1">
                Toggle base vs DLC channels without touching per-pack switches.
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {Object.keys(releaseChannelSummary).map((channel) => (
                  <div
                    key={channel}
                    className="rounded-xl border border-white/10 bg-black/20 p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1 text-left">
                        <div className="pof-heading text-xs text-white">
                          {channel}
                        </div>
                        <p className="pof-desc text-xs text-white/55">
                          {releaseChannelSummary[channel]} packs
                        </p>
                      </div>
                      <div className="pof-settings-toggle-col">
                        <Switch
                          checked={enabledPictureReleaseChannels[channel] !== false}
                          onCheckedChange={(next) =>
                            setEnabledPictureReleaseChannels((cur) => ({
                              ...cur,
                              [channel]: next,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-[1.75rem] border border-fuchsia-400/25 bg-fuchsia-500/10 p-5">
              <div className="font-black text-lg text-yellow-300">
                Picture Pack Controls
              </div>
              <div className="text-sm text-white/70 mt-1">
                Enable packs and set weights to control round frequency.
              </div>
              <div className="mt-4 space-y-3">
                {picturePackManifests.map((manifest) => {
                  const enabled = enabledPicturePacks[manifest.id] !== false;
                  const weight = picturePackWeights[manifest.id] ?? 1;
                  return (
                    <div
                      key={manifest.id}
                      className="rounded-xl border border-white/10 bg-black/20 p-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1 text-left">
                          <div className="pof-heading text-sm text-white">
                            {manifest.label}
                          </div>
                          <p className="pof-desc text-xs text-white/55">
                            {manifest.id} • {manifest.releaseChannel}
                          </p>
                        </div>
                        <div className="pof-settings-toggle-col">
                          <Switch
                            checked={enabled}
                            onCheckedChange={(next) =>
                              setEnabledPicturePacks((cur) => ({
                                ...cur,
                                [manifest.id]: next,
                              }))
                            }
                          />
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-[1fr_auto] gap-3 items-center">
                        <div className="text-xs uppercase tracking-[0.2em] text-cyan-200/80">
                          Weight
                        </div>
                        <Input
                          type="number"
                          min={0}
                          max={8}
                          step={1}
                          value={weight}
                          onChange={(event) => {
                            const raw = Number(event.target.value);
                            const next = Number.isFinite(raw)
                              ? Math.max(0, Math.min(8, Math.round(raw)))
                              : 1;
                            setPicturePackWeights((cur) => ({
                              ...cur,
                              [manifest.id]: next,
                            }));
                          }}
                          className="w-24 rounded-xl bg-white/5 border border-white/10 text-white"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="rounded-[1.75rem] border border-rose-400/25 bg-rose-500/10 p-5">
              <DeleteAccountSettingsPanel
                cloudSignedIn={cloudSignedIn}
                onDeleteAccount={onDeleteAccount}
              />
            </div>
            <div className="rounded-[1.75rem] border border-emerald-400/25 bg-emerald-500/10 p-5">
              <div className="font-black text-lg text-emerald-100">
                Credits &amp; Acknowledgements
              </div>
              <div className="text-sm text-white/75 mt-1">
                Thanks to these services and APIs that help power game content
                and tooling.
              </div>
              <div className="mt-4 grid gap-3">
                {creditItems.map((item) => (
                  <a
                    key={item.name}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="min-w-0 rounded-xl border border-white/10 bg-black/20 px-4 py-3 transition hover:border-emerald-300/40 hover:bg-black/30"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-emerald-100 break-words">
                          {item.name}
                        </div>
                        <div className="text-xs text-white/60 mt-1 break-words">
                          {item.blurb}
                        </div>
                      </div>
                      <div className="text-xs uppercase tracking-[0.2em] text-cyan-200/90">
                        Visit
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </GlassPanel>
        ) : null}
      </div>
    </TopFrame>
  );
}

function AdminDialog({
  open,
  onOpenChange,
  premiumEnabled,
  categoryEditorUnlocked,
  customCategories,
  setCustomCategories,
}) {
  const [categoryName, setCategoryName] = useState("");
  const [mainPrompt, setMainPrompt] = useState("");
  const [imposterPrompt, setImposterPrompt] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  useEffect(() => {
    if (!selectedCategory && customCategories.length)
      setSelectedCategory(customCategories[0].id);
  }, [customCategories, selectedCategory]);
  return (
    <Dialog open={open}>
      <DialogContent className="max-w-5xl rounded-[2rem] bg-[#13002d] p-6 text-white border border-fuchsia-400/20">
        <DialogHeader>
          <DialogTitle className="text-2xl text-yellow-300">
            Category Admin
          </DialogTitle>
          <DialogDescription className="text-white/60">
            Local prototype admin for adding custom categories and prompt pairs.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] mt-4">
          <Card className="bg-white/5 border border-white/10 rounded-[1.75rem] p-4">
            <CardHeader>
              <CardTitle className="text-lg">Create category</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="rounded-2xl bg-white/5 border border-white/10 text-white"
              />
              <Button
                className="w-full rounded-2xl bg-yellow-300 px-4 py-2 text-zinc-950"
                onClick={() => {
                  const name = categoryName.trim();
                  if (!name) return;
                  const id = `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
                  const next = [
                    ...customCategories,
                    { id, name, emoji: "✨", prompts: [] },
                  ];
                  setCustomCategories(next);
                  setStored("imposter-custom-categories-v2", next);
                  setSelectedCategory(id);
                  setCategoryName("");
                }}
              >
                Add category
              </Button>
            </CardContent>
          </Card>
          <Card className="bg-white/5 border border-white/10 rounded-[1.75rem] p-4">
            <CardHeader>
              <CardTitle className="text-lg">Add prompt pair</CardTitle>
              <CardDescription className="text-white/55">
                Structured custom rounds can be extended later. This version
                keeps simple pairs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {!premiumEnabled && !categoryEditorUnlocked && (
                <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 text-amber-100 text-sm">
                  Category editor requires Host with the Most, the Twist the
                  Truth add-on, or premium mode in settings (prototype).
                </div>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                <Input
                  value={mainPrompt}
                  onChange={(e) => setMainPrompt(e.target.value)}
                  placeholder="Common prompt"
                  className="rounded-2xl bg-white/5 border border-white/10 text-white"
                />
                <Input
                  value={imposterPrompt}
                  onChange={(e) => setImposterPrompt(e.target.value)}
                  placeholder="Liar prompt"
                  className="rounded-2xl bg-white/5 border border-white/10 text-white"
                />
              </div>
              <Button
                className="rounded-2xl bg-yellow-300 px-4 py-2 text-zinc-950"
                disabled={!(premiumEnabled || categoryEditorUnlocked) || !selectedCategory}
                onClick={() => {
                  const next = customCategories.map((cat) =>
                    cat.id === selectedCategory
                      ? {
                          ...cat,
                          prompts: [
                            ...cat.prompts,
                            {
                              hint: "Custom",
                              main: mainPrompt,
                              imposter: imposterPrompt,
                            },
                          ],
                        }
                      : cat,
                  );
                  setCustomCategories(next);
                  setStored("imposter-custom-categories-v2", next);
                  setMainPrompt("");
                  setImposterPrompt("");
                }}
              >
                Add prompt pair
              </Button>
            </CardContent>
          </Card>
        </div>
        <DialogFooter>
          <Button
            className="rounded-2xl bg-yellow-300 px-4 py-2 text-zinc-950"
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
function DiscussionTimeHostVoice({ enabled, themeName }) {
  const line = "Discussion time!";
  const audioSrcCandidates = useMemo(
    () => getHostVoiceSrcCandidatesForLine(line, themeName),
    [themeName],
  );
  useIanPosterHostVoicePlayback({
    enabled: Boolean(enabled) && isIanPosterVoiceTheme(themeName),
    line,
    lineKey: "discussion-from-one-word",
    themeName,
    audioSrcCandidates,
    fallbackDurationMs: 1800,
  });
  return null;
}

/**
 * Two Truths phase narration — plays when entering each sub-phase (Ian Poster themes).
 * Voting uses the transition line (covers shuffle + vote intent); alt votingIntro remains in manifest for generation.
 */
function TwoTruthsPhaseHostVoice({ enabled, themeName, round, screen }) {
  const line = useMemo(() => {
    if (!enabled || !round) return "";
    const phase = String(round.phase || "").trim();
    if (screen === "twotruths-input" && phase === "twotruths-input") {
      return TWO_TRUTHS_HOST_NARRATION.inputIntro;
    }
    if (screen === "twotruths-voting" && phase === "twotruths-voting") {
      return TWO_TRUTHS_HOST_NARRATION.transitionToVoting;
    }
    if (screen === "twotruths-reveal" && phase === "twotruths-reveal") {
      return TWO_TRUTHS_HOST_NARRATION.revealIntro;
    }
    return "";
  }, [enabled, round, screen]);

  const audioSrcCandidates = useMemo(
    () => getHostVoiceSrcCandidatesForLine(line, themeName),
    [line, themeName],
  );

  const lineKey = useMemo(() => {
    const id = round?.id || "noround";
    return `twotruths-host-${id}-${screen}-${String(round?.phase || "")}`;
  }, [round?.id, round?.phase, screen]);

  useIanPosterHostVoicePlayback({
    enabled: Boolean(enabled) && Boolean(line) && isIanPosterVoiceTheme(themeName),
    line,
    lineKey,
    themeName,
    audioSrcCandidates,
    fallbackDurationMs: 3200,
  });
  return null;
}

function RoundPickerHostBanter({
  themeName,
  round,
  players,
  currentRoundOwnerIndex,
  personaOnlyMode,
  banterAllowed = true,
}) {
  const plan = useMemo(() => {
    if (!banterAllowed || !round || !Array.isArray(players) || !players.length) return null;
    const chooserId = round.chooserId || players[currentRoundOwnerIndex]?.id;
    const chooser = players.find((p) => p.id === chooserId) || players[currentRoundOwnerIndex] || null;
    return planPickerTurnBanter({
      themeName,
      round,
      chooser,
      personaOnlyMode,
    });
  }, [banterAllowed, themeName, round, players, currentRoundOwnerIndex, personaOnlyMode]);
  const { composedSubtitle, subtitleVisible } = useModularHostBanterQueue({
    plan,
    themeName,
    lineKeyPrefix: "banter-picker",
  });
  if (!subtitleVisible || !composedSubtitle) return null;
  return (
    <div
      className="mt-3 rounded-2xl border border-cyan-300/25 bg-cyan-500/10 px-3 py-2 text-center text-sm text-cyan-100"
      data-testid="banter-picker-subtitle"
    >
      {composedSubtitle}
    </div>
  );
}

function ResultsBanterSubtitle({ themeName, round, imposterCaught, banterAllowed = true }) {
  const plan = useMemo(
    () =>
      banterAllowed ? planResultBanter({ themeName, round, imposterCaught }) : null,
    [banterAllowed, themeName, round, imposterCaught],
  );
  const { composedSubtitle, subtitleVisible } = useModularHostBanterQueue({
    plan,
    themeName,
    lineKeyPrefix: "banter-result",
  });
  if (!subtitleVisible || !composedSubtitle) return null;
  return (
    <p
      className="mx-auto mt-2 max-w-3xl text-xs text-cyan-200/90"
      data-testid="banter-result-subtitle"
    >
      {composedSubtitle}
    </p>
  );
}

function FinalWrapHostBanter({ themeName, winnerName, banterAllowed = true }) {
  const plan = useMemo(
    () =>
      banterAllowed
        ? planFinalWrapBanter({ themeName, sessionKey: winnerName || "final" })
        : null,
    [banterAllowed, themeName, winnerName],
  );
  const { composedSubtitle, subtitleVisible } = useModularHostBanterQueue({
    plan,
    themeName,
    lineKeyPrefix: "banter-final",
  });
  if (!subtitleVisible || !composedSubtitle) return null;
  return (
    <p className="mt-2 text-sm text-cyan-200/85" data-testid="banter-final-subtitle">
      {composedSubtitle}
    </p>
  );
}

export default function App() {
  const {
    hostCommentaryEnabled,
    setHostCommentaryEnabled,
  } = useHostCommentary();
  const {
    loading: authLoading,
    session: supabaseSession,
    cloudProvider,
    signOutCloud,
  } = useAuth();
  const [screen, setScreen] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("pofScreen") === "store" && readAccountSession()) {
        return "store";
      }
    } catch {
      /* ignore */
    }
    return readAccountSession() ? "home" : "account-gate";
  });
  usePofViewportHeight();
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [screen]);
  const [isDesktopLandscapeWeb, setIsDesktopLandscapeWeb] = useState(false);
  const [players, setPlayers] = useState(() => {
    const initialThemeName = normalizeThemeSelection(
      getStored("imposter-theme-v3", "Default"),
      [],
    );
    const storedPersonaProfile = normalizePersonaProfile(
      getStored(PERSONA_PROFILE_STORAGE_KEY, DEFAULT_PERSONA_PROFILE),
    );
    return createPlayers(3, initialThemeName).map((player, index) =>
      index === 0
        ? applyPersonaProfileToPlayer(player, storedPersonaProfile)
        : player,
    );
  });
  const [liarCount, setLiarCount] = useState(1);
  const [onlineRoundTypeIds, setOnlineRoundTypeIds] = useState(["prompt"]);
  const [nameTheme, setNameTheme] = useState(() =>
    normalizeThemeSelection(getStored("imposter-theme-v3", "Default"), []),
  );
  const [personaOnlyMode, setPersonaOnlyMode] = useState(
    getStored("imposter-persona-only-v1", false),
  );
  const [premiumEnabled, setPremiumEnabled] = useState(false);
  const [unlockedAltCardThemeKeys, setUnlockedAltCardThemeKeys] = useState(() => {
    const session = readAccountSession();
    if (!isCloudAuthProvider(session?.authProvider)) {
      return [];
    }
    const fromProfile = readLocalPlayerProfile()?.unlockedAltCardThemeKeys;
    return normalizeUnlockedAltCardThemeKeys(
      fromProfile?.length
        ? fromProfile
        : session?.unlockedAltCardThemeKeys || [],
    );
  });
  const [themeCardStyleByTheme, setThemeCardStyleByTheme] = useState(() =>
    normalizeThemeCardStyleByTheme(
      getStored(THEME_CARD_STYLE_BY_THEME_STORAGE_KEY, {}),
    ),
  );
  const [onlineMatchThemeCardStyle, setOnlineMatchThemeCardStyle] = useState(
    THEME_CARD_STYLE_CLASSIC,
  );
  const [cardStyleUnlockToast, setCardStyleUnlockToast] = useState(false);
  const [playerProfile, setPlayerProfile] = useState(() => readLocalPlayerProfile());
  const [achievementUnlockToast, setAchievementUnlockToast] = useState(null);
  const [categoryRouletteHighlightId, setCategoryRouletteHighlightId] =
    useState(null);
  const categoryRouletteRunningRef = useRef(false);
  const [referralSummary, setReferralSummary] = useState(null);
  const profileSyncTimerRef = useRef(null);
  const profileGameRecordedRef = useRef("");
  const profileRoundRecordedRef = useRef("");
  const altUnlockServerRecordedRef = useRef("");
  const [customCategories, setCustomCategories] = useState(
    getStored("imposter-custom-categories-v2", []),
  );
  const [enabledCategories, setEnabledCategories] = useState(
    getStored(
      "imposter-enabled-categories-v2",
      Object.fromEntries(DEFAULT_CATEGORIES.map((c) => [c.id, true])),
    ),
  );
  const [pictureDlcManifests, setPictureDlcManifests] = useState([]);
  const [enabledPicturePacks, setEnabledPicturePacks] = useState(
    getStored("imposter-enabled-picture-packs-v1", {}),
  );
  const [picturePackWeights, setPicturePackWeights] = useState(
    getStored("imposter-picture-pack-weights-v1", {}),
  );
  const [enabledPictureReleaseChannels, setEnabledPictureReleaseChannels] =
    useState(
      getStored("imposter-enabled-picture-release-channels-v1", {}),
    );
  const [unlockedThemePackIds, setUnlockedThemePackIds] = useState(
    normalizeUnlockedThemePackIds(
      getStored("imposter-unlocked-theme-packs-v1", []),
    ),
  );
  const [accountSession, setAccountSession] = useState(() =>
    readAccountSession(),
  );
  const [onlineMode, setOnlineMode] = useState(false);
  const [onlineAgeConfirmed, setOnlineAgeConfirmed] = useState(() => hasConfirmedOnlineAge());
  const [adultMode] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("pof-adult-mode") === "1";
  });
  const [onlineSessionRecovery, setOnlineSessionRecovery] = useState(false);
  const [onlineRole, setOnlineRole] = useState("offline");
  const [lobbyCode, setLobbyCode] = useState("");
  const [onlineHostName, setOnlineHostName] = useState("");
  const [onlinePlayerName, setOnlinePlayerName] = useState("");
  const [personaProfile, setPersonaProfile] = useState(
    normalizePersonaProfile(
      getStored(PERSONA_PROFILE_STORAGE_KEY, DEFAULT_PERSONA_PROFILE),
    ),
  );
  const [friendsList, setFriendsList] = useState(
    normalizeFriendsList(getStored(FRIENDS_STORAGE_KEY, [])),
  );
  const [allowFriendsJoinLobby, setAllowFriendsJoinLobby] = useState(
    Boolean(getStored(ALLOW_FRIENDS_LOBBY_STORAGE_KEY, false)),
  );
  const [selectedFriendInviteUsernames, setSelectedFriendInviteUsernames] =
    useState(() => {
      const stored = getStored(FRIEND_INVITE_TARGETS_STORAGE_KEY, []);
      return Array.isArray(stored)
        ? stored.map((value) => normalizeFriendUsername(value)).filter(Boolean)
        : [];
    });
  const [homeProfileMenuOpen, setHomeProfileMenuOpen] = useState(false);
  const [bugReportReturnScreen, setBugReportReturnScreen] = useState("home");
  const [nativeDiagnostics, setNativeDiagnostics] = useState({});
  const [gamePauseOpen, setGamePauseOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState("general");
  const [joinLobbyCodeInput, setJoinLobbyCodeInput] = useState("");
  const [onlineVoiceEnabled, setOnlineVoiceEnabled] = useState(false);
  const [onlineVoiceMuted, setOnlineVoiceMuted] = useState(false);
  const [onlineLobbyPlayers, setOnlineLobbyPlayers] = useState([]);
  const [onlineLobbyStatus, setOnlineLobbyStatus] = useState("idle");
  const [onlineLobbyError, setOnlineLobbyError] = useState("");
  const [onlineJoinedPlayerId, setOnlineJoinedPlayerId] = useState("");
  const [onlineLobbyMaxPlayers, setOnlineLobbyMaxPlayers] = useState(() => {
    const capped = readE2eOnlineLobbyMaxPlayers();
    return capped != null ? capped : MAX_PLAYERS;
  });
  const [onlineJoinStep, setOnlineJoinStep] = useState("code");
  const [onlineJoinPreview, setOnlineJoinPreview] = useState(null);
  const [partyChatOpen, setPartyChatOpen] = useState(false);
  const [partyChatInput, setPartyChatInput] = useState("");
  const [partyChatMessages, setPartyChatMessages] = useState([]);
  const [partyTalkingPlayers, setPartyTalkingPlayers] = useState({});
  const [blockedPlayerKeys, setBlockedPlayerKeys] = useState(() =>
    readLocalBlockedPlayerKeys(),
  );
  const [onlinePrivatePrompt, setOnlinePrivatePrompt] = useState(null);
  const [onlinePrivatePromptError, setOnlinePrivatePromptError] = useState("");
  const [onlinePhasePending, setOnlinePhasePending] = useState(false);
  const [onlineVoteSubmissionPending, setOnlineVoteSubmissionPending] =
    useState(false);
  const onlineTransportRef = useRef(null);
  const onlineVoiceTransportRef = useRef(null);
  const onlineStartedRevisionHandledRef = useRef("");
  const onlineRoundLiveSyncRef = useRef("");
  const prevScreenRef = useRef("");
  const roundSyncRef = useRef(null);
  const onlineClientIdRef = useRef(getOrCreatePersistentClientId());
  const onlineSessionRef = useRef(getStoredOnlineSession());
  const phaseAdvanceRequestRef = useRef({ phase: "", requestId: "" });
  const nextRoundInFlightRef = useRef(null);
  const onlineClientId = onlineClientIdRef.current;
  const [winCondition, setWinCondition] = useState("rounds");
  const [pointsToWin, setPointsToWin] = useState(15);
  const [roundsPerPlayer, setRoundsPerPlayer] = useState(1);
  const [roundNumber, setRoundNumber] = useState(1);
  const [currentRoundOwnerIndex, setCurrentRoundOwnerIndex] = useState(0);
  const [previousRoundType, setPreviousRoundType] = useState(null);
  const [roundTypeOptions, setRoundTypeOptions] = useState([]);
  const [selectedRoundType, setSelectedRoundType] = useState(null);
  const [round, setRound] = useState(null);
  /** Modular + instructional host voice always eligible; party-mic phases gate only ambient stings. */
  const bundledHostBanterAllowed = true;
  const ambientHostBanterAllowed = useMemo(
    () =>
      shouldPlayAmbientBundledHostBanter({
        onlineMode,
        screen,
        roundPhase: round?.phase,
      }),
    [onlineMode, screen, round?.phase],
  );
  const [revealIndex, setRevealIndex] = useState(0);
  const [localOneWordIndex, setLocalOneWordIndex] = useState(0);
  const [oneWordSubmitPending, setOneWordSubmitPending] = useState(false);
  const [onlineVoiceMicBlocked, setOnlineVoiceMicBlocked] = useState(false);
  const [discussionFromOneWordHostCue, setDiscussionFromOneWordHostCue] =
    useState(false);
  const [twoTruthsInputIndex, setTwoTruthsInputIndex] = useState(0);
  const [twoTruthsVotesByVoterId, setTwoTruthsVotesByVoterId] = useState({});
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [votesByPlayerId, setVotesByPlayerId] = useState({});
  const [votingPlayerOrder, setVotingPlayerOrder] = useState([]);
  const [tally, setTally] = useState({});
  const [roundGains, setRoundGains] = useState({});
  const [roundBreakdown, setRoundBreakdown] = useState({});
  const [imposterCaught, setImposterCaught] = useState(false);
  const [audioSettings, setAudioSettings] = useState(() => {
    const fxSettings = loadFx();
    return {
      musicEnabled: Boolean(fxSettings.music),
      sfxEnabled: Boolean(fxSettings.sfx),
      hapticsEnabled: Boolean(fxSettings.haptics),
      voiceChatEnabled: fxSettings.voiceChat === true,
      musicVol: Number(fxSettings.musicVol) || 60,
      sfxVol: Number(fxSettings.sfxVol) || 80,
    };
  });
  const [joinHostEditorWarningOpen, setJoinHostEditorWarningOpen] =
    useState(false);
  const [joinHostEditorWarningAccepted, setJoinHostEditorWarningAccepted] =
    useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [copyState, setCopyState] = useState({
    home: COPY_BANK.home[0],
    setup: COPY_BANK.setup[0],
    chooser: COPY_BANK.chooser[0],
    passPhone: COPY_BANK.passPhone[0],
    revealNormal: COPY_BANK.revealNormal[0],
    revealLiar: COPY_BANK.revealLiar[0],
    discussion: COPY_BANK.discussion[0],
    voting: COPY_BANK.voting[0],
    result: COPY_BANK.caught[0],
    winner: COPY_BANK.winner[0],
    onlineLobby: COPY_BANK.onlineLobby[0],
    hostStinger: COPY_BANK.hostStingerPrompt[0],
  });
  const effectiveUnlockedPacks = useMemo(
    () =>
      effectiveUnlockedThemePackIds(accountSession, unlockedThemePackIds),
    [accountSession, unlockedThemePackIds],
  );
  const themeOptions = useMemo(
    () =>
      getThemeOptions(
        effectiveUnlockedPacks,
        playerProfile?.achievementUnlockedThemeNames || [],
      ),
    [effectiveUnlockedPacks, playerProfile?.achievementUnlockedThemeNames],
  );
  const contentPacks = useContentPacks({
    unlockedThemePackIds: effectiveUnlockedPacks,
    accessToken: supabaseSession?.access_token || '',
    shouldAutoPrompt: screen === "home",
  });
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("pofForceContentPackPrompt") === "1") {
        contentPacks.setPromptOpen(true);
      }
    } catch {
      /* ignore */
    }
  }, [contentPacks.setPromptOpen]);
  const entitlements = useMemo(
    () => computeEntitlements(accountSession),
    [accountSession],
  );
  const webShopMode = isWebJoinOnlyMode();
  const refreshCloudEntitlements = useCallback(async () => {
    const token = supabaseSession?.access_token;
    const user = supabaseSession?.user;
    if (!token || !user) return;
    const payload = await fetchRemoteEntitlements(token);
    const built = buildSessionFromRemote(user, payload, cloudProvider);
    setAccountSession(built);
    setUnlockedThemePackIds(built.unlockedThemePackIds);
  }, [supabaseSession?.access_token, supabaseSession?.user, cloudProvider]);
  const applyRemotePlayerProfile = useCallback(
    (remote, { accessToken } = {}) => {
      if (!remote) return;
      let merged = mergeRemotePlayerProfile(remote);
      if (merged.referralUnlockToastPending) {
        setAchievementUnlockToast({
          title: "Secret theme unlocked!",
          body: "A friend joined and upgraded. Check your deck collection.",
        });
        merged = {
          ...merged,
          referralUnlockToastPending: false,
        };
      }
      setPlayerProfile(merged);
      writeLocalPlayerProfile(merged);
      setUnlockedAltCardThemeKeys(
        normalizeUnlockedAltCardThemeKeys(merged.unlockedAltCardThemeKeys || []),
      );
      if (accessToken) {
        pushRemotePlayerProfile(accessToken, merged).catch(() => {});
      }
    },
    [],
  );
  const runWebPurchase = useCallback(
    async (kind, productId) => {
      if (!accountSession || !isCloudAuthProvider(accountSession.authProvider)) {
        return "Sign in with your cloud account first.";
      }
      const userId = accountSession.userId;
      const token = supabaseSession?.access_token;
      if (!token) return "Sign in again to continue.";
      try {
        if (isWebBillingSimulateEnabled()) {
          const row = await simulateWebPurchase(kind, productId, userId);
          if (row) {
            setAccountSession((session) => ({
              ...session,
              tierId: row.tierId || session.tierId,
              addonTwistTruth: Boolean(row.addonTwistTruth ?? session.addonTwistTruth),
              unlockedThemePackIds:
                row.unlockedThemePackIds || session.unlockedThemePackIds,
            }));
            setUnlockedThemePackIds(row.unlockedThemePackIds || []);
          }
          await refreshCloudEntitlements();
          const profileRemote = await fetchRemotePlayerProfile(token);
          if (profileRemote) {
            applyRemotePlayerProfile(profileRemote, { accessToken: token });
          }
          return "Purchase applied (test mode). Your unlocks will appear in the mobile app when you sign in with the same account.";
        }
        await startWebStripeCheckout(kind, productId, token);
        return "";
      } catch (err) {
        return `Checkout could not start (${String(err?.message || err)}).`;
      }
    },
    [
      accountSession,
      supabaseSession?.access_token,
      refreshCloudEntitlements,
      applyRemotePlayerProfile,
    ],
  );
  const cloudAccessToken = useMemo(() => {
    const token = String(supabaseSession?.access_token || "").trim();
    if (token) return token;
    try {
      const raw = window.localStorage.getItem("pof-cloud-auth-v1");
      if (!raw) return "";
      const parsed = JSON.parse(raw);
      return String(parsed?.access_token || "").trim();
    } catch {
      return "";
    }
  }, [supabaseSession?.access_token]);

  useEffect(() => {
    if (!cloudAccessToken || !isCloudAuthProvider(accountSession?.authProvider)) {
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const serverKeys = await fetchAccountBlocks(cloudAccessToken);
        if (cancelled) return;
        const merged = new Set([
          ...readLocalBlockedPlayerKeys(),
          ...serverKeys.map((key) => String(key || "").toLowerCase()).filter(Boolean),
        ]);
        writeLocalBlockedPlayerKeys([...merged]);
        setBlockedPlayerKeys(merged);
      } catch {
        /* keep local blocks */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cloudAccessToken, accountSession?.authProvider]);

  const handleReportLobbyPlayer = useCallback(
    async (reportedPlayer, { reason, note }) => {
      const session = onlineSessionRef.current;
      if (!session?.playerId || !lobbyCode) {
        throw new Error("Not in a lobby");
      }
      await reportLobbyPlayer({
        lobbyCode,
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        reportedPlayerId: reportedPlayer.id,
        reason,
        note,
        accessToken: cloudAccessToken,
      });
    },
    [lobbyCode, cloudAccessToken],
  );

  const handleBlockLobbyPlayer = useCallback(
    async (targetPlayer) => {
      const key = moderationKeyForPlayer(targetPlayer);
      if (!key) return;
      const wasBlocked = blockedPlayerKeys.has(key);
      const nextLocal = wasBlocked
        ? unblockPlayerKeyLocally(key)
        : blockPlayerKeyLocally(key);
      setBlockedPlayerKeys(new Set(nextLocal));
      if (cloudAccessToken && isCloudAuthProvider(accountSession?.authProvider)) {
        try {
          const serverKeys = await syncAccountBlock({
            accessToken: cloudAccessToken,
            blockedPlayerKey: key,
            action: wasBlocked ? "unblock" : "block",
          });
          const merged = new Set(
            serverKeys.map((entry) => String(entry || "").toLowerCase()).filter(Boolean),
          );
          writeLocalBlockedPlayerKeys([...merged]);
          setBlockedPlayerKeys(merged);
        } catch {
          /* local block still applies */
        }
      }
    },
    [blockedPlayerKeys, cloudAccessToken, accountSession?.authProvider],
  );

  const handleKickLobbyPlayer = useCallback(
    async (targetPlayer) => {
      const session = onlineSessionRef.current;
      if (!session?.playerId || !lobbyCode) {
        throw new Error("Not in a lobby");
      }
      await kickLobbyPlayer({
        lobbyCode,
        hostPlayerId: session.playerId,
        sessionToken: session.sessionToken,
        targetPlayerId: targetPlayer.id,
      });
    },
    [lobbyCode],
  );

  const handleDeleteCloudAccount = useCallback(
    async ({ password }) => {
      if (!cloudAccessToken) {
        throw new Error("Sign in with your cloud account first.");
      }
      const { error } = await deletePoFCloudAccount({
        password,
        accessToken: cloudAccessToken,
      });
      if (error) throw error;
      clearAccountSession();
      setAccountSession(null);
      setUnlockedThemePackIds([]);
      await signOutCloud();
      setScreen("account-gate");
    },
    [cloudAccessToken, signOutCloud],
  );

  useEffect(() => {
    if (!webShopMode || typeof window === "undefined") return;
    const code = parseJoinCodeFromLocation(window.location);
    if (!code) return;
    setJoinLobbyCodeInput(code);
    setOnlineJoinStep("code");
    setScreen((current) =>
      current === "account-gate" ? current : "online-join",
    );
  }, [webShopMode]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") !== "success") return;
    void refreshCloudEntitlements();
  }, [refreshCloudEntitlements]);
  useEffect(() => {
    if (authLoading) return;
    const token = supabaseSession?.access_token;
    const user = supabaseSession?.user;
    if (!token || !user) return;
    let cancelled = false;
    (async () => {
      try {
        const payload = await fetchRemoteEntitlements(token);
        if (cancelled) return;
        const built = buildSessionFromRemote(user, payload, cloudProvider);
        setAccountSession(built);
        setUnlockedThemePackIds(built.unlockedThemePackIds);
        notifyNativePurchasesUser(built.userId);
        setScreen((s) => (s === "account-gate" ? "home" : s));
      } catch (err) {
        console.warn("[cloud-entitlements]", err);
        if (cancelled) return;
        const built = buildSessionFromRemote(user, {}, cloudProvider);
        setAccountSession(built);
        setUnlockedThemePackIds(built.unlockedThemePackIds);
        notifyNativePurchasesUser(built.userId);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, supabaseSession?.access_token, supabaseSession?.user, cloudProvider]);
  useEffect(() => {
    if (authLoading) return;
    if (supabaseSession?.access_token) return;
    const session = readAccountSession();
    setAccountSession(session);
    if (!isCloudAuthProvider(session?.authProvider)) {
      setUnlockedAltCardThemeKeys([]);
    }
  }, [authLoading, supabaseSession?.access_token]);
  const normalizedThemeName = useMemo(
    () => normalizeThemeSelection(nameTheme, themeOptions),
    [nameTheme, themeOptions],
  );
  const canonicalThemeName = normalizedThemeName;
  const activeThemeCardStyle = useMemo(() => {
    if (onlineMode) {
      return normalizeThemeCardStyle(onlineMatchThemeCardStyle);
    }
    return resolveActiveThemeCardStyle(
      canonicalThemeName,
      themeCardStyleByTheme,
      unlockedAltCardThemeKeys,
    );
  }, [
    onlineMode,
    onlineMatchThemeCardStyle,
    canonicalThemeName,
    themeCardStyleByTheme,
    unlockedAltCardThemeKeys,
  ]);
  const handleSelectThemeCardStyle = useCallback((themeName, style) => {
    const key = toCanonicalThemeName(themeName) || "Default";
    setThemeCardStyleByTheme((current) => ({
      ...normalizeThemeCardStyleByTheme(current),
      [key]: normalizeThemeCardStyle(style),
    }));
  }, []);
  const themeCopyBank = useMemo(() => {
    if (!isIanPosterVoiceTheme(canonicalThemeName)) return COPY_BANK;
    return { ...COPY_BANK, ...buildIanPosterThemeCopyBank(canonicalThemeName) };
  }, [canonicalThemeName]);
  const getLine = useMemo(() => createCopyPicker(themeCopyBank), [themeCopyBank]);
  const refreshCopy = useCallback(
    (keys = []) => {
      const targetKeys = Array.isArray(keys) ? keys : [keys];
      if (!targetKeys.length) return;
      setCopyState((current) => {
        const next = { ...current };
        targetKeys.forEach((key) => {
          if (!key || !themeCopyBank[key]?.length) return;
          next[key] = getLine(key);
        });
        return next;
      });
    },
    [getLine, themeCopyBank],
  );
  useEffect(() => {
    refreshCopy([
      "home", "setup", "chooser", "passPhone", "revealNormal", "revealLiar",
      "discussion", "voting", "caught", "escaped", "winner", "onlineLobby",
    ]);
  }, [canonicalThemeName, refreshCopy]);
  const handleSelectDefaultBackSlug = useCallback((slug) => {
    setPlayerProfile((current) => {
      const next = {
        ...current,
        selectedDefaultBackSlug: String(slug || "classic").trim() || "classic",
      };
      writeLocalPlayerProfile(next);
      return next;
    });
  }, []);
  const commitPlayerProfileUpdate = useCallback((updater) => {
    setPlayerProfile((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;
      writeLocalPlayerProfile(next);
      return next;
    });
  }, []);
  const applyNewlyUnlockedAchievements = useCallback((newlyUnlocked = []) => {
    if (!Array.isArray(newlyUnlocked) || !newlyUnlocked.length) return;
    const first = newlyUnlocked[0];
    setAchievementUnlockToast({
      title: first?.name || "Achievement unlocked!",
      body: first?.description || "",
    });
  }, []);
  const themeMeta = THEME_META[normalizedThemeName] || THEME_META.Default;
  const availablePicturePackManifests = useMemo(
    () => pictureDlcManifests || [],
    [pictureDlcManifests],
  );
  const picturePackReleaseChannelsById = useMemo(
    () =>
      Object.fromEntries(
        availablePicturePackManifests.map((manifest) => [
          manifest.id,
          manifest.releaseChannel || "unknown",
        ]),
      ),
    [availablePicturePackManifests],
  );
  const releaseChannelSummary = useMemo(
    () =>
      availablePicturePackManifests.reduce((acc, manifest) => {
        const channel = manifest.releaseChannel || "unknown";
        acc[channel] = (acc[channel] || 0) + 1;
        return acc;
      }, {}),
    [availablePicturePackManifests],
  );
  const allCategories = useMemo(
    () => applyUiCategoryMetaToList(getCombinedCategories(customCategories)),
    [customCategories],
  );
  const activeCategories = useMemo(
    () => allCategories.filter((cat) => enabledCategories[cat.id] !== false),
    [allCategories, enabledCategories],
  );
  const acceptedFriendsSorted = useMemo(
    () =>
      sortFriendsByRealName(
        (friendsList || []).filter((friend) => friend.status === "accepted"),
      ),
    [friendsList],
  );
  const friendsByUsername = useMemo(
    () =>
      Object.fromEntries(
        (friendsList || []).map((friend) => [
          normalizeFriendUsername(friend.username).toLowerCase(),
          friend,
        ]),
      ),
    [friendsList],
  );
  useEffect(
    () => setStored("imposter-enabled-categories-v2", enabledCategories),
    [enabledCategories],
  );
  useEffect(
    () => setStored("imposter-custom-categories-v2", customCategories),
    [customCategories],
  );
  useEffect(
    () => setStored("imposter-enabled-picture-packs-v1", enabledPicturePacks),
    [enabledPicturePacks],
  );
  useEffect(
    () => setStored("imposter-picture-pack-weights-v1", picturePackWeights),
    [picturePackWeights],
  );
  useEffect(
    () =>
      setStored(
        "imposter-enabled-picture-release-channels-v1",
        enabledPictureReleaseChannels,
      ),
    [enabledPictureReleaseChannels],
  );
  useEffect(() => {
    setStored("imposter-unlocked-theme-packs-v1", unlockedThemePackIds);
    if (isCloudAuthProvider(accountSession?.authProvider)) return;
    const local = readAccountSession();
    if (!local) return;
    syncSessionPackIds(unlockedThemePackIds);
    setAccountSession(readAccountSession());
  }, [unlockedThemePackIds, accountSession?.authProvider]);
  useEffect(() => {
    setStored(THEME_ALT_CARD_UNLOCKS_STORAGE_KEY, unlockedAltCardThemeKeys);
    if (isCloudAuthProvider(accountSession?.authProvider)) return;
    const local = readAccountSession();
    if (!local) return;
    syncSessionAltCardUnlocks(unlockedAltCardThemeKeys);
    setAccountSession(readAccountSession());
  }, [unlockedAltCardThemeKeys, accountSession?.authProvider]);
  useEffect(
    () => setStored(THEME_CARD_STYLE_BY_THEME_STORAGE_KEY, themeCardStyleByTheme),
    [themeCardStyleByTheme],
  );
  useEffect(() => {
    if (screen !== "final") return;
    const isGameHost = !onlineMode || onlineRole === "host";
    const recordKey = `${canonicalThemeName}:${onlineMode}:${onlineRole}:${roundNumber}`;
    if (profileGameRecordedRef.current !== recordKey) {
      profileGameRecordedRef.current = recordKey;
      const winner = [...players].sort(
        (a, b) => Number(b.score || 0) - Number(a.score || 0),
      )[0];
      const personaName =
        normalizePersonaProfile(personaProfile).inGameName || "";
      const selfWon =
        onlineMode && onlineJoinedPlayerId
          ? winner?.id === onlineJoinedPlayerId
          : winner?.name === personaName ||
            winner?.name === players[0]?.name;
      commitPlayerProfileUpdate((current) => {
        const result = recordCompletedGame(current, {
          themeName: canonicalThemeName,
          mode: onlineMode ? "online" : "local",
          role: onlineMode
            ? onlineRole === "host"
              ? "host"
              : "player"
            : "host",
          won: Boolean(selfWon),
          onlinePlayerId: onlineJoinedPlayerId,
          personaInGameName: personaName,
          players,
        });
        applyNewlyUnlockedAchievements(result.newlyUnlockedAchievements);
        return result.profile;
      });
    }
  }, [
    screen,
    canonicalThemeName,
    onlineMode,
    onlineRole,
    roundNumber,
    players,
    onlineJoinedPlayerId,
    personaProfile,
    commitPlayerProfileUpdate,
    applyNewlyUnlockedAchievements,
  ]);
  const recordServerAltUnlockForOnlineHost = useCallback(async () => {
    if (!onlineMode || onlineRole !== "host") return;
    const token = supabaseSession?.access_token;
    if (!token || !isCloudAuthProvider(accountSession?.authProvider)) return;
    const sessionSnapshot = onlineSessionRef.current;
    const playerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
    const sessionToken = sessionSnapshot?.sessionToken || "";
    const code = String(lobbyCode || "").trim().toUpperCase();
    if (!code || !playerId || !sessionToken) return;
    const recordKey = `${code}:${canonicalThemeName}`;
    if (altUnlockServerRecordedRef.current === recordKey) return;
    try {
      const result = await completeHostedOnlineGameOnServer(code, {
        playerId,
        sessionToken,
        accessToken: token,
      });
      altUnlockServerRecordedRef.current = recordKey;
      if (result?.unlockedThemeKeys) {
        setUnlockedAltCardThemeKeys(
          normalizeUnlockedAltCardThemeKeys(result.unlockedThemeKeys),
        );
      }
      if (result?.newlyUnlocked) {
        setCardStyleUnlockToast(true);
      }
      if (result?.unlockedThemeKeys?.length) {
        commitPlayerProfileUpdate((current) => ({
          ...current,
          unlockedAltCardThemeKeys: normalizeUnlockedAltCardThemeKeys(
            result.unlockedThemeKeys,
          ),
        }));
      }
    } catch {
      /* server is source of truth; ignore transient failures */
    }
  }, [
    onlineMode,
    onlineRole,
    supabaseSession?.access_token,
    accountSession?.authProvider,
    onlineJoinedPlayerId,
    lobbyCode,
    canonicalThemeName,
    commitPlayerProfileUpdate,
  ]);
  useEffect(() => {
    if (screen !== "final") return;
    void recordServerAltUnlockForOnlineHost();
  }, [screen, recordServerAltUnlockForOnlineHost]);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onE2eCompleteGame = (event) => {
      const themeName =
        event?.detail?.themeName || canonicalThemeName || "Default";
      commitPlayerProfileUpdate((current) => {
        const result = recordCompletedGame(current, {
          themeName,
          mode: "local",
          role: "host",
          won: true,
          players,
        });
        applyNewlyUnlockedAchievements(result.newlyUnlockedAchievements);
        return result.profile;
      });
      refreshCopy(["winner"]);
      setScreen("final");
    };
    window.addEventListener("pof-e2e-complete-game", onE2eCompleteGame);
    const onE2eAchievementToast = (event) => {
      const title = event?.detail?.title || "Achievement unlocked!";
      const body = event?.detail?.body || "";
      setAchievementUnlockToast({ title, body });
    };
    window.addEventListener("pof-e2e-achievement-toast", onE2eAchievementToast);
    const onE2eCardStyleUnlockToast = () => {
      setCardStyleUnlockToast(true);
    };
    window.addEventListener(
      "pof-e2e-card-style-unlock-toast",
      onE2eCardStyleUnlockToast,
    );
    return () => {
      window.removeEventListener("pof-e2e-complete-game", onE2eCompleteGame);
      window.removeEventListener(
        "pof-e2e-achievement-toast",
        onE2eAchievementToast,
      );
      window.removeEventListener(
        "pof-e2e-card-style-unlock-toast",
        onE2eCardStyleUnlockToast,
      );
    };
  }, [
    canonicalThemeName,
    refreshCopy,
    players,
    commitPlayerProfileUpdate,
    applyNewlyUnlockedAchievements,
  ]);
  useEffect(() => {
    writeLocalPlayerProfile(playerProfile);
  }, [playerProfile]);
  useEffect(() => {
    if (!isCloudAuthProvider(accountSession?.authProvider)) return undefined;
    const token = supabaseSession?.access_token;
    if (!token) return undefined;
    if (profileSyncTimerRef.current) {
      clearTimeout(profileSyncTimerRef.current);
    }
    profileSyncTimerRef.current = setTimeout(() => {
      pushRemotePlayerProfile(token, playerProfile).catch(() => {});
    }, 1200);
    return () => {
      if (profileSyncTimerRef.current) {
        clearTimeout(profileSyncTimerRef.current);
      }
    };
  }, [playerProfile, accountSession?.authProvider, supabaseSession?.access_token]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const code = parseReferralCodeFromLocation(window.location);
    if (code) storePendingReferralCode(code);
  }, []);
  useEffect(() => {
    const token = supabaseSession?.access_token;
    if (!token || !isCloudAuthProvider(accountSession?.authProvider)) return;
    const pending = readPendingReferralCode();
    if (!pending) return;
    attributeReferralCode(token, pending)
      .then((result) => {
        if (result?.ok || result?.alreadyAttributed) {
          clearPendingReferralCode();
        }
      })
      .catch(() => {});
  }, [supabaseSession?.access_token, accountSession?.authProvider]);
  useEffect(() => {
    if (!achievementUnlockToast) return undefined;
    const timer = window.setTimeout(() => {
      setAchievementUnlockToast(null);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [achievementUnlockToast]);
  useEffect(() => {
    const token = supabaseSession?.access_token;
    if (!token || !isCloudAuthProvider(accountSession?.authProvider)) return;
    fetchMyReferral(token)
      .then((payload) => {
        setReferralSummary(payload);
        const secretNames = payload?.unlockedSecretThemeNames;
        if (!Array.isArray(secretNames) || !secretNames.length) return;
        commitPlayerProfileUpdate((current) => ({
          ...current,
          achievementUnlockedThemeNames: [
            ...new Set([
              ...(current.achievementUnlockedThemeNames || []),
              ...secretNames,
            ]),
          ],
        }));
      })
      .catch(() => setReferralSummary(null));
  }, [
    supabaseSession?.access_token,
    accountSession?.authProvider,
    screen,
    commitPlayerProfileUpdate,
  ]);
  useEffect(() => {
    const token = supabaseSession?.access_token;
    if (!token || !isCloudAuthProvider(accountSession?.authProvider)) return;
    fetchRemotePlayerProfile(token)
      .then((remote) => {
        if (remote) {
          applyRemotePlayerProfile(remote, { accessToken: token });
        }
      })
      .catch(() => {});
  }, [
    supabaseSession?.access_token,
    accountSession?.authProvider,
    applyRemotePlayerProfile,
  ]);
  useEffect(
    () => setStored("imposter-theme-v3", normalizedThemeName),
    [normalizedThemeName],
  );
  useEffect(
    () => setStored("imposter-persona-only-v1", Boolean(personaOnlyMode)),
    [personaOnlyMode],
  );
  useEffect(() => {
    saveFx({
      music: audioSettings.musicEnabled,
      sfx: audioSettings.sfxEnabled,
      haptics: audioSettings.hapticsEnabled !== false,
      voiceChat: audioSettings.voiceChatEnabled === true,
      musicVol: audioSettings.musicVol ?? 60,
      sfxVol: audioSettings.sfxVol ?? 80,
    });
  }, [audioSettings]);
  useEffect(
    () =>
      setStored(
        PERSONA_PROFILE_STORAGE_KEY,
        normalizePersonaProfile(personaProfile),
      ),
    [personaProfile],
  );
  useEffect(
    () => setStored(FRIENDS_STORAGE_KEY, normalizeFriendsList(friendsList)),
    [friendsList],
  );
  useEffect(
    () =>
      setStored(
        ALLOW_FRIENDS_LOBBY_STORAGE_KEY,
        Boolean(allowFriendsJoinLobby),
      ),
    [allowFriendsJoinLobby],
  );
  useEffect(
    () =>
      setStored(
        FRIEND_INVITE_TARGETS_STORAGE_KEY,
        selectedFriendInviteUsernames,
      ),
    [selectedFriendInviteUsernames],
  );
  const playSfx = useCallback((src, options) => {
    playGameSfx(src, options);
  }, []);
  const disconnectOnlineVoiceTransport = useCallback(async () => {
    const activeTransport = onlineVoiceTransportRef.current;
    if (!activeTransport) return;
    onlineVoiceTransportRef.current = null;
    try {
      await activeTransport.transport.disconnect();
    } catch {}
  }, []);
  useEffect(() => {
    syncMusicForScreen(screen);
  }, [screen]);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const unlock = () => music.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);
  useEffect(() => {
    if (nameTheme !== normalizedThemeName) setNameTheme(normalizedThemeName);
  }, [nameTheme, normalizedThemeName]);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const evaluateLandscapeLayout = () => {
      const width = Number(window.innerWidth || 0);
      const height = Number(window.innerHeight || 0);
      const isLandscape = width >= 1024 && width > height;
      setIsDesktopLandscapeWeb(isLandscape);
    };
    evaluateLandscapeLayout();
    window.addEventListener("resize", evaluateLandscapeLayout);
    return () => {
      window.removeEventListener("resize", evaluateLandscapeLayout);
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    loadPictureAndPairsRounds()
      .then((manifests) => {
        if (!cancelled) setPictureDlcManifests(Array.isArray(manifests) ? manifests : []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (availablePicturePackManifests.length === 0) return;
    setEnabledPicturePacks((cur) =>
      normalizeEnabledPicturePacks(cur, availablePicturePackManifests),
    );
    setPicturePackWeights((cur) =>
      normalizePackWeights(cur, availablePicturePackManifests),
    );
    setEnabledPictureReleaseChannels((cur) =>
      normalizeEnabledPictureReleaseChannels(
        cur,
        availablePicturePackManifests,
      ),
    );
  }, [availablePicturePackManifests]);
  useEffect(() => {
    const phaseAllowsVoice = onlinePhaseAllowsPartyVoice(onlineMode, screen);
    const userWantsVoice = audioSettings.voiceChatEnabled === true && onlineAgeConfirmed;
    setOnlineVoiceEnabled(phaseAllowsVoice && userWantsVoice);
    if (!phaseAllowsVoice || !userWantsVoice) {
      setOnlineVoiceMuted(false);
      setPartyTalkingPlayers({});
    }
  }, [onlineMode, screen, audioSettings.voiceChatEnabled, onlineAgeConfirmed]);
  useEffect(() => {
    roundSyncRef.current = round;
  }, [round]);
  useEffect(() => {
    if (screen === "discussion" && prevScreenRef.current === "one-word") {
      setDiscussionFromOneWordHostCue(true);
    } else if (screen !== "discussion") {
      setDiscussionFromOneWordHostCue(false);
    }
    prevScreenRef.current = screen;
  }, [screen]);
  useEffect(() => {
    if (screen !== "one-word") {
      setOnlineVoiceMicBlocked(false);
    }
  }, [screen]);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onNativePurchase = () => {
      requestNativeEntitlementsRefresh();
    };
    window.addEventListener("pof-native-purchase", onNativePurchase);
    return () => {
      window.removeEventListener("pof-native-purchase", onNativePurchase);
    };
  }, []);
  useEffect(() => {
    if (screen !== "home") setHomeProfileMenuOpen(false);
  }, [screen]);
  useEffect(() => {
    setSelectedFriendInviteUsernames((current) =>
      current.filter((username) =>
        Boolean(friendsByUsername[username.toLowerCase()]),
      ),
    );
  }, [friendsByUsername]);
  const handleSavePersonaProfile = useCallback((nextProfile) => {
    const normalized = normalizePersonaProfile(nextProfile);
    setPersonaProfile(normalized);
    if (normalized.inGameName) {
      setPlayers((currentPlayers) =>
        currentPlayers.map((player, index) => {
          if (index !== 0) return player;
          return {
            ...player,
            name: normalized.inGameName,
            personaBio: normalized.inGameBio || "",
            personaImageSrc: normalized.avatarSrc || "",
          };
        }),
      );
      setOnlineHostName((currentHostName) =>
        String(currentHostName || "").trim()
          ? currentHostName
          : normalized.inGameName,
      );
      setOnlinePlayerName((currentPlayerName) =>
        String(currentPlayerName || "").trim()
          ? currentPlayerName
          : normalized.inGameName,
      );
    }
  }, []);
  const handleAddFriendRequest = useCallback(
    (usernameInput) => {
      const username = normalizeFriendUsername(usernameInput);
      if (!username) {
        return { ok: false, message: "Enter a username first." };
      }
      const ownUsername = normalizeFriendUsername(
        personaProfile?.username || "",
      );
      if (ownUsername && username.toLowerCase() === ownUsername.toLowerCase()) {
        return { ok: false, message: "You cannot add yourself." };
      }
      let statusMessage = "";
      let didAdd = false;
      setFriendsList((current) => {
        const existing = current.find(
          (friend) =>
            normalizeFriendUsername(friend.username).toLowerCase() ===
            username.toLowerCase(),
        );
        if (existing) {
          statusMessage =
            existing.status === "accepted"
              ? "Friend already added."
              : "Friend request already pending.";
          return current;
        }
        statusMessage = `Friend request sent to @${username}.`;
        didAdd = true;
        const nextFriend = normalizeFriendRecord({
          id: `friend-${Date.now()}-${username.toLowerCase()}`,
          username,
          realName: username.charAt(0).toUpperCase() + username.slice(1),
          status: "pending-outgoing",
          isActive: false,
        });
        return nextFriend ? [...current, nextFriend] : current;
      });
      return { ok: didAdd, message: statusMessage };
    },
    [personaProfile?.username],
  );
  const handleAcceptFriendRequest = useCallback((username) => {
    const normalizedUsername = normalizeFriendUsername(username);
    if (!normalizedUsername) return;
    setFriendsList((current) =>
      current.map((friend) => {
        if (
          normalizeFriendUsername(friend.username).toLowerCase() !==
          normalizedUsername.toLowerCase()
        )
          return friend;
        return {
          ...friend,
          status: "accepted",
          isActive: true,
        };
      }),
    );
  }, []);
  const handleJoinFriendLobby = useCallback(
    (friendLobbyCode) => {
      const normalizedCode = String(friendLobbyCode || "")
        .trim()
        .toUpperCase();
      if (!normalizedCode) {
        setOnlineLobbyError(
          "Friend is not currently hosting a joinable lobby.",
        );
        setScreen("friends");
        return;
      }
      if (onlineMode || lobbyCode) {
        void leaveOnlineLobby({ nextScreen: "online-join" });
      }
      setJoinLobbyCodeInput(normalizedCode);
      setOnlineJoinStep("code");
      setOnlineJoinPreview(null);
      setOnlineLobbyError("");
      const defaultName =
        normalizePersonaProfile(personaProfile).inGameName || "Player 1";
      setOnlinePlayerName(defaultName);
      setScreen("online-join");
    },
    [lobbyCode, onlineMode, personaProfile, leaveOnlineLobby],
  );
  const toggleInviteFriendSelection = useCallback((username) => {
    const normalizedUsername = normalizeFriendUsername(username);
    if (!normalizedUsername) return;
    setSelectedFriendInviteUsernames((current) =>
      current.includes(normalizedUsername)
        ? current.filter((entry) => entry !== normalizedUsername)
        : [...current, normalizedUsername],
    );
  }, []);
  const applyAutomaticLobbyInvites = useCallback(
    ({ hostDisplayName = "", code = "" } = {}) => {
      const normalizedCode = String(code || "")
        .trim()
        .toUpperCase();
      if (!normalizedCode) return;
      const hostName =
        String(hostDisplayName || "").trim() ||
        personaProfile?.inGameName ||
        onlineHostName ||
        "Host";
      const inviteMessage = `${hostName} has invited you to an online game. Join now with the code ${normalizedCode}`;
      const selectedUsernames = new Set(
        selectedFriendInviteUsernames
          .map((value) => normalizeFriendUsername(value).toLowerCase())
          .filter(Boolean),
      );
      setFriendsList((current) =>
        current.map((friend) => {
          const friendUsername = normalizeFriendUsername(
            friend.username,
          ).toLowerCase();
          const shouldNotify =
            friend.status === "accepted" &&
            selectedUsernames.has(friendUsername);
          if (!shouldNotify) {
            if (!allowFriendsJoinLobby) {
              return {
                ...friend,
                allowFriendsJoinLobby: false,
                hostingLobbyCode: "",
              };
            }
            return friend;
          }
          return {
            ...friend,
            latestInviteMessage: inviteMessage,
            latestInviteAt: Date.now(),
          };
        }),
      );
      if (selectedUsernames.size > 0) {
        setOnlineLobbyError(`Invites sent: ${inviteMessage}`);
      }
    },
    [
      allowFriendsJoinLobby,
      onlineHostName,
      personaProfile?.inGameName,
      selectedFriendInviteUsernames,
    ],
  );
  useEffect(() => installNativeDiagnosticsBridge(setNativeDiagnostics), []);

  const openBugReport = useCallback(() => {
    setBugReportReturnScreen(screen);
    setGamePauseOpen(false);
    setScreen("bug-report");
  }, [screen]);

  const handleSelectHomeProfileMenu = useCallback((target) => {
    setHomeProfileMenuOpen(false);
    if (target === "persona") {
      setScreen("persona");
      return;
    }
    if (target === "friends") {
      setScreen("friends");
      return;
    }
    if (target === "settings") {
      setActiveSettingsTab("general");
      setScreen("settings");
      return;
    }
    if (target === "sign-out") {
      void (async () => {
        const startedCloud = isCloudAuthProvider(accountSession?.authProvider);
        await signOutCloud();
        if (!startedCloud) {
          clearAccountSession();
          setAccountSession(null);
          setScreen("account-gate");
          return;
        }
        const local = readAccountSession();
        setAccountSession(local || null);
        setScreen(local ? "home" : "account-gate");
      })();
    }
  }, [signOutCloud, accountSession]);
  const currentUserDisplayName = useMemo(
    () =>
      String(
        personaProfile?.realName || personaProfile?.inGameName || "Player 1",
      ).trim() || "Player 1",
    [personaProfile],
  );
  const currentUserUsername = useMemo(
    () => normalizeFriendUsername(personaProfile?.username || ""),
    [personaProfile],
  );
  useEffect(() => {
    setFriendsList((current) =>
      current.map((friend) => {
        if (friend.status !== "accepted") return friend;
        if (onlineRole !== "host") {
          return {
            ...friend,
            allowFriendsJoinLobby: false,
            hostingLobbyCode: "",
          };
        }
        return {
          ...friend,
          allowFriendsJoinLobby: Boolean(allowFriendsJoinLobby),
          hostingLobbyCode:
            allowFriendsJoinLobby && lobbyCode
              ? String(lobbyCode).trim().toUpperCase()
              : "",
        };
      }),
    );
  }, [allowFriendsJoinLobby, lobbyCode, onlineRole]);
  useEffect(() => {
    if (!onlineMode || !onlineVoiceEnabled) {
      void disconnectOnlineVoiceTransport();
      return;
    }
    const sessionSnapshot = onlineSessionRef.current;
    const effectiveLobbyCode =
      lobbyCode ||
      String(sessionSnapshot?.lobbyCode || "")
        .trim()
        .toUpperCase();
    const playerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
    const sessionToken = sessionSnapshot?.sessionToken || "";
    if (!effectiveLobbyCode || !playerId || !sessionToken) return;
    const connectionKey = `${effectiveLobbyCode}::${playerId}`;
    if (onlineVoiceTransportRef.current?.key === connectionKey) return;
    let cancelled = false;
    (async () => {
      await disconnectOnlineVoiceTransport();
      try {
        const { createVoicePartyTransport } = await import("./online/voicePartyTransport.js");
        const transport = await createVoicePartyTransport({
          lobbyCode: effectiveLobbyCode,
          playerId,
          sessionToken,
          onEvent: (event) => {
            if (event?.type === "media-devices-error") {
              setOnlineVoiceMicBlocked(true);
              setOnlineLobbyError(
                "Microphone access blocked. Allow mic permission in browser settings.",
              );
            }
            if (
              event?.type === "disconnected" &&
              onlineMode &&
              onlineVoiceEnabled
            ) {
              setOnlineLobbyError(
                "Voice chat disconnected. Reconnecting when possible...",
              );
            }
            if (event?.type === "local-speaking") {
              const sessionForVoice = onlineSessionRef.current;
              const activePlayerId = sessionForVoice?.playerId || playerId;
              if (!activePlayerId) return;
              setPartyTalkingPlayers((current) => ({
                ...current,
                [activePlayerId]: Boolean(event?.isTalking),
              }));
              onlineTransportRef.current?.setVoiceActivity({
                playerId: activePlayerId,
                isTalking: Boolean(event?.isTalking),
              });
            }
          },
        });
        if (cancelled) {
          await transport.disconnect();
          return;
        }
        onlineVoiceTransportRef.current = {
          key: connectionKey,
          transport,
        };
        await transport.setMuted(
          Boolean(onlineVoiceMuted) || !onlineVoiceEnabled,
        );
      } catch (error) {
        if (cancelled) return;
        setOnlineLobbyError(
          mapLobbyErrorToMessage(
            error,
            "Unable to connect party voice chat right now.",
          ),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    disconnectOnlineVoiceTransport,
    lobbyCode,
    onlineJoinedPlayerId,
    onlineMode,
    onlineVoiceEnabled,
    onlineVoiceMuted,
  ]);
  useEffect(() => {
    const activeTransport = onlineVoiceTransportRef.current?.transport;
    if (!activeTransport) return;
    const sessionSnapshot = onlineSessionRef.current;
    const selfPlayerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
    const activeRound = roundSyncRef.current;
    let oneWordCurrentPlayerId = String(
      activeRound?.oneWordCurrentPlayerId || "",
    ).trim();
    if (!oneWordCurrentPlayerId && activeRound?.oneWordTurnOrder) {
      const order = Array.isArray(activeRound.oneWordTurnOrder)
        ? activeRound.oneWordTurnOrder
        : [];
      const turnIndex = Math.max(0, Number(activeRound.oneWordTurnIndex) || 0);
      oneWordCurrentPlayerId = String(order[turnIndex] || "").trim();
    }
    const oneWordTurnGatesMic =
      screen === "one-word" &&
      onlineMode &&
      oneWordCurrentPlayerId &&
      oneWordCurrentPlayerId !== selfPlayerId;
    activeTransport
      .setMuted(
        !onlineVoiceEnabled ||
          onlineVoiceMuted ||
          oneWordTurnGatesMic ||
          onlineVoiceMicBlocked,
      )
      .catch(() => {});
  }, [
    onlineVoiceEnabled,
    onlineVoiceMuted,
    onlineVoiceMicBlocked,
    onlineMode,
    screen,
    onlineJoinedPlayerId,
    round?.oneWordCurrentPlayerId,
    round?.oneWordTurnIndex,
  ]);
  useEffect(() => {
    const transport = onlineTransportRef.current;
    const sessionSnapshot = onlineSessionRef.current;
    const playerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
    const effectiveLobbyCode =
      lobbyCode ||
      String(sessionSnapshot?.lobbyCode || "")
        .trim()
        .toUpperCase();
    if (!transport?.setVoiceActivity || !playerId || !effectiveLobbyCode)
      return;
    transport.setVoiceActivity({ playerId, isTalking: false });
  }, [
    lobbyCode,
    onlineJoinedPlayerId,
    onlineVoiceMuted,
    onlineVoiceEnabled,
    onlineMode,
    screen,
  ]);
  useEffect(
    () => () => {
      void disconnectOnlineVoiceTransport();
    },
    [disconnectOnlineVoiceTransport],
  );
  useEffect(() => {
    if (screen === "online-join") {
      setOnlineLobbyError("");
      setOnlineJoinStep("code");
      setOnlineJoinPreview(null);
    }
  }, [screen]);
  useEffect(() => {
    const session = onlineSessionRef.current;
    if (
      !session?.lobbyCode ||
      !session?.playerId ||
      !session?.role ||
      !session?.sessionToken
    )
      return;
    if (onlineMode || lobbyCode) return;
    let cancelled = false;
    (async () => {
      try {
        const resumed = await resumeLobbySessionOnServer(session.lobbyCode, {
          playerId: session.playerId,
          sessionToken: session.sessionToken,
          clientId: onlineClientId,
        });
        if (cancelled || !resumed?.lobby) return;
        const normalizedRole = session.role === "host" ? "host" : "player";
        const playersFromSnapshot = Array.isArray(resumed.lobby.players)
          ? resumed.lobby.players
          : [];
        const resolvedPlayer =
          resumed.player ||
          playersFromSnapshot.find(
            (player) => player.id === session.playerId,
          ) ||
          null;
        const nextSession = {
          lobbyCode: String(
            resumed.lobby.code || session.lobbyCode,
          ).toUpperCase(),
          role: normalizedRole,
          playerId: resolvedPlayer?.id || session.playerId,
          playerName: resolvedPlayer?.name || session.playerName || "",
          hostName: resumed.lobby.hostName || session.hostName || "",
          sessionToken: resumed.sessionToken || session.sessionToken,
        };
        onlineSessionRef.current = nextSession;
        setStoredOnlineSession(nextSession);
        setOnlineMode(true);
        setOnlineRole(normalizedRole);
        setLobbyCode(nextSession.lobbyCode);
        setOnlineHostName(nextSession.hostName);
        setOnlinePlayerName(nextSession.playerName);
        setOnlineJoinedPlayerId(nextSession.playerId);
        setOnlineLobbyPlayers(playersFromSnapshot);
        setOnlineLobbyStatus(resumed.lobby.status || "waiting");
        if (playersFromSnapshot.length) {
          setPlayers(toGamePlayers(playersFromSnapshot));
        }
        setScreen(
          normalizedRole === "host"
            ? "online-lobby-created"
            : "online-lobby-waiting",
        );
      } catch (error) {
        if (cancelled) return;
        onlineSessionRef.current = null;
        setStoredOnlineSession(null);
        setOnlineLobbyError(
          mapLobbyErrorToMessage(
            error,
            "Saved lobby session expired. Rejoin with a fresh lobby code.",
          ),
        );
        setOnlineMode(false);
        setOnlineRole("offline");
        setLobbyCode("");
        setOnlineJoinedPlayerId("");
        setScreen("online-join");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onlineMode, lobbyCode, onlineClientId]);
  useEffect(() => {
    const session = onlineSessionRef.current;
    const shouldKeepTransportAlive =
      onlineMode || (session && ONLINE_CONNECTION_ACTIVE_SCREENS.has(screen));
    const effectiveLobbyCode =
      lobbyCode ||
      String(session?.lobbyCode || "")
        .trim()
        .toUpperCase();
    if (!shouldKeepTransportAlive || !effectiveLobbyCode) return undefined;
    const transport = createLobbyTransport({
      lobbyCode: effectiveLobbyCode,
      playerId: session?.playerId || onlineJoinedPlayerId,
      sessionToken: session?.sessionToken || "",
      onSnapshot: (snapshot) => {
        if (!snapshot) {
          const codeToCheck = effectiveLobbyCode;
          setOnlineLobbyError("Connection lost, retrying…");
          void readLobbySnapshot(codeToCheck)
            .then((lobby) => {
              if (lobby) {
                setOnlineLobbyError("");
                void onlineTransportRef.current?.syncSnapshot?.();
                return;
              }
              setOnlineLobbyPlayers([]);
              setOnlineLobbyStatus("closed");
              setOnlineLobbyError("This lobby has ended.");
              if (onlineRole === "player") {
                setOnlineMode(false);
                setOnlineRole("offline");
                setLobbyCode("");
                setOnlineJoinedPlayerId("");
                setScreen("online-join");
              }
            })
            .catch(() => {
              setOnlineLobbyError("Connection lost, retrying…");
            });
          return;
        }
        const snapshotPlayers = Array.isArray(snapshot.players)
          ? snapshot.players
          : [];
        const hostForClient = snapshotPlayers.find(
          (player) => player.clientId === onlineClientId && player.isHost,
        );
        const nextRole = hostForClient ? "host" : "player";
        const nextJoinedPlayer =
          snapshotPlayers.find(
            (player) => player.clientId === onlineClientId,
          ) || null;
        if (onlineMode) {
          setOnlineRole(nextRole);
          const sessionSnapshot = onlineSessionRef.current;
          if (sessionSnapshot) {
            const nextSession = {
              ...sessionSnapshot,
              role: nextRole,
              playerId: nextJoinedPlayer?.id || sessionSnapshot.playerId,
              playerName: nextJoinedPlayer?.name || sessionSnapshot.playerName,
            };
            onlineSessionRef.current = nextSession;
            setStoredOnlineSession(nextSession);
          }
          if (screen === "online-lobby-waiting" && nextRole === "host") {
            setScreen("online-lobby-created");
          }
        }
        setOnlineLobbyPlayers(snapshotPlayers);
        setOnlineLobbyMaxPlayers(Number(snapshot.maxPlayers || MAX_PLAYERS));
        setOnlineLobbyStatus(snapshot.status || "waiting");
        setOnlineHostName(snapshot.hostName || "Host");
        if (ONLINE_CONNECTION_ACTIVE_SCREENS.has(screen)) {
          setOnlineLobbyError("Reconnected to lobby sync.");
        } else {
          setOnlineLobbyError("");
        }
        setOnlineJoinedPlayerId((current) => {
          if (
            current &&
            snapshotPlayers.some((player) => player.id === current)
          )
            return current;
          const byClient = snapshotPlayers.find(
            (player) => player.clientId === onlineClientId,
          );
          return byClient?.id || current;
        });
        if (snapshotPlayers.length) {
          const nextOnlinePlayers = toGamePlayers(snapshotPlayers);
          const nextSignature = playersStateSignature(nextOnlinePlayers);
          setPlayers((current) => {
            const currentSignature = playersStateSignature(current);
            return currentSignature === nextSignature
              ? current
              : nextOnlinePlayers;
          });
        }
        if (snapshot.status === "ended") {
          const winnerName = String(snapshot.endedWinnerName || "").trim();
          const winnerScore = Math.max(
            0,
            Number(snapshot.endedWinnerScore || 0),
          );
          const endSummary = winnerName
            ? `Game ended due to insufficient players. Winner: ${winnerName} (${winnerScore} pts).`
            : "Game ended due to insufficient players.";
          setOnlineLobbyError(endSummary);
          setRound(null);
          setOnlinePrivatePrompt(null);
          setOnlinePrivatePromptError("");
          onlineSessionRef.current = null;
          setStoredOnlineSession(null);
          setOnlineMode(false);
          setOnlineRole("offline");
          setLobbyCode("");
          setOnlineJoinedPlayerId("");
          setOnlineLobbyStatus("ended");
          setCopyState((current) => ({
            ...current,
            winner: endSummary,
          }));
          setScreen("final");
          return;
        }
        if (snapshot.status === "started" && snapshot.startedRevision) {
          devicePromptHistory.noteOnlineGame(String(snapshot.startedRevision));
        }
        if (
          snapshot.status === "started" &&
          typeof snapshot.activeRound?.promptKey === "string"
        ) {
          devicePromptHistory.recordSeen(snapshot.activeRound.promptKey);
        }
        if (
          snapshot.status === "started" &&
          snapshot.activeRound &&
          (screen === "online-lobby-created" ||
            screen === "online-lobby-waiting")
        ) {
          if (
            snapshot.startedRevision &&
            onlineStartedRevisionHandledRef.current !== snapshot.startedRevision
          ) {
            devicePromptHistory.noteOnlineGame(String(snapshot.startedRevision));
            onlineStartedRevisionHandledRef.current = snapshot.startedRevision;
          }
          void syncOnlineRoundFromSnapshot(
            {
              ...snapshot,
              players: snapshotPlayers,
              code: snapshot.code || effectiveLobbyCode,
            },
            { openHostIntro: true },
          );
        } else if (snapshot.status === "started" && snapshot.activeRound) {
          const activeRound = snapshot.activeRound;
          if (onlineMode) {
            const syncSignature = buildOnlineRoundLiveSyncSignature(activeRound);
            if (onlineRoundLiveSyncRef.current !== syncSignature) {
              onlineRoundLiveSyncRef.current = syncSignature;
              void syncOnlineRoundFromSnapshot(
                {
                  ...snapshot,
                  players: snapshotPlayers,
                  code: snapshot.code || effectiveLobbyCode,
                },
                { openHostIntro: false },
              );
            }
          }
        }
      },
      onEvent: (event) => {
        if (event?.type === "connect-error") {
          setOnlineLobbyError("Connection lost. Reconnecting for up to 60s...");
        }
        if (event?.type === "party-chat-message" && event?.message) {
          const msg = event.message;
          if (
            isPlayerBlocked({ id: msg.playerId, name: msg.playerName }, blockedPlayerKeys)
          ) {
            return;
          }
          setPartyChatMessages((current) => {
            const next = [...current, msg];
            return next.slice(-120);
          });
        }
        if (event?.type === "player-kicked" && event?.payload) {
          const kickedId = String(event.payload.playerId || "").trim();
          if (kickedId && kickedId === onlineSessionRef.current?.playerId) {
            setOnlineLobbyError("You were removed from this lobby by the host.");
            void leaveOnlineLobby({
              nextScreen: "online-join",
              preserveError: true,
              alreadyRemoved: true,
            });
          }
        }
        if (event?.type === "lobby-closed") {
          setOnlineLobbyError("This lobby has ended.");
          void leaveOnlineLobby({
            nextScreen: "home",
            preserveError: true,
            alreadyRemoved: true,
          });
        }
        if (event?.type === "player-removed" && event?.payload?.reason === "not-ready") {
          const removedId = String(event.payload.playerId || "").trim();
          if (removedId && removedId === onlineSessionRef.current?.playerId) {
            setOnlineLobbyError(
              "You were not ready when the host started, so you were removed from the lobby.",
            );
            void leaveOnlineLobby({
              nextScreen: "online-join",
              preserveError: true,
              alreadyRemoved: true,
            });
          }
        }
        if (event?.type === "party-voice-activity" && event?.payload) {
          const payload = event.payload;
          const talkingPlayerId = String(payload.playerId || "").trim();
          if (!talkingPlayerId) return;
          setPartyTalkingPlayers((current) => ({
            ...current,
            [talkingPlayerId]: Boolean(payload.isTalking),
          }));
        }
      },
    });
    onlineTransportRef.current = transport;
    transport.syncSnapshot();
    return () => {
      transport.close();
      if (onlineTransportRef.current === transport) {
        onlineTransportRef.current = null;
      }
    };
  }, [onlineMode, lobbyCode, onlineClientId, screen, onlineRole, blockedPlayerKeys]);
  useEffect(
    () =>
      setLiarCount((cur) =>
        Math.max(1, Math.min(Math.max(1, Math.floor(players.length / 2)), cur)),
      ),
    [players.length],
  );
  const themedKey = (key) => {
    if (isIanPosterVoiceTheme(canonicalThemeName)) return key;
    const overridesByTheme =
      THEME_STINGER_KEY_OVERRIDES[canonicalThemeName] ||
      THEME_STINGER_KEY_OVERRIDES[toCanonicalThemeName(canonicalThemeName)] ||
      {};
    return overridesByTheme[key] || key;
  };
  const themedHostStingerLineByRoundTypeId = useMemo(
    () =>
      Object.fromEntries(
        Object.values(ROUND_TYPES).map((roundType) => [
          roundType.id,
          pickThemeHostRoundStinger(
            canonicalThemeName,
            roundType.id,
            roundType.name,
          ),
        ]),
      ),
    [canonicalThemeName],
  );
  const totalRounds =
    winCondition === "rounds" ? players.length * roundsPerPlayer : 99;
  const hasScoreWinner = (list) =>
    winCondition === "points" &&
    list.some((player) => player.score >= pointsToWin);

  async function fetchOnlinePrivatePrompt({
    lobbyCodeValue,
    playerId,
    sessionToken,
    clearErrorOnSuccess = true,
  }) {
    const normalizedCode = String(lobbyCodeValue || "")
      .trim()
      .toUpperCase();
    if (!normalizedCode || !playerId || !sessionToken) return null;
    try {
      const payload = await readPrivateRoundOnServer(normalizedCode, {
        playerId,
        sessionToken,
      });
      const nextPrompt = payload?.round || null;
      if (nextPrompt) {
        setOnlinePrivatePrompt(nextPrompt);
        if (Array.isArray(nextPrompt?.box?.layerHistoryIds)) {
          recordBoxHistory(devicePromptHistory, { layerHistoryIds: nextPrompt.box.layerHistoryIds });
        }
        if (clearErrorOnSuccess) setOnlinePrivatePromptError("");
      }
      return nextPrompt;
    } catch (error) {
      setOnlinePrivatePromptError(
        mapLobbyErrorToMessage(
          error,
          "Unable to load your private prompt right now.",
        ),
      );
      return null;
    }
  }

  function applyRotatedOnlineSession(rotatedSessionToken, sessionSnapshot) {
    if (
      !rotatedSessionToken ||
      rotatedSessionToken === sessionSnapshot?.sessionToken
    ) {
      return sessionSnapshot;
    }
    const nextSession = {
      ...(sessionSnapshot || {}),
      sessionToken: rotatedSessionToken,
    };
    onlineSessionRef.current = nextSession;
    setStoredOnlineSession(nextSession);
    onlineTransportRef.current?.updateSessionToken(nextSession.sessionToken);
    return nextSession;
  }

  async function syncOnlineRoundFromSnapshot(
    snapshot,
    { openHostIntro = false } = {},
  ) {
    if (!snapshot?.activeRound) return null;
    const snapshotPlayers = Array.isArray(snapshot.players)
      ? snapshot.players
      : [];
    const gamePlayersFromSnapshot = snapshotPlayers.length
      ? toGamePlayers(snapshotPlayers)
      : [];
    if (snapshotPlayers.length) {
      setPlayers(gamePlayersFromSnapshot);
    }
    const serverRound = snapshot.activeRound;
    const normalizedPhase =
      String(serverRound.phase || "").trim() || "host-intro";
    setRound(serverRound);
    if (typeof serverRound.promptKey === "string") {
      devicePromptHistory.recordSeen(serverRound.promptKey);
    }
    if (serverRound.roundTypeId === "boxonfire" && serverRound.boxesByPlayerId) {
      recordBoxHistory(devicePromptHistory, { layerHistoryIds: collectBoxLayerHistoryIds(serverRound.boxesByPlayerId) });
    }
    setRoundNumber(serverRound.roundNumber || 1);
    setRevealIndex(0);
    setLocalOneWordIndex(0);
    setVotesByPlayerId(serverRound.votesByPlayerId || {});
    const resolution = serverRound.resolution || null;
    setTally(resolution?.tally || {});
    setRoundGains(resolution?.roundGains || {});
    setRoundBreakdown(resolution?.roundBreakdown || {});
    setImposterCaught(Boolean(resolution?.imposterCaught));
    setOnlinePrivatePrompt(null);
    setOnlinePrivatePromptError("");
    const sessionSnapshot = onlineSessionRef.current;
    if (sessionSnapshot?.playerId && sessionSnapshot?.sessionToken) {
      await fetchOnlinePrivatePrompt({
        lobbyCodeValue: snapshot.code || lobbyCode,
        playerId: sessionSnapshot.playerId,
        sessionToken: sessionSnapshot.sessionToken,
      });
    }
    if (normalizedPhase === "lobby-pending") {
      if (onlineMode && onlineRole !== "host") {
        setScreen("online-match-waiting");
        return serverRound;
      }
      const drawn = withE2eRoundTypeDraw(drawTurnOptions(activeCategories));
      setRoundTypeOptions(drawn.roundTypeOptions);
      setCategoryOptions(drawn.categoryOptions);
      setSelectedRoundType(null);
      setRound({
        chooserId: gamePlayersFromSnapshot[0]?.id,
        roundNumber: 1,
      });
      setRoundNumber(1);
      setScreen("round-type-choice");
      return serverRound;
    }
    if (openHostIntro || normalizedPhase === "host-intro") {
      refreshCopy(["passPhone", "revealNormal", "revealLiar"]);
      setCopyState((cur) => ({
        ...cur,
        hostStinger: pickThemeHostRoundStinger(
          canonicalThemeName,
          serverRound.roundTypeId,
          serverRound.roundTypeName,
        ),
      }));
      setScreen("host-intro");
      return serverRound;
    }
    if (normalizedPhase === "twotruths-input") {
      refreshCopy(["passPhone"]);
      setTwoTruthsInputIndex(
        Math.max(
          0,
          Number(serverRound.twoTruthsData?.inputPlayerIndex) || 0,
        ),
      );
      setScreen("twotruths-input");
      return serverRound;
    }
    if (normalizedPhase === "twotruths-voting") {
      setTwoTruthsVotesByVoterId(serverRound.twoTruthsData?.votesByVoterId || {});
      setVotingPlayerOrder(shuffle(gamePlayersFromSnapshot.map((player) => player.id)));
      refreshCopy(["voting"]);
      setScreen("twotruths-voting");
      return serverRound;
    }
    if (normalizedPhase === "reveal") {
      refreshCopy(["passPhone", "revealNormal", "revealLiar"]);
      setScreen("reveal");
      return serverRound;
    }
    if (normalizedPhase === "one-word") {
      refreshCopy(["discussion"]);
      setScreen("one-word");
      return serverRound;
    }
    if (normalizedPhase === "discussion") {
      refreshCopy(["discussion"]);
      setScreen("discussion");
      return serverRound;
    }
    if (normalizedPhase === "voting") {
      setVotingPlayerOrder(
        shuffle(gamePlayersFromSnapshot.map((player) => player.id)),
      );
      refreshCopy(["voting"]);
      setScreen("voting");
      return serverRound;
    }
    if (normalizedPhase === "twotruths-reveal") {
      playSfx(IMPOSTER_FOUND_SFX_SRC, { volume: 0.78 });
      setScreen("twotruths-reveal");
      return serverRound;
    }
    if (normalizedPhase === "liar-reveal") {
      playSfx(IMPOSTER_FOUND_SFX_SRC, { volume: 0.8 });
      refreshCopy([Boolean(resolution?.imposterCaught) ? "caught" : "escaped"]);
      const roundRecordKey = `${snapshot.code || lobbyCode}:${serverRound.roundNumber || 0}:round`;
      if (profileRoundRecordedRef.current !== roundRecordKey && resolution) {
        profileRoundRecordedRef.current = roundRecordKey;
        const snapshotGamePlayers = toGamePlayers(snapshotPlayers);
        const selfPlayerId =
          sessionSnapshot?.playerId || onlineJoinedPlayerId || "";
        commitPlayerProfileUpdate((current) => {
          const result = recordRoundOutcome(current, {
            players: snapshotGamePlayers,
            round: serverRound,
            resolution,
            themeName: canonicalThemeName,
            attribution: "online",
            onlinePlayerId: selfPlayerId,
            personaInGameName:
              normalizePersonaProfile(personaProfile).inGameName || "",
          });
          applyNewlyUnlockedAchievements(result.newlyUnlockedAchievements);
          return result.profile;
        });
      }
      setScreen("liar-reveal");
      return serverRound;
    }
    if (normalizedPhase === "results") {
      refreshCopy([Boolean(resolution?.imposterCaught) ? "caught" : "escaped"]);
      setScreen("results");
      return serverRound;
    }
    if (normalizedPhase === "final") {
      refreshCopy(["winner"]);
      setScreen("final");
      return serverRound;
    }
    setScreen("host-intro");
    return serverRound;
  }

  async function runOnlinePhaseAdvance() {
    if (!onlineMode || !lobbyCode) return null;
    if (onlineRole !== "host") return null;
    const sessionSnapshot = onlineSessionRef.current;
    const playerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
    const sessionToken = sessionSnapshot?.sessionToken || "";
    if (!playerId || !sessionToken) {
      setOnlineSessionRecovery(true);
      setOnlineLobbyError("We could not refresh your host session. Rejoin this lobby, or start a new one.");
      return null;
    }
    const expectedPhase = String(roundSyncRef.current?.phase || "");
    if (phaseAdvanceRequestRef.current.phase !== expectedPhase || !phaseAdvanceRequestRef.current.requestId) {
      phaseAdvanceRequestRef.current = {
        phase: expectedPhase,
        requestId: `phase-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      };
    }
    setOnlinePhasePending(true);
    try {
      const result = await advanceRoundPhaseOnServer(lobbyCode, {
        playerId,
        sessionToken,
        expectedPhase,
        requestId: phaseAdvanceRequestRef.current.requestId,
      });
      applyRotatedOnlineSession(
        result?.rotatedSessionToken,
        sessionSnapshot,
      );
      setOnlineLobbyError("");
      if (result?.lobby?.activeRound) {
        return await syncOnlineRoundFromSnapshot(result.lobby, {
          openHostIntro: false,
        });
      }
      const synced = await onlineTransportRef.current?.syncSnapshot();
      if (synced?.activeRound) {
        return await syncOnlineRoundFromSnapshot(synced, {
          openHostIntro: false,
        });
      }
      return null;
    } catch (error) {
      setOnlineLobbyError(
        mapLobbyErrorToMessage(error, "Unable to advance phase right now."),
      );
      return null;
    } finally {
      setOnlinePhasePending(false);
    }
  }

  async function runOnlineOneWordAction(action, word = "") {
    if (!onlineMode || !lobbyCode) return null;
    const sessionSnapshot = onlineSessionRef.current;
    const playerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
    const sessionToken = sessionSnapshot?.sessionToken || "";
    if (!playerId || !sessionToken) {
      setOnlineLobbyError("Session expired. Rejoin lobby to continue.");
      return null;
    }
    setOneWordSubmitPending(true);
    try {
      const result = await submitOneWordTurnOnServer(lobbyCode, {
        playerId,
        sessionToken,
        action,
        word,
      });
      if (
        result?.rotatedSessionToken &&
        result.rotatedSessionToken !== sessionToken
      ) {
        const nextSession = {
          ...(sessionSnapshot || {}),
          sessionToken: result.rotatedSessionToken,
        };
        onlineSessionRef.current = nextSession;
        setStoredOnlineSession(nextSession);
        onlineTransportRef.current?.updateSessionToken(
          nextSession.sessionToken,
        );
      }
      setOnlineLobbyError("");
      if (result?.lobby?.activeRound) {
        return await syncOnlineRoundFromSnapshot(result.lobby, {
          openHostIntro: false,
        });
      }
      const synced = await onlineTransportRef.current?.syncSnapshot();
      if (synced?.activeRound) {
        return await syncOnlineRoundFromSnapshot(synced, {
          openHostIntro: false,
        });
      }
      return null;
    } catch (error) {
      setOnlineLobbyError(
        mapLobbyErrorToMessage(error, "Unable to submit one-word turn."),
      );
      return null;
    } finally {
      setOneWordSubmitPending(false);
    }
  }

  async function submitOnlineVotes({ closeVoting = false } = {}) {
    if (!onlineMode || !lobbyCode) return null;
    const sessionSnapshot = onlineSessionRef.current;
    const playerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
    const sessionToken = sessionSnapshot?.sessionToken || "";
    if (!playerId || !sessionToken) {
      setOnlineLobbyError("Session expired. Rejoin lobby to continue.");
      return null;
    }
    setOnlineVoteSubmissionPending(true);
    try {
      const votesByPlayerIdToSubmit = onlineMode
        ? { [playerId]: votesByPlayerId[playerId] || "" }
        : votesByPlayerId;
      const result = await submitRoundVotesOnServer(lobbyCode, {
        playerId,
        sessionToken,
        votesByPlayerId: votesByPlayerIdToSubmit,
        closeVoting,
      });
      if (
        result?.rotatedSessionToken &&
        result.rotatedSessionToken !== sessionToken
      ) {
        const nextSession = {
          ...(sessionSnapshot || {}),
          sessionToken: result.rotatedSessionToken,
        };
        onlineSessionRef.current = nextSession;
        setStoredOnlineSession(nextSession);
        onlineTransportRef.current?.updateSessionToken(
          nextSession.sessionToken,
        );
      }
      setOnlineLobbyError("");
      if (result?.lobby?.activeRound) {
        const syncedRound = await syncOnlineRoundFromSnapshot(result.lobby, {
          openHostIntro: false,
        });
        if (result?.lobby?.activeRound?.phase === "liar-reveal") {
          playSfx(IMPOSTER_FOUND_SFX_SRC, { volume: 0.8 });
        }
        return syncedRound;
      }
      const synced = await onlineTransportRef.current?.syncSnapshot();
      if (synced?.activeRound) {
        const syncedRound = await syncOnlineRoundFromSnapshot(synced, {
          openHostIntro: false,
        });
        if (synced?.activeRound?.phase === "liar-reveal") {
          playSfx(IMPOSTER_FOUND_SFX_SRC, { volume: 0.8 });
        }
        return syncedRound;
      }
      return null;
    } catch (error) {
      setOnlineLobbyError(
        mapLobbyErrorToMessage(error, "Unable to submit votes right now."),
      );
      return null;
    } finally {
      setOnlineVoteSubmissionPending(false);
    }
  }

  async function recoverHostSessionToken() {
    const current = onlineSessionRef.current;
    if (current?.sessionToken) return current.sessionToken;
    const stored = getStoredOnlineSession();
    if (!stored?.playerId || !stored?.sessionToken) return "";
    const storedCode = String(stored.lobbyCode || "").trim().toUpperCase();
    if (storedCode && lobbyCode && storedCode !== String(lobbyCode).trim().toUpperCase()) return "";
    try {
      const resumed = await resumeLobbySessionOnServer(lobbyCode, {
        playerId: stored.playerId,
        sessionToken: stored.sessionToken,
        clientId: onlineClientId,
      });
      if (!resumed?.sessionToken) return "";
      const nextSession = {
        ...stored,
        lobbyCode,
        role: stored.role || "host",
        sessionToken: resumed.sessionToken,
        playerId: resumed.player?.id || stored.playerId,
      };
      onlineSessionRef.current = nextSession;
      setStoredOnlineSession(nextSession);
      onlineTransportRef.current?.updateSessionToken(nextSession.sessionToken);
      return nextSession.sessionToken;
    } catch {
      return "";
    }
  }

  async function createNextOnlineRound({ openHostIntro = true } = {}) {
    if (!onlineMode || onlineRole !== "host" || !lobbyCode) return null;
    if (nextRoundInFlightRef.current) return nextRoundInFlightRef.current;
    const work = (async () => {
      const currentSession = onlineSessionRef.current;
      let hostSessionToken = currentSession?.sessionToken || "";
      if (!hostSessionToken) hostSessionToken = await recoverHostSessionToken();
      if (!hostSessionToken) {
        setOnlineSessionRecovery(true);
        setOnlineLobbyError(
          "We could not refresh your host session. Rejoin this lobby, or start a new one.",
        );
        return null;
      }
      try {
        const result = await createNextRoundOnServer(lobbyCode, {
          hostClientId: onlineClientId,
          sessionToken: hostSessionToken,
        });
        const rotatedHostToken = result?.rotatedSessionToken || hostSessionToken;
        if (rotatedHostToken && rotatedHostToken !== hostSessionToken) {
          const nextSession = {
            ...(onlineSessionRef.current || currentSession || {}),
            sessionToken: rotatedHostToken,
          };
          onlineSessionRef.current = nextSession;
          setStoredOnlineSession(nextSession);
          onlineTransportRef.current?.updateSessionToken(nextSession.sessionToken);
        }
        if (result?.lobby?.activeRound) {
          await syncOnlineRoundFromSnapshot(result.lobby, { openHostIntro });
        }
        setOnlineSessionRecovery(false);
        setOnlineLobbyError("");
        return result?.lobby?.activeRound || result?.round || null;
      } catch (error) {
        setOnlineLobbyError(
          mapLobbyErrorToMessage(error, "Unable to generate the next round."),
        );
        return null;
      }
    })();
    nextRoundInFlightRef.current = work;
    try {
      return await work;
    } finally {
      if (nextRoundInFlightRef.current === work) nextRoundInFlightRef.current = null;
    }
  }

  async function handleAdvanceReveal() {
    if (onlineMode) {
      if (revealIndex < players.length - 1) {
        setRevealIndex((currentIndex) => currentIndex + 1);
        return;
      }
      if (onlineRole !== "host") {
        return;
      }
      await runOnlinePhaseAdvance();
      return;
    }
    if (revealIndex < players.length - 1) {
      setRevealIndex((r) => r + 1);
      return;
    }
    refreshCopy(["discussion"]);
    setLocalOneWordIndex(0);
    setScreen("one-word");
  }

  function handleLocalOneWordNext() {
    if (localOneWordIndex < players.length - 1) {
      setLocalOneWordIndex((index) => index + 1);
      return;
    }
    refreshCopy(["discussion"]);
    setScreen("discussion");
  }

  function beginVotingPhase() {
    setVotesByPlayerId(
      Object.fromEntries(players.map((player) => [player.id, ""])),
    );
    setVotingPlayerOrder(shuffle(players.map((player) => player.id)));
    refreshCopy(["voting"]);
    setScreen("voting");
  }

  function finalizeTwoTruthsInputPhase(nextRound) {
    const submissions =
      nextRound?.twoTruthsData?.submissionsByPlayerId &&
      typeof nextRound.twoTruthsData.submissionsByPlayerId === "object"
        ? nextRound.twoTruthsData.submissionsByPlayerId
        : {};
    const presentationsByPlayerId = buildPresentationsFromSubmissions(submissions);
    setRound((current) => ({
      ...current,
      twoTruthsData: {
        ...(current?.twoTruthsData || createEmptyTwoTruthsData()),
        presentationsByPlayerId,
      },
    }));
    setTwoTruthsVotesByVoterId({});
    setVotingPlayerOrder(shuffle(players.map((player) => player.id)));
    refreshCopy(["voting"]);
    setScreen("twotruths-voting");
  }

  async function handleTwoTruthsPlayerSubmission(submission) {
    const player = players[twoTruthsInputIndex];
    if (!player?.id || !round) return;
    if (onlineMode && lobbyCode) {
      const sessionSnapshot = onlineSessionRef.current;
      const sessionToken = sessionSnapshot?.sessionToken || "";
      const playerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
      if (!sessionToken || !playerId) {
        setOnlineLobbyError("Session expired. Rejoin lobby to continue.");
        return;
      }
      try {
        const result = await submitTwoTruthsSubmissionOnServer(lobbyCode, {
          playerId,
          sessionToken,
          submission,
        });
        applyRotatedOnlineSession(
          result?.rotatedSessionToken,
          sessionSnapshot,
        );
        setOnlineLobbyError("");
        if (result?.lobby?.activeRound) {
          await syncOnlineRoundFromSnapshot(
            {
              ...result.lobby,
              code: result.lobby.code || lobbyCode,
              players: result.lobby.players || [],
            },
            { openHostIntro: false },
          );
        }
      } catch (error) {
        setOnlineLobbyError(
          mapLobbyErrorToMessage(error, "Unable to submit your lines."),
        );
      }
      return;
    }
    const nextSubmissions = {
      ...(round.twoTruthsData?.submissionsByPlayerId || {}),
      [player.id]: submission,
    };
    const nextRound = {
      ...round,
      twoTruthsData: {
        ...(round.twoTruthsData || createEmptyTwoTruthsData()),
        submissionsByPlayerId: nextSubmissions,
      },
    };
    setRound(nextRound);
    if (twoTruthsInputIndex < players.length - 1) {
      setTwoTruthsInputIndex((index) => index + 1);
      return;
    }
    finalizeTwoTruthsInputPhase(nextRound);
  }

  function startGame(seedPlayers = null) {
    const basePlayers =
      seedPlayers && seedPlayers.length ? seedPlayers : players;
    const drawn = withE2eRoundTypeDraw(drawTurnOptions(activeCategories));
    if (!drawn.categoryOptions.length) return;
    const resetPlayers = basePlayers.map((player) => ({ ...player, score: 0 }));
    setPlayers(resetPlayers);
    setRoundNumber(1);
    setCurrentRoundOwnerIndex(0);
    setPreviousRoundType(null);
    setSelectedRoundType(null);
    setRoundTypeOptions(drawn.roundTypeOptions);
    setCategoryOptions(drawn.categoryOptions);
    setRound({ chooserId: resetPlayers[0]?.id, roundNumber: 1 });
    devicePromptHistory.beginGame();
    setVotesByPlayerId({});
    setTally({});
    setRoundGains({});
    setRoundBreakdown({});
    setImposterCaught(false);
    setOnlinePrivatePrompt(null);
    setOnlinePrivatePromptError("");
    refreshCopy(["chooser"]);
    commitPlayerProfileUpdate((current) => {
      const result = recordHostedGame(current);
      applyNewlyUnlockedAchievements(result.newlyUnlockedAchievements);
      return result.profile;
    });
    setScreen("game-intro");
  }
  useEffect(() => {
    if (screen !== "category-choice") return;
    if (!selectedRoundType || !usesNoCategorySelection(selectedRoundType)) return;
    const fallbackCategory = categoryOptions[0] || activeCategories[0];
    if (!fallbackCategory?.id) return;
    chooseCategory(fallbackCategory.id);
  }, [screen, selectedRoundType, categoryOptions, activeCategories]);
  async function chooseCategory(categoryId) {
    const category = activeCategories.find((c) => c.id === categoryId);
    if (!category) return;
    if (roundNumber > 1 && !selectedRoundType) return;
    const selectedTypeForRound =
      roundNumber === 1
        ? selectedRoundType || pickCompatibleRoundTypeId(activeCategories)
        : selectedRoundType;
    if (!selectedTypeForRound) return;
    if (
      isPictureOnlyCategory(category.id) &&
      selectedTypeForRound !== "picture"
    )
      return;
    if (onlineMode && onlineRole !== "host") {
      return;
    }
    if (onlineMode && onlineRole === "host" && lobbyCode) {
      const sessionSnapshot = onlineSessionRef.current;
      let hostSessionToken = sessionSnapshot?.sessionToken || "";
      if (!hostSessionToken) hostSessionToken = await recoverHostSessionToken();
      if (!hostSessionToken) {
        setOnlineSessionRecovery(true);
        setOnlineLobbyError(
          "We could not refresh your host session. Rejoin this lobby, or start a new one.",
        );
        return;
      }
      void (async () => {
        try {
          const result = await configureRoundOnServer(lobbyCode, {
            hostClientId: onlineClientId,
            sessionToken: hostSessionToken,
            roundTypeId: selectedTypeForRound,
            categoryId: category.id,
            promptKey: "",
          });
          applyRotatedOnlineSession(
            result?.rotatedSessionToken,
            sessionSnapshot,
          );
          setOnlineLobbyError("");
          if (result?.lobby?.activeRound) {
            await syncOnlineRoundFromSnapshot(
              {
                ...result.lobby,
                code: result.lobby.code || lobbyCode,
                players: result.lobby.players || [],
              },
              { openHostIntro: true },
            );
          }
        } catch (error) {
          setOnlineLobbyError(
            mapLobbyErrorToMessage(
              error,
              "Unable to configure this round on the server.",
            ),
          );
        }
      })();
      return;
    }
    const built = await (async () => {
      await loadPictureAndPairsRounds();
      return buildLocalRound(
        players,
        category,
        roundNumber,
        liarCount,
        devicePromptHistory.getHistoryMap(),
        selectedTypeForRound,
        {
          enabledPacks: enabledPicturePacks,
          weights: picturePackWeights,
          enabledReleaseChannels: enabledPictureReleaseChannels,
          releaseChannelsByPackId: picturePackReleaseChannelsById,
        },
        devicePromptHistory.getCurrentGameIndex(),
        adultMode,
      );
    })();
    if (!built) return;
    setRound(built);
    setPreviousRoundType(built.roundTypeId);
    devicePromptHistory.recordSeen(built.promptKey);
    if (built.roundTypeId === "boxonfire") recordBoxHistory(devicePromptHistory, built);
    setRevealIndex(0);
    setTwoTruthsInputIndex(0);
    setTwoTruthsVotesByVoterId({});
    setVotesByPlayerId({});
    setOnlinePrivatePrompt(null);
    setOnlinePrivatePromptError("");
    refreshCopy(["passPhone", "revealNormal", "revealLiar"]);
    setCopyState((cur) => ({
      ...cur,
      hostStinger: pickThemeHostRoundStinger(
        canonicalThemeName,
        built.roundTypeId,
        built.roundTypeName,
      ),
    }));
    setScreen("host-intro");
  }
  async function handleChooseCategoryRandom() {
    if (categoryRouletteRunningRef.current) return;
    tapFx();
    const picked = pickRandomFromShown(categoryOptions);
    if (!picked?.id) return;
    const ids = categoryOptions.map((category) => category.id).filter(Boolean);
    if (ids.length <= 1) {
      chooseCategory(picked.id);
      return;
    }
    categoryRouletteRunningRef.current = true;
    try {
      const totalSteps = 16 + Math.floor(Math.random() * 10);
      for (let step = 0; step < totalSteps; step += 1) {
        const isFinal = step === totalSteps - 1;
        const highlightId = isFinal
          ? picked.id
          : ids[Math.floor(Math.random() * ids.length)];
        setCategoryRouletteHighlightId(highlightId);
        const delayMs = isFinal ? 850 : Math.min(160, 48 + step * 7);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      await new Promise((resolve) => setTimeout(resolve, 650));
      chooseCategory(picked.id);
    } finally {
      setCategoryRouletteHighlightId(null);
      categoryRouletteRunningRef.current = false;
    }
  }

  async function submitOnlineTwoTruthsVotes() {
    if (!onlineMode || !lobbyCode || !round) return null;
    const sessionSnapshot = onlineSessionRef.current;
    const playerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
    let sessionToken = sessionSnapshot?.sessionToken || "";
    if (!playerId || !sessionToken) {
      setOnlineLobbyError("Session expired. Rejoin lobby to continue.");
      return null;
    }
    const presentations = round?.twoTruthsData?.presentationsByPlayerId || {};
    const authors = players.filter((p) => {
      const deck = presentations[p.id];
      return deck && !deck.burnedOut && deck.items?.length === 3;
    });
    const myVotes = twoTruthsVotesByVoterId[playerId] || {};
    setOnlineVoteSubmissionPending(true);
    try {
      let lastLobby = null;
      for (const author of authors) {
        if (author.id === playerId) continue;
        const lieIdx = myVotes[author.id];
        if (lieIdx === undefined || lieIdx === null) {
          setOnlineLobbyError("Pick a lie for every list before submitting.");
          return null;
        }
        const result = await submitTwoTruthsAuthorVoteOnServer(lobbyCode, {
          playerId,
          sessionToken,
          authorId: author.id,
          lieIndex: lieIdx,
        });
        applyRotatedOnlineSession(
          result?.rotatedSessionToken,
          onlineSessionRef.current,
        );
        sessionToken =
          onlineSessionRef.current?.sessionToken || sessionToken;
        setOnlineLobbyError("");
        if (result?.lobby?.activeRound) {
          lastLobby = result.lobby;
          await syncOnlineRoundFromSnapshot(
            {
              ...result.lobby,
              code: result.lobby.code || lobbyCode,
              players: result.lobby.players || [],
            },
            { openHostIntro: false },
          );
        }
        if (result?.votingComplete) {
          return result.lobby?.activeRound || null;
        }
      }
      return lastLobby?.activeRound || null;
    } catch (error) {
      setOnlineLobbyError(
        mapLobbyErrorToMessage(error, "Unable to submit votes right now."),
      );
      return null;
    } finally {
      setOnlineVoteSubmissionPending(false);
    }
  }

  async function revealResults() {
    if (round?.roundTypeId === "twotruths") {
      if (onlineMode) {
        const syncedRound = await submitOnlineTwoTruthsVotes();
        if (syncedRound?.resolution) {
          playSfx(IMPOSTER_FOUND_SFX_SRC, { volume: 0.78 });
        }
        return;
      }
      const resolution = calculateRoundResolutionLocal(
        players,
        round,
        twoTruthsVotesByVoterId,
      );
      setPlayers(resolution.nextPlayers);
      setTally(resolution.tally);
      setRoundGains(resolution.roundGains);
      setRoundBreakdown(resolution.roundBreakdown);
      setImposterCaught(false);
      playSfx(IMPOSTER_FOUND_SFX_SRC, { volume: 0.74 });
      setScreen("twotruths-reveal");
      return;
    }
    if (onlineMode) {
      const syncedRound = await submitOnlineVotes();
      if (syncedRound?.resolution) {
        playSfx(IMPOSTER_FOUND_SFX_SRC, { volume: 0.78 });
      }
      return;
    }
    const resolution = calculateRoundResolutionLocal(
      players,
      round,
      votesByPlayerId,
    );
    setPlayers(resolution.nextPlayers);
    setTally(resolution.tally);
    setRoundGains(resolution.roundGains);
    setRoundBreakdown(resolution.roundBreakdown);
    setImposterCaught(Boolean(resolution.imposterCaught));
    commitPlayerProfileUpdate((current) => {
      const result = recordRoundOutcome(current, {
        players,
        round,
        resolution,
        themeName: canonicalThemeName,
        attribution: onlineMode ? "online" : "device",
        onlinePlayerId: onlineJoinedPlayerId,
        personaInGameName:
          normalizePersonaProfile(personaProfile).inGameName || "",
      });
      applyNewlyUnlockedAchievements(result.newlyUnlockedAchievements);
      return result.profile;
    });
    playSfx(IMPOSTER_FOUND_SFX_SRC, { volume: 0.74 });
    setScreen("liar-reveal");
  }
  async function finishLiarReveal() {
    if (onlineMode) {
      if (onlineRole !== "host") {
        return;
      }
      await runOnlinePhaseAdvance();
      return;
    }
    if (hasScoreWinner(players)) {
      refreshCopy(["winner"]);
      setScreen("final");
    } else {
      setScreen("results");
    }
  }
  async function nextRound() {
    if (onlineMode) {
      const nextRoundData = await createNextOnlineRound();
      if (nextRoundData) {
        setScreen("host-intro");
      }
      return;
    }
    const next = roundNumber + 1;
    const nextOwner = (currentRoundOwnerIndex + 1) % players.length;
    const drawn = withE2eRoundTypeDraw(
      drawTurnOptions(activeCategories, {
        excludeRoundTypeId: previousRoundType,
      }),
    );
    setRoundNumber(next);
    setCurrentRoundOwnerIndex(nextOwner);
    setRoundTypeOptions(drawn.roundTypeOptions);
    setSelectedRoundType(null);
    setCategoryOptions(drawn.categoryOptions);
    setRound({ chooserId: players[nextOwner]?.id, roundNumber: next });
    refreshCopy(["chooser"]);
    setScreen("round-type-choice");
  }
  function endGame() {
    setOnlinePrivatePrompt(null);
    setOnlinePrivatePromptError("");
    refreshCopy(["winner"]);
    setScreen("final");
  }
  async function leaveOnlineLobby({
    nextScreen = "home",
    preserveError = false,
    alreadyRemoved = false,
  } = {}) {
    await disconnectOnlineVoiceTransport();
    const normalizedCode = lobbyCode?.trim().toUpperCase();
    if (normalizedCode && !alreadyRemoved) {
      try {
        await leaveLobbyOnServer(normalizedCode, {
          role: onlineRole === "host" ? "host" : "player",
          playerId: onlineJoinedPlayerId || onlineSessionRef.current?.playerId || undefined,
          sessionToken: onlineSessionRef.current?.sessionToken || "",
        });
      } catch {}
    }
    onlineTransportRef.current?.close();
    onlineTransportRef.current = null;
    onlineStartedRevisionHandledRef.current = "";
    altUnlockServerRecordedRef.current = "";
    onlineSessionRef.current = null;
    setStoredOnlineSession(null);
    setOnlineMode(false);
    setOnlineRole("offline");
    setLobbyCode("");
    setOnlineLobbyPlayers([]);
    setOnlineLobbyStatus("idle");
    setOnlineJoinedPlayerId("");
    setOnlinePrivatePrompt(null);
    setOnlinePrivatePromptError("");
    setOnlinePhasePending(false);
    setOnlineVoteSubmissionPending(false);
    setOnlineVoiceEnabled(false);
    setOnlineVoiceMuted(false);
    if (!preserveError) {
      setOnlineLobbyError("");
      setOnlineSessionRecovery(false);
    }
    if (nextScreen === "home") {
      setOnlineHostName("");
      setOnlinePlayerName("");
      setJoinLobbyCodeInput("");
    }
    setOnlineJoinPreview(null);
    setOnlineJoinStep("code");
    setPartyChatMessages([]);
    setPartyTalkingPlayers({});
    setPartyChatInput("");
    setPartyChatOpen(false);
    setScreen(nextScreen);
  }
  async function createOnlineLobby() {
    const fallbackHostName =
      normalizePersonaProfile(personaProfile).inGameName || "Player 1";
    const host = (onlineHostName || fallbackHostName || "Host").trim();
    if (!host) return;
    const hostPlayer = createOnlinePlayer({
      name: host,
      clientId: onlineClientId,
      isHost: true,
    });
    let snapshot = null;
    let resolvedHostPlayer = hostPlayer;
    let sessionToken = "";
    try {
      const hostAccessToken =
        isCloudAuthProvider(accountSession?.authProvider) &&
        supabaseSession?.access_token
          ? supabaseSession.access_token
          : "";
      const promptHistoryPayload = devicePromptHistory.toLobbyPayload();
      const result = await createLobbyOnServer({
        hostName: host,
        hostPlayer,
        maxPlayers: onlineLobbyMaxPlayers,
        accessToken: hostAccessToken,
        settings: {
          themeName: canonicalThemeName,
          mode: "classic",
          winCondition,
          pointsToWin,
          roundsPerPlayer,
          themeCardStyle: resolveActiveThemeCardStyle(
            canonicalThemeName,
            themeCardStyleByTheme,
            unlockedAltCardThemeKeys,
          ),
          hostPromptEditorUnlocked: Boolean(entitlements.categoryEditorAdmin),
          allowFriendsJoinLobby: Boolean(allowFriendsJoinLobby),
          inviteUsernames: selectedFriendInviteUsernames,
          roundTypeIds: BOX_ON_FIRE_AVAILABLE ? onlineRoundTypeIds : ["prompt"],
        },
        seenPromptIds: promptHistoryPayload.seenPromptIds,
        blockedPromptIds: promptHistoryPayload.blockedPromptIds,
      });
      snapshot = result?.lobby || null;
      resolvedHostPlayer = result?.player || hostPlayer;
      sessionToken = result?.sessionToken || "";
    } catch (error) {
      setOnlineLobbyError(
        mapLobbyErrorToMessage(
          error,
          "Unable to create lobby. Check server connection and try again.",
        ),
      );
      return;
    }
    if (!snapshot?.code) {
      setOnlineLobbyError(
        "Unable to create lobby. Check server connection and try again.",
      );
      return;
    }
    onlineStartedRevisionHandledRef.current = "";
    setOnlineMode(true);
    setOnlineRole("host");
    setHomeProfileMenuOpen(false);
    setOnlineHostName(host);
    setOnlinePlayerName(resolvedHostPlayer?.name || host);
    setLobbyCode(snapshot.code);
    setOnlineLobbyPlayers(snapshot.players || []);
    setOnlineLobbyStatus(snapshot.status || "waiting");
    setOnlineLobbyMaxPlayers(
      Number(snapshot.maxPlayers || onlineLobbyMaxPlayers || MAX_PLAYERS),
    );
    setAllowFriendsJoinLobby(
      Boolean(
        snapshot?.settings?.allowFriendsJoinLobby ?? allowFriendsJoinLobby,
      ),
    );
    setOnlineLobbyError("");
    setOnlineJoinedPlayerId(resolvedHostPlayer?.id || hostPlayer.id);
    const lobbySettings =
      snapshot.settings && typeof snapshot.settings === "object"
        ? snapshot.settings
        : null;
    if (lobbySettings) {
      setNameTheme(
        normalizeThemeSelection(
          lobbySettings.themeName || canonicalThemeName,
          themeOptions,
        ),
      );
      setWinCondition(
        lobbySettings.winCondition === "points" ? "points" : "rounds",
      );
      setPointsToWin(
        Number.isFinite(Number(lobbySettings.pointsToWin))
          ? Number(lobbySettings.pointsToWin)
          : pointsToWin,
      );
      setRoundsPerPlayer(
        Number.isFinite(Number(lobbySettings.roundsPerPlayer))
          ? Number(lobbySettings.roundsPerPlayer)
          : roundsPerPlayer,
      );
      setOnlineMatchThemeCardStyle(
        normalizeThemeCardStyle(
          lobbySettings.themeCardStyle || THEME_CARD_STYLE_CLASSIC,
        ),
      );
    }
    setPartyChatMessages([]);
    setPartyTalkingPlayers({});
    setPartyChatOpen(false);
    setOnlineJoinPreview(null);
    setOnlineJoinStep("code");
    setJoinHostEditorWarningAccepted(false);
    const session = {
      lobbyCode: snapshot.code,
      role: "host",
      playerId: resolvedHostPlayer?.id || hostPlayer.id,
      playerName: resolvedHostPlayer?.name || host,
      hostName: host,
      sessionToken,
    };
    onlineSessionRef.current = session;
    setStoredOnlineSession(session);
    setPlayers(toGamePlayers(snapshot.players || []));
    commitPlayerProfileUpdate((current) => {
      const result = recordHostedGame(current);
      applyNewlyUnlockedAchievements(result.newlyUnlockedAchievements);
      return result.profile;
    });
    setScreen("online-lobby-created");
  }
  async function runOnlineJoinCodeStep() {
    if (!joinLobbyCodeInput.trim()) return;
    const normalizedCode = joinLobbyCodeInput.trim().toUpperCase();
    let snapshot = null;
    try {
      snapshot = await readLobbySnapshot(normalizedCode);
    } catch (error) {
      setOnlineLobbyError(
        mapLobbyErrorToMessage(
          error,
          "Unable to read lobby right now. Try again.",
        ),
      );
      return;
    }
    if (!snapshot) {
      setOnlineLobbyError(
        "Lobby not found. Ask the host to regenerate and share a fresh code.",
      );
      return;
    }
    if (snapshot.status === "started") {
      setOnlineLobbyError(
        "This lobby already started. Ask the host for a new code.",
      );
      return;
    }
    if (snapshot.status === "ended") {
      const endedWinnerName = String(snapshot.endedWinnerName || "").trim();
      setOnlineLobbyError(
        endedWinnerName
          ? `Game ended due to insufficient players. Winner: ${endedWinnerName}.`
          : "This lobby already ended. Ask the host for a new code.",
      );
      return;
    }
    const snapshotMaxPlayers = Number(snapshot.maxPlayers || MAX_PLAYERS);
    const snapshotPlayerCount = Array.isArray(snapshot.players)
      ? snapshot.players.length
      : 0;
    if (snapshotPlayerCount >= snapshotMaxPlayers) {
      setOnlineLobbyError(
        "This lobby is already full. Ask the host for a new code.",
      );
      return;
    }
    const previewSettings =
      snapshot.settings && typeof snapshot.settings === "object"
        ? snapshot.settings
        : {};
    const previewTheme = normalizeThemeSelection(
      previewSettings.themeName || canonicalThemeName,
      themeOptions,
    );
    setOnlineJoinPreview({
      code: normalizedCode,
      hostName: snapshot.hostName || "Host",
      themeName: previewTheme,
      maxPlayers: snapshotMaxPlayers,
      playerCount: snapshotPlayerCount,
      settings: previewSettings,
    });
    setNameTheme(previewTheme);
    setOnlinePlayerName((current) => {
      if (current.trim()) return current;
      return normalizePersonaProfile(personaProfile).inGameName || "Player 1";
    });
    setOnlineJoinStep("player");
    setJoinHostEditorWarningAccepted(false);
    setOnlineLobbyError("");
  }
  function requestJoinOnlineLobby() {
    const previewSettings = onlineJoinPreview?.settings || {};
    if (
      previewSettings.hostPromptEditorUnlocked &&
      !joinHostEditorWarningAccepted
    ) {
      setJoinHostEditorWarningOpen(true);
      return;
    }
    void joinOnlineLobby();
  }
  async function joinOnlineLobby() {
    const activePreview = onlineJoinPreview;
    if (!activePreview?.code || !onlinePlayerName.trim()) return;
    const normalizedCode = activePreview.code;
    const joiner = createOnlinePlayer({
      name: onlinePlayerName.trim(),
      clientId: onlineClientId,
    });
    const storedSession = onlineSessionRef.current;
    const reclaimSessionToken =
      storedSession?.lobbyCode === normalizedCode
        ? storedSession?.sessionToken || ""
        : "";
    let nextSnapshot = null;
    let resolvedPlayer = joiner;
    let sessionToken = "";
    try {
      const promptHistoryPayload = devicePromptHistory.toLobbyPayload();
      const result = await joinLobbyOnServer(normalizedCode, joiner, {
        sessionToken: reclaimSessionToken,
        seenPromptIds: promptHistoryPayload.seenPromptIds,
        blockedPromptIds: promptHistoryPayload.blockedPromptIds,
      });
      nextSnapshot = result?.lobby || null;
      resolvedPlayer = result?.player || joiner;
      sessionToken = result?.sessionToken || "";
    } catch (error) {
      if (error?.code === "lobby-not-found") {
        setOnlineLobbyError(
          "Lobby not found. Ask the host to regenerate and share a fresh code.",
        );
        return;
      }
      if (error?.code === "lobby-already-started") {
        setOnlineLobbyError(
          "This lobby already started. Ask the host for a new code.",
        );
        return;
      }
      if (error?.code === "lobby-ended") {
        setOnlineLobbyError(
          mapLobbyErrorToMessage(
            error,
            "This lobby already ended. Ask the host for a new code.",
          ),
        );
        return;
      }
      setOnlineLobbyError(
        mapLobbyErrorToMessage(
          error,
          "Unable to join lobby right now. Try again in a moment.",
        ),
      );
      return;
    }
    if (!nextSnapshot) {
      setOnlineLobbyError(
        "Unable to join lobby right now. Try again in a moment.",
      );
      return;
    }
    onlineStartedRevisionHandledRef.current = "";
    setOnlineMode(true);
    setOnlineRole("player");
    setHomeProfileMenuOpen(false);
    setLobbyCode(normalizedCode);
    setOnlineHostName(nextSnapshot.hostName || "Host");
    setOnlinePlayerName(resolvedPlayer.name);
    setOnlineLobbyPlayers(nextSnapshot.players || []);
    setOnlineLobbyStatus(nextSnapshot.status || "waiting");
    setOnlineLobbyMaxPlayers(
      Number(
        nextSnapshot.maxPlayers || activePreview.maxPlayers || MAX_PLAYERS,
      ),
    );
    setOnlineLobbyError("");
    setOnlineJoinedPlayerId(resolvedPlayer.id);
    setPartyChatMessages([]);
    setPartyTalkingPlayers({});
    setPartyChatOpen(false);
    const nextSettings =
      nextSnapshot.settings && typeof nextSnapshot.settings === "object"
        ? nextSnapshot.settings
        : activePreview.settings;
    if (nextSettings) {
      setNameTheme(
        normalizeThemeSelection(
          nextSettings.themeName || canonicalThemeName,
          themeOptions,
        ),
      );
      setWinCondition(
        nextSettings.winCondition === "points" ? "points" : "rounds",
      );
      setPointsToWin(
        Number.isFinite(Number(nextSettings.pointsToWin))
          ? Number(nextSettings.pointsToWin)
          : pointsToWin,
      );
      setRoundsPerPlayer(
        Number.isFinite(Number(nextSettings.roundsPerPlayer))
          ? Number(nextSettings.roundsPerPlayer)
          : roundsPerPlayer,
      );
      setOnlineMatchThemeCardStyle(
        normalizeThemeCardStyle(
          nextSettings.themeCardStyle || THEME_CARD_STYLE_CLASSIC,
        ),
      );
    }
    setJoinHostEditorWarningOpen(false);
    const session = {
      lobbyCode: normalizedCode,
      role: "player",
      playerId: resolvedPlayer.id,
      playerName: resolvedPlayer.name,
      hostName: nextSnapshot.hostName || "Host",
      sessionToken,
    };
    onlineSessionRef.current = session;
    setStoredOnlineSession(session);
    setPlayers(toGamePlayers(nextSnapshot.players || []));
    setScreen("online-lobby-waiting");
  }
  async function toggleOnlineReady() {
    if (!onlineMode || !lobbyCode) return;
    const sessionSnapshot = onlineSessionRef.current;
    const playerId = sessionSnapshot?.playerId || onlineJoinedPlayerId;
    const sessionToken = sessionSnapshot?.sessionToken || "";
    if (!playerId || !sessionToken) {
      setOnlineLobbyError("Session expired. Rejoin lobby to continue.");
      return;
    }
    const currentPlayer =
      onlineLobbyPlayers.find((player) => player.id === playerId) || null;
    const nextReadyState = !(currentPlayer?.isReady === true);
    try {
      const response = await setLobbyReadyOnServer(lobbyCode, {
        playerId,
        sessionToken,
        ready: nextReadyState,
      });
      if (
        response?.rotatedSessionToken &&
        response.rotatedSessionToken !== sessionToken
      ) {
        const nextSession = {
          ...(sessionSnapshot || {}),
          sessionToken: response.rotatedSessionToken,
        };
        onlineSessionRef.current = nextSession;
        setStoredOnlineSession(nextSession);
        onlineTransportRef.current?.updateSessionToken(
          nextSession.sessionToken,
        );
      }
      if (response?.lobby) {
        const nextPlayers = Array.isArray(response.lobby.players)
          ? response.lobby.players
          : [];
        setOnlineLobbyPlayers(nextPlayers);
        setOnlineLobbyStatus(response.lobby.status || "waiting");
      }
      setOnlineLobbyError("");
    } catch (error) {
      setOnlineLobbyError(
        mapLobbyErrorToMessage(
          error,
          "Unable to update ready state right now.",
        ),
      );
    }
  }
  async function startOnlineMatch() {
    if (onlineRole !== "host" || !lobbyCode) return;
    const currentSession = onlineSessionRef.current;
    let hostSessionToken = currentSession?.sessionToken || "";
    if (!hostSessionToken) hostSessionToken = await recoverHostSessionToken();
    if (!hostSessionToken) {
      setOnlineSessionRecovery(true);
      setOnlineLobbyError(
        "We could not refresh your host session. Rejoin this lobby, or start a new one.",
      );
      return;
    }
    const confirmation =
      typeof window === "undefined"
        ? true
        : window.confirm(
            `Start now with ${onlineLobbyPlayers.length} players? Only players currently in this lobby will be in this match.`,
          );
    if (!confirmation) return;
    let result = null;
    try {
      result = await startLobbyOnServer(lobbyCode, {
        hostClientId: onlineClientId,
        sessionToken: hostSessionToken,
      });
    } catch (error) {
      if (
        error?.code === "not-enough-players" ||
        error?.code === "not-enough-ready-players"
      ) {
        setOnlineLobbyError(
          `Need at least ${MIN_PLAYERS} ready players before starting.`,
        );
        return;
      }
      if (error?.code === "host-not-ready") {
        setOnlineLobbyError("Host must ready up before starting.");
        return;
      }
      if (error?.code === "host-only") {
        setOnlineLobbyError("Only the host can start this lobby.");
        return;
      }
      if (error?.code === "lobby-not-found") {
        setOnlineLobbyError("Lobby no longer exists. Create a new one.");
        return;
      }
      if (error?.code === "lobby-ended") {
        setOnlineLobbyError(
          mapLobbyErrorToMessage(
            error,
            "Lobby already ended due to insufficient players.",
          ),
        );
        return;
      }
      setOnlineLobbyError(
        mapLobbyErrorToMessage(
          error,
          "Unable to start match. Please try again.",
        ),
      );
      return;
    }
    const rotatedHostToken = result?.rotatedSessionToken || hostSessionToken;
    if (rotatedHostToken !== hostSessionToken) {
      const nextSession = {
        ...(currentSession || {}),
        sessionToken: rotatedHostToken,
      };
      onlineSessionRef.current = nextSession;
      setStoredOnlineSession(nextSession);
      onlineTransportRef.current?.updateSessionToken(nextSession.sessionToken);
    }
    setOnlinePrivatePrompt(null);
    setOnlinePrivatePromptError("");
    const startedLobby = result?.lobby || null;
    if (startedLobby) {
      const hostPlayerNameForInvite =
        startedLobby.hostName ||
        onlineHostName ||
        onlinePlayerName ||
        personaProfile?.inGameName ||
        "Host";
      applyAutomaticLobbyInvites({
        hostDisplayName: hostPlayerNameForInvite,
        code: startedLobby.code || lobbyCode,
      });
      const startedPlayers = Array.isArray(startedLobby.players)
        ? startedLobby.players
        : [];
      setOnlineLobbyPlayers(startedPlayers);
      setOnlineLobbyStatus(startedLobby.status || "started");
      if (startedPlayers.length) {
        setPlayers(toGamePlayers(startedPlayers));
      }
      if (
        startedLobby.startedRevision &&
        onlineStartedRevisionHandledRef.current !==
          String(startedLobby.startedRevision)
      ) {
        devicePromptHistory.noteOnlineGame(
          String(startedLobby.startedRevision),
        );
        onlineStartedRevisionHandledRef.current = String(
          startedLobby.startedRevision,
        );
      }
      if (startedLobby.activeRound) {
        await syncOnlineRoundFromSnapshot(
          {
            ...startedLobby,
            code: startedLobby.code || lobbyCode,
            players: startedPlayers,
          },
          { openHostIntro: true },
        );
        return;
      }
    }
    const synced = await onlineTransportRef.current?.syncSnapshot();
    if (synced?.activeRound) {
      if (
        synced.startedRevision &&
        onlineStartedRevisionHandledRef.current !==
          String(synced.startedRevision)
      ) {
        devicePromptHistory.noteOnlineGame(String(synced.startedRevision));
        onlineStartedRevisionHandledRef.current = String(
          synced.startedRevision,
        );
      }
      await syncOnlineRoundFromSnapshot(synced, { openHostIntro: true });
      return;
    }
    setOnlineLobbyError(
      "Match started but round sync is still loading. Tap Resume Match in a moment.",
    );
  }
  function restartToHome() {
    setPlayers(() =>
      createPlayers(3, "Default").map((player, index) =>
        index === 0 ? applyPersonaProfileToPlayer(player, personaProfile) : player,
      ),
    );
    setLiarCount(1);
    setNameTheme(normalizeThemeSelection("Default", themeOptions));
    setPersonaOnlyMode(false);
    setWinCondition("rounds");
    setPointsToWin(15);
    setRoundsPerPlayer(1);
    setCardStyleUnlockToast(false);
    setAchievementUnlockToast(null);
    profileGameRecordedRef.current = "";
    profileRoundRecordedRef.current = "";
    setRound(null);
    setRoundNumber(1);
    setCurrentRoundOwnerIndex(0);
    setPreviousRoundType(null);
    setRoundTypeOptions([]);
    setSelectedRoundType(null);
    setRevealIndex(0);
    setTwoTruthsInputIndex(0);
    setTwoTruthsVotesByVoterId({});
    setVotesByPlayerId({});
    setTally({});
    setRoundGains({});
    setRoundBreakdown({});
    setImposterCaught(false);
    refreshCopy(["home", "onlineLobby"]);
    setOnlineLobbyMaxPlayers(readE2eOnlineLobbyMaxPlayers() ?? MAX_PLAYERS);
    setOnlinePhasePending(false);
    setOnlineVoteSubmissionPending(false);
    setOnlinePrivatePrompt(null);
    setOnlinePrivatePromptError("");
    setPartyChatMessages([]);
    setPartyTalkingPlayers({});
    setPartyChatOpen(false);
    setOnlineJoinPreview(null);
    setOnlineJoinStep("code");
    if (onlineMode || lobbyCode) {
      void leaveOnlineLobby({ nextScreen: "home" });
      return;
    }
    setScreen("home");
  }
  const sendPartyChatMessage = () => {
    const messageText = filterProfanity(String(partyChatInput || "").trim());
    if (!messageText) return;
    const currentSession = onlineSessionRef.current;
    if (
      !onlineMode ||
      !currentSession?.playerId ||
      !currentSession?.sessionToken
    )
      return;
    if (!onlineAgeConfirmed) {
      setOnlineLobbyError("Confirm you are 13 or older before using online chat.");
      return;
    }
    onlineTransportRef.current?.sendPartyMessage({
      playerId: currentSession.playerId,
      sessionToken: currentSession.sessionToken,
      text: messageText,
    });
    setPartyChatInput("");
  };
  const categoryChoiceGridClass = isDesktopLandscapeWeb
    ? "grid grid-cols-3 grid-rows-2 gap-3 auto-rows-min w-full max-w-3xl mx-auto"
    : "grid grid-cols-2 grid-rows-3 gap-x-2.5 gap-y-2 w-full flex-1 min-h-0 content-center";
  const visiblePartyChatMessages = useMemo(
    () =>
      partyChatMessages.filter(
        (msg) =>
          !isPlayerBlocked(
            { id: msg?.playerId, name: msg?.playerName },
            blockedPlayerKeys,
          ),
      ),
    [partyChatMessages, blockedPlayerKeys],
  );
  const bugReportAppContext = useMemo(
    () => ({
      screen,
      roundPhase: screen,
      roundType: round?.roundTypeId || selectedRoundType || "",
      lobbyIdAnon: anonymizeLobbyId(lobbyCode),
      appVersion: import.meta.env.VITE_APP_VERSION || "0.1.0",
      buildVersion: nativeDiagnostics.buildVersion || "",
      runtimeVersion: nativeDiagnostics.runtimeVersion || "",
      otaUpdateId: nativeDiagnostics.otaUpdateId || "",
    }),
    [screen, round?.roundTypeId, selectedRoundType, lobbyCode, nativeDiagnostics],
  );
  const startupGraphicsReady = useGlobalGraphicsPreload();
  useCategoryAndModeIconPreload({
    screen,
    roundTypeOptions,
    categoryOptions,
    canonicalThemeName,
  });
  useEffect(() => {
    if (screen !== "round-type-choice" || roundTypeOptions.length > 0) return;
    const drawn = withE2eRoundTypeDraw(drawTurnOptions(activeCategories));
    if (drawn.roundTypeOptions.length) {
      setRoundTypeOptions(drawn.roundTypeOptions);
      if (!categoryOptions.length) {
        setCategoryOptions(drawn.categoryOptions);
      }
    }
  }, [screen, roundTypeOptions.length, activeCategories, categoryOptions.length]);
  const accountTierLabel = useMemo(() => {
    if (!accountSession) return "";
    const row = SUBSCRIPTION_TIERS.find(
      (tier) => tier.tierId === accountSession.tierId,
    );
    const base = row ? `${row.name} (${row.priceLabel})` : "";
    const addon =
      accountSession.addonTwistTruth &&
      accountSession.tierId !== TIER_HOST_MOST
        ? " · Twist the Truth"
        : "";
    return `${base}${addon}`.trim();
  }, [accountSession]);
  useEffect(() => {
    if (
      screen === "setup" &&
      (!entitlements.canCreateLocalGame || isWebJoinOnlyMode())
    ) {
      setScreen("home");
    }
    if (
      screen === "online-setup" &&
      (!entitlements.canCreateOnlineLobby || isWebJoinOnlyMode())
    ) {
      setScreen("home");
    }
  }, [
    screen,
    entitlements.canCreateLocalGame,
    entitlements.canCreateOnlineLobby,
  ]);

  return (
    <div
      className="pof-root min-h-[100dvh]"
      style={neonThemeVars()}
      data-testid={startupGraphicsReady ? 'app-shell-ready' : undefined}
    >
      {screen === "account-gate" && (
        <AccountGateScreen
          onSignedIn={(session) => {
            setAccountSession(session);
            setUnlockedThemePackIds(
              normalizeUnlockedThemePackIds(
                session.unlockedThemePackIds || [],
              ),
            );
            notifyNativePurchasesUser(session.userId);
            setScreen("home");
          }}
        />
      )}
      {screen === "home" && (
        <NeonHomeScreen
          onNavigate={(to) => {
            if (to === "setup") {
              refreshCopy(["setup"]);
              setScreen("setup");
              return;
            }
            if (to === "online-setup") {
              setOnlineHostName((current) => {
                if (String(current || "").trim()) return current;
                return (
                  normalizePersonaProfile(personaProfile).inGameName ||
                  "Player 1"
                );
              });
              setScreen("online-setup");
              return;
            }
            if (to === "online-join") {
              setOnlinePlayerName((current) => {
                if (String(current || "").trim()) return current;
                return (
                  normalizePersonaProfile(personaProfile).inGameName ||
                  "Player 1"
                );
              });
              setScreen("online-join");
              return;
            }
            if (to === "player-profile") {
              setScreen("player-profile");
              return;
            }
            setScreen(to);
          }}
          homeLine={copyState.home}
          joinOnlyMode={isWebJoinOnlyMode()}
          canCreateLocalGame={entitlements.canCreateLocalGame}
          canCreateOnlineLobby={entitlements.canCreateOnlineLobby}
        />
      )}
      {screen === "player-profile" && (
        <Suspense fallback={null}>
        <NeonPlayerProfileScreen
          profile={playerProfile}
          unlockedAltCardThemeKeys={unlockedAltCardThemeKeys}
          onSelectDefaultBack={handleSelectDefaultBackSlug}
          referralSummary={referralSummary}
          cloudSignedIn={isCloudAuthProvider(accountSession?.authProvider)}
          onBack={() => setScreen("home")}
        />
        </Suspense>
      )}
      {screen === "development-progress" && (
        <DevelopmentProgressScreen
          onBack={() => {
            setActiveSettingsTab("general");
            setScreen("home");
          }}
          onlineLobbyLine={copyState.onlineLobby}
          theme={canonicalThemeName}
        />
      )}
      {screen === "setup" &&
        entitlements.canCreateLocalGame &&
        !isWebJoinOnlyMode() && (
        <SetupScreen
          players={players}
          setPlayers={setPlayers}
          liarCount={liarCount}
          setLiarCount={setLiarCount}
          nameTheme={canonicalThemeName}
          setNameTheme={setNameTheme}
          winCondition={winCondition}
          setWinCondition={setWinCondition}
          pointsToWin={pointsToWin}
          setPointsToWin={setPointsToWin}
          roundsPerPlayer={roundsPerPlayer}
          setRoundsPerPlayer={setRoundsPerPlayer}
          enabledCategories={enabledCategories}
          onToggleCategory={(id) =>
            setEnabledCategories((cur) => ({ ...cur, [id]: !cur[id] }))
          }
          premiumEnabled={premiumEnabled}
          setPremiumEnabled={setPremiumEnabled}
          categoryCount={activeCategories.length}
          onOpenAdmin={() => setAdminOpen(true)}
          canOpenAdminDialog={
            entitlements.categoryEditorAdmin || premiumEnabled
          }
          onStart={startGame}
          onBack={() => setScreen("home")}
          setupLine={copyState.setup}
          themeOptions={themeOptions}
          personaOnlyMode={personaOnlyMode}
          setPersonaOnlyMode={setPersonaOnlyMode}
          themeCardStyleByTheme={themeCardStyleByTheme}
          unlockedAltCardThemeKeys={unlockedAltCardThemeKeys}
          onSelectThemeCardStyle={handleSelectThemeCardStyle}
          desktopLandscape={isDesktopLandscapeWeb}
        />
      )}
      {screen === "online-setup" &&
        entitlements.canCreateOnlineLobby &&
        !isWebJoinOnlyMode() && (
        <OnlineLobbySetupScreen
          hostName={onlineHostName}
          setHostName={setOnlineHostName}
          maxPlayers={onlineLobbyMaxPlayers}
          setMaxPlayers={setOnlineLobbyMaxPlayers}
          nameTheme={canonicalThemeName}
          setNameTheme={setNameTheme}
          winCondition={winCondition}
          setWinCondition={setWinCondition}
          pointsToWin={pointsToWin}
          setPointsToWin={setPointsToWin}
          roundsPerPlayer={roundsPerPlayer}
          setRoundsPerPlayer={setRoundsPerPlayer}
          themeOptions={themeOptions}
          friends={acceptedFriendsSorted}
          allowFriendsJoinLobby={allowFriendsJoinLobby}
          setAllowFriendsJoinLobby={setAllowFriendsJoinLobby}
          selectedFriendInviteUsernames={selectedFriendInviteUsernames}
          onToggleInviteFriend={toggleInviteFriendSelection}
          themeCardStyleByTheme={themeCardStyleByTheme}
          unlockedAltCardThemeKeys={unlockedAltCardThemeKeys}
          onSelectThemeCardStyle={handleSelectThemeCardStyle}
          onBack={() => {
            if (onlineMode || lobbyCode) {
              void leaveOnlineLobby({ nextScreen: "home" });
              return;
            }
            setScreen("home");
          }}
          onContinue={createOnlineLobby}
          setupError={onlineLobbyError}
          roundTypeIds={onlineRoundTypeIds}
          setRoundTypeIds={setOnlineRoundTypeIds}
          boxOnFireAvailable={BOX_ON_FIRE_AVAILABLE}
        />
      )}
      {screen === "online-join" && (
        <OnlineJoinLobbyScreen
          step={onlineJoinStep}
          playerName={onlinePlayerName}
          setPlayerName={setOnlinePlayerName}
          joinCode={joinLobbyCodeInput}
          setJoinCode={setJoinLobbyCodeInput}
          nameTheme={onlineJoinPreview?.themeName || canonicalThemeName}
          hostName={onlineJoinPreview?.hostName || ""}
          playerCount={Number(onlineJoinPreview?.playerCount || 0)}
          maxPlayers={Number(onlineJoinPreview?.maxPlayers || MAX_PLAYERS)}
          onBack={() => {
            if (onlineJoinStep === "player") {
              setOnlineJoinStep("code");
              setOnlineJoinPreview(null);
              setOnlineLobbyError("");
              return;
            }
            if (onlineMode || lobbyCode) {
              void leaveOnlineLobby({ nextScreen: "home" });
              return;
            }
            setScreen("home");
          }}
          onContinueCode={runOnlineJoinCodeStep}
          onJoin={requestJoinOnlineLobby}
          onRandomizeName={() =>
            setOnlinePlayerName(
              randomNameFromTheme(
                onlineJoinPreview?.themeName || canonicalThemeName,
                [],
              ),
            )
          }
          joinError={onlineLobbyError}
        />
      )}
      {screen === "online-lobby-created" && (
        <OnlineLobbyCodeScreen
          lobbyCode={lobbyCode}
          hostName={onlineHostName}
          players={onlineLobbyPlayers}
          lobbyStatus={onlineLobbyStatus}
          onlineStatusNote={onlineLobbyError}
          maxPlayers={onlineLobbyMaxPlayers}
          onCopyCode={() => {
            if (
              typeof navigator !== "undefined" &&
              navigator.clipboard?.writeText
            ) {
              navigator.clipboard.writeText(lobbyCode).catch(() => {});
            }
          }}
          onBack={() => {
            if (onlineRole === "host") {
              setScreen("online-setup");
              return;
            }
            void leaveOnlineLobby({ nextScreen: "online-setup" });
          }}
          onStartMatch={startOnlineMatch}
          onToggleReady={toggleOnlineReady}
          onlineJoinedPlayerId={onlineJoinedPlayerId}
          nameTheme={canonicalThemeName}
          allowFriendsJoinLobby={allowFriendsJoinLobby}
          selectedInviteUsernames={selectedFriendInviteUsernames}
          friends={acceptedFriendsSorted}
          onToggleInviteFriend={toggleInviteFriendSelection}
          blockedPlayerKeys={blockedPlayerKeys}
          onReportPlayer={handleReportLobbyPlayer}
          onBlockPlayer={handleBlockLobbyPlayer}
          onKickPlayer={handleKickLobbyPlayer}
          localPlayerIsHost={onlineRole === "host"}
          sessionRecovery={onlineSessionRecovery}
          onRejoin={() => {
            setOnlineSessionRecovery(false);
            setScreen("online-join");
          }}
          onStartNewLobby={() => {
            setOnlineSessionRecovery(false);
            setOnlineLobbyError("");
            void leaveOnlineLobby({ nextScreen: "home" });
          }}
        />
      )}
      {screen === "persona" && (
        <PersonaScreen
          personaProfile={personaProfile}
          onSave={handleSavePersonaProfile}
          onBack={() => setScreen("home")}
          theme={canonicalThemeName}
        />
      )}
      {screen === "friends" && (
        <FriendsScreen
          friends={friendsList}
          onBack={() => setScreen("home")}
          onAddFriendRequest={handleAddFriendRequest}
          onAcceptFriendRequest={handleAcceptFriendRequest}
          onJoinFriendLobby={handleJoinFriendLobby}
          theme={canonicalThemeName}
        />
      )}
      {screen === "online-lobby-waiting" && (
        <TopFrame theme={canonicalThemeName}>
          <div className="mx-auto max-w-3xl space-y-6">
            <GlassPanel className="rounded-[2.5rem] p-8 border-cyan-400/25 bg-black/25 text-center">
              <div className="text-xs uppercase tracking-[0.3em] text-white/55">
                Joined Lobby
              </div>
              <h2 className="pof-preserve-heading-case text-4xl font-black mt-3 text-cyan-200">
                Code: {lobbyCode || "------"}
              </h2>
              <p className="text-white/75 mt-3">
                You are connected as{" "}
                <span className="pof-preserve-heading-case font-black text-yellow-300">
                  {onlinePlayerName}
                </span>
                .
              </p>
              <p className="text-white/65 mt-2">
                Host will start the match once everyone is in.
              </p>
              <p className="text-xs text-cyan-100/80 mt-1">
                Lobby capacity: {onlineLobbyPlayers.length}/
                {onlineLobbyMaxPlayers}
              </p>
              <p className="text-xs text-cyan-100/80 mt-2">
                Reconnect-safe session active on this device.
              </p>
              {onlineLobbyError && (
                <div role="alert" className="mt-3 rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-3 text-sm text-cyan-100">
                  {onlineLobbyError}
                  {onlineSessionRecovery ? (
                    <div className="mt-3 flex flex-wrap justify-center gap-2">
                      <Button
                        type="button"
                        className="rounded-full bg-white px-4 py-2 text-sm font-black text-zinc-950"
                        onClick={() => {
                          setOnlineSessionRecovery(false);
                          setScreen("online-join");
                        }}
                      >
                        Rejoin
                      </Button>
                      <Button
                        type="button"
                        className="rounded-full border border-white/30 bg-transparent px-4 py-2 text-sm font-black text-white"
                        onClick={() => {
                          setOnlineSessionRecovery(false);
                          setOnlineLobbyError("");
                          void leaveOnlineLobby({ nextScreen: "home" });
                        }}
                      >
                        New lobby
                      </Button>
                    </div>
                  ) : null}
                </div>
              )}
              <div className="mt-5 text-xs uppercase tracking-[0.22em] text-white/55">
                Connected players ({onlineLobbyPlayers.length})
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {onlineLobbyPlayers.map((player, index) => (
                  <div
                    key={player.id}
                    className="flex items-center gap-1 rounded-full border border-white/10 bg-white/10 pl-2 pr-1 py-1 text-white"
                  >
                    <span className="text-sm">{player.name}</span>
                    {player?.isReady && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                    )}
                    <LobbyPlayerModerationMenu
                      player={player}
                      isSelf={player.id === onlineJoinedPlayerId}
                      isHost={onlineRole === "host"}
                      blocked={isPlayerBlocked(player, blockedPlayerKeys)}
                      onReport={(payload) => handleReportLobbyPlayer(player, payload)}
                      onBlock={() => handleBlockLobbyPlayer(player)}
                      onKick={() => handleKickLobbyPlayer(player)}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 text-xs text-cyan-100/80">
                Ready players:{" "}
                {
                  onlineLobbyPlayers.filter((player) =>
                    Boolean(player?.isReady),
                  ).length
                }
                /{onlineLobbyPlayers.length}
              </div>
              <div className="mt-3 flex justify-center">
                <Button
                  className="rounded-[1.4rem] bg-emerald-400 text-zinc-950 border-2 border-white px-6 py-2"
                  onClick={toggleOnlineReady}
                  disabled={
                    !onlineJoinedPlayerId || onlineLobbyStatus === "started"
                  }
                  data-testid="online-lobby-toggle-ready"
                >
                  {onlineLobbyPlayers.find(
                    (player) => player.id === onlineJoinedPlayerId,
                  )?.isReady
                    ? "Ready ✓"
                    : "I'm Ready"}
                </Button>
              </div>
              {onlineLobbyStatus === "started" && (
                <div className="mt-4 rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-3 text-sm text-cyan-100">
                  Match is starting...
                </div>
              )}
              <div className="mt-6 flex justify-center gap-3">
                <Button
                  className="rounded-[1.4rem] bg-white/5 border border-white/10 text-white"
                  onClick={() => {
                    void leaveOnlineLobby({ nextScreen: "online-join" });
                  }}
                >
                  Leave Lobby
                </Button>
              </div>
            </GlassPanel>
          </div>
        </TopFrame>
      )}
      {screen === "online-match-waiting" && (
        <TopFrame theme={canonicalThemeName}>
          <div className="mx-auto max-w-3xl space-y-6 px-2">
            <GlassPanel className="rounded-[2.5rem] border-cyan-400/25 bg-black/25 p-8 text-center">
              <div className="pof-heading text-xs tracking-[0.3em] text-cyan-200/85">
                Online match
              </div>
              <h2
                className="pof-heading mt-4 text-3xl text-yellow-300 sm:text-4xl"
                data-testid="online-match-waiting-heading"
              >
                Waiting for host
              </h2>
              <p className="pof-body mt-4 text-sm text-white/80">
                The host is choosing this round&apos;s mode and category.
              </p>
              {lobbyCode ? (
                <p className="pof-body mt-2 text-xs text-cyan-100/75">
                  Lobby{" "}
                  <span className="font-mono tracking-[0.2em] text-cyan-200">
                    {lobbyCode}
                  </span>
                </p>
              ) : null}
              <div className="mt-8 flex justify-center">
                <Button
                  type="button"
                  className="rounded-[1.4rem] border border-white/15 bg-white/5 px-6 py-2 text-white"
                  onClick={() => {
                    void leaveOnlineLobby({ nextScreen: "online-join" });
                  }}
                >
                  Leave session
                </Button>
              </div>
            </GlassPanel>
          </div>
        </TopFrame>
      )}
      {screen === "game-intro" && (
        <GameIntroScreen
          theme={canonicalThemeName}
          isOnlineMode={onlineMode}
          totalRounds={totalRounds}
          playerCount={players.length}
          bundledHostBanterAllowed={bundledHostBanterAllowed}
          onContinue={() => setScreen("rules")}
        />
      )}
      {screen === "rules" && (
        <RulesSplashScreen
          onContinue={() => setScreen("round-type-choice")}
          theme={canonicalThemeName}
          isOnlineMode={onlineMode}
        />
      )}
      {screen === "round-type-choice" && round && (
        <BrandedScreen
          wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
          overlayClassName="bg-black/45"
          lockViewport
          contentClassName="!py-3 flex flex-col min-h-0"
        >
          <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col">
            <h2 className="shrink-0 px-1 text-center text-2xl font-black leading-tight text-yellow-300 [text-shadow:0_4px_16px_rgba(0,0,0,0.65)] sm:text-3xl">
              Choose the game mode
            </h2>
            <RoundPickerHostBanter
              themeName={canonicalThemeName}
              round={round}
              players={players}
              currentRoundOwnerIndex={currentRoundOwnerIndex}
              personaOnlyMode={personaOnlyMode}
              banterAllowed={bundledHostBanterAllowed}
            />
            <RoundTypeChoiceGrid
              roundTypeOptions={roundTypeOptions}
              onlineMode={onlineMode}
              onSelectRoundType={(typeId) => {
                setSelectedRoundType(typeId);
                setCategoryOptions(
                  drawCategoriesForRoundChoice(activeCategories, typeId),
                );
                setScreen("category-choice");
              }}
            />
          </div>
        </BrandedScreen>
      )}
      {screen === "category-choice" && round && (
        <BrandedScreen
          wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
          overlayClassName="bg-black/45"
          lockViewport
          contentClassName="!min-h-0 !py-3 flex flex-col overflow-hidden"
        >
          <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden">
            <div
              className="shrink-0 px-2 pb-1 pt-[calc(var(--pof-safe-top)+2.75rem)] text-center sm:pt-[calc(var(--pof-safe-top)+2.25rem)]"
              data-testid="category-choice-header"
            >
              <div className="pof-preserve-heading-case pof-ui-muted text-xs font-semibold uppercase tracking-[0.3em] pl-14 sm:pl-0">
                Round owner: {players[currentRoundOwnerIndex]?.name}
              </div>
              <h2 className="mt-3 text-4xl font-black text-yellow-300 [text-shadow:0_4px_16px_rgba(0,0,0,0.65)]">
                {selectedRoundType && usesNoCategorySelection(selectedRoundType)
                  ? "Loading global round deck"
                  : "Choose the next category"}
              </h2>
              <RoundTypeLogo
                src={getRoundTypeIconSrc(selectedRoundType || round.roundTypeId)}
                alt={`${ROUND_TYPES[selectedRoundType]?.name || round.roundTypeName || "Round"} mode icon`}
                className="mx-auto mt-3 h-16 w-16 object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.7)] sm:h-20 sm:w-20"
              />
            </div>
            {selectedRoundType && usesNoCategorySelection(selectedRoundType) ? (
              <div className="mt-6 shrink-0 rounded-[1.8rem] border border-cyan-300/35 bg-cyan-500/10 px-6 py-8 text-cyan-100">
                <div className="text-xs uppercase tracking-[0.25em] text-cyan-200/80">
                  Global prompt deck
                </div>
                <p className="pof-ui-copy mt-3 text-sm">
                  This round type uses one shared prompt pool for all themes.
                </p>
              </div>
            ) : (
              <>
                <div
                  className="relative z-20 shrink-0 border-b border-white/10 bg-[#05010f]/95 px-3 py-3 backdrop-blur-sm"
                  data-testid="category-choice-random-bar"
                >
                  <button
                    type="button"
                    className="pof-btn pof-btn-blue pof-btn-sm pof-focus mx-auto max-w-xs px-6"
                    data-testid="choose-category-random"
                    disabled={Boolean(categoryRouletteHighlightId)}
                    onClick={() => {
                      void handleChooseCategoryRandom();
                    }}
                  >
                    <Dice6 className="h-5 w-5" />
                    Choose for me
                  </button>
                </div>
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <CategoryChoiceGrid
                    categoryOptions={categoryOptions}
                    categoryChoiceGridClass={categoryChoiceGridClass}
                    onlineMode={onlineMode}
                    canonicalThemeName={canonicalThemeName}
                    onChooseCategory={chooseCategory}
                    rouletteHighlightId={categoryRouletteHighlightId}
                  />
                </div>
              </>
            )}
          </div>
        </BrandedScreen>
      )}
      {screen === "host-intro" && round && (
        <HostIntroScreen
          round={round}
          stingerLine={copyState.hostStinger}
          bundledHostBanterAllowed={bundledHostBanterAllowed}
          onContinue={() => {
            if (round.roundTypeId === "twotruths") {
              setTwoTruthsInputIndex(0);
              if (onlineMode) {
                void runOnlinePhaseAdvance();
                return;
              }
              setScreen("twotruths-input");
              return;
            }
            if (onlineMode) {
              void runOnlinePhaseAdvance();
              return;
            }
            setScreen("reveal");
          }}
          theme={canonicalThemeName}
          phaseAdvanceEnabled={!onlineMode || onlineRole === "host"}
        />
      )}
      {screen === "twotruths-input" && round && (
        <>
        <TwoTruthsPhaseHostVoice
          enabled={ambientHostBanterAllowed}
          themeName={canonicalThemeName}
          round={round}
          screen="twotruths-input"
        />
        <NeonTwoTruthsInputScreen
          players={players}
          round={round}
          inputPlayerIndex={twoTruthsInputIndex}
          passLine={copyState.passPhone}
          onSubmitSubmission={handleTwoTruthsPlayerSubmission}
          onlineMode={onlineMode}
          localPlayerId={onlineJoinedPlayerId}
          theme={canonicalThemeName}
          TopFrame={TopFrame}
          GlassPanel={GlassPanel}
          Button={Button}
          Input={Input}
          Label={Label}
        />
        </>
      )}
      {screen === "twotruths-voting" && round && (
        <>
        <TwoTruthsPhaseHostVoice
          enabled={ambientHostBanterAllowed}
          themeName={canonicalThemeName}
          round={round}
          screen="twotruths-voting"
        />
        <NeonTwoTruthsVotingScreen
          players={players}
          round={round}
          votesByVoterId={twoTruthsVotesByVoterId}
          setVotesByVoterId={setTwoTruthsVotesByVoterId}
          onSubmitVotes={revealResults}
          votingPlayerOrder={votingPlayerOrder}
          onlineMode={onlineMode}
          onlinePlayerId={onlineJoinedPlayerId}
          submitPending={onlineVoteSubmissionPending}
          totalRounds={totalRounds}
          theme={canonicalThemeName}
          TopFrame={TopFrame}
          GlassPanel={GlassPanel}
          Progress={Progress}
          ScoreStrip={ScoreStrip}
        />
        </>
      )}
      {screen === "twotruths-reveal" && round && (
        <>
        <TwoTruthsPhaseHostVoice
          enabled={ambientHostBanterAllowed}
          themeName={canonicalThemeName}
          round={round}
          screen="twotruths-reveal"
        />
        <NeonTwoTruthsRevealScreen
          players={players}
          round={round}
          roundGains={roundGains}
          roundBreakdown={roundBreakdown}
          onComplete={finishLiarReveal}
          theme={canonicalThemeName}
          TopFrame={TopFrame}
          GlassPanel={GlassPanel}
          Button={Button}
          playSfx={() => playSfx(IMPOSTER_FOUND_SFX_SRC, { volume: 0.7 })}
        />
        </>
      )}
      {screen === "reveal" && round && round.roundTypeId !== "boxonfire" && (
        <BrandedScreen
          wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC}
          overlayClassName="bg-black/45"
        >
          <RevealScreen
            key={`${round.promptKey || round.id || "online-round"}-${revealIndex}-${onlinePrivatePrompt?.roundId || "local"}`}
            players={players}
            currentRevealIndex={revealIndex}
            round={round}
            totalRounds={totalRounds}
            onNext={handleAdvanceReveal}
            passLine={copyState.passPhone}
            normalLine={copyState.revealNormal}
            liarLine={copyState.revealLiar}
            theme={canonicalThemeName}
            personaOnlyMode={personaOnlyMode}
            onlineMode={onlineMode}
            localPlayerName={onlinePlayerName}
            onlinePrivatePrompt={onlinePrivatePrompt}
            onlinePrivatePromptError={onlinePrivatePromptError}
            playSfx={playSfx}
            cardStyle={activeThemeCardStyle}
            defaultBackSlug={playerProfile?.selectedDefaultBackSlug || "classic"}
            phaseAdvanceEnabled={!onlineMode || onlineRole === "host"}
            bundledHostBanterAllowed={bundledHostBanterAllowed}
          />
        </BrandedScreen>
      )}
      {screen === "one-word" && round && (
        <TopFrame theme={canonicalThemeName}>
          <div className="mx-auto max-w-3xl space-y-6">
            <ScoreStrip
              players={players}
              roundNumber={round.roundNumber}
              totalRounds={totalRounds}
              themeName={canonicalThemeName}
            />
            {onlineMode && (
              <VoicePartyStatusStrip
                onlineVoiceEnabled={onlineMode}
                onlineVoiceMuted={onlineVoiceMuted}
                setOnlineVoiceMuted={setOnlineVoiceMuted}
                canTalk={
                  onlineVoiceEnabled &&
                  !onlineVoiceMicBlocked &&
                  (() => {
                    let currentId = String(
                      round.oneWordCurrentPlayerId || "",
                    ).trim();
                    if (!currentId) {
                      const order = Array.isArray(round.oneWordTurnOrder)
                        ? round.oneWordTurnOrder
                        : players.map((player) => player.id);
                      const turnIndex = Math.max(
                        0,
                        Number(round.oneWordTurnIndex) || 0,
                      );
                      currentId = String(order[turnIndex] || "").trim();
                    }
                    return currentId === onlineJoinedPlayerId;
                  })()
                }
                talkingPlayers={partyTalkingPlayers}
                players={players}
                localPlayerId={onlineJoinedPlayerId}
                onToggleChat={() => setPartyChatOpen((current) => !current)}
                themeName={canonicalThemeName}
              />
            )}
            <OneWordRoundPanel
              players={players}
              currentPlayerId={
                onlineMode
                  ? (() => {
                      let currentId = String(
                        round.oneWordCurrentPlayerId || "",
                      ).trim();
                      if (!currentId) {
                        const order = Array.isArray(round.oneWordTurnOrder)
                          ? round.oneWordTurnOrder
                          : players.map((player) => player.id);
                        const turnIndex = Math.max(
                          0,
                          Number(round.oneWordTurnIndex) || 0,
                        );
                        currentId = String(order[turnIndex] || "").trim();
                      }
                      return currentId;
                    })()
                  : players[localOneWordIndex]?.id || ""
              }
              currentPlayerName={
                onlineMode
                  ? players.find((player) => {
                      let currentId = String(
                        round.oneWordCurrentPlayerId || "",
                      ).trim();
                      if (!currentId) {
                        const order = Array.isArray(round.oneWordTurnOrder)
                          ? round.oneWordTurnOrder
                          : players.map((p) => p.id);
                        const turnIndex = Math.max(
                          0,
                          Number(round.oneWordTurnIndex) || 0,
                        );
                        currentId = String(order[turnIndex] || "").trim();
                      }
                      return player.id === currentId;
                    })?.name || "Player"
                  : players[localOneWordIndex]?.name || "Player"
              }
              isLocalTurn={
                onlineMode
                  ? (() => {
                      let currentId = String(
                        round.oneWordCurrentPlayerId || "",
                      ).trim();
                      if (!currentId) {
                        const order = Array.isArray(round.oneWordTurnOrder)
                          ? round.oneWordTurnOrder
                          : players.map((player) => player.id);
                        const turnIndex = Math.max(
                          0,
                          Number(round.oneWordTurnIndex) || 0,
                        );
                        currentId = String(order[turnIndex] || "").trim();
                      }
                      return currentId === onlineJoinedPlayerId;
                    })()
                  : true
              }
              onlineMode={onlineMode}
              turnDeadlineAt={round.oneWordTurnDeadlineAt || ""}
              oneWordByPlayerId={round.oneWordByPlayerId || {}}
              oneWordSpokenByPlayerId={round.oneWordSpokenByPlayerId || {}}
              oneWordSkippedByPlayerId={round.oneWordSkippedByPlayerId || {}}
              hostLine={
                onlineMode
                  ? buildOneWordHostLine(
                      players.find((player) => {
                        let currentId = String(
                          round.oneWordCurrentPlayerId || "",
                        ).trim();
                        if (!currentId) {
                          const order = Array.isArray(round.oneWordTurnOrder)
                            ? round.oneWordTurnOrder
                            : players.map((p) => p.id);
                          const turnIndex = Math.max(
                            0,
                            Number(round.oneWordTurnIndex) || 0,
                          );
                          currentId = String(order[turnIndex] || "").trim();
                        }
                        return player.id === currentId;
                      })?.name || "Player",
                    )
                  : buildOneWordHostLine(
                      players[localOneWordIndex]?.name || "Player",
                    )
              }
              hintLine={ONE_WORD_HINT}
              micAvailable={!onlineVoiceMicBlocked}
              micPermissionDenied={onlineVoiceMicBlocked}
              voiceChatEnabled={audioSettings.voiceChatEnabled === true}
              onSubmitTyped={(word) => runOnlineOneWordAction("typed", word)}
              onDoneSpeaking={() => runOnlineOneWordAction("done")}
              onLocalNext={handleLocalOneWordNext}
              isLastLocalTurn={localOneWordIndex >= players.length - 1}
              submitPending={oneWordSubmitPending}
              themeName={canonicalThemeName}
            />
          </div>
        </TopFrame>
      )}
      {screen === "reveal" && round && round.roundTypeId === "boxonfire" && (
        <BrandedScreen wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC} overlayClassName="bg-black/45">
          <BoxRevealPanel
            key={`${round.promptKey || round.id || "online-round"}-${revealIndex}-${onlinePrivatePrompt?.roundId || "local"}`}
            playerName={onlineMode ? onlinePlayerName : players[revealIndex]?.name || ""}
            box={onlineMode ? onlinePrivatePrompt?.box || null : round.boxesByPlayerId?.[players[revealIndex]?.id] || null}
            onlineMode={onlineMode}
            isLast={revealIndex === players.length - 1}
            nextPlayerName={players[revealIndex + 1]?.name || ""}
            passLine={copyState.passPhone}
            preloadSources={onlineMode ? collectBoxImageSources([onlinePrivatePrompt?.box]) : collectBoxImageSources(round.boxesByPlayerId)}
            onDone={handleAdvanceReveal}
            playSfx={playSfx}
            flipSfxSrc={CARD_FLIP_SFX_SRC}
            errorText={onlineMode ? onlinePrivatePromptError : ""}
          />
        </BrandedScreen>
      )}
      {screen === "discussion" && round && (
        <>
          <DiscussionTimeHostVoice
            enabled={discussionFromOneWordHostCue && ambientHostBanterAllowed}
            themeName={canonicalThemeName}
          />
          <DiscussionScreen
          players={players}
          round={round}
          totalRounds={totalRounds}
          onContinue={() => {
            if (onlineMode) {
              void runOnlinePhaseAdvance();
              return;
            }
            beginVotingPhase();
          }}
          line={copyState.discussion}
          theme={canonicalThemeName}
          topSlot={round.roundTypeId === "boxonfire" ? (
            <DeclareOrderPanel players={players} declareOrder={round.declareOrder || []} liarCountHint={round.liarCountHint || "one"} />
          ) : null}
          onlineVoiceEnabled={onlineMode}
          onlineVoiceMuted={onlineVoiceMuted}
          setOnlineVoiceMuted={setOnlineVoiceMuted}
          canTalk={onlineVoiceEnabled}
          submitPending={onlinePhasePending}
          talkingPlayers={partyTalkingPlayers}
          localPlayerId={onlineJoinedPlayerId}
          onToggleChat={() => setPartyChatOpen((current) => !current)}
          phaseAdvanceEnabled={!onlineMode || onlineRole === "host"}
        />
        </>
      )}
      {screen === "voting" && round && (
        <VotingScreen
          players={players}
          round={round}
          totalRounds={totalRounds}
          votesByPlayerId={votesByPlayerId}
          setVotesByPlayerId={setVotesByPlayerId}
          onSubmitVotes={revealResults}
          line={copyState.voting}
          theme={canonicalThemeName}
          onlineMode={onlineMode}
          votingPlayerOrder={votingPlayerOrder}
          onlinePlayerId={onlineJoinedPlayerId}
          onlineVoiceEnabled={onlineMode}
          onlineVoiceMuted={onlineVoiceMuted}
          setOnlineVoiceMuted={setOnlineVoiceMuted}
          canTalk={onlineVoiceEnabled}
          submitPending={onlineVoteSubmissionPending}
          playSfx={playSfx}
          talkingPlayers={partyTalkingPlayers}
          onToggleChat={() => setPartyChatOpen((current) => !current)}
          canCloseVoting={onlineMode && onlineRole === "host"}
          onCloseVoting={() => {
            void submitOnlineVotes({ closeVoting: true });
          }}
        />
      )}
      {screen === "liar-reveal" && round && round.voided && (
        <BrandedScreen wallpaperSrc={UI_WALLPAPER_IN_GAME_SRC} overlayClassName="bg-black/45">
          <div className="mx-auto mt-24 max-w-md space-y-4 rounded-[1.6rem] bg-black/40 p-6 text-center text-white">
            <p className="text-2xl font-black">{VOIDED_ROUND_LINE}</p>
            <Button className={UI_PRIMARY_BUTTON_CLASS} onClick={finishLiarReveal}>Continue</Button>
          </div>
        </BrandedScreen>
      )}
      {screen === "liar-reveal" && round && !round.voided && (
        <LiarRevealScreen
          players={players}
          round={round}
          onComplete={finishLiarReveal}
          theme={canonicalThemeName}
          personaOnlyMode={personaOnlyMode}
          playSfx={playSfx}
          bundledHostBanterAllowed={bundledHostBanterAllowed}
        />
      )}
      {screen === "results" && round && (
        <ResultsScreen
          players={players}
          round={round}
          totalRounds={totalRounds}
          tally={tally}
          roundGains={roundGains}
          roundBreakdown={roundBreakdown}
          imposterCaught={imposterCaught}
          onNextRound={
            winCondition === "rounds" && round.roundNumber >= totalRounds
              ? endGame
              : nextRound
          }
          onEndGame={endGame}
          gallery={round.roundTypeId === "boxonfire" ? <BoxGallery players={players} round={round} /> : null}
          resultLine={round.voided ? VOIDED_ROUND_LINE : copyState.result}
          theme={canonicalThemeName}
          bundledHostBanterAllowed={bundledHostBanterAllowed}
        />
      )}
      {screen === "final" && (
        <FinalScreen
          players={players}
          onRestart={restartToHome}
          line={copyState.winner}
          theme={canonicalThemeName}
          unlockToast={cardStyleUnlockToast}
          bundledHostBanterAllowed={bundledHostBanterAllowed}
        />
      )}
      {(LOCAL_GAME_PAUSE_SCREENS.has(screen) ||
        (onlineMode && ONLINE_IN_SESSION_LEAVE_SCREENS.has(screen))) &&
        screen !== "bug-report" && (
          <>
            <button
              type="button"
              data-testid="game-pause-fab"
              className="pof-fixed-safe-tl rounded-full border border-cyan-300/40 bg-black/55 px-3 py-2 text-xs font-black uppercase tracking-[0.12em] text-cyan-100"
              onClick={() => setGamePauseOpen(true)}
              aria-label="Pause game"
            >
              <Pause className="mr-1 inline h-3.5 w-3.5" />
              Pause
            </button>
            {gamePauseOpen && (
              <div
                className="fixed inset-0 z-[125] flex items-center justify-center bg-black/70 px-6"
                role="dialog"
                aria-modal="true"
                data-testid="game-pause-menu"
              >
                <div className="pof-glass w-full max-w-sm rounded-[1.75rem] p-6 text-center">
                  <div className="pof-heading text-sm text-cyan-200">Paused</div>
                  <p className="pof-ui-copy mt-2 text-sm text-white/85">
                    Resume play or send a bug report with diagnostics attached.
                  </p>
                  <div className="mt-5 flex flex-col gap-3">
                    <Button
                      type="button"
                      className="w-full rounded-2xl bg-yellow-300 text-zinc-950"
                      onClick={() => setGamePauseOpen(false)}
                    >
                      Resume
                    </Button>
                    <Button
                      type="button"
                      className="w-full rounded-2xl border border-rose-200/35 bg-rose-500/15 text-rose-50"
                      data-testid="pause-report-bug"
                      onClick={openBugReport}
                    >
                      <Bug className="mr-2 inline h-4 w-4" />
                      Report a bug
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      {onlineMode && ONLINE_IN_SESSION_LEAVE_SCREENS.has(screen) && (
        <button
          type="button"
          className="pof-fixed-safe-tr rounded-full border border-red-300/40 bg-black/55 px-3 py-2 text-xs font-black uppercase tracking-[0.12em] text-red-100"
          onClick={() => {
            void leaveOnlineLobby({ nextScreen: "online-join" });
          }}
        >
          Leave Session
        </button>
      )}
      {screen === "bug-report" && (
        <Suspense fallback={null}>
        <BugReportScreen
          onBack={() => setScreen(bugReportReturnScreen || "home")}
          theme={canonicalThemeName}
          appContext={bugReportAppContext}
          nativeBridge={nativeDiagnostics}
        />
        </Suspense>
      )}
      <PartySpeakerOverlay
        onlineMode={onlineMode}
        talkingPlayers={partyTalkingPlayers}
        players={players}
        themeName={canonicalThemeName}
      />
      {screen === "store" && (
        <Suspense fallback={null}>
        <NeonStoreScreen
          onBack={() => setScreen("home")}
          onOpenAccount={() => setScreen("account-gate")}
          dlcThemePacks={DLC_THEME_PACKS}
          unlockedThemePackIds={unlockedThemePackIds}
          achievementUnlockedThemeNames={
            playerProfile?.achievementUnlockedThemeNames || []
          }
          accountSession={accountSession}
          allDlcIncluded={entitlements.allDlcIncluded}
          hasTwistAddon={Boolean(accountSession?.addonTwistTruth)}
          webShopMode={webShopMode}
          onWebPurchaseTier={(tierId) => runWebPurchase("tier", tierId)}
          onWebPurchaseAddon={() => runWebPurchase("addon", "twist_truth")}
          onWebPurchaseDlc={(packId) => runWebPurchase("dlc", packId)}
          disableDlcDemo={
            isCloudAuthProvider(accountSession?.authProvider) && !webShopMode
          }
          contentPackManifest={contentPacks.manifest}
          installedContentPackIds={contentPacks.installedPackIds}
          onDownloadContentPack={(packId) => {
            const pack = contentPacks.manifest?.packs?.find((p) => p.id === packId);
            if (pack) contentPacks.downloadPack(pack);
          }}
          downloadByPackId={contentPacks.downloadByPackId}
          onSimulateTierPurchase={(tierId) => {
            if (!accountSession) return "Sign in from the account screen first.";
            if (isCloudAuthProvider(accountSession.authProvider) && webShopMode) {
              void runWebPurchase("tier", tierId);
              return "";
            }
            if (isCloudAuthProvider(accountSession.authProvider)) {
              if (isNativeStorePurchaseAvailable()) {
                requestNativeStorePurchase({ kind: "tier", productId: tierId });
                return "Opening Google Play…";
              }
              return "Cloud accounts unlock tiers via the web shop or App Store / Play Billing (RevenueCat). Demo checkout is only for device accounts.";
            }
            const result = purchaseTierDemo(accountSession.userId, tierId);
            if (!result.ok) return result.error;
            setAccountSession(result.session);
            setUnlockedThemePackIds(
              normalizeUnlockedThemePackIds(
                result.session.unlockedThemePackIds || [],
              ),
            );
            const label =
              SUBSCRIPTION_TIERS.find((row) => row.tierId === tierId)?.name ||
              tierId;
            return `Successfully upgraded to ${label} (demo checkout).`;
          }}
          onSimulateTwistAddon={() => {
            if (!accountSession) return "Sign in from the account screen first.";
            if (isCloudAuthProvider(accountSession.authProvider) && webShopMode) {
              void runWebPurchase("addon", "twist_truth");
              return "";
            }
            if (isCloudAuthProvider(accountSession.authProvider)) {
              if (isNativeStorePurchaseAvailable()) {
                requestNativeStorePurchase({
                  kind: "addon",
                  productId: "twist_truth",
                });
                return "Opening Google Play…";
              }
              return "Cloud accounts unlock add-ons via the web shop or native stores. Demo checkout is only for device accounts.";
            }
            const result = purchaseAddonTwistTruthDemo(accountSession.userId);
            if (!result.ok) return result.error;
            setAccountSession(result.session);
            return "Successfully unlocked Twist the Truth (demo checkout).";
          }}
          onUnlockThemePack={(packId) => {
            if (
              accountSession &&
              isCloudAuthProvider(accountSession.authProvider) &&
              !webShopMode &&
              isNativeStorePurchaseAvailable()
            ) {
              requestNativeStorePurchase({ kind: "dlc", productId: packId });
              return;
            }
            if (accountSession && !entitlements.allDlcIncluded) {
              const result = purchaseDlcPackDemo(accountSession.userId, packId);
              if (result.ok) {
                setAccountSession(result.session);
                setUnlockedThemePackIds(
                  normalizeUnlockedThemePackIds(
                    result.session.unlockedThemePackIds || [],
                  ),
                );
                return;
              }
            }
            setUnlockedThemePackIds((current) =>
              unlockThemePackIds(current, packId),
            );
          }}
          onRedeemThemeCode={(rawCode) => {
            const redemption = redeemThemePackIds(
              unlockedThemePackIds,
              rawCode,
            );
            if (redemption.status === "unlocked") {
              setUnlockedThemePackIds(redemption.nextPackIds);
            }
            return redemption;
          }}
        />
        </Suspense>
      )}
      {screen === "settings" && (
        <SettingsScreen
          onBack={() => setScreen("home")}
          onReportBug={openBugReport}
          premiumEnabled={premiumEnabled}
          setPremiumEnabled={setPremiumEnabled}
          audioSettings={audioSettings}
          setAudioSettings={setAudioSettings}
          hostCommentaryEnabled={hostCommentaryEnabled}
          setHostCommentaryEnabled={setHostCommentaryEnabled}
          theme={canonicalThemeName}
          picturePackManifests={availablePicturePackManifests}
          enabledPicturePacks={enabledPicturePacks}
          setEnabledPicturePacks={setEnabledPicturePacks}
          picturePackWeights={picturePackWeights}
          setPicturePackWeights={setPicturePackWeights}
          enabledPictureReleaseChannels={enabledPictureReleaseChannels}
          setEnabledPictureReleaseChannels={setEnabledPictureReleaseChannels}
          releaseChannelSummary={releaseChannelSummary}
          allCategories={allCategories}
          enabledCategories={enabledCategories}
          onToggleCategory={(id) =>
            setEnabledCategories((cur) => ({ ...cur, [id]: !cur[id] }))
          }
          defaultTab={activeSettingsTab}
          contentPacks={contentPacks}
          pictureDlcManifests={pictureDlcManifests}
          cloudSignedIn={isCloudAuthProvider(accountSession?.authProvider)}
          onDeleteAccount={handleDeleteCloudAccount}
        />
      )}
      <ContentPackPromptModal
        open={contentPacks.promptOpen}
        totalLabel={contentPacks.totalMissingLabel}
        packCount={contentPacks.missingPacks.length}
        progress={contentPacks.progress}
        downloading={contentPacks.progress.anyActive || contentPacks.batchActive}
        onDownload={() => {
          contentPacks.downloadAllMissing();
        }}
        onLater={contentPacks.dismissPrompt}
      />
      <PartyChatDrawer
        open={onlineMode && partyChatOpen}
        onClose={() => setPartyChatOpen(false)}
        messages={visiblePartyChatMessages}
        inputValue={partyChatInput}
        onInputChange={setPartyChatInput}
        onSend={sendPartyChatMessage}
      />
      <Dialog
        open={joinHostEditorWarningOpen}
        onOpenChange={setJoinHostEditorWarningOpen}
      >
        <DialogContent
          className="max-w-md rounded-[2rem] border border-amber-300/30 bg-[#13002d] p-6 text-white"
          data-testid="editor-warning-dialog"
        >
          <DialogHeader>
            <DialogTitle className="pof-title text-xl text-amber-200">
              Custom prompts warning
            </DialogTitle>
            <DialogDescription className="pof-body text-white/80">
              The host of this game has unlocked the prompt editor, so some
              prompts may have been added by them and might not be suitable for
              all ages. Do you wish to continue?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="pof-btn pof-btn-steel pof-btn-sm pof-focus"
              data-testid="editor-warning-cancel"
              onClick={() => setJoinHostEditorWarningOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="pof-btn pof-btn-fire pof-btn-sm pof-focus"
              data-testid="editor-warning-continue"
              onClick={() => {
                setJoinHostEditorWarningAccepted(true);
                setJoinHostEditorWarningOpen(false);
                void joinOnlineLobby();
              }}
            >
              Continue
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AdminDialog
        open={adminOpen}
        onOpenChange={setAdminOpen}
        premiumEnabled={premiumEnabled}
        categoryEditorUnlocked={
          entitlements.categoryEditorAdmin || premiumEnabled
        }
        customCategories={customCategories}
        setCustomCategories={setCustomCategories}
      />
      <StartupPreloadOverlay show={!startupGraphicsReady} />
      <p className="sr-only" aria-live="polite">
        {screen ? `Screen ${String(screen).replace(/-/g, " ")}` : ""}
        {round?.phase ? `. Phase ${String(round.phase).replace(/-/g, " ")}` : ""}
      </p>
      {!onlineAgeConfirmed && onlineMode ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="online-age-title"
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/70 p-4"
        >
          <div className="max-w-md rounded-3xl border border-white/20 bg-[#0b1233] p-6 text-white">
            <h2 id="online-age-title" className="text-xl font-black">
              Online play is for ages 13 and over
            </h2>
            <p className="mt-3 text-sm text-white/80">
              Confirm you are 13 or older before using online chat and voice with other players.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                type="button"
                className="rounded-full bg-yellow-300 px-4 py-2 font-black text-zinc-950"
                onClick={() => {
                  confirmOnlineAge();
                  setOnlineAgeConfirmed(true);
                }}
              >
                I am 13 or older
              </Button>
              <Button
                type="button"
                className="rounded-full border border-white/30 bg-transparent px-4 py-2 font-black text-white"
                onClick={() => {
                  void leaveOnlineLobby({ nextScreen: "home" });
                }}
              >
                Leave online
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {achievementUnlockToast ? (
        <div
          className="fixed bottom-6 left-1/2 z-[135] w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 rounded-2xl border border-fuchsia-300/45 bg-fuchsia-500/20 px-4 py-3 pr-10 text-center shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
          style={{
            marginBottom: "max(0px, env(safe-area-inset-bottom, 0px))",
          }}
          data-testid="achievement-unlock-toast"
          role="status"
        >
          <button
            type="button"
            aria-label="Dismiss notification"
            className="pof-focus absolute right-2 top-2 rounded-lg p-1 text-white/80 hover:text-white"
            onClick={() => setAchievementUnlockToast(null)}
          >
            <X className="h-4 w-4" />
          </button>
          <div className="pof-heading text-sm text-fuchsia-100">
            {achievementUnlockToast.title}
          </div>
          {achievementUnlockToast.body ? (
            <p className="mt-1 text-xs text-white/75">{achievementUnlockToast.body}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

