"use client";
import { useLayoutEffect, type DependencyList, type RefObject } from "react";

/**
 * Shrinks a fixed-size box's text until it fits: sets --fit on the element (1 → min) while its content is taller
 * than the box. Slides and Ustoz's screen size their fonts as calc(size * var(--fit)), so a long slide gets smaller
 * type instead of a scrollbar. data-over="1" marks a box that still overflows at the smallest size.
 */
export function useFit(ref: RefObject<HTMLElement | null>, deps: DependencyList, min = 0.62) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const run = () => {
      let k = 1;
      el.style.setProperty("--fit", "1");
      while (k > min && el.scrollHeight > el.clientHeight + 1) {
        k = Math.max(min, Math.round((k - 0.04) * 100) / 100);
        el.style.setProperty("--fit", String(k));
      }
      el.dataset.over = el.scrollHeight > el.clientHeight + 1 ? "1" : "";
    };
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(run);
    };
    run();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(later) : null;
    ro?.observe(el);
    void document.fonts?.ready.then(later);
    return () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
