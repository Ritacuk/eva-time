import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { validateUpdateManifest } from "../../app/core/updater.js";

const meta = JSON.parse(await readFile("version.json", "utf8"));
const pkg = JSON.parse(await readFile("package.json", "utf8"));
const tauri = JSON.parse(
  await readFile("platforms/desktop/tauri.conf.json", "utf8"),
);
const cargo = await readFile("platforms/desktop/Cargo.toml", "utf8");
const gradle = await readFile("platforms/android/app/build.gradle", "utf8");
const appVer = await readFile("app/version.js", "utf8");

const errors = [];
if (pkg.version !== meta.version)
  errors.push(`package.json version ${pkg.version} !== ${meta.version}`);
if (tauri.version !== meta.version)
  errors.push(`tauri.conf.json version ${tauri.version} !== ${meta.version}`);
if (!new RegExp(`^version\\s*=\\s*"${meta.version}"`, "m").test(cargo))
  errors.push(`Cargo.toml version !== ${meta.version}`);
if (!gradle.includes(`versionName "${meta.version}"`))
  errors.push(`build.gradle versionName !== ${meta.version}`);
if (!gradle.includes(`versionCode ${meta.androidVersionCode}`))
  errors.push(`build.gradle versionCode !== ${meta.androidVersionCode}`);
if (!appVer.includes(`APP_VERSION = "${meta.version}"`))
  errors.push(`app/version.js APP_VERSION !== ${meta.version}`);

const artDir = join("artifacts", meta.tag);
try {
  const manifestRaw = JSON.parse(
    await readFile(join(artDir, "update.json"), "utf8"),
  );
  const res = validateUpdateManifest(manifestRaw, meta.tag, meta.repository);
  if (!res.valid) errors.push(`update.json invalid: ${res.reason}`);
  for (const [bucket, list] of Object.entries(manifestRaw.assets || {})) {
    const sub = bucket.split("-")[0];
    for (const item of list) {
      const p = join(artDir, sub, item.name);
      try {
        const st = await stat(p);
        if (st.size !== item.size)
          errors.push(`size mismatch for ${p}: ${st.size} !== ${item.size}`);
        const hash = createHash("sha256")
          .update(await readFile(p))
          .digest("hex");
        if (hash !== item.sha256)
          errors.push(`sha256 mismatch for ${p}: ${hash} !== ${item.sha256}`);
      } catch {
        errors.push(`missing artifact file referenced in update.json: ${p}`);
      }
    }
  }
} catch (err) {
  if (process.argv.includes("--require-artifacts")) {
    errors.push(`missing ${artDir}/update.json: ${err.message}`);
  }
}

if (errors.length) {
  console.error("RELEASE VERIFICATION FAILED:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log(
  `Release verification PASSED for ${meta.tag} (${meta.version}, Android versionCode=${meta.androidVersionCode}).`,
);
