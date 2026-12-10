import { readFile } from "node:fs/promises";
const path = process.argv[2] || "docs/performance/final/summary.json",
  data = JSON.parse(await readFile(path));
const issues = [];
for (const name of ["clock", "countdown", "danger", "photo", "drift"]) {
  const row = data.results.find((x) => x.scenario === name);
  if (!row) {
    issues.push(name + ": missing sample");
    continue;
  }
  if (row.frameMs.p95 > 25)
    issues.push(name + ": p95 cadence >25 ms at controlled 4x throttle");
  if (row.delta.TaskDuration / row.elapsed > 0.4)
    issues.push(name + ": main thread occupancy >40%");
}
console.log(
  JSON.stringify(
    {
      source: path,
      thresholds: { p95Ms: 25, mainThreadFraction: 0.4 },
      pass: !issues.length,
      issues,
    },
    null,
    2,
  ),
);
if (issues.length) process.exitCode = 1;
