"""Extract Linux development packages into the project, without apt install."""
from pathlib import Path
import subprocess,re,os,concurrent.futures
root=Path(__file__).resolve().parents[2];base=root/'.toolchain/linux';debs=base/'debs';sysroot=base/'sysroot';debs.mkdir(parents=True,exist_ok=True);sysroot.mkdir(exist_ok=True)
requested=['libwebkit2gtk-4.1-dev','libgtk-3-dev','libayatana-appindicator3-dev','librsvg2-dev','patchelf','pkgconf-bin','libpkgconf3','desktop-file-utils','bubblewrap']
def installed(name):return subprocess.run(['dpkg-query','-W','-f=${Status}',name],capture_output=True,text=True).stdout=='install ok installed'
queue=requested[:];packages=set()
while queue:
 name=queue.pop()
 if name in packages:continue
 packages.add(name)
 text=subprocess.run(['apt-cache','depends',name],capture_output=True,text=True).stdout
 for line in text.splitlines():
  match=re.match(r'\s*(?:Pre)?Depends:\s*([^ <|]+)',line)
  if match:
   dep=match[1].split(':')[0]
   if not installed(dep) and dep not in packages:queue.append(dep)
print('Project package count:',len(packages),flush=True)
def fetch(name):
 text=subprocess.run(['apt-get','--print-uris','download',name],capture_output=True,text=True).stdout
 match=re.search(r"'([^']+)'\s+(\S+\.deb)",text)
 if not match:raise RuntimeError('No package URI: '+name)
 url,filename=match.groups();url=url.replace('http://','https://',1);path=debs/filename
 if not path.exists():subprocess.run(['curl','-fLsS','--retry','4','--retry-all-errors','--max-time','300',url,'-o',str(path)],check=True)
 return path
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:paths=list(pool.map(fetch,sorted(packages)))
for path in paths:subprocess.run(['dpkg-deb','-x',str(path),str(sysroot)],check=True)
for p in sysroot.rglob('*.pc'):
 text=p.read_text();text=text.replace('=/usr','='+str(sysroot/'usr')).replace(' -I/usr',' -I'+str(sysroot/'usr')).replace(' -L/usr',' -L'+str(sysroot/'usr'));p.write_text(text)
for p in sysroot.rglob('*'):
 if p.is_symlink() and not p.exists():
  relative=p.relative_to(sysroot);target=Path(os.readlink(p));system=(Path('/')/relative).parent/target if not target.is_absolute() else target
  if system.exists():p.unlink();p.symlink_to(system.resolve())
print('Local GTK/WebKit sysroot ready:',sysroot,flush=True)
