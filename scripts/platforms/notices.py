"""Collect license text from actual project-local package sources; never fonts/toolchain secrets."""
from pathlib import Path
import tomllib, shutil, json
root=Path(__file__).resolve().parents[2];out=root/'docs/licenses/native';out.mkdir(parents=True,exist_ok=True)
for package in ['core','android']:
 source=root/'node_modules/@capacitor'/package
 for name in ['LICENSE','LICENSE.md']:
  if (source/name).exists():shutil.copyfile(source/name,out/f'Capacitor-{package}.txt')
lock=tomllib.loads((root/'platforms/desktop/Cargo.lock').read_text());rows=[]
registries=list((root/'.toolchain/cargo/registry/src').glob('*'))
# Include the Windows host registry when building through WSL.
registries+=list((Path(os.environ.get('CARGO_HOME', str(Path.home()/'.cargo')))/'registry/src').glob('*'))
for item in lock['package']:
 if not item.get('source','').startswith('registry+'):continue
 path=next((p/f"{item['name']}-{item['version']}" for p in registries if (p/f"{item['name']}-{item['version']}/Cargo.toml").exists()),None)
 if not path:rows.append({'name':item['name'],'version':item['version'],'source':item.get('source'),'license':'not in local registry; platform-specific/build-only'});continue
 package=tomllib.loads((path/'Cargo.toml').read_text()).get('package',{})
 row={'name':item['name'],'version':item['version'],'license':package.get('license',package.get('license-file','unspecified')),'repository':package.get('repository'),'source':f"https://crates.io/crates/{item['name']}/{item['version']}"};rows.append(row)
 texts=[p for p in path.iterdir() if p.is_file() and (p.name.lower().startswith(('license','copying','notice','copyright'))) ]
 if texts:
  target=out/'rust'/f"{item['name']}-{item['version']}";target.mkdir(parents=True,exist_ok=True)
  for file in texts:shutil.copyfile(file,target/file.name)
(out/'Rust-dependencies.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
# Ubuntu's multi-license copyright manifests for libraries extracted into local build sysroot.
base=root/'.toolchain/linux/sysroot/usr/share/doc';target=out/'linux';target.mkdir(exist_ok=True)
for file in base.glob('*/copyright'):
 if file.is_file():shutil.copyfile(file,target/(file.parent.name+'.txt'))
print('Native license packages:',len(rows))
