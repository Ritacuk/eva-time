import { readLocal, writeLocal } from "../storage.js";
// State and deadline calculations have no dependency on EVA markup or CSS.
export const MAX_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours (1440 min, aligned with upstream 1.8)

export function countdownTier(durationMs) {
  if (durationMs < 10 * 60000) return "short";
  if (durationMs < 60 * 60000) return "mid";
  return "long";
}

export function formatCountdownDigits(ms, durationMs = 300000) {
  const t = countdownTier(durationMs);
  const v = Math.max(0, ms);
  const d = [0, 0, 0, 0, 0, 0];
  if (t === "short") {
    const centis = Math.floor(v / 10);
    const sec = Math.floor(centis / 100) % 60;
    d[0] = Math.min(Math.floor(centis / 6000), 9);
    d[1] = (sec / 10) | 0;
    d[2] = sec % 10;
    d[3] = Math.floor(centis / 10) % 10;
    d[4] = centis % 10;
    return { tier: t, count: 5, digits: d };
  }
  if (t === "mid") {
    const centis = Math.floor(v / 10);
    const sec = Math.floor(centis / 100) % 60;
    const min = Math.min(Math.floor(centis / 6000), 99);
    d[0] = (min / 10) | 0;
    d[1] = min % 10;
    d[2] = (sec / 10) | 0;
    d[3] = sec % 10;
    d[4] = Math.floor(centis / 10) % 10;
    d[5] = centis % 10;
    return { tier: t, count: 6, digits: d };
  }
  const total = Math.floor(v / 1000);
  const sec = total % 60;
  const min = Math.floor(total / 60) % 60;
  const hr = Math.min(Math.floor(total / 3600), 99);
  d[0] = (hr / 10) | 0;
  d[1] = hr % 10;
  d[2] = (min / 10) | 0;
  d[3] = min % 10;
  d[4] = (sec / 10) | 0;
  d[5] = sec % 10;
  return { tier: t, count: 6, digits: d };
}

export function formatCountdownText(ms, durationMs = 300000) {
  const f = formatCountdownDigits(ms, durationMs);
  const d = f.digits;
  if (f.tier === "short") return `${d[0]}:${d[1]}${d[2]}.${d[3]}${d[4]}`;
  if (f.tier === "mid") return `${d[0]}${d[1]}:${d[2]}${d[3]}.${d[4]}${d[5]}`;
  return `${d[0]}${d[1]}:${d[2]}${d[3]}:${d[4]}${d[5]}`;
}

