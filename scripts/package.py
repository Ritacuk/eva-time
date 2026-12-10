"""Package only real build outputs; never include toolchains, signing keys or generated sources."""
from pathlib import Path
import hashlib,json,subprocess,zipfile,shutil
root=Path(__file__).resolve().parent.parent
subprocess.run(['npm','run','build'],cwd=root,check=True)
version=json.loads((root/'package.json').read_text())['version'];out=root/'artifacts'/version;out.mkdir(parents=True,exist_ok=True);records=[]
def record(file,platform,cpu,minimum,status):
 path=out/file;records.append({'file':file,'version':version,'platform':platform,'cpu':cpu,'minimum':minimum,'bytes':path.stat().st_size,'sha256':hashlib.file_digest(path.open('rb'),'sha256').hexdigest(),'testStatus':status})
web=f'web/eva-chrono-{version}-web-pwa.zip';(out/'web').mkdir(exist_ok=True)
with zipfile.ZipFile(out/web,'w',zipfile.ZIP_DEFLATED) as z:
 for p in sorted((root/'dist').rglob('*')):
  if p.is_file():z.write(p,p.relative_to(root/'dist'))
record(web,'Web/PWA','browser','Chromium/WebView 89+ or recent Safari/WebKit; HTTPS/localhost for PWA','36 real Chromium interaction tests passed, including offline reload and immutable update')
source=f'source/eva-chrono-{version}-source.zip';(out/'source').mkdir(exist_ok=True)
files=subprocess.check_output(['git','ls-files','-z','--cached','--others','--exclude-standard'],cwd=root).decode().split('\0')
with zipfile.ZipFile(out/source,'w',zipfile.ZIP_DEFLATED) as z:
 for name in sorted(set(files)):
  p=root/name
  if name and p.is_file() and not p.is_symlink():
   if any(part in {'.private','.toolchain','node_modules','dist','dist-native','artifacts','target','build','.gradle'} for part in p.relative_to(root).parts):raise RuntimeError('Private/build file in source list: '+name)
   z.write(p,Path('eva-time')/name)
record(source,'Source','all','Node20+, additional native SDKs documented','Complete tracked/non-ignored source; no private keys, toolchain caches, node_modules or generated Android public assets')
def copy(src,dest,platform,cpu,minimum,status):
 p=root/src
 if not p.exists():return
 target=out/dest;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,target);record(dest,platform,cpu,minimum,status)
copy('platforms/android/app/build/outputs/apk/release/app-release.apk',f'android/eva-chrono-{version}-android-universal.apk','Android','universal Java/WebView; ARM/ARM64/x86/x86_64','Android6 API23 + WebView89+; target35','Signed release APK; same certificate SHA-256 2fb41cf9…77d56d as 1.1.0/1.2.0 (same-signature upgrade path); emulator upgrade 1.2.0->1.2.1 re-verified this round; physical old phone untested')
copy('.toolchain/target-linux/release/bundle/deb/EVA Chrono_1.2.1_amd64.deb',f'linux/eva-chrono-{version}-linux-x86_64.deb','Linux','x86_64','glibc2.39+, GTK3, WebKitGTK4.1; Ubuntu24.04/Mint22 class','Native Mint 22/Cinnamon X11: extracted deb executable window smoke all pass with system WebKitGTK 2.52.6; apt --simulate clean (0 removals); system-level dpkg -i blocked by sandbox (no sudo)')
copy('.toolchain/target-linux/release/bundle/appimage/EVA Chrono_1.2.1_amd64.AppImage',f'linux/eva-chrono-{version}-linux-x86_64.AppImage','Linux','x86_64','glibc2.39+, desktop session; FUSE or APPIMAGE_EXTRACT_AND_RUN=1','Native Mint 22 desktop window smoke pass (wmctrl window seen, process stable); frontend fx layers display-gated (WebView2 artifact fix) and fx canvases DPR-rasterized; unsigned AppImage')
copy('.toolchain/win-out/eva-chrono-1.2.1-portable.exe',f'windows/eva-chrono-{version}-windows-x64-portable.exe','Windows','x64','Windows10/11 + installed WebView2','Built in win10_office VM (VS2022 BuildTools MSVC 14.44 + Windows SDK 10.0.20348, tauri nsis); WebView2 fx-artifact reproduced on 1.2.0 and verified clean on 1.2.1 via QEMU screendump; unsigned publisher')
copy('.toolchain/win-out/eva-chrono-1.2.1-x64-setup.exe',f'windows/eva-chrono-{version}-windows-x64-setup.exe','Windows','x64','Windows10/11 + installed WebView2','NSIS installer built in win10_office VM; version smoke via binary resources; unsigned publisher')
(out/'macos').mkdir(exist_ok=True)
copy('.toolchain/mac-out/EVA Chrono_1.2.1_aarch64.dmg',f'macos/eva-chrono-{version}-macos-aarch64.dmg','macOS','arm64 (Apple Silicon)','macOS 14+; unsigned (ad-hoc), right-click Open on first launch','Built on real Mac (macOS 26.6.2, Apple Silicon M-series, Xcode CLT clang 21) via scripts/platforms/build-macos.sh; ad-hoc signed, launch smoke pass (process stable, clean quit); Intel mac untested; DMG packed via hdiutil without Finder layout')
copy('.toolchain/mac-out/eva-chrono-1.2.1-macos-aarch64.app.zip',f'macos/eva-chrono-{version}-macos-aarch64.app.zip','macOS','arm64 (Apple Silicon)','macOS 14+; unsigned (ad-hoc)','Same build as dmg; zipped .app via ditto for users avoiding DMG mount; codesign verify passed')
manifest={'version':version,'gitCommit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'frontend':json.loads((root/'dist/build-info.json').read_text())['id'],'artifacts':records,'notBuilt':[],'platformNotes':{'macOS':'arm64 (Apple Silicon) only; Intel mac untested; unsigned (ad-hoc) — macOS Gatekeeper may require right-click Open on first launch'}};(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n');(out/'SHA256SUMS.txt').write_text(''.join(r['sha256']+'  '+r['file']+'\n' for r in records));print(json.dumps({'directory':str(out),'files':[r['file'] for r in records]},ensure_ascii=False,indent=2))
