let mode = "auto",
  automatic = "standard",
  samples = [],
  generation = 0,
  lastObservation = 0;
const listeners = new Set();
export const effectiveMode = () => (mode === "auto" ? automatic : mode);
export function setPowerMode(value) {
  generation++;
  mode = ["auto", "standard", "eco"].includes(value) ? value : "auto";
  for (const f of listeners) f(effectiveMode());
  if (mode === "auto") sampleCapability();
}
export const powerSubscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export function sampleCapability() {
  if (
    mode !== "auto" ||
    typeof requestAnimationFrame !== "function" ||
    document.hidden
  )
    return;
  lastObservation = Date.now();
  const current = ++generation;
  let last = 0;
  samples = [];
  function frame(now) {
    if (current !== generation || document.hidden) return;
    if (last) samples.push(now - last);
    last = now;
    if (samples.length < 90) {
      requestAnimationFrame(frame);
      return;
    }
    const slow = samples.filter((ms) => ms > 25).length / samples.length;
    const next = slow > 0.3 ? "eco" : "standard";
    if (next !== automatic) {
      automatic = next;
      for (const f of listeners) f(effectiveMode());
    }
    window.dispatchEvent(
      new CustomEvent("power-observation", {
        detail: {
          samples: samples.length,
          slowFraction: slow,
          selected: automatic,
        },
      }),
    );
  }
  requestAnimationFrame(frame);
}
export function powerLimits() {
  const eco = effectiveMode() === "eco";
  return {
    eco,
    countdownHz: eco ? 30 : 60,
    beastHz: eco ? 15 : 30,
    blurLimit: eco ? 4 : 30,
    fade: eco ? 0 : 350,
    preload: eco ? 0 : 1,
  };
}
export function stopPowerSampling() {
  generation++;
}

export function observePower(now = Date.now()) {
  if (mode === "auto" && now - lastObservation >= 300000) sampleCapability();
}