export class TimeEngine {
  constructor(saved = null, options = {}) {
    this.now = options.now || (() => Date.now());
    this.save = options.persist || (() => {});
    this.setTimer = options.setTimer || ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = options.clearTimer || ((id) => clearTimeout(id));
    this.listeners = new Set();
    this.timer = 0;
    this.phaseKey = "";
    this.state = {
      powered: false,
      internal: false,
      zero: false,
      reserve: false,
      viewMode: 0,
      duration: 300000,
      runDurationMs: 300000,
      remainingMs: 300000,
      endTime: 0,
      readyAt: 0,
      isRunning: false,
      isFrozen: false,
      manuallyPaused: false,
    };
    if (saved) this.restore(saved, false);
  }
  snapshot(now = this.now()) {
    const s = this.state,
      remainingMs = s.isRunning
        ? Math.min(s.runDurationMs, Math.max(0, s.endTime - now))
        : s.remainingMs;
    const phase = !s.isRunning
      ? "idle"
      : now < s.readyAt - 700
        ? "scramble"
        : now < s.readyAt
          ? "hold"
          : "running";
    const scrambleElapsedMs =
      phase === "scramble" ? Math.max(0, now - (s.readyAt - 1100)) : 0;
    return {
      ...s,
      remainingMs,
      phase,
      scrambleElapsedMs,
      racingLive: s.isRunning && phase === "running" && s.viewMode === 0,
      tier: countdownTier(
        s.isRunning || s.isFrozen ? s.runDurationMs : s.duration,
      ),
      isDanger:
        (phase === "running" || s.isFrozen || s.zero) && remainingMs <= 7000,
    };
  }
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  persist() {
    this.save(this.snapshot());
  }
  publish() {
    const state = this.snapshot();
    this.phaseKey = state.phase + ":" + state.isDanger;
    this.persist();
    for (const fn of this.listeners) fn(state);
    this.schedule();
  }
  schedule() {
    if (this.timer) this.clearTimer(this.timer);
    this.timer = 0;
    const s = this.state;
    if (!s.isRunning) return;
    const now = this.now(),
      next = [s.readyAt - 700, s.readyAt, s.endTime - 7000, s.endTime].filter(
        (t) => t > now,
      );
    if (next.length)
      this.timer = this.setTimer(
        () => {
          this.timer = 0;
          this.advance();
        },
        Math.max(1, Math.min(...next) - now),
      );
  }
  advance() {
    const current = this.snapshot();
    if (current.isRunning && current.remainingMs === 0) {
      Object.assign(this.state, {
        remainingMs: 0,
        isRunning: false,
        isFrozen: false,
        zero: true,
        manuallyPaused: false,
      });
      this.publish();
      return;
    }
    if (this.phaseKey !== current.phase + ":" + current.isDanger)
      this.publish();
    else if (!this.timer) this.schedule();
  }
  start() {
    const s = this.state;
    Object.assign(s, {
      remainingMs: s.duration,
      runDurationMs: s.duration,
      isRunning: true,
      isFrozen: false,
      manuallyPaused: false,
      zero: false,
      readyAt: this.now() + 1100,
    });
    s.endTime = s.readyAt + s.remainingMs;
  }
  stop(reset = true) {
    const s = this.state;
    if (s.isRunning) s.remainingMs = this.snapshot().remainingMs;
    s.isRunning = false;
    s.isFrozen = false;
    s.manuallyPaused = false;
    if (reset) {
      s.remainingMs = s.duration;
      s.readyAt = 0;
      s.endTime = 0;
    }
  }
  freeze() {
    if (!this.state.isRunning) return;
    this.state.remainingMs = this.snapshot().remainingMs;
    this.state.isRunning = false;
    this.state.isFrozen = true;
  }
  resume() {
    Object.assign(this.state, {
      isRunning: true,
      isFrozen: false,
      manuallyPaused: false,
      readyAt: 0,
      endTime: this.now() + this.state.remainingMs,
    });
  }
  power() {
    this.stop();
    Object.assign(this.state, {
      powered: !this.state.powered,
      internal: false,
      zero: false,
      reserve: false,
      viewMode: 0,
    });
    this.publish();
  }
  internal() {
    const s = this.state;
    if (!s.powered || (s.internal && !s.zero)) return;
    this.stop();
    Object.assign(s, { internal: true, zero: false, reserve: false });
    if (s.viewMode === 0) this.start();
    this.publish();
  }
  external() {
    const s = this.state;
    if (!s.powered) return;
    if (s.internal) {
      this.stop();
      Object.assign(s, { internal: false, zero: false, reserve: false });
    } else {
      if (s.viewMode !== 0) return;
      s.reserve = !s.reserve;
      s.zero = false;
      this.stop(false);
      s.remainingMs = s.reserve ? 0 : s.duration;
    }
    this.publish();
  }
  exitReserve() {
    const s = this.state;
    if (!s.reserve) return;
    s.reserve = false;
    s.zero = false;
    this.stop(false);
    s.remainingMs = s.duration;
    this.publish();
  }
  setModeDirect(modeName) {
    const s = this.state;
    if (modeName === "off") {
      this.stop();
      Object.assign(s, {
        powered: false,
        internal: false,
        zero: false,
        reserve: false,
      });
    } else if (modeName === "external") {
      this.stop();
      Object.assign(s, {
        powered: true,
        internal: false,
        zero: false,
        reserve: false,
      });
    } else if (modeName === "reserve") {
      this.stop(false);
      Object.assign(s, {
        powered: true,
        internal: false,
        zero: false,
        reserve: true,
        remainingMs: 0,
      });
    } else if (modeName === "internal") {
      this.stop();
      Object.assign(s, {
        powered: true,
        internal: true,
        zero: false,
        reserve: false,
      });
      if (s.viewMode === 0) this.start();
    } else if (modeName === "zero") {
      this.stop(false);
      Object.assign(s, {
        powered: true,
        internal: true,
        zero: true,
        reserve: false,
        remainingMs: 0,
      });
    } else {
      return false;
    }
    this.publish();
    return true;
  }
  restart() {
    this.stop();
    Object.assign(this.state, {
      powered: true,
      internal: true,
      zero: false,
      reserve: false,
      viewMode: 0,
    });
    this.start();
    this.publish();
  }
  setView(mode) {
    const s = this.state;
    s.viewMode = [0, 1, 2].includes(mode) ? mode : 1;
    if (s.viewMode !== 0) {
      s.reserve = false;
      this.freeze();
    } else if (
      s.powered &&
      s.internal &&
      !s.zero &&
      !s.reserve &&
      !s.manuallyPaused
    ) {
      if (s.isFrozen) this.resume();
      else if (!s.isRunning) this.start();
    }
    this.publish();
  }
  setDuration(ms) {
    const s = this.state;
    s.duration = Math.max(1000, Math.min(MAX_DURATION_MS, Number(ms) || 300000));
    if (!s.isRunning && !s.isFrozen && !s.zero && !s.reserve) {
      s.remainingMs = s.duration;
      s.runDurationMs = s.duration;
    }
    this.publish();
  }
  togglePause() {
    const s = this.state;
    if (s.isRunning) {
      this.freeze();
      s.manuallyPaused = true;
    } else if (s.isFrozen) {
      s.viewMode = 0;
      this.resume();
    }
    this.publish();
  }
  restore(saved, notify = true) {
    if (!saved || typeof saved.powered !== "boolean") return;
    const s = this.state;
    for (const key of [
      "powered",
      "internal",
      "zero",
      "reserve",
      "isRunning",
      "isFrozen",
      "manuallyPaused",
    ])
      s[key] = !!saved[key];
    s.viewMode = [0, 1, 2].includes(saved.viewMode) ? saved.viewMode : 0;
    s.duration = Math.max(
      1000,
      Math.min(MAX_DURATION_MS, Number(saved.duration) || 300000),
    );
    s.runDurationMs = Math.max(
      1000,
      Math.min(MAX_DURATION_MS, Number(saved.runDurationMs) || s.duration),
    );
    s.remainingMs = Math.max(
      0,
      Math.min(s.runDurationMs, Number(saved.remainingMs) || 0),
    );
    s.endTime = Number.isFinite(saved.endTime) ? saved.endTime : 0;
    s.readyAt = Number.isFinite(saved.readyAt)
      ? saved.readyAt
      : s.endTime - s.runDurationMs;
    if (!s.powered || !s.internal || s.reserve) s.isRunning = false;
    if (s.isRunning) {
      s.remainingMs = this.snapshot().remainingMs;
      if (s.remainingMs === 0)
        Object.assign(s, { zero: true, isRunning: false, isFrozen: false });
    }
    if (notify) this.publish();
    else {
      this.phaseKey = "";
      this.schedule();
    }
  }
  destroy() {
    if (this.timer) this.clearTimer(this.timer);
    this.timer = 0;
    this.listeners.clear();
  }
}
export const clock = new TimeEngine(readLocal("eva-chrono-engine"), {
  persist: (value) => writeLocal("eva-chrono-engine", value),
});
