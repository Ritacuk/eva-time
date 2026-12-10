# 1.1.0 验证记录

2026-10-30至31，WSL2 Ubuntu24.04 x86_64，Playwright1.61.1 / Chromium149.0.7827.55，时区 Asia/Shanghai。最终完整浏览器测试针对实际 `dist/` 内容摘要快照运行：**36 通过、0 失败、0 跳过、0 flaky（60.0秒）**；纯算法/契约 **11 通过**。原1.0基线为24浏览器+3算法，通过后才修改。原报告保存在 archive/。

机器报告：[test-results.json](test-results.json)、[unit-test-results.txt](unit-test-results.txt)。现有原版功能、充能、供电/备用/速度指示、ROE/獣化、快捷键、最后七秒/归零、冻结/暂停、截止时间跨主题/后台/重载、鼠标/原生多点触摸/四角缩放、独立背景参数、展示锁定、防烧屏与边界、黑屏唤醒、异常存储、离线、监听/节点有界、48小时加速校时均继续回归。

## 1.1 新增的真实交互

| 检查 | 结果 |
|---|---|
| 图片逐场景样式、字体/日期/裁剪/位置、重载恢复 | 通过；两张实际本地图片分别保存颜色/字号/日期 |
| 新增/复制/删除/样式复制、顺序/随机/手动/固定 | 通过；随机不连续重复，切换保留运行中 deadline |
| 场景鼠标排序与手机触摸手柄 | 通过；原生 dragTo 及 CDP 多点触摸流，非直接写排序函数 |
| 本地字体 TTF / OTF / WOFF / WOFF2 | 通过；实际 FontFace 解码、去重、刷新保留、损坏拒绝、删除回退 |
| 中文/英文/日文日期及安全模板 | 通过；预设输出、独立样式、非法模板不执行脚本 |
| 完整备份与损坏文件 | 通过；实际下载/重置/导入还原场景和字体；破坏字节后数据保持 |
| 1.0→1.1 迁移 | 通过；保留旧配置和原图字节，不改旧数据库 |
| 较新同步配置恢复与旧 API | 通过；模拟 IDB 尚未保存的新 localStorage 修订，移除 structuredClone 后仍启动 |
| EVA 适配器卸载/重挂20次 | 通过；数字节点数、订阅数不增，按钮只发一次命令 |
| 上游锁与不兼容演练 | 通过；锁摘要有效，故意缺 ID 返回失败，不覆盖自有代码；实际 fetch 上游仍为347d799 |
| PWA 原子升级 | 通过；真实 A/B 静态快照和等待中 SW，旧页面继续A；用户确认保存后离线刷新B；所有模块均来自B且颜色保留 |
| 五种视口 | 375×812、390×844、844×390、1366×768、1920×1080 均通过边界/滚动检查与截图 |
| 原生构建前端版本 | Web/PWA、Android嵌入资源和桌面构建输入使用同一 1.1.0 内容摘要，见构建清单 |

首次最终回归发现开发 SW 预缓存清单含重复 URL，已去重；首次安装误显示更新按钮已修复。另一次旋转断言发生在浏览器尚未投递 resize 时，截图中的最终位置正确，测试改为等待边界稳定后再断言，未用固定长睡眠掩盖问题。最终36项完整重跑通过。

## 性能与连续运行

[实测性能报告](performance/REPORT.md) 包含优化前/标准/省电三组真实 CDP trace、帧分布、主线程、Heap、DOM、监听、定时器、Layout/Style/Paint/Raster与长任务。标准倒计时 p95 从33.4ms降至16.8ms；省电倒计时主线程约比标准低27%，未宣称标准模式总CPU全面下降。最终回归门槛通过。

实际连续604秒轮播5张4096×3072原图，并反复切换模式；Blob URL最多1、FontFace最多2，后期节点/监听保持有界。详见 performance/final/soak.json。48小时为加速时间，604秒为墙钟时间，两者都不是数小时真机耗电或温度测试。JS Heap不是GPU/完整图像内存。

## 原生验证范围

- Windows：真实 NSIS 安装和在原测试目录原位更新均返回0，已安装exe实际启动并检查无边框、全屏、置顶、普通窗口恢复。便携exe也实际运行。报告在 platform-tests/windows-*.json；未做干净Windows虚拟机、其他CPU或代码签名测试。
- Linux：真实原生程序、deb解包后的程序、AppImage均在系统WebKitGTK2.52.6 / WSLg X11启动。无边框、全屏和恢复通过；置顶查询false，暂不判通过。未执行系统级dpkg安装，未测试真实Mint/其他WM。APPIMAGE_EXTRACT_AND_RUN 已实际使用。
- Android：签名 release APK 在 Android12/API31、WebView91、Windows WHPX x86_64 模拟器成功安装、启动并显示实际24小时EVA时钟；原图在 screenshots/native/android-release-clock.png。API35和API31的Linux无KVM软件模拟器发生SystemUI ANR/renderer崩溃，保留失败记录，未计作通过。模拟器不等于旧手机硬件。
- macOS：没有Mac/Xcode，未构建、签名、公证或运行。脚本在非Darwin上拒绝构建，不提供不存在的.app/.dmg。

Android原生WebView补测见 platform-tests/android-webview.json：实际文件缓冲导入图片/WOFF2、adb原生触摸拖动、共享deadline、常亮FLAG、全屏728→800、重载恢复字体图片、返回EVA以及Chrome91的transform漂移回退全部通过。实际Android DocumentsUI选择PNG和TTF、原生保存855322字节备份并在本地重新导入也已通过，记录见 platform-tests/android-file-chooser.json。首次全屏系统引导需点击GOT IT后才向应用传递返回键。

## 截图与未验证项

基线在 screenshots/baseline；五种视口在 screenshots/chrono；新增场景、字体、日期与展示在 screenshots/1.1.0；原生/模拟器截图在 screenshots/native。所有均为实际页面/设备画面，系统ANR截图明确以system-anr命名，不冒充应用界面。

未验证：实体旧Android/API23、物理屏幕亮度/烧屏、发热/电池、多小时/多天连续使用和系统内存回收、iOS/PWA安装、macOS、Linux不同窗口管理器、Windows干净系统和其他原生文件选择器/文件类型组合。网页黑屏是覆盖层，不是系统息屏。Android原生壳可释放常亮；桌面不支持时依赖系统电源设置。

## 本轮最终确认的手机布局

EVA仅横屏，删除旧竖屏重排；手机网页竖屏显示旋转提示/图片入口，图片保持横竖布局。36项构建回归包括该切换及deadline连续性；Android真实WebView报告确认EVA自动横屏、图片恢复竖屏、返回EVA再次横屏。该策略取代1.0及早期报告中的EVA竖屏方案。

最终补充修复：恢复默认和导入备份时立即同步省电/常亮策略，不必重载；完整36项构建回归已重新通过，备份测试实际验证标准运行→导入省电配置后立即生效。
