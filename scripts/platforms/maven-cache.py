"""Temporary loopback build cache. Upstream downloads still use verified HTTPS."""
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
import subprocess,urllib.parse,os,threading,shutil,hashlib
ROOT=Path(__file__).resolve().parents[2]/'.toolchain/maven-cache'
ORIGINS={'google':'https://dl.google.com/dl/android/maven2/','central':'https://repo.maven.apache.org/maven2/','gradle':'https://plugins.gradle.org/m2/'}
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_HEAD(self):self.respond(False)
 def do_GET(self):self.respond(True)
 def respond(self,body):
  parts=urllib.parse.urlsplit(self.path).path.strip('/').split('/')
  if not parts or parts[0] not in ORIGINS or '..' in parts:self.send_error(404);return
  path=ROOT.joinpath(*parts);path.parent.mkdir(parents=True,exist_ok=True)
  # Reuse Gradle's already downloaded module bytes, avoiding network revalidation
  # when a build-local repository URL changes. Sidecars describe these exact bytes.
  suffix=path.suffix if path.suffix in {'.sha1','.sha256','.sha512','.md5'} else None
  filename=parts[-1][:-len(suffix)] if suffix else parts[-1]
  group='.'.join(parts[1:-3]);artifact=parts[-3];version=parts[-2]
  cached=ROOT.parents[1]/'.toolchain/gradle/caches/modules-2/files-2.1'/group/artifact/version
  original=next((p for p in cached.glob('*/'+filename) if p.is_file()),None)
  if not path.exists() and original:
   if suffix:path.write_text(hashlib.file_digest(original.open('rb'),suffix[1:]).hexdigest())
   else:shutil.copyfile(original,path)
  missing=Path(str(path)+".404")
  if missing.exists() and not path.exists():self.send_error(404);return
  if not path.exists() and suffix:self.send_error(404);return
  if not path.exists():
   temp=Path(str(path)+'.'+str(threading.get_ident())+'.part');url=ORIGINS[parts[0]]+'/'.join(parts[1:]);r=subprocess.run(['curl','-fLsS','--retry','1','--connect-timeout','10','--max-time','30','--write-out','%{http_code}',url,'-o',str(temp)],capture_output=True)
   if r.returncode:
    temp.unlink(missing_ok=True)
    if r.stdout.strip()==b'404':missing.touch()
    self.send_error(404 if r.stdout.strip()==b'404' else 502);return
   temp.replace(path)
  self.send_response(200);self.send_header('Content-Length',str(path.stat().st_size));self.end_headers()
  if body:
   try:
    with path.open('rb')as f:
     while data:=f.read(65536):self.wfile.write(data)
   except BrokenPipeError:pass
