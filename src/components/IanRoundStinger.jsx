import { useEffect, useRef } from 'react';
import { getIanPosterRoundStingerClip } from '../data/ianPosterClips.js';
import { usePrefersReducedMotion } from '../lib/prefersReducedMotion.js';
import { resolveBundledAssetSrc } from '../lib/publicAssetUrl.js';

export default function IanRoundStinger({
  roundTypeId = '',
  onDismiss,
  reducedMotion,
}) {
  const clip = getIanPosterRoundStingerClip(roundTypeId);
  const reduced = usePrefersReducedMotion(reducedMotion);
  const videoRef = useRef(null);
  const dismissedRef = useRef(false);

  const dismiss = () => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    if (typeof onDismiss === 'function') onDismiss();
  };

  useEffect(() => {
    dismissedRef.current = false;
  }, [clip, roundTypeId]);

  useEffect(() => {
    if (!clip || typeof onDismiss !== 'function') return undefined;
    const ms = reduced
      ? 2500
      : Math.round(((Number(clip.durationSeconds) || 4.6) + 0.75) * 1000);
    const timer = setTimeout(dismiss, ms);
    return () => clearTimeout(timer);
  }, [clip, onDismiss, reduced]);

  useEffect(() => {
    if (reduced || !clip) return undefined;
    const video = videoRef.current;
    if (!video || typeof video.play !== 'function') return undefined;
    let pending;
    try {
      pending = video.play();
    } catch {
      dismiss();
      return undefined;
    }
    if (pending && typeof pending.catch === 'function') {
      pending.catch(() => dismiss());
    }
    return undefined;
  }, [clip, reduced, onDismiss]);

  if (!clip) return null;

  if (reduced) {
    return (
      <div
        data-testid="round-stinger"
        data-round-id={clip.roundId}
        data-reduced-motion="true"
        className="flex h-full w-full flex-col items-center justify-center gap-3 bg-black px-4 text-center"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/70">
          Next round
        </p>
        <p
          data-testid="round-stinger-title"
          className="max-w-full text-3xl font-black uppercase leading-tight text-yellow-300 sm:text-5xl"
        >
          {clip.title}
        </p>
        <button
          type="button"
          data-testid="round-stinger-skip"
          onClick={dismiss}
          className="mt-2 min-h-11 rounded-full bg-white/15 px-5 py-2 text-sm font-black uppercase tracking-wide text-white"
        >
          Skip
        </button>
      </div>
    );
  }

  const webm = resolveBundledAssetSrc(clip.webm);
  const mp4 = resolveBundledAssetSrc(clip.mp4);

  return (
    <div
      data-testid="round-stinger"
      data-round-id={clip.roundId}
      className="relative flex h-full w-full items-center justify-center bg-black"
    >
      <p className="sr-only">{clip.title}</p>
      <video
        ref={videoRef}
        data-testid="round-stinger-video"
        className="h-full max-h-full w-full max-w-full object-contain"
        autoPlay
        muted
        playsInline
        preload="auto"
        aria-label={clip.title}
        onEnded={dismiss}
        onError={dismiss}
      >
        {webm ? <source src={webm} type="video/webm" onError={dismiss} /> : null}
        {mp4 ? <source src={mp4} type="video/mp4" onError={dismiss} /> : null}
      </video>
      <button
        type="button"
        data-testid="round-stinger-skip"
        onClick={dismiss}
        className="absolute bottom-3 right-3 z-10 min-h-11 rounded-full bg-black/70 px-4 py-2 text-sm font-black uppercase tracking-wide text-white"
      >
        Skip
      </button>
    </div>
  );
}
