import { createContext, createElement, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'pof-reduced-motion';
const ReducedMotionContext = createContext(undefined);

export function readStoredReducedMotionMode() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'on' || value === 'off' || value === 'system') return value;
  } catch {
    /* private mode */
  }
  return 'system';
}

export function storeReducedMotionMode(mode) {
  const next = mode === 'on' || mode === 'off' ? mode : 'system';
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* private mode */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pof-reduced-motion', { detail: next }));
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.pofReducedMotion = next === 'on' ? 'on' : next === 'off' ? 'off' : 'system';
    }
  }
  return next;
}

export function ReducedMotionProvider({ override, children }) {
  return createElement(ReducedMotionContext.Provider, { value: override }, children);
}

function readPrefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function usePrefersReducedMotion(override) {
  const fromContext = useContext(ReducedMotionContext);
  const explicit = typeof override === 'boolean' ? override : fromContext;
  const [reduced, setReduced] = useState(() => (
    typeof explicit === 'boolean' ? explicit : readPrefersReducedMotion()
  ));

  useEffect(() => {
    if (typeof explicit === 'boolean') {
      setReduced(explicit);
      return undefined;
    }
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(Boolean(media.matches));
    setReduced(Boolean(media.matches));
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    }
    return undefined;
  }, [explicit]);

  return reduced;
}
