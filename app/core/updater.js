import {
  APP_VERSION,
  APP_TAG,
  RELEASE_ID,
  REPO_SLUG,
  REPO_URL,
  PAGES_URL,
  UPSTREAM_VERSION,
  UPSTREAM_COMMIT,
} from "../version.js";
import { readLocal, writeLocal } from "../storage.js";

export const UPDATE_SCHEMA_VERSION = 1;
export const AUTO_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_TIMEOUT_MS = 10000;
const STORAGE_KEY = "eva-time-updater";

export const RELEASE_API_URL = `https://api.github.com/repos/${REPO_SLUG}/releases/latest`;
export const RELEASE_LATEST_URL = `${REPO_URL}/releases/latest`;
export const RELEASE_MANIFEST_URL = `${REPO_URL}/releases/latest/download/update.json`;
export const PAGES_MANIFEST_URL = `${PAGES_URL.replace(/\/+$/, "")}/update.json`;

/**
 * Parse a SemVer 2.0 string (with optional leading "v").
 * Returns null for invalid strings.
 */
export function parseSemver(raw) {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/^v/i, "");
  const m =
    /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/.exec(
      cleaned,
    );
  if (!m) return null;
  const major = Number(m[1]),
    minor = Number(m[2]),
    patch = Number(m[3]);
  if (
    !Number.isSafeInteger(major) ||
    !Number.isSafeInteger(minor) ||
    !Number.isSafeInteger(patch)
  )
    return null;
  const prerelease = m[4]
    ? m[4].split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part))
    : [];
  return { major, minor, patch, prerelease, normalized: cleaned };
}

/**
 * Compare two SemVer strings: returns -1 if a < b, 0 if equal, 1 if a > b, or null if either is invalid.
 */
export function compareSemver(a, b) {
  const pa = parseSemver(a),
    pb = parseSemver(b);
  if (!pa || !pb) return null;
  for (const k of ["major", "minor", "patch"]) {
    if (pa[k] !== pb[k]) return pa[k] > pb[k] ? 1 : -1;
  }
  const aPre = pa.prerelease,
    bPre = pb.prerelease;
  if (!aPre.length && !bPre.length) return 0;
  if (!aPre.length) return 1; // stable > prerelease
  if (!bPre.length) return -1;
  const len = Math.max(aPre.length, bPre.length);
  for (let i = 0; i < len; i++) {
    if (i >= aPre.length) return -1;
    if (i >= bPre.length) return 1;
    const x = aPre[i],
      y = bPre[i];
    if (x === y) continue;
    const xNum = typeof x === "number",
      yNum = typeof y === "number";
    if (xNum && yNum) return x > y ? 1 : -1;
    if (xNum) return -1;
    if (yNum) return 1;
    return String(x) > String(y) ? 1 : -1;
  }
  return 0;
}

/**
 * Verify that a URL points strictly to trusted official GitHub / GitHub Pages HTTPS endpoints.
 */
export function isTrustedUrl(rawUrl, repoSlug = REPO_SLUG) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  let u;
  try {
    u = new URL(rawUrl);
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  const [owner, repo] = repoSlug.split("/");
  const ownerLower = owner.toLowerCase();
  const repoLower = repo.toLowerCase();
  const host = u.hostname.toLowerCase();
  const path = u.pathname;
  if (host === "github.com") {
    return (
      path.toLowerCase() === `/${ownerLower}/${repoLower}` ||
      path.toLowerCase().startsWith(`/${ownerLower}/${repoLower}/`)
    );
  }
  if (host === "api.github.com") {
    return path.toLowerCase().startsWith(`/repos/${ownerLower}/${repoLower}/`);
  }
  if (host === `${ownerLower}.github.io`) {
    return (
      path.toLowerCase() === `/${repoLower}` ||
      path.toLowerCase().startsWith(`/${repoLower}/`)
    );
  }
  if (
    host === "objects.githubusercontent.com" ||
    host === "release-assets.githubusercontent.com"
  ) {
    return true;
  }
  return false;
}

