import { readFile, writeFile, readdir, stat, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const meta = JSON.parse(await readFile("version.json", "utf8"));
const {
  version,
  tag,
  repositoryUrl,
  upstreamVersion,
  upstreamCommit,
  androidVersionCode,
} = meta;

const artDir = join("artifacts", tag);
const commitRes = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" });
const sourceCommit = commitRes.status === 0 ? commitRes.stdout.trim() : "";

async function sha256File(filePath) {
  const buf = await readFile(filePath);
  return createHash("sha256").update(buf).digest("hex");
}

function classifyFile(rel) {
  const name = rel.split("/").pop();
  const dlUrl = `${repositoryUrl}/releases/download/${tag}/${encodeURIComponent(name)}`;
  if (rel.startsWith("windows/")) {
    const isPortable = name.includes("portable");
    const isMsi = name.endsWith(".msi");
    return {
      bucket: "windows-x64",
      os: "windows",
      arch: "x64",
      kind: isPortable ? "便携版 (ZIP)" : isMsi ? "安装版 (MSI)" : "安装版 (NSIS EXE)",
      url: dlUrl,
      signed: false,
      signatureNote: "未签名（无商业 Authenticode 证书，Windows SmartScreen 首次运行可能提示确认）",
      minOs: "Windows 10/11 (x64) + WebView2 Runtime",
    };
  }
  if (rel.startsWith("macos/")) {
    const isArm = name.includes("arm64") || name.includes("aarch64");
    const isUniversal = name.includes("universal");
    return {
      bucket: isArm || isUniversal ? "macos-arm64" : "macos-x64",
      os: "macos",
      arch: isUniversal ? "universal" : isArm ? "arm64" : "x64",
      kind: name.endsWith(".dmg") ? "DMG 安装镜像" : "App 压缩包 (ZIP)",
      url: dlUrl,
      signed: false,
      signatureNote: "ad-hoc 签名 / 未公证（首次打开可能需在访达右键“打开”或系统设置放行）",
      minOs: "macOS 14+ (Apple Silicon)",
    };
  }
  if (rel.startsWith("linux/")) {
    const isDeb = name.endsWith(".deb");
    return {
      bucket: "linux-x64",
      os: "linux",
      arch: "x64",
      kind: isDeb ? "DEB 安装包" : "AppImage 便携包",
      url: dlUrl,
      signed: false,
      signatureNote: "未签名（请核对 SHA-256 校验值）",
      minOs: isDeb
        ? "Ubuntu 24.04 / Linux Mint 22+ (glibc 2.39+, WebKitGTK 4.1)"
        : "Linux x86_64 (glibc 2.39+, FUSE 或 APPIMAGE_EXTRACT_AND_RUN=1)",
    };
  }
  if (rel.startsWith("android/")) {
    return {
      bucket: "android",
      os: "android",
      arch: "universal",
      kind: "Android APK",
      url: dlUrl,
      signed: true,
      signatureNote: `已使用项目正式发布证书签名（versionCode ${androidVersionCode}，保留同签名覆盖升级路径）`,
      minOs: "Android 6.0 (API 23) + WebView 89+ (targetSdk 35)",
    };
  }
  if (rel.startsWith("web/")) {
    return {
      bucket: "web",
      os: "web",
      arch: "browser",
      kind: "Web / PWA 离线包 (ZIP)",
      url: dlUrl,
      signed: false,
      signatureNote: "静态离线包（附 SHA-256 校验）",
      minOs: "Chromium/WebView 89+ 或现代 Safari/Firefox",
    };
  }
  return null;
}

const assets = {
  "windows-x64": [],
  "macos-arm64": [],
  "macos-x64": [],
  "linux-x64": [],
  android: [],
  web: [],
};

const checksumLines = [];
const allRecords = [];

for (const sub of ["windows", "macos", "linux", "android", "web"]) {
  let entries = [];
  try {
    entries = (await readdir(join(artDir, sub))).sort();
  } catch {
    continue;
  }
  for (const name of entries) {
    const rel = `${sub}/${name}`;
    const full = join(artDir, rel);
    const st = await stat(full);
    if (!st.isFile()) continue;
    const info = classifyFile(rel);
    if (!info) continue;
    const hash = await sha256File(full);
    const entry = {
      name,
      os: info.os,
      arch: info.arch,
      kind: info.kind,
      url: info.url,
      size: st.size,
      sha256: hash,
      signed: info.signed,
      signatureNote: info.signatureNote,
      minOs: info.minOs,
    };
    assets[info.bucket].push(entry);
    checksumLines.push(`${hash}  ${name}`);
    allRecords.push({ rel, ...entry });
  }
}

let notes = "";
try {
  notes = (await readFile(join(artDir, "release-notes.md"), "utf8")).trim();
} catch {
  notes = `EVA-Time ${tag} — 同步上游 EVA-UI-Pannel ${upstreamVersion}，新增跨平台软件更新检查系统。`;
}

const updateManifest = {
  schemaVersion: 1,
  version,
  tag,
  channel: "stable",
  publishedAt: new Date().toISOString(),
  sourceCommit,
  releaseUrl: `${repositoryUrl}/releases/tag/${tag}`,
  notes,
  upstream: {
    version: upstreamVersion,
    commit: upstreamCommit,
  },
  assets,
};

await writeFile(
  join(artDir, "update.json"),
  JSON.stringify(updateManifest, null, 2) + "\n",
);
await writeFile(join(artDir, "SHA256SUMS.txt"), checksumLines.join("\n") + "\n");
await writeFile(
  join(artDir, "manifest.json"),
  JSON.stringify(
    {
      version,
      tag,
      sourceCommit,
      androidVersionCode,
      upstreamVersion,
      upstreamCommit,
      artifacts: allRecords,
    },
    null,
    2,
  ) + "\n",
);

if (process.argv.includes("--sync-pages")) {
  await copyFile(join(artDir, "update.json"), "docs/update.json");
}

console.log(
  `Generated update.json & SHA256SUMS.txt for ${tag} (${allRecords.length} verified artifacts).`,
);
