import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

test("locked upstream source matches recorded commit digest for all files", async () => {
  const rootLock = JSON.parse(await readFile("UPSTREAM-LOCK.json", "utf8"));
  const subLock = JSON.parse(
    await readFile("upstream/eva-ui-pannel/lock.json", "utf8"),
  );
  assert.equal(subLock.commit, rootLock.stableCommit);
  for (const [rel, expected] of Object.entries(rootLock.files)) {
    const content = await readFile("upstream/eva-ui-pannel/" + rel);
    assert.equal(
      createHash("sha256").update(content).digest("hex"),
      expected,
      `SHA-256 mismatch for ${rel}`,
    );
  }
  assert.equal(
    spawnSync(process.execPath, ["scripts/upstream/check.mjs"]).status,
    0,
  );
});

test("incompatible upstream candidate is rejected without touching owned application files", async () => {
  await mkdir(".toolchain/contracts", { recursive: true });
  const path = ".toolchain/contracts/bad.html";
  await writeFile(
    path,
    (
      await readFile("upstream/eva-ui-pannel/src/活動限界まで.html", "utf8")
    ).replace('id="clockHot"', 'id="removedClockHot"'),
  );
  const before = await readFile("app/core/time-engine.js");
  const result = spawnSync(process.execPath, [
    "scripts/upstream/check.mjs",
    "--candidate",
    path,
  ]);
  assert.equal(result.status, 1);
  assert.deepEqual(await readFile("app/core/time-engine.js"), before);
});