/**
 * Validate update.json manifest schema, version consistency, and trusted download URLs.
 */
export function validateUpdateManifest(
  data,
  expectedTag = null,
  repoSlug = REPO_SLUG,
) {
  if (!data || typeof data !== "object")
    return { valid: false, reason: "manifest-not-object" };
  if (data.schemaVersion !== UPDATE_SCHEMA_VERSION)
    return { valid: false, reason: "unsupported-schema" };
  if (!parseSemver(data.version))
    return { valid: false, reason: "invalid-version" };
  if (typeof data.tag !== "string" || !data.tag.trim())
    return { valid: false, reason: "missing-tag" };
  if (expectedTag && data.tag !== expectedTag)
    return { valid: false, reason: "tag-mismatch" };
  if (data.releaseUrl && !isTrustedUrl(data.releaseUrl, repoSlug))
    return { valid: false, reason: "untrusted-release-url" };
  if (!data.assets || typeof data.assets !== "object")
    return { valid: false, reason: "missing-assets" };

  const cleanAssets = {};
  for (const [key, list] of Object.entries(data.assets)) {
    if (!Array.isArray(list)) continue;
    cleanAssets[key] = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      if (
        typeof item.name !== "string" ||
        !isTrustedUrl(item.url, repoSlug) ||
        !Number.isFinite(Number(item.size)) ||
        Number(item.size) < 0 ||
        typeof item.sha256 !== "string" ||
        !/^[0-9a-f]{64}$/i.test(item.sha256)
      ) {
        return { valid: false, reason: `invalid-asset:${key}` };
      }
      cleanAssets[key].push({
        name: item.name,
        os: String(item.os || ""),
        arch: String(item.arch || ""),
        kind: String(item.kind || ""),
        url: item.url,
        size: Number(item.size),
        sha256: item.sha256.toLowerCase(),
        signed: !!item.signed,
        signatureNote: String(item.signatureNote || ""),
        minOs: String(item.minOs || ""),
      });
    }
  }
  return {
    valid: true,
    manifest: {
      schemaVersion: data.schemaVersion,
      version: data.version,
      tag: data.tag,
      channel: String(data.channel || "stable"),
      publishedAt: String(data.publishedAt || ""),
      sourceCommit: String(data.sourceCommit || ""),
      releaseUrl: data.releaseUrl || RELEASE_LATEST_URL,
      notes: String(data.notes || ""),
      upstream: data.upstream || null,
      assets: cleanAssets,
    },
  };
}

export function getCurrentVersion() {
  return {
    version: APP_VERSION,
    tag: APP_TAG,
    releaseId: RELEASE_ID,
    upstreamVersion: UPSTREAM_VERSION,
    upstreamCommit: UPSTREAM_COMMIT,
  };
}

