import { useEffect, useRef, useState } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Animates from the previous value to `target` (ease-out). With `start` false it holds at 0
 *  until started, for numbers that should count up when they scroll into view. */
export function useCountUp(target: number | null | undefined, { duration = 900, start = true } = {}): number {
  const [value, setValue] = useState(() => (target != null && start && reducedMotion() ? target : 0));
  const from = useRef(0);

  useEffect(() => {
    if (target == null || !start) return;
    if (reducedMotion()) {
      setValue(target);
      from.current = target;
      return;
    }
    const begin = from.current;
    let frame = 0;
    let t0 = 0;
    const tick = (t: number) => {
      t0 ||= t;
      const p = Math.min(1, (t - t0) / duration);
      const v = begin + (target - begin) * (1 - Math.pow(1 - p, 3));
      setValue(v);
      if (p < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      from.current = target;
    };
  }, [target, duration, start]);

  return value;
}
