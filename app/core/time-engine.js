import { readLocal, writeLocal } from "../storage.js";
// State and deadline calculations have no dependency on EVA markup or CSS.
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
    return {
      ...s,
      remainingMs,
      phase,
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
    s.duration = Math.max(1000, Math.min(599990, Number(ms) || 300000));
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
      Math.min(599990, Number(saved.duration) || 300000),
    );
    s.runDurationMs = Math.max(
      1000,
      Math.min(599990, Number(saved.runDurationMs) || s.duration),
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
