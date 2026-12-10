import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
const checked = spawnSync(process.execPath, ["scripts/upstream/check.mjs"], {
  stdio: "inherit",
});
if (checked.status !== 0) process.exit(checked.status);
const raw = await readFile("upstream/eva-ui-pannel/活動限界まで.html", "utf8");
let css = raw.split("<style>")[1].split("</style>")[0];
css = css.replace(
  /@font-face\{[\s\S]*?\}/,
  '@font-face{font-family:"EVA Matisse";src:local("EVA Matisse"),local("EVA-Matisse_Classic");font-display:swap;}',
);
/* 上游 eae8b90 起把提示段包进 .hintZone 固定层；本视图不携带提示条，
   切割点优先用 hintZone 开标签，旧上游回落到 hint 段。 */
let panel = raw.split("<body>")[1];
panel = panel.includes('<div class="hintZone">')
  ? panel.split('<div class="hintZone">')[0]
  : panel.split('<p class="hint">')[0];
panel = panel.replace("  </div></div>\n\n</div></div>", "  </div>\n\n</div></div>");
const index = await readFile("index.html", "utf8");
if (
  !index.includes("<!-- EVA-UPSTREAM:BEGIN -->") ||
  !index.includes("<!-- EVA-UPSTREAM:END -->")
)
  throw Error("View integration boundaries missing");
await writeFile("app/eva.css", css);
await writeFile(
  "index.html",
  index.replace(
    /<!-- EVA-UPSTREAM:BEGIN -->[\s\S]*?<!-- EVA-UPSTREAM:END -->/,
    '<!-- EVA-UPSTREAM:BEGIN -->\n<div id="evaClip"><main id="evaView" aria-label="EVA 原版面板">' +
      panel +
      "</main></div>\n<!-- EVA-UPSTREAM:END -->",
  ),
);
console.log(
  "Only locked EVA DOM/CSS refreshed; core/platform/scenes untouched. Run full regressions before committing.",
);
