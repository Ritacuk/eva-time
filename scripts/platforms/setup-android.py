"""Install only project-local Android/JDK tools; no system package changes."""
from pathlib import Path
from urllib.request import urlopen
import os,zipfile,tarfile,shutil,subprocess,json
root=Path(__file__).resolve().parents[2];tools=root/'.toolchain';downloads=tools/'downloads'
downloads.mkdir(parents=True,exist_ok=True)
def download(url,path):
 if path.exists():return
 subprocess.run(['curl','-fL','--retry','2','--max-time','900',url,'-o',str(path)+'.part'],check=True)
 Path(str(path)+'.part').rename(path)
 print('Downloaded',path.name,flush=True)
if not (tools/'jdk/bin/javac').exists():
 archive=downloads/'jdk21.tar.gz';download('https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse',archive)
 with tarfile.open(archive) as t:t.extractall(tools/'jdk-extract',filter='data')
 shutil.move(str(next((tools/'jdk-extract').iterdir())),tools/'jdk')
if not (tools/'android-sdk/cmdline-tools/latest/bin/sdkmanager').exists():
 archive=downloads/'android-tools.zip';download('https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip',archive)
 with zipfile.ZipFile(archive) as z:z.extractall(tools/'android-sdk/cmdline-tools')
 (tools/'android-sdk/cmdline-tools/cmdline-tools').rename(tools/'android-sdk/cmdline-tools/latest')
 for p in (tools/'android-sdk/cmdline-tools/latest/bin').iterdir():p.chmod(0o755)
env=os.environ.copy();env['JAVA_HOME']=str(tools/'jdk');env['ANDROID_HOME']=str(tools/'android-sdk');env['ANDROID_SDK_ROOT']=env['ANDROID_HOME'];env['GRADLE_USER_HOME']=str(tools/'gradle')
sdk=str(tools/'android-sdk/cmdline-tools/latest/bin/sdkmanager')
p=subprocess.run([sdk,'--licenses'],input='y\n'*100,text=True,env=env);p.check_returncode()
subprocess.run([sdk,'platform-tools','platforms;android-35','build-tools;35.0.0'],env=env,check=True)
download('https://services.gradle.org/distributions/gradle-8.11.1-bin.zip',downloads/'gradle-8.11.1-bin.zip')
print('Project-local Android SDK and Gradle archive ready',flush=True)
