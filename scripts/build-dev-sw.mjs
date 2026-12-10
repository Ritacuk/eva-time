import { runtimeFiles, releaseInfo } from './build-common.mjs';
import { readFile, writeFile } from 'node:fs/promises';
const info=await releaseInfo(), assets=[...new Set(['./','./index.html','./manifest.webmanifest',...(await runtimeFiles()).map(f=>'./'+f)])];
const sw=(await readFile('scripts/sw-template.js','utf8')).replace('__CACHE__',JSON.stringify('eva-chrono-release-dev-'+info.id)).replace('__ASSETS__',JSON.stringify(assets));
await writeFile('sw.js',sw);
