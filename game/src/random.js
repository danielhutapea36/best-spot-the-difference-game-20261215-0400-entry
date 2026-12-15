// random.js — a tiny seeded generator (mulberry32) so a scene's ambient
// animation is the same on every run from the same seed, and the screenshot
// scenes are reproducible. The seed comes from the URL (?seed=N), else the
// clock for normal play.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seed from the page URL (?seed=N), falling back to the clock. */
export function seedFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  const parsed = raw === null ? NaN : Number.parseInt(raw, 10);
  if (Number.isFinite(parsed)) return parsed >>> 0;
  return (Date.now() % 2147483647) >>> 0;
}
