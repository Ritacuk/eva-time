import { readFile, writeFile, mkdir, cp, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
const path = "upstream/eva-ui-pannel",
  lock = JSON.parse(await readFile(path + "/lock.json", "utf8"));
const required = [
  "panel",
  "segWrap",
  "clockDig",
  "powerBox",
  "modeInternal",
  "modeExternal",
  "clockHot",
  "themeHot",
  "themeTag",
  "subBox",
  "dangerCell",
  "fxBg",
  "fxTop",
];
let candidate = process.argv[process.argv.indexOf("--candidate") + 1];
if (!process.argv.includes("--candidate")) candidate = null;
if (process.argv.includes("--fetch")) {
  await mkdir(".toolchain/upstream", { recursive: true });
  const result = spawnSync(
    "git",
    ["clone", "--depth", "1", lock.repository, ".toolchain/upstream/candidate"],
    { encoding: "utf8" },
  );
  if (result.status !== 0 && !result.stderr.includes("already exists"))
    throw Error(result.stderr);
  if (result.status !== 0)
    spawnSync(
      "git",
      ["-C", ".toolchain/upstream/candidate", "fetch", "origin"],
      { stdio: "inherit" },
    );
  const fetched = spawnSync(
    "git",
    [
      "-C",
      ".toolchain/upstream/candidate",
      "show",
      "refs/remotes/origin/HEAD:src/活動限界まで.html",
    ],
    { encoding: "utf8" },
  );
  if (fetched.status !== 0) throw Error(fetched.stderr);
  candidate = ".toolchain/upstream/fetched.html";
  await writeFile(candidate, fetched.stdout);
}
const original = await readFile(path + "/活動限界まで.html", "utf8"),
  source = candidate ? await readFile(candidate, "utf8") : original;
const ids = new Set(
  [...source.matchAll(/\bid=["']([^"']+)/g)].map((x) => x[1]),
);
const missing = required.filter((id) => !ids.has(id));
const locked =
  createHash("sha256").update(original).digest("hex") === lock.sha256;
const report = {
  lockedCommit: lock.commit,
  lockedHashValid: locked,
  candidate: candidate || "locked source",
  missingIds: missing,
  compatibleShape: missing.length === 0,
  changed: source !== original,
  automaticMerge: false,
  requires: [
    "contract tests",
    "full browser regression",
    "screenshot comparison",
    "keyboard and animation check",
  ],
};
await mkdir("docs/upstream", { recursive: true });
await writeFile(
  "docs/upstream/check.json",
  JSON.stringify(report, null, 2) + "\n",
);
if (candidate) {
  const diff = spawnSync(
    "git",
    ["diff", "--no-index", path + "/活動限界まで.html", candidate],
    { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 },
  );
  await writeFile("docs/upstream/candidate.diff", diff.stdout);
}
if (!locked || missing.length) {
  console.error(JSON.stringify(report, null, 2));
  process.exitCode = 1;
} else console.log(JSON.stringify(report, null, 2));
// This command never overwrites app/, index.html, or merges branches.