export function getPlatformInfo(env = null) {
  const win = env?.window || (typeof window !== "undefined" ? window : {});
  const nav =
    env?.navigator || (typeof navigator !== "undefined" ? navigator : {});
  const ua = String(nav.userAgent || "");
  const plat = String(nav.platform || "");
  const uadPlat = String(nav.userAgentData?.platform || "");
  const isTauri = !!(win.__TAURI_INTERNALS__ || win.__TAURI__);
  const isCapacitor = !!(
    win.Capacitor?.isNativePlatform && win.Capacitor.isNativePlatform()
  );
  const runtime = isTauri ? "tauri" : isCapacitor ? "capacitor" : "web";

  let os = "web";
  let arch = "browser";
  if (isCapacitor || /Android/i.test(ua)) {
    os = "android";
    arch = "universal";
  } else if (/Windows/i.test(uadPlat) || /Windows|Win64|WOW64/i.test(ua)) {
    os = "windows";
    arch = /ARM64|aarch64/i.test(ua) ? "arm64" : "x64";
  } else if (/macOS|MacIntel|Macintosh/i.test(uadPlat + " " + plat + " " + ua)) {
    os = "macos";
    // On Apple Silicon WKWebView/Safari/Chromium, UA often says Intel Mac OS X;
    // prefer userAgentData or default arm64 on modern Apple Silicon Tauri builds.
    arch = /x86_64|Intel/i.test(env?.arch || "") ? "x64" : "arm64";
  } else if (/Linux/i.test(uadPlat + " " + plat + " " + ua)) {
    os = "linux";
    arch = /aarch64|arm64/i.test(ua) ? "arm64" : "x64";
  }

  let assetKey = "web";
  if (runtime === "web" && os !== "android") {
    assetKey = "web";
  } else if (os === "windows" && arch === "x64") {
    assetKey = "windows-x64";
  } else if (os === "macos" && arch === "arm64") {
    assetKey = "macos-arm64";
  } else if (os === "macos" && arch === "x64") {
    assetKey = "macos-x64";
  } else if (os === "linux" && arch === "x64") {
    assetKey = "linux-x64";
  } else if (os === "android") {
    assetKey = "android";
  } else {
    assetKey = "unsupported";
  }

  const labels = {
    "windows-x64": "Windows (x64)",
    "macos-arm64": "macOS (Apple Silicon arm64)",
    "macos-x64": "macOS (Intel x64)",
    "linux-x64": "Linux (x86_64)",
    android: "Android (Universal)",
    web: "Web / PWA",
    unsupported: `${os} (${arch})`,
  };
  return {
    os,
    arch,
    runtime,
    assetKey,
    label: labels[assetKey] || `${os} (${arch})`,
  };
}

export function getCompatibleAssets(manifest, platform = getPlatformInfo()) {
  if (!manifest?.assets) return [];
  const exact = manifest.assets[platform.assetKey];
  if (Array.isArray(exact) && exact.length) return exact;
  return [];
}

export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export async function verifyBlobSha256(blob, expectedHex) {
  if (!crypto?.subtle || !blob || typeof expectedHex !== "string")
    return false;
  const hashBuf = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  const actual = Array.from(new Uint8Array(hashBuf), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return actual.toLowerCase() === expectedHex.trim().toLowerCase();
}

function loadUpdaterPrefs() {
  const raw = readLocal(STORAGE_KEY);
  return {
    autoCheck: !!raw?.autoCheck,
    dismissedVersion:
      typeof raw?.dismissedVersion === "string" ? raw.dismissedVersion : "",
    lastCheck: raw?.lastCheck && typeof raw.lastCheck === "object" ? raw.lastCheck : null,
  };
}

function saveUpdaterPrefs(patch) {
  const next = { ...loadUpdaterPrefs(), ...patch };
  writeLocal(STORAGE_KEY, next);
  return next;
}

export function getAutoCheckEnabled() {
  return loadUpdaterPrefs().autoCheck;
}

export function setAutoCheckEnabled(enabled) {
  return saveUpdaterPrefs({ autoCheck: !!enabled }).autoCheck;
}

export function getDismissedVersion() {
  return loadUpdaterPrefs().dismissedVersion;
}

export function dismissVersion(version) {
  return saveUpdaterPrefs({ dismissedVersion: String(version || "") })
    .dismissedVersion;
}

export function getLastCheckResult() {
  const last = loadUpdaterPrefs().lastCheck;
  return last ? { ...last, cached: true } : null;
}

export function shouldAutoCheck(now = Date.now()) {
  const prefs = loadUpdaterPrefs();
  if (!prefs.autoCheck) return false;
  if (!prefs.lastCheck?.checkedAt) return true;
  return now - prefs.lastCheck.checkedAt >= AUTO_CHECK_INTERVAL_MS;
}

async function fetchJsonWithTimeout(url, fetchImpl, timeoutMs, externalSignal) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error("timeout")), timeoutMs);
  const onAbort = () => ctrl.abort(externalSignal.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      throw new Error("aborted");
    }
    externalSignal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    const res = await fetchImpl(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: ctrl.signal,
    });
    if (res.status === 403 || res.status === 429) {
      return { ok: false, kind: "rate-limited", status: res.status };
    }
    if (!res.ok) {
      return { ok: false, kind: "http-error", status: res.status };
    }
    let json;
    try {
      json = await res.json();
    } catch {
      return { ok: false, kind: "invalid-response", status: res.status };
    }
    return { ok: true, data: json, status: res.status };
  } catch (err) {
    return {
      ok: false,
      kind:
        err?.name === "AbortError" || err?.message === "timeout"
          ? "timeout"
          : "network-error",
      error: err?.message || String(err),
    };
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener("abort", onAbort);
  }
}

