import test from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatTime, validPattern } from "../app/core/format.js";
const now = new Date(2026, 9, 30, 13, 4, 5);
const cfg = (preset, locale = "zh-CN") => ({ preset, locale });
test("seven date presets are deterministic and localized", () => {
  assert.equal(formatDate(now, cfg("zh")), "2026年10月30日");
  assert.equal(formatDate(now, cfg("iso")), "2026-10-30");
  assert.equal(formatDate(now, cfg("dots")), "2026.10.30");
  assert.equal(formatDate(now, cfg("weekday")), "10月30日 星期五");
  assert.equal(
    formatDate(now, { ...cfg("english", "en-US"), uppercase: true }),
    "OCT 30, 2026",
  );
  assert.equal(
    formatDate(now, { ...cfg("compact", "en-US"), uppercase: true }),
    "2026.10.30 FRI",
  );
  assert.equal(
    formatDate(now, cfg("japanese", "ja-JP")),
    "2026年10月30日 金曜日",
  );
});
test("format flags and safe templates never evaluate JavaScript", () => {
  assert.equal(
    formatDate(now, {
      preset: "builder",
      locale: "en-US",
      year: false,
      month: true,
      weekday: true,
      order: "dmy",
      separator: ".",
    }),
    "30.10 Friday",
  );
  assert.equal(validPattern("YYYY.MM.DD ddd"), true);
  for (const bad of [
    "<script>",
    "${alert(1)}",
    "window.location",
    "YYYY".repeat(100),
  ])
    assert.equal(validPattern(bad), false);
});
test("12/24h and seconds preserve actual time", () => {
  assert.equal(
    formatTime(now, { seconds: true, timeFormat: "24" }),
    "13:04:05",
  );
  assert.equal(
    formatTime(now, { seconds: false, timeFormat: "12" }),
    "01:04 PM",
  );
});
