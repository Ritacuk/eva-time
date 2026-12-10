from pathlib import Path
import os,subprocess
root=Path(__file__).resolve().parents[2]
def win(path):return subprocess.check_output(['wslpath','-w',str(path)],text=True).strip()
cargo=Path(os.environ.get('CARGO_TAURI_BIN', str(Path.home()/'.cargo/bin/cargo-tauri.exe')))
if not cargo.exists():raise SystemExit('Windows Rust/Tauri CLI not found; use the PowerShell build instructions on a Windows host.')
subprocess.run(['node','scripts/upstream/check.mjs'],cwd=root,check=True)
subprocess.run(['node','scripts/build-native-web.mjs'],cwd=root,check=True)
env=os.environ.copy();env['CARGO_BUILD_JOBS']='2';env['CARGO_TARGET_DIR']=win(root/'.toolchain/target-windows');env['CARGO_HOME']=win(root/'.toolchain/cargo-windows')
subprocess.run([str(cargo),'build','--bundles','nsis'],cwd=root/'platforms/desktop',env=env,check=True)
