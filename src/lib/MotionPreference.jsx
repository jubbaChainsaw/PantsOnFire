import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import {
  ReducedMotionProvider,
  readStoredReducedMotionMode,
} from './prefersReducedMotion.js';

export function MotionPreference({ children }) {
  const [mode, setMode] = useState(() => readStoredReducedMotionMode());
  useEffect(() => {
    const apply = () => {
      const next = readStoredReducedMotionMode();
      setMode(next);
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.pofReducedMotion = next === 'on' ? 'on' : next === 'off' ? 'off' : 'system';
      }
    };
    apply();
    window.addEventListener('pof-reduced-motion', apply);
    return () => window.removeEventListener('pof-reduced-motion', apply);
  }, []);
  const reducedMotion = mode === 'on' ? 'always' : mode === 'off' ? 'never' : 'user';
  const override = mode === 'on' ? true : mode === 'off' ? false : undefined;
  return (
    <ReducedMotionProvider override={override}>
      <MotionConfig reducedMotion={reducedMotion}>{children}</MotionConfig>
    </ReducedMotionProvider>
  );
}
