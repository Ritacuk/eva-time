import { mkdir, rm, cp, writeFile, readFile } from "node:fs/promises";
import { copyRuntime, releaseInfo } from "./build-common.mjs";
await mkdir(".toolchain", { recursive: true });
const lock = ".toolchain/native-web.lock";
let acquired = false;
for (let n = 0; n < 1200; n++) {
  try {
    await mkdir(lock);
    acquired = true;
    break;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    await new Promise((r) => setTimeout(r, 50));
  }
}
if (!acquired)
  throw Error(
    "Native frontend preparation is busy; check active builders or remove the stale .toolchain/native-web.lock after confirming none remain.",
  );
try {
  const info = await releaseInfo();
  let previous;
  try {
    previous = JSON.parse(
      await readFile("dist-native/build-info.json", "utf8"),
    );
  } catch {}
  if (previous?.id !== info.id) {
    await rm("dist-native", { recursive: true, force: true });
    await copyRuntime("dist-native", info);
  }
  await mkdir("dist-native/notices", { recursive: true });
  await cp("docs/licenses", "dist-native/notices", { recursive: true });
  await writeFile("dist-native/build-info.json", JSON.stringify(info, null, 2));
  console.log("Shared native frontend:", info.id);
} finally {
  await rm(lock, { recursive: true, force: true });
}
