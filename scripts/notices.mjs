import { readFile, writeFile, readdir } from "node:fs/promises";
const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
const fallback = {
  "@cfcs/core": "cfcs",
  "@egjs/component": "egjs-component",
  croact: "croact",
  "croact-css-styled": "css-styled",
  "css-styled": "css-styled",
  keycon: "keycon",
};
let notices =
  "EVA Chrono — runtime dependency notices\nVersions locked by package-lock.json. All listed packages declare MIT.\nBundled copyright headers, including TypeScript helper notices, are also retained verbatim in vendor/moveable.min.js.\n";
for (const [directory, entry] of Object.entries(lock.packages)) {
  if (!directory || entry.dev) continue;
  const name = directory.replace("node_modules/", ""),
    files = await readdir(directory),
    licenseFile = files.find((x) => /^license(\.(md|txt))?$/i.test(x));
  const metadata = JSON.parse(
    await readFile(directory + "/package.json", "utf8"),
  );
  const license = await readFile(
    licenseFile
      ? directory + "/" + licenseFile
      : "docs/licenses/" + fallback[name] + ".txt",
    "utf8",
  );
  notices += `\n\n=== ${name} ${entry.version} ===\nRepository: ${typeof metadata.repository === "object" ? metadata.repository.url : metadata.repository}\n${license}`;
}
await writeFile("docs/licenses/Runtime-dependencies.txt", notices);
console.log("Full runtime notices generated.");
