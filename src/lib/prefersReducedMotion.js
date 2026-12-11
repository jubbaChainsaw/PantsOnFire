import { useEffect, useState } from 'react';

function readPrefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function usePrefersReducedMotion(override) {
  const [reduced, setReduced] = useState(() => (
    typeof override === 'boolean' ? override : readPrefersReducedMotion()
  ));

  useEffect(() => {
    if (typeof override === 'boolean') {
      setReduced(override);
      return undefined;
    }
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(Boolean(media.matches));
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    }
    return undefined;
  }, [override]);

  return reduced;
}
