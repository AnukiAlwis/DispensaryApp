import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Tracks the content width of an element (not the viewport), because the sidebar changes how
 * much room the page really has. Returns null until measured, or when ResizeObserver is
 * unavailable, so callers can fall back to a default layout.
 *
 * The width is applied on the next animation frame: changing layout inside the observer callback
 * would otherwise trigger "ResizeObserver loop completed with undelivered notifications".
 */
export function useContainerWidth<T extends HTMLElement>(): [(node: T | null) => void, number | null] {
  const [width, setWidth] = useState<number | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const frameRef = useRef(0);

  const update = useCallback((next: number) => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      setWidth((prev) => (prev === next ? prev : next));
    });
  }, []);

  const ref = useCallback(
    (node: T | null) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      if (!node) return;

      setWidth(node.getBoundingClientRect().width);
      if (typeof ResizeObserver === "undefined") return;

      observerRef.current = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) update(entry.contentRect.width);
      });
      observerRef.current.observe(node);
    },
    [update]
  );

  useEffect(
    () => () => {
      observerRef.current?.disconnect();
      cancelAnimationFrame(frameRef.current);
    },
    []
  );

  return [ref, width];
}
