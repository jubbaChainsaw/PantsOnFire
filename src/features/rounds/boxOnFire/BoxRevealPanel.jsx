import { useEffect, useState } from 'react';
import MysteryBox from './MysteryBox.jsx';
import { REVEAL_MIN_DWELL_MS, REVEAL_COUNTDOWN_FROM, getBoxRevealCopy } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

export const MIN_LOADING_MS = 900;
const STEP_MS = 700;
const PRELOAD_TIMEOUT_MS = 8000;
const BUTTON = 'h-12 w-full max-w-[26rem] rounded-[1.5rem] border-2 border-white px-6 text-lg font-black uppercase text-white disabled:opacity-50';

function preload(sources) {
  return Promise.all(sources.map((src) => new Promise((resolve) => {
    const image = new Image();
    image.onload = resolve;
    image.onerror = resolve;
    image.src = src;
  })));
}

export default function BoxRevealPanel({
  box, playerName = '', onlineMode = false, isLast = false, nextPlayerName = '', passLine = '',
  preloadSources = [], onDone = () => {}, playSfx = () => {}, flipSfxSrc = null, errorText = '',
  initialStage = 'loading',
}) {
  const [stage, setStage] = useState(initialStage);
  const [count, setCount] = useState(REVEAL_COUNTDOWN_FROM);
  const [canClose, setCanClose] = useState(false);
  const copy = getBoxRevealCopy({ box, onlineMode, isLast, nextPlayerName });

  useEffect(() => {
    if (stage !== 'loading') return undefined;
    let cancelled = false;
    const floor = new Promise((resolve) => setTimeout(resolve, MIN_LOADING_MS));
    const timeout = new Promise((resolve) => setTimeout(resolve, PRELOAD_TIMEOUT_MS));
    Promise.all([floor, Promise.race([preload(preloadSources), timeout])]).then(() => {
      if (!cancelled) setStage('closed');
    });
    return () => { cancelled = true; };
  }, [stage, preloadSources]);

  useEffect(() => {
    if (stage !== 'countdown') return undefined;
    if (count === 0) {
      if (flipSfxSrc) playSfx(flipSfxSrc, { volume: 0.58 });
      setStage('open');
      return undefined;
    }
    const timer = setTimeout(() => setCount((value) => value - 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [stage, count, flipSfxSrc, playSfx]);

  useEffect(() => {
    if (stage !== 'open') return undefined;
    const timer = setTimeout(() => setCanClose(true), REVEAL_MIN_DWELL_MS);
    return () => clearTimeout(timer);
  }, [stage]);

  const heading = onlineMode ? `Your box, ${playerName}` : `Pass the phone to ${playerName}`;
  let bodyText = '';
  if (stage === 'open') bodyText = copy.bodyText;
  if (stage === 'countdown') bodyText = String(count);
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col items-center px-3 py-3 text-center">
      <h2 className="mt-1 text-2xl font-black leading-tight text-yellow-300 sm:text-3xl">{heading}</h2>
      {passLine ? <p className="mt-2 rounded-[1.5rem] bg-fuchsia-500/35 px-4 py-3 text-sm font-semibold text-white">{passLine}</p> : null}
      {errorText ? <p className="mt-3 rounded-2xl bg-red-500/10 p-3 text-sm text-red-100">{errorText}</p> : null}
      <MysteryBox open={stage === 'open'} box={stage === 'open' ? box : null} />
      <p className="mt-4 min-h-[3.5rem] max-w-[26rem] text-lg font-bold text-white" aria-live="polite">{bodyText}</p>
      {stage !== 'open' ? (
        <button
          type="button"
          className={`${BUTTON} bg-[#f500c8]`}
          disabled={stage !== 'closed'}
          onClick={() => { setCount(REVEAL_COUNTDOWN_FROM); setStage('countdown'); }}
        >
          {stage === 'loading' ? 'Getting the boxes ready…' : copy.openLabel}
        </button>
      ) : (
        <button type="button" className={`${BUTTON} bg-white/10`} disabled={!canClose} onClick={onDone}>
          {copy.closeLabel}
        </button>
      )}
    </div>
  );
}
