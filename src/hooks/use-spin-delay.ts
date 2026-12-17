import { useEffect, useRef, useState } from 'react';

/**
 * Evita parpadeos del spinner: solo aparece si la carga dura más de `delay` ms
 * y, una vez visible, se queda al menos `minDuration` ms.
 */
export function useSpinDelay(loading: boolean, { delay = 200, minDuration = 500 } = {}) {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    if (loading && !visible) {
      const t = setTimeout(() => {
        shownAt.current = Date.now();
        setVisible(true);
      }, delay);
      return () => clearTimeout(t);
    }
    if (!loading && visible) {
      const t = setTimeout(() => setVisible(false), Math.max(0, minDuration - (Date.now() - shownAt.current)));
      return () => clearTimeout(t);
    }
  }, [loading, visible, delay, minDuration]);

  return visible;
}