let inflightPromise = null;

export async function checkForUpdates(options = {}) {
  if (inflightPromise && !options.isolated) return inflightPromise;
  const run = async () => {
    const fetchImpl = options.fetch || globalThis.fetch;
    const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
    const currentVersion = options.currentVersion || APP_VERSION;
    const repoSlug = options.repoSlug || REPO_SLUG;
    const apiUrl = options.apiUrl || RELEASE_API_URL;
    const manifestFallbackUrl = options.manifestFallbackUrl || PAGES_MANIFEST_URL;
    const platform = options.platform || getPlatformInfo();
    const now = options.now ? options.now() : Date.now();
    const online =
      options.online !== undefined
        ? options.online
        : typeof navigator !== "undefined"
          ? navigator.onLine !== false
          : true;

    const base = {
      currentVersion,
      platform,
      checkedAt: now,
      cached: false,
    };

    if (!online) {
      return { ...base, status: "offline", message: "当前处于离线状态" };
    }
    if (typeof fetchImpl !== "function") {
      return { ...base, status: "error", message: "当前环境不支持网络请求" };
    }

    // 1. Query GitHub Releases Latest API
    const relRes = await fetchJsonWithTimeout(
      apiUrl,
      fetchImpl,
      timeoutMs,
      options.signal,
    );
    let releaseTag = null;
    let releaseVersion = null;
    let releaseUrl = RELEASE_LATEST_URL;
    let releaseNotes = "";
    let publishedAt = "";
    let manifestUrl = null;

    if (relRes.ok) {
      const rel = relRes.data;
      if (
        !rel ||
        typeof rel.tag_name !== "string" ||
        !parseSemver(rel.tag_name)
      ) {
        return {
          ...base,
          status: "invalid-response",
          message: "发布元数据格式无效",
        };
      }
      releaseTag = rel.tag_name;
      releaseVersion = parseSemver(rel.tag_name).normalized;
      releaseUrl = isTrustedUrl(rel.html_url, repoSlug)
        ? rel.html_url
        : RELEASE_LATEST_URL;
      releaseNotes = String(rel.body || "");
      publishedAt = String(rel.published_at || "");
      const updateAsset = Array.isArray(rel.assets)
        ? rel.assets.find(
            (a) =>
              a?.name === "update.json" &&
              isTrustedUrl(a.browser_download_url, repoSlug),
          )
        : null;
      manifestUrl = updateAsset?.browser_download_url || null;
    } else if (relRes.kind === "rate-limited") {
      // Fallback to GitHub Pages same-origin/CORS update.json if API is rate-limited
      const pageRes = await fetchJsonWithTimeout(
        manifestFallbackUrl,
        fetchImpl,
        timeoutMs,
        options.signal,
      );
      if (!pageRes.ok) {
        return {
          ...base,
          status: "rate-limited",
          message: "GitHub API 访问受限，请稍后再试",
        };
      }
      const validated = validateUpdateManifest(pageRes.data, null, repoSlug);
      if (!validated.valid) {
        return {
          ...base,
          status: "invalid-response",
          message: `更新清单校验失败 (${validated.reason})`,
        };
      }
      return finalizeResult(base, validated.manifest, currentVersion, platform, options);
    } else if (relRes.kind === "invalid-response") {
      return {
        ...base,
        status: "invalid-response",
        message: "更新服务器返回了无效 JSON",
      };
    } else {
      // Network/CORS/HTTP failure on GitHub API -> try Pages fallback if allowed
      const pageRes = await fetchJsonWithTimeout(
        manifestFallbackUrl,
        fetchImpl,
        timeoutMs,
        options.signal,
      );
      if (!pageRes.ok) {
        return {
          ...base,
          status: "error",
          message: "暂时无法连接更新服务器",
        };
      }
      const validated = validateUpdateManifest(pageRes.data, null, repoSlug);
      if (!validated.valid) {
        return {
          ...base,
          status: "invalid-response",
          message: `更新清单校验失败 (${validated.reason})`,
        };
      }
      return finalizeResult(base, validated.manifest, currentVersion, platform, options);
    }

    // 2. Fetch machine-readable update.json (prefer GitHub Pages CORS-safe mirror, fallback to Release asset)
    let validatedManifest = null;
    for (const candidateUrl of [manifestFallbackUrl, manifestUrl].filter(Boolean)) {
      if (!isTrustedUrl(candidateUrl, repoSlug)) continue;
      const mRes = await fetchJsonWithTimeout(
        candidateUrl,
        fetchImpl,
        timeoutMs,
        options.signal,
      );
      if (!mRes.ok) continue;
      const v = validateUpdateManifest(mRes.data, releaseTag, repoSlug);
      if (v.valid) {
        validatedManifest = v.manifest;
        break;
      } else if (v.reason === "tag-mismatch" || v.reason === "unsupported-schema") {
        // Keep checking fallback if Pages mirror hasn't caught up yet; otherwise reject
        if (candidateUrl === manifestUrl) {
          return {
            ...base,
            status: "invalid-response",
            message: `更新清单与发布版本不一致 (${v.reason})`,
          };
        }
      }
    }

    if (!validatedManifest) {
      // Build safe minimal metadata from official GitHub Release API alone
      validatedManifest = {
        schemaVersion: UPDATE_SCHEMA_VERSION,
        version: releaseVersion,
        tag: releaseTag,
        channel: "stable",
        publishedAt,
        sourceCommit: "",
        releaseUrl,
        notes: releaseNotes,
        upstream: null,
        assets: {},
      };
    } else if (!validatedManifest.notes && releaseNotes) {
      validatedManifest.notes = releaseNotes;
    }

    return finalizeResult(base, validatedManifest, currentVersion, platform, options);
  };

  if (options.isolated) return run();
  inflightPromise = run().finally(() => {
    inflightPromise = null;
  });
  return inflightPromise;
}

