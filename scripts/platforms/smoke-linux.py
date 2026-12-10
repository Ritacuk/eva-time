"""Test actual Linux native window using the host WebKitGTK runtime (no sysroot mounts)."""
from pathlib import Path
import os,subprocess
root=Path(__file__).resolve().parents[2];out=root/'docs/platform-tests';out.mkdir(parents=True,exist_ok=True)
env=os.environ.copy();env.update({'GDK_BACKEND':'x11','LIBGL_ALWAYS_SOFTWARE':'1','WEBKIT_DISABLE_DMABUF_RENDERER':'1','XDG_DATA_HOME':str(root/'.private/linux-test-data'),'XDG_CONFIG_HOME':str(root/'.private/linux-test-config')})
subprocess.run([str(root/'.toolchain/target-linux/release/eva-chrono'),'--window-smoke-test',str(out/'linux-window.json')],cwd=root,env=env,check=True,timeout=90)
