import { readFile, writeFile } from "node:fs/promises";

const meta = JSON.parse(await readFile("version.json", "utf8"));
const {
  version,
  tag,
  androidVersionCode,
  repository,
  repositoryUrl,
  pagesUrl,
  upstreamVersion,
  upstreamCommit,
} = meta;

// 1. package.json
const pkg = JSON.parse(await readFile("package.json", "utf8"));
pkg.version = version;
await writeFile("package.json", JSON.stringify(pkg, null, 2) + "\n");

// 2. package-lock.json (top-level version & root package version)
try {
  const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
  lock.version = version;
  if (lock.packages?.[""]) lock.packages[""].version = version;
  await writeFile("package-lock.json", JSON.stringify(lock, null, 2) + "\n");
} catch {}

// 3. app/version.js
await writeFile(
  "app/version.js",
  `export const APP_VERSION = ${JSON.stringify(version)};
export const APP_TAG = ${JSON.stringify(tag)};
export const RELEASE_ID = "development";
export const REPO_SLUG = ${JSON.stringify(repository)};
export const REPO_URL = ${JSON.stringify(repositoryUrl)};
export const PAGES_URL = ${JSON.stringify(pagesUrl)};
export const UPSTREAM_VERSION = ${JSON.stringify(upstreamVersion)};
export const UPSTREAM_COMMIT = ${JSON.stringify(upstreamCommit)};
`,
);

// 4. platforms/desktop/tauri.conf.json
const tauriConf = JSON.parse(
  await readFile("platforms/desktop/tauri.conf.json", "utf8"),
);
tauriConf.version = version;
await writeFile(
  "platforms/desktop/tauri.conf.json",
  JSON.stringify(tauriConf, null, 2) + "\n",
);

// 5. platforms/desktop/Cargo.toml
let cargoToml = await readFile("platforms/desktop/Cargo.toml", "utf8");
cargoToml = cargoToml.replace(
  /^version\s*=\s*"[^"]+"/m,
  `version = "${version}"`,
);
await writeFile("platforms/desktop/Cargo.toml", cargoToml);

// 6. platforms/android/app/build.gradle
let gradle = await readFile("platforms/android/app/build.gradle", "utf8");
gradle = gradle.replace(
  /versionCode\s+\d+/,
  `versionCode ${androidVersionCode}`,
);
gradle = gradle.replace(
  /versionName\s+"[^"]+"/,
  `versionName "${version}"`,
);
await writeFile("platforms/android/app/build.gradle", gradle);

console.log(
  `Synced formal version ${tag} (${version}, Android versionCode=${androidVersionCode}) across all manifests.`,
);
