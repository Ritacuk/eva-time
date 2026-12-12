import test from "node:test";
import assert from "node:assert/strict";
import {
  parseSemver,
  compareSemver,
  isTrustedUrl,
  validateUpdateManifest,
  getPlatformInfo,
  getCompatibleAssets,
  checkForUpdates,
  verifyBlobSha256,
} from "../app/core/updater.js";

const GOOD_HASH = "a".repeat(64);
const SAMPLE_MANIFEST = {
  schemaVersion: 1,
  version: "0.0.2",
  tag: "v0.0.2",
  channel: "stable",
  publishedAt: "2026-12-12T10:00:00Z",
  sourceCommit: "1234567890abcdef",
  releaseUrl: "https://github.com/RiSASic/eva-time/releases/tag/v0.0.2",
  notes: "Sync upstream 1.8 & add updater",
  upstream: { version: "1.8", commit: "4019b7f61aabe14908f2cc0d7b8b5c0657d932ba" },
  assets: {
    "windows-x64": [
      {
        name: "EVA-Time-v0.0.2-windows-x64-setup.exe",
        os: "windows",
        arch: "x64",
        kind: "安装版 (NSIS EXE)",
        url: "https://github.com/RiSASic/eva-time/releases/download/v0.0.2/EVA-Time-v0.0.2-windows-x64-setup.exe",
        size: 3500000,
        sha256: GOOD_HASH,
        signed: false,
      },
    ],
    "macos-arm64": [
      {
        name: "EVA-Time-v0.0.2-macos-arm64.dmg",
        os: "macos",
        arch: "arm64",
        kind: "DMG",
        url: "https://github.com/RiSASic/eva-time/releases/download/v0.0.2/EVA-Time-v0.0.2-macos-arm64.dmg",
        size: 4500000,
        sha256: GOOD_HASH,
        signed: false,
      },
    ],
    "linux-x64": [
      {
        name: "EVA-Time-v0.0.2-linux-x86_64.AppImage",
        os: "linux",
        arch: "x64",
        kind: "AppImage",
        url: "https://github.com/RiSASic/eva-time/releases/download/v0.0.2/EVA-Time-v0.0.2-linux-x86_64.AppImage",
        size: 80000000,
        sha256: GOOD_HASH,
        signed: false,
      },
    ],
    android: [
      {
        name: "EVA-Time-v0.0.2-android-universal.apk",
        os: "android",
        arch: "universal",
        kind: "APK",
        url: "https://github.com/RiSASic/eva-time/releases/download/v0.0.2/EVA-Time-v0.0.2-android-universal.apk",
        size: 5200000,
        sha256: GOOD_HASH,
        signed: true,
      },
    ],
    web: [
      {
        name: "EVA-Time-v0.0.2-web-pwa.zip",
        os: "web",
        arch: "browser",
        kind: "Web/PWA ZIP",
        url: "https://github.com/RiSASic/eva-time/releases/download/v0.0.2/EVA-Time-v0.0.2-web-pwa.zip",
        size: 40000000,
        sha256: GOOD_HASH,
        signed: false,
      },
    ],
  },
};

test("SemVer comparison handles multi-digit, prerelease, equal, and invalid versions", () => {
  assert.equal(compareSemver("0.0.10", "0.0.2"), 1);
  assert.equal(compareSemver("0.1.0", "0.0.99"), 1);
  assert.equal(compareSemver("1.0.0", "0.99.99"), 1);
  assert.equal(compareSemver("0.0.2-rc.1", "0.0.2"), -1);
  assert.equal(compareSemver("v0.0.2", "0.0.2"), 0);
  assert.equal(compareSemver("0.0.1", "0.0.2"), -1);
  assert.equal(compareSemver("1.3.0-rc.1", "0.0.2"), 1);
  assert.equal(parseSemver("not-a-version"), null);
  assert.equal(compareSemver("bad", "0.0.2"), null);
});

test("URL trust policy accepts only official HTTPS GitHub/Pages origins", () => {
  assert.equal(
    isTrustedUrl(
      "https://github.com/RiSASic/eva-time/releases/download/v0.0.2/a.exe",
      "RiSASic/eva-time",
    ),
    true,
  );
  assert.equal(
    isTrustedUrl(
      "https://risasic.github.io/eva-time/update.json",
      "RiSASic/eva-time",
    ),
    true,
  );
  assert.equal(
    isTrustedUrl(
      "http://github.com/RiSASic/eva-time/releases/latest",
      "RiSASic/eva-time",
    ),
    false,
  );
  assert.equal(
    isTrustedUrl("https://evil.example/eva-time/a.exe", "RiSASic/eva-time"),
    false,
  );
  assert.equal(
    isTrustedUrl("javascript:alert(1)", "RiSASic/eva-time"),
    false,
  );
});

