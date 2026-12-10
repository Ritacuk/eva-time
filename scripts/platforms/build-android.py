from pathlib import Path
import os,subprocess,secrets,urllib.parse,zipfile,threading,importlib.util,sys,time
root=Path(__file__).resolve().parents[2];private=root/'.private';private.mkdir(exist_ok=True);passwordFile=private/'android-password';keystore=private/'android-release.p12'
subprocess.run(['node','scripts/upstream/check.mjs'],cwd=root,check=True)
if not passwordFile.exists():passwordFile.write_text(secrets.token_urlsafe(32));passwordFile.chmod(0o600)
env=os.environ.copy();env['JAVA_HOME']=str(root/'.toolchain/jdk');env['ANDROID_HOME']=str(root/'.toolchain/android-sdk');env['ANDROID_SDK_ROOT']=env['ANDROID_HOME'];env['ANDROID_USER_HOME']=str(private/'android-user');env['GRADLE_USER_HOME']=str(root/'.toolchain/gradle');env['EVA_ANDROID_KEYSTORE']=str(keystore);env['EVA_ANDROID_STORE_PASSWORD']=passwordFile.read_text().strip()
proxy=urllib.parse.urlparse(os.environ.get('HTTPS_PROXY')or os.environ.get('https_proxy')or'');opts=['-Djavax.net.ssl.trustStore=/etc/ssl/certs/java/cacerts']
if proxy.hostname:opts += ['-Dhttps.proxyHost='+proxy.hostname,'-Dhttps.proxyPort='+str(proxy.port or 80),'-Dhttp.proxyHost='+proxy.hostname,'-Dhttp.proxyPort='+str(proxy.port or 80),'-Dhttp.nonProxyHosts=localhost|127.*']
env['JAVA_TOOL_OPTIONS']=' '.join(opts)
if not keystore.exists():subprocess.run([str(root/'.toolchain/jdk/bin/keytool'),'-genkeypair','-alias','eva-chrono','-keystore',str(keystore),'-storepass:env','EVA_ANDROID_STORE_PASSWORD','-keypass:env','EVA_ANDROID_STORE_PASSWORD','-keyalg','RSA','-keysize','2048','-validity','36500','-dname','CN=EVA Chrono Local Test, OU=Personal, O=EVA Chrono, C=CN'],env=env,check=True);keystore.chmod(0o600)
subprocess.run(['node','scripts/build-native-web.mjs'],cwd=root,check=True)
subprocess.run(['node','node_modules/@capacitor/cli/bin/capacitor','sync','android'],cwd=root,env=env,check=True)
(root/'platforms/android/local.properties').write_text('sdk.dir='+env['ANDROID_HOME']+'\n')
gradle=root/'.toolchain/gradle-dist/gradle-8.11.1/bin/gradle'
if not gradle.exists():
 with zipfile.ZipFile(root/'.toolchain/downloads/gradle-8.11.1-bin.zip') as z:z.extractall(root/'.toolchain/gradle-dist')
 gradle.chmod(0o755)
spec=importlib.util.spec_from_file_location('maven_cache',root/'scripts/platforms/maven-cache.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
server=None
for attempt in range(30):
 try:server=module.ThreadingHTTPServer(('127.0.0.1',49198),module.Handler);break
 except OSError:
  if attempt==29:raise RuntimeError('Project Maven cache port is busy; finish the other project build first.')
  time.sleep(.2)
threading.Thread(target=server.serve_forever,daemon=True).start();port=server.server_port
init=root/'.toolchain/maven-init.gradle'
init.write_text(f"""gradle.beforeProject {{ p ->
  def rewrite = {{ repo ->
    if (repo instanceof org.gradle.api.artifacts.repositories.MavenArtifactRepository) {{
      def host = repo.url.host ?: ''
      if (host.contains('google.com')) {{
        repo.setUrl('http://127.0.0.1:{port}/google/')
        repo.content {{ includeGroupByRegex 'com[.]android.*'; includeGroupByRegex 'androidx.*'; includeGroupByRegex 'com[.]google[.]android.*'; includeGroupByRegex 'com[.]google[.]testing.*' }}
      }}
      else if ((host.contains('maven.org') || host.contains('maven.apache.org'))) repo.setUrl('http://127.0.0.1:{port}/central/')
      else if (host.contains('plugins.gradle.org')) repo.setUrl('http://127.0.0.1:{port}/gradle/')
      if (repo.url.host == '127.0.0.1') repo.allowInsecureProtocol = true
    }}
  }}
  p.repositories.all(rewrite)
  p.buildscript.repositories.all(rewrite)
}}
""")
try:subprocess.run([str(gradle),'--no-daemon','--max-workers=2','-I',str(init),(sys.argv[1] if len(sys.argv)>1 else 'assembleRelease')],cwd=root/'platforms/android',env=env,check=True)
finally:server.shutdown();server.server_close()