function finalizeResult(base, manifest, currentVersion, platform, options) {
  const cmp = compareSemver(currentVersion, manifest.version);
  if (cmp === null) {
    return {
      ...base,
      status: "invalid-response",
      message: "版本号格式无法比较",
    };
  }
  const assets = getCompatibleAssets(manifest, platform);
  let status;
  if (cmp < 0) {
    status =
      platform.assetKey === "unsupported"
        ? "unsupported-platform"
        : "update-available";
  } else if (cmp === 0) {
    status = "up-to-date";
  } else {
    status = "local-version-newer";
  }

  const result = {
    ...base,
    status,
    latestVersion: manifest.version,
    latestTag: manifest.tag,
    publishedAt: manifest.publishedAt,
    releaseUrl: manifest.releaseUrl,
    notes: manifest.notes,
    assets,
    upstream: manifest.upstream,
    manifest,
  };
  if (!options.isolated) {
    saveUpdaterPrefs({
      lastCheck: {
        status: result.status,
        currentVersion: result.currentVersion,
        latestVersion: result.latestVersion,
        latestTag: result.latestTag,
        publishedAt: result.publishedAt,
        releaseUrl: result.releaseUrl,
        checkedAt: result.checkedAt,
      },
    });
  }
  return result;
}

export function openReleasePage(url = RELEASE_LATEST_URL) {
  const target = isTrustedUrl(url) ? url : RELEASE_LATEST_URL;
  window.open(target, "_blank", "noopener,noreferrer");
  return target;
}

export function downloadUpdate(asset) {
  if (!asset || !isTrustedUrl(asset.url)) {
    throw Error("下载地址未通过安全校验");
  }
  window.open(asset.url, "_blank", "noopener,noreferrer");
  return asset.url;
}
