import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
export async function prepareVendor() {
  let source = await readFile(
    "node_modules/moveable/dist/moveable.min.js",
    "utf8",
  );
  const originalSHA256 = createHash("sha256").update(source).digest("hex");
  // Moveable 0.53.0 ships Gesto 1.19.4. Fix native multitouch detection and
  // unregister its passive target listeners. No alternate gesture algorithm.
  const changes = [
    ['.indexOf("drag")>=-1', '.indexOf("drag")>=0'],
    ["r._isDragAPI=!0;var i=r.options", "r._isDragAPI=n;var i=r.options"],
    [
      'tt(e,"mousedown",t.onDragStart)',
      'tt(e,"mousedown",t.onDragStart),tt(e,"mousemove",t._passCallback)',
    ],
    [
      'tt(e,"touchstart",t.onDragStart)',
      'tt(e,"touchstart",t.onDragStart),tt(e,"touchmove",t._passCallback)',
    ],
  ];
  for (const [from, to] of changes) {
    if (source.split(from).length !== 2)
      throw Error(
        "Moveable bundle changed: inspect compatibility patch before upgrading",
      );
    source = source.replace(from, to);
  }
  source = source.replace(/\/\/# sourceMappingURL=.*$/m, "");
  await mkdir("vendor", { recursive: true });
  await writeFile(
    "vendor/moveable.min.js",
    "/*! EVA Chrono: Gesto multitouch and cleanup compatibility patch; see docs/VENDOR-PATCH.md. MIT upstream licenses retained. */\n" +
      source,
  );
  await writeFile(
    "vendor/provenance.json",
    JSON.stringify(
      {
        package: "moveable",
        version: "0.53.0",
        embeddedGesto: "1.19.4",
        originalSHA256,
        patch: "scripts/prepare-vendor.mjs",
      },
      null,
      2,
    ) + "\n",
  );
}
if (process.argv[1]?.endsWith("prepare-vendor.mjs")) await prepareVendor();
