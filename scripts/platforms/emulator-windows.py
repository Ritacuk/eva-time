"""Use existing Windows WHPX with portable project SDK; no feature/driver installation."""
from pathlib import Path
import os,subprocess
root=Path(__file__).resolve().parents[2];sdk=root/'.toolchain/android-sdk';windows=root/'.toolchain/windows-android';base=Path(os.environ.get('EVA_WIN_TEMP', str(Path.home()/'AppData/Local/Temp/EVA-Chrono-native-test')));avds=base/'avd';avd=avds/'eva-chrono-win.avd';avd.mkdir(parents=True,exist_ok=True);(base/'emulator').mkdir(exist_ok=True)
def win(p):return subprocess.check_output(['wslpath','-w',str(p)],text=True).strip()
config=(root/'.toolchain/avd/eva-chrono-31.avd/config.ini').read_text();values={}
for line in config.splitlines():
 if '=' in line:k,v=line.split('=',1);values[k]=v
values.update({'AvdId':'eva-chrono-win','avd.ini.displayname':'EVA Chrono API31 WHPX test','image.sysdir.1':'system-images/android-31/default/x86_64/','hw.lcd.width':'480','hw.lcd.height':'800','hw.lcd.density':'160','skin.name':'480x800','skin.path':'480x800','hw.ramSize':'2048','disk.dataPartition.size':'2G','fastboot.forceColdBoot':'yes','hw.gpu.enabled':'yes','hw.gpu.mode':'swiftshader'})
for k in list(values):
 if k.startswith('sdcard.') or k.endswith('.path') and k!='skin.path':del values[k]
(avd/'config.ini').write_text(''.join(k+'='+v+'\n' for k,v in values.items()));(avds/'eva-chrono-win.ini').write_text('avd.ini.encoding=UTF-8\npath='+win(avd)+'\ntarget=android-31\n')
env=os.environ.copy();env.update({'ANDROID_HOME':str(sdk),'ANDROID_SDK_ROOT':str(sdk),'ANDROID_AVD_HOME':str(avds),'ANDROID_EMULATOR_HOME':str(base/'emulator'),'ANDROID_ADB_SERVER_PORT':'15039'})
keys=['ANDROID_HOME/p','ANDROID_SDK_ROOT/p','ANDROID_AVD_HOME/p','ANDROID_EMULATOR_HOME/p','ANDROID_ADB_SERVER_PORT'];env['WSLENV']=env.get('WSLENV','')+':'+':'.join(keys)
adb=windows/'platform-tools/adb.exe';adb.chmod(0o755);subprocess.run([str(adb),'-P','15039','start-server'],env=env,check=True)
subprocess.run([str(windows/'emulator/emulator.exe'),'-avd','eva-chrono-win','-port','5586','-no-window','-no-audio','-no-boot-anim','-no-snapshot','-gpu','swiftshader','-memory','2048','-cores','2','-no-metrics','-adb-path',win(adb)],cwd=root,env=env,check=True)
