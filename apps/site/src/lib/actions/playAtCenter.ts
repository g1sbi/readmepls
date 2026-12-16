// Starts a demo when it reaches the middle of the screen, not when it first
// peeks in. Progressive enhancement: with no JS, reduced motion, or no
// IntersectionObserver, nothing is added and demo.css shows the last frame.
// Otherwise the demo is "armed" (paused on frame 0) until it crosses the band.

/** Shrinks the viewport to its middle 10% band. */
export const CENTER_BAND = "-45% 0px -45% 0px";

export function playAtCenter(node: HTMLElement) {
  const prefersReduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced || typeof IntersectionObserver === "undefined") return;

  node.classList.add("armed");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        node.classList.add("run");
        observer.unobserve(node);
      }
    },
    { rootMargin: CENTER_BAND, threshold: 0 },
  );
  observer.observe(node);

  return {
    destroy() {
      observer.disconnect();
    },
  };
}

/** Restarts every animation inside the demo, including the Replay button's
 *  own fade-in, so the button hides again until the run ends. */
export function replay(node: HTMLElement) {
  if (typeof node.getAnimations !== "function") return;
  for (const a of node.getAnimations({ subtree: true })) {
    a.currentTime = 0;
    a.play();
  }
}
