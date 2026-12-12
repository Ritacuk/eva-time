import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const checked = spawnSync(process.execPath, ["scripts/upstream/check.mjs"], {
  stdio: "inherit",
});
if (checked.status !== 0) process.exit(checked.status);

const upDir = "upstream/eva-ui-pannel";
const raw = await readFile(upDir + "/src/活動限界まで.html", "utf8");

// Concatenate upstream CSS in exact <link> order from upstream HTML
const cssFiles = [
  "src/css/base.css",
  "src/css/roe.css",
  "src/css/red.css",
  "src/css/blue.css",
  "src/css/eva05.css",
  "src/css/dusk.css",
];
let cssParts = [];
for (const file of cssFiles) {
  let content = await readFile(upDir + "/" + file, "utf8");
  if (file === "src/css/base.css") {
    // Replace relative commercial font URLs with local() fallbacks (offline, zero unauthorized fonts)
    content = content.replace(
      /@font-face\{[\s\S]*?font-family:"EVA Matisse";[\s\S]*?\}/,
      '@font-face{font-family:"EVA Matisse";src:local("EVA Matisse"),local("EVA-Matisse_Classic");font-display:swap;}',
    );
    content = content.replace(
      /@font-face\{[\s\S]*?font-family:"Helvetica Neue";[\s\S]*?\}/,
      '@font-face{font-family:"Helvetica Neue";src:local("Helvetica Neue Bold"),local("HelveticaNeue-Bold"),local("Helvetica Neue");font-weight:700;font-display:swap;}',
    );
    content = content.replace(
      /@font-face\{[\s\S]*?font-family:"EVA Helvetica";[\s\S]*?\}/,
      '@font-face{font-family:"EVA Helvetica";src:local("Helvetica"),local("Helvetica Neue");font-display:swap;}',
    );
    // Cherry-picked from upstream 0687fec (fix:缩放修复): show 6-digit clockdig in wide countdown (>=10 min)
    if (!content.includes("body.cd-wide:not(.clk)")) {
      content = content.replace(
        "body.clk .cd{display:none}",
        "body.clk .cd{display:none}\n/* 宽档（10 分以上）倒计时复用 6 位时钟数码管（上游 0687fec 修复） */\nbody.cd-wide:not(.clk) .clockdig{display:block}\nbody.cd-wide:not(.clk) .cd{display:none}",
      );
    }
  }
  cssParts.push(`/* === upstream/${file} === */\n${content.trim()}\n`);
}
const css = cssParts.join("\n");

// Extract upstream panel DOM (from <body> to first <script)
let panel = raw.split("<body>")[1].split("<script")[0];
// Remove upstream stray duplicate closing div inside subbox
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
      panel.trimEnd() +
      "\n</main></div>\n<!-- EVA-UPSTREAM:END -->",
  ),
);
console.log(
  "Only locked EVA DOM/CSS refreshed from upstream 1.8 (+0687fec cd-wide CSS fix); core/platform/scenes untouched.",
);