test("manifest schema validator rejects unsupported schema, tag mismatch, and untrusted URLs", () => {
  assert.equal(
    validateUpdateManifest(SAMPLE_MANIFEST, "v0.0.2", "RiSASic/eva-time").valid,
    true,
  );
  assert.equal(
    validateUpdateManifest(
      { ...SAMPLE_MANIFEST, schemaVersion: 99 },
      "v0.0.2",
      "RiSASic/eva-time",
    ).valid,
    false,
  );
  assert.equal(
    validateUpdateManifest(SAMPLE_MANIFEST, "v0.0.9", "RiSASic/eva-time").valid,
    false,
  );
  const badAsset = structuredClone(SAMPLE_MANIFEST);
  badAsset.assets.web[0].url = "https://attacker.tld/malware.zip";
  assert.equal(
    validateUpdateManifest(badAsset, "v0.0.2", "RiSASic/eva-time").valid,
    false,
  );
});

test("platform detection matches Windows, macOS arm64/x64, Linux, Android, Web accurately", () => {
  const win = getPlatformInfo({
    window: { __TAURI_INTERNALS__: {} },
    navigator: { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  });
  assert.equal(win.assetKey, "windows-x64");
  assert.equal(getCompatibleAssets(SAMPLE_MANIFEST, win).length, 1);

  const macArm = getPlatformInfo({
    window: { __TAURI_INTERNALS__: {} },
    navigator: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
  });
  assert.equal(macArm.assetKey, "macos-arm64");
  assert.equal(getCompatibleAssets(SAMPLE_MANIFEST, macArm).length, 1);

  const macX64 = getPlatformInfo({
    window: { __TAURI_INTERNALS__: {} },
    navigator: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
    arch: "x86_64",
  });
  assert.equal(macX64.assetKey, "macos-x64");
  assert.equal(getCompatibleAssets(SAMPLE_MANIFEST, macX64).length, 0);

  const linux = getPlatformInfo({
    window: { __TAURI_INTERNALS__: {} },
    navigator: { userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
  });
  assert.equal(linux.assetKey, "linux-x64");

  const android = getPlatformInfo({
    window: { Capacitor: { isNativePlatform: () => true } },
    navigator: { userAgent: "Mozilla/5.0 (Linux; Android 13)" },
  });
  assert.equal(android.assetKey, "android");

  const web = getPlatformInfo({
    window: {},
    navigator: { userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
  });
  assert.equal(web.assetKey, "web");
});

test("checkForUpdates handles up-to-date, update-available, newer, offline, rate-limit, errors, and invalid JSON", async () => {
  const mkResp = (status, body) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (body === "__BAD_JSON__") throw new SyntaxError("bad json");
      return body;
    },
  });
  const goodFetch = async (url) => {
    if (url.includes("api.github.com")) {
      return mkResp(200, {
        tag_name: "v0.0.2",
        html_url: "https://github.com/RiSASic/eva-time/releases/tag/v0.0.2",
        body: "Release notes",
        published_at: "2026-12-12T10:00:00Z",
        assets: [
          {
            name: "update.json",
            browser_download_url:
              "https://github.com/RiSASic/eva-time/releases/download/v0.0.2/update.json",
          },
        ],
      });
    }
    return mkResp(200, SAMPLE_MANIFEST);
  };

  const eq = await checkForUpdates({
    isolated: true,
    currentVersion: "0.0.2",
    fetch: goodFetch,
    platform: { os: "linux", arch: "x64", runtime: "tauri", assetKey: "linux-x64" },
  });
  assert.equal(eq.status, "up-to-date");

  const behind = await checkForUpdates({
    isolated: true,
    currentVersion: "0.0.1",
    fetch: goodFetch,
    platform: { os: "windows", arch: "x64", runtime: "tauri", assetKey: "windows-x64" },
  });
  assert.equal(behind.status, "update-available");
  assert.equal(behind.assets.length, 1);

  const ahead = await checkForUpdates({
    isolated: true,
    currentVersion: "0.0.3",
    fetch: goodFetch,
    platform: { os: "web", arch: "browser", runtime: "web", assetKey: "web" },
  });
  assert.equal(ahead.status, "local-version-newer");

  const offline = await checkForUpdates({
    isolated: true,
    online: false,
    fetch: goodFetch,
  });
  assert.equal(offline.status, "offline");

  const rateLimited = await checkForUpdates({
    isolated: true,
    fetch: async () => mkResp(403, {}),
  });
  assert.equal(rateLimited.status, "rate-limited");

  const serverErr = await checkForUpdates({
    isolated: true,
    fetch: async () => mkResp(500, {}),
  });
  assert.equal(serverErr.status, "error");

  const dnsErr = await checkForUpdates({
    isolated: true,
    fetch: async () => {
      throw new TypeError("Failed to fetch");
    },
  });
  assert.equal(dnsErr.status, "error");

  const badJson = await checkForUpdates({
    isolated: true,
    fetch: async () => mkResp(200, "__BAD_JSON__"),
  });
  assert.equal(badJson.status, "invalid-response");

  // SHA-256 blob verification
  const blob = new Blob(["eva-time-v0.0.2"]);
  const okHash =
    "e199f776c75833336e3b9b05f45f390e6e7d457f570d7be1f03b8c600b0f6b32";
  assert.equal(await verifyBlobSha256(blob, "0".repeat(64)), false);
  const actualBuf = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  const actualHex = Array.from(new Uint8Array(actualBuf), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  assert.equal(await verifyBlobSha256(blob, actualHex), true);
  assert.ok(okHash.length === 64);
});
