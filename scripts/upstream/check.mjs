import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const UPSTREAM_DIR = "upstream/eva-ui-pannel";
const LOCK_PATH = "UPSTREAM-LOCK.json";
const REQUIRED_IDS = [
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

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function git(args, opts = {}) {
  return spawnSync("git", args, {
    encoding: "utf8",
    maxBuffer: 25 * 1024 * 1024,
    ...opts,
  });
}

function classifyChanges(files, diffText) {
  const flags = {
    stateMachine: false,
    configFormat: false,
    visuals: false,
    compatibility: false,
  };
  for (const f of files) {
    if (f.endsWith(".css")) flags.visuals = true;
    if (f.includes("config.js")) {
      flags.configFormat = true;
      flags.compatibility = true;
    }
    if (f.includes("glitch.js")) flags.visuals = true;
    if (f.endsWith(".html")) {
      flags.visuals = true;
      flags.stateMachine = true;
    }
  }
  if (/syncBody|MODE_|eva05|duskOpt|blueOpt|ruleForce|cdrun/.test(diffText))
    flags.stateMachine = true;
  if (/localStorage|EVA_CFG|durationMs|rules/.test(diffText))
    flags.configFormat = true;
  if (/id=["']|class=["']|@font-face|--stageW|--stageH/.test(diffText))
    flags.compatibility = true;
  return flags;
}

const lock = JSON.parse(await readFile(LOCK_PATH, "utf8"));
const subLock = JSON.parse(await readFile(UPSTREAM_DIR + "/lock.json", "utf8"));
const entryRel = lock.entry || "src/活動限界まで.html";
const entryPath = `${UPSTREAM_DIR}/${entryRel}`;

// 1. Verify all locked snapshot files locally
const fileChecks = {};
let allLockedValid = subLock.commit === lock.stableCommit;
for (const [rel, expectedHash] of Object.entries(lock.files || {})) {
  try {
    const content = await readFile(`${UPSTREAM_DIR}/${rel}`);
    const actual = sha256(content);
    const valid = actual === expectedHash;
    fileChecks[rel] = { valid, expected: expectedHash, actual };
    if (!valid) allLockedValid = false;
  } catch {
    fileChecks[rel] = { valid: false, expected: expectedHash, actual: null };
    allLockedValid = false;
  }
}

let candidate = null;
const candIdx = process.argv.indexOf("--candidate");
if (candIdx >= 0 && process.argv[candIdx + 1]) {
  candidate = process.argv[candIdx + 1];
}

const doFetch = process.argv.includes("--fetch");
let remoteInfo = null;

if (doFetch) {
  const repoDir = ".toolchain/upstream/repo";
  await mkdir(".toolchain/upstream", { recursive: true });
  let res = git(["-C", repoDir, "rev-parse", "--git-dir"]);
  if (res.status !== 0) {
    res = git(["clone", "--no-checkout", lock.repository, repoDir]);
  } else {
    res = git(["-C", repoDir, "fetch", "origin", "--tags", "--prune"]);
  }
  if (res.status !== 0) {
    const errReport = {
      ok: false,
      error: "NETWORK_OR_GIT_FETCH_FAILED",
      detail: (res.stderr || res.stdout || "git fetch failed").trim(),
      lockedVersion: lock.stableVersion,
      lockedCommit: lock.stableCommit,
      automaticMerge: false,
    };
    console.error(JSON.stringify(errReport, null, 2));
    process.exit(2);
  }

  const headRes = git(["-C", repoDir, "rev-parse", "origin/main"]);
  const mainHead = headRes.status === 0 ? headRes.stdout.trim() : null;
  const tagsRes = git([
    "-C",
    repoDir,
    "tag",
    "-l",
    "--sort=-version:refname",
    "--format=%(refname:short)|%(objectname:short)|%(creatordate:short)",
  ]);
  const tags = (tagsRes.stdout || "")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, shortSha, date] = line.split("|");
      return { name, shortSha, date };
    });
  const latestTag = tags[0] || null;
  let latestTagCommit = null;
  if (latestTag) {
    const tc = git(["-C", repoDir, "rev-parse", `${latestTag.name}^{commit}`]);
    if (tc.status === 0) latestTagCommit = tc.stdout.trim();
  }

  const logRes = git([
    "-C",
    repoDir,
    "log",
    "--oneline",
    `${lock.stableCommit}..origin/main`,
  ]);
  const newCommits = (logRes.stdout || "")
    .trim()
    .split("\n")
    .filter(Boolean);

  const filesRes = git([
    "-C",
    repoDir,
    "diff",
    "--name-status",
    `${lock.stableCommit}..origin/main`,
  ]);
  const changedFiles = (filesRes.stdout || "")
    .trim()
    .split("\n")
    .filter(Boolean);

  const diffRes = git([
    "-C",
    repoDir,
    "diff",
    `${lock.stableCommit}..origin/main`,
    "--",
    "src/",
  ]);
  const diffText = diffRes.stdout || "";

  await mkdir("docs/upstream", { recursive: true });
  await writeFile("docs/upstream/candidate.diff", diffText);

  const fetchedEntry = git(["-C", repoDir, "show", `origin/main:${entryRel}`]);
  if (fetchedEntry.status === 0) {
    candidate = ".toolchain/upstream/fetched.html";
    await writeFile(candidate, fetchedEntry.stdout);
  }

  const extraShas = new Set((lock.extraCommits || []).map((c) => c.sha));
  const trackedHead =
    mainHead === lock.stableCommit || extraShas.has(mainHead);

  remoteInfo = {
    latestStableTag: latestTag?.name || null,
    latestStableCommit: latestTagCommit,
    stableUpToDate: latestTagCommit === lock.stableCommit,
    mainHead,
    mainUpToDate: trackedHead,
    newCommitsCount: newCommits.length,
    newCommits,
    changedFiles,
    impactFlags: classifyChanges(
      changedFiles.map((l) => l.split(/\s+/).slice(1).join(" ")),
      diffText,
    ),
    diffFile: "docs/upstream/candidate.diff",
  };
}

const original = await readFile(entryPath, "utf8");
const source = candidate ? await readFile(candidate, "utf8") : original;
const ids = new Set(
  [...source.matchAll(/\bid=["']([^"']+)/g)].map((x) => x[1]),
);
const missing = REQUIRED_IDS.filter((id) => !ids.has(id));

const report = {
  lockedVersion: lock.stableVersion,
  lockedCommit: lock.stableCommit,
  extraCommits: (lock.extraCommits || []).map((c) => c.sha),
  lockedHashValid: allLockedValid,
  filesVerified: Object.keys(fileChecks).length,
  candidate: candidate || "locked source",
  missingIds: missing,
  compatibleShape: missing.length === 0,
  changed: source !== original,
  automaticMerge: false,
  ...(remoteInfo ? { remote: remoteInfo } : {}),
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

if (candidate && !doFetch) {
  const diff = git(["diff", "--no-index", entryPath, candidate]);
  await writeFile("docs/upstream/candidate.diff", diff.stdout || "");
}

if (!allLockedValid || missing.length) {
  console.error(JSON.stringify(report, null, 2));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify(report, null, 2));
}
// Read-only check: never modifies app/, index.html, upstream/, or git branches.
