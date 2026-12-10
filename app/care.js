// Circular drift adapted from slimani-dev ClockScreenView.kt (MIT).
// Disc path adapted from reteclock core/BurnInShift.java (MIT); see docs/REFERENCES.md.
export function driftAt(now, { mode = "circle", range = 24, period = 5 }) {
  const steps = 144;
  const index = Math.floor(now / 60000) % steps;
  const a =
    mode === "disc"
      ? (2 * Math.PI * index) / steps
      : (2 * Math.PI * (Math.floor(now / 10000) * 10000)) / (period * 60000);
  const r =
    mode === "disc"
      ? range *
        (0.4 + (0.6 * (1 + Math.cos((2 * Math.PI * 3 * index) / steps))) / 2)
      : range;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}
export function boundOffset(offset, rect, bounds) {
  return {
    x: Math.max(
      bounds.left - rect.left,
      Math.min(bounds.right - rect.right, offset.x),
    ),
    y: Math.max(
      bounds.top - rect.top,
      Math.min(bounds.bottom - rect.bottom, offset.y),
    ),
  };
}
