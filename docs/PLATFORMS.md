# 平台构建与运行

版本 1.1.0，包标识 `app.eva.chrono`。所有平台共用 app/ 核心与同一份前端，不需要服务器；平台原生壳仅处理窗口、全屏、常亮、返回及文件保存。

## 本次环境与实际状态

宿主开发环境是 WSL2 Ubuntu 24.04 x86_64，能够调用已有 Windows Rust/MSVC/WebView2。Linux WebKitGTK 运行库由用户安装；其余下载的 JDK、SDK、Gradle、Rust 和解包的开发库位于项目 .toolchain，没有重启宿主机或修改网络服务。

- Windows x64：NSIS exe 与独立 exe 已构建；实际安装到临时测试目录，安装程序返回 0，已安装程序启动且原生窗口检查通过。使用已有 WebView2，安装程序不联网下载 WebView2。未购买代码签名，系统可能提示未知发布者。
- Linux x86_64：deb 与 AppImage 已构建；deb 解包后的真实程序与 AppImage 已在 WSLg/X11 启动。无边框、全屏和恢复通过；WSLg 的置顶查询为 false，未判为通过；未能确认是否受窗口管理器或异步状态报告限制。未执行系统级 dpkg 安装。
- Android：APK 已签名构建，实际在 Windows WHPX 的 Android12 / WebView91 模拟器运行，图片/字体、触摸、常亮、全屏、返回与重载恢复通过。Linux无KVM软件模拟器的ANR/SIGTRAP不计作通过。未做实体旧手机实测。
- macOS：没有 Mac/Xcode，未构建或签名、公证；无 .app/.dmg 产物。已准备共用 Tauri 配置和仅在 Darwin 执行的脚本。
- Web/PWA：完整构建、离线重载、升级与全部浏览器回归通过，无 CDN。

Android OS文档选择器的PNG/TTF导入、原生保存并重新导入完整备份也已通过。具体证据见 platform-tests/android-file-chooser.json。

实际文件、CPU、最低要求、SHA-256 与验证状态逐项保存在 artifacts/1.1.0/manifest.json；不存在的平台文件不会列出下载路径。

## 最低要求与限制

Android Capacitor 7.6.10 的实际 minSdk 为 23（Android 6），compile/target 35，Java 21/Gradle 8.11.1。Capacitor 默认 WebView 60 不是本应用的兼容保证；配置要求 WebView 89+，提供 structuredClone、dvh 回退。API23 和旧 WebView/旧手机尚未实测。API23 系统可安装不等于自带的旧 WebView 足够新。没有网络、外部存储或账号权限；文档选择器授予单次文件访问。签名权限中的 DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION 是 AndroidX 的私有组件防护，不是网络权限。

Windows 当前目标 Windows 10/11 x64 + 已安装 WebView2；实测宿主 Windows build 26200。便携 exe 也依赖系统 WebView2。没有桌面图标背后的 WorkerW 操作或后台常驻服务；如需壁纸承载，可自行在 Lively 中打开 PWA，Lively 不是依赖，也未在本机验证。

Linux 当前构建需要 glibc 2.39+，适用 Ubuntu 24.04 / Mint 22 同级系统；需要可用的 GTK3 / WebKitGTK4.1，deb 声明依赖。AppImage 带动态库但不降低 glibc 要求；没有 FUSE 时可 `APPIMAGE_EXTRACT_AND_RUN=1 ./文件.AppImage`。Wayland/不同窗口管理器可能限制置顶、位置和无焦点；不支持时显示系统错误或保留普通窗口。桌面不会伪造系统保持亮屏能力。

macOS 配置最低 10.15，但必须配备支持所用前端 API 的较新 Safari/WebKit，未做兼容承诺；建议在真实 Mac 上验证后再发布。正式分发的签名/公证需自己的开发者凭据，不存入仓库。

## 重建

`npm ci` 后先 `node scripts/upstream/check.mjs`。`node scripts/build-native-web.mjs` 生成本地嵌入前端和许可，不注册 SW。

Android（当前 Linux/WSL 可先运行 `python3 scripts/platforms/setup-android.py`，只下载到 .toolchain）：安装项目所用的 Java21、Android platform35/build-tools35 与 Gradle8.11.1。当前项目脚本 `python3 scripts/platforms/build-android.py` 使用 .toolchain 下工具并运行 cap sync + assembleRelease。网络环境导致 Gradle TLS 下载失败时，脚本在项目 loopback 49198 端口临时缓存经 curl HTTPS 证书校验的 Maven 文件，并复用项目 Gradle 已下载的原始模块字节，结束即关闭；这个服务只用于构建，绝不打入应用。普通 Android Studio 也可打开 platforms/android，设置 JAVA_HOME / SDK 并提供签名环境变量后构建。不要把项目私钥放进源码包。

Windows：已有 Rust/MSVC/Windows SDK 和 Node，PowerShell 执行 `scripts/platforms/build-windows.ps1`。当前 WSL 的 `build-windows.py` 使用已有 Windows cargo-tauri.exe；没有声称从 Linux 交叉编译出原生 Windows 包。

Linux：`bash scripts/platforms/build-linux.sh` 在当前项目级 Rust/开发 sysroot 环境中构建。没有本地工具链时按 Tauri 官方前置要求准备 Rust、GTK3/WebKit4.1 开发库；`setup-linux.py` 可将 Ubuntu 开发包解到项目，不进行 apt install。编译用项目 pkg-config，打包阶段清掉项目 pkg-config 路径，避免 GTK 插件生成错误相对路径。AppImage 工具通过项目缓存下载，不安装全局服务。

macOS：在 Mac 安装 Xcode Command Line Tools、Rust/Node，`npm ci` 后执行 `bash scripts/platforms/build-macos.sh`。非 Mac 返回失败码 2，不输出不存在的产物。签名和 notarization 另行配置环境变量。

## Android 原位更新签名

包名固定 app.eva.chrono，versionName 1.1.0，versionCode 11000；下一版必须递增 versionCode。已生成用于私人测试的稳定 RSA 签名，密钥在本机 `.private/android-release.p12`、密码在 `.private/android-password`，权限 600，Git 和源码包均排除。请自行妥善备份两个文件；丢失密钥不能给已安装的同包名版本原位更新。公开证书摘要在 platform-tests/android-release-signature.txt，不含私钥。卸载应用通常清除数据，更新前可先导出 .evabackup。

## 手机方向策略（本轮确认）

EVA只使用原版横屏布局，不再重排成竖版。Android采用 SENSOR_LANDSCAPE，图片模式恢复 UNSPECIFIED，尊重系统方向设置。手机网页竖屏时暂停隐藏面板的视觉绘制并显示旋转提示，截止时间继续；“尝试横屏”需要浏览器全屏/方向API授权，不支持时可物理旋转或用图片模式。桌面窗口保留宽面板缩放，不锁定操作系统屏幕方向。
