import {
  readdir,
  readFile,
  cp,
  copyFile,
  mkdir,
  writeFile,
  rm,
} from "node:fs/promises";
import { createHash } from "node:crypto";
export async function runtimeFiles() {
  const files = ["index.html", "manifest.webmanifest", "LICENSE"];
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const name = dir + "/" + entry.name;
      if (entry.isDirectory()) await walk(name);
      else files.push(name);
    }
  }
  for (const dir of ["app", "vendor", "public"]) await walk(dir);
  return files.sort();
}
export async function releaseInfo() {
  const pkg = JSON.parse(await readFile("package.json"));
  const hash = createHash("sha256");
  for (const file of await runtimeFiles())
    hash.update(file).update(await readFile(file));
  return {
    version: pkg.version,
    id: pkg.version + "-" + hash.digest("hex").slice(0, 12),
  };
}
export async function copyRuntime(target, info) {
  await mkdir(target, { recursive: true });
  for (const file of ["index.html", "manifest.webmanifest", "LICENSE"])
    await copyFile(file, target + "/" + file);
  for (const dir of ["app", "vendor", "public"])
    await cp(dir, target + "/" + dir, { recursive: true });
  const versionSrc = (await readFile("app/version.js", "utf8")).replace(
    /export const RELEASE_ID\s*=\s*"[^"]*";/,
    `export const RELEASE_ID = ${JSON.stringify(info.id)};`,
  );
  await writeFile(target + "/app/version.js", versionSrc);
}
