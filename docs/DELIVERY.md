# EVA Chrono 1.1.0 交付

目录 `/home/ritacuk/projects/ai/eva-time`，分支 `feat/eva-chrono-1.1.0`。1.0稳定基线提交 da2cad1，标签v1.0.0，旧产物保存在 artifacts/1.0.0；没有覆盖原始 src、LICENSE 或原README。

阶段提交：P0 性能隔离/滤镜修复，P1 场景/字体/日期/事务备份，P2 核心时间与EVA适配器/上游锁/PWA原子更新，P3 共享原生壳/安装包/最终验证与文档。完整提交号见 git log。

## 文件变化

| 文件/目录 | 实际内容 |
|---|---|
| app/core/ | 纯时间引擎、逐图场景、原图/缩略图/屏幕缓存、FontFace、Intl格式、备份、IDB、自动/标准/省电 |
| app/eva.js、app/eva/adapter.js | 从原EVA渲染/交互抽出薄入口与可卸载适配器，保留旧facade |
| app/main.js、chrono.css、storage.js | 复用已有编辑器，加入场景/字体/日期/备份抽屉、资源清理、旧API/translate回退；移除整面板黑色投影，原数字辉光保留 |
| app/platform/、app/version.js | Web/PWA、Android、Tauri少量差异与明确版本 |
| upstream/、scripts/upstream/ | 原始上游快照、SHA与提交锁、候选差异/不兼容阻止、明确提取补丁流程 |
| scripts/build*.mjs、sw-template.js、sw.js | 内容摘要不可变资源、完整预缓存、保存后确认升级；原生共享前端不注册SW |
| platforms/android/ | Capacitor7.6.10、本地全屏/常亮/返回/分块备份、稳定包名与签名配置；私钥不入仓库 |
| platforms/desktop/ | Tauri2、窗口模式/置顶/焦点/拖窗/恢复、原生保存对话框、三个桌面平台共用配置 |
| scripts/platforms/ | 项目级构建/许可/图标、Windows/Linux实际窗口检查、仅Darwin可执行的Mac脚本 |
| tests/、scripts/performance/ | 11项逻辑、35项真实浏览器交互；前后trace、回归阈值、604秒大图轮播资源采样 |
| docs/ | 中文使用/平台/存储/维护/性能/测试报告、真实截图、许可与原始报告归档 |
| scripts/package.py | 按平台整理真实产物、源码ZIP、SHA-256和测试状态，不输出虚构安装包 |

## 已完成与限制

逐图独立样式、批量/纯色/复制/删除/排序/固定/随机/手动/暂停轮播，本地四种字体格式，独立日期/时间格式，本地完整备份/导入校验/旧配置迁移，EVA核心解耦与守护上游更新，性能修复、省电策略和资源清理，离线安全升级，以及实际Android/Windows/Linux构建。macOS只有配置，没有Mac产物；各平台真实运行边界见 TESTING.md。

EVA SVG/数码管/充能/警戒和原交互没有重新绘制。按本轮最新确认，EVA停用竖屏重排，只保留原版横屏；手机网页竖屏给旋转提示，Android切EVA自动锁横屏、图片解除方向限制；P0移除黑色整面板投影会带来光栅边缘微小差异（非逐像素相同，量化见性能报告）。订阅外链继续停用。SLOW等仍为上游原指示语义，不虚构倍速。省电绘制频率变化不改倒计时计算精度。没有商业EVA字体、云数据或无关功能。

运行时Web直接依赖仍为 Moveable0.53.0，Gesto四个补丁与hash断言保留。新增 Capacitor7.6.10、Tauri2及原生锁定传递依赖用于打包/平台能力，测试仍用Playwright；没有迁移React/Vue/Electron。Native许可与动态库copyright在licenses/native。

## 产物与使用

全部真实版本化文件位于 `artifacts/1.1.0/` 下的 web、source、android、windows、linux；macos/STATUS.md 明确未构建。`manifest.json` 逐项给出版本、平台、CPU、最低系统、字节数、SHA-256、测试状态和源码提交；`SHA256SUMS.txt` 可直接校验。不要将工具链缓存或.private签名文件当作交付源码。

Web：`npm ci && npm run dev`，或直接给解压后的Web目录启动静态HTTP服务。PWA通过HTTPS/本机localhost安装。Android直接安装所交付APK，旧设备需足够新的WebView；Windows运行安装exe或便携exe（需WebView2）；Linux按平台说明运行AppImage或安装deb。具体构建与签名/最低要求见 PLATFORMS.md。

跨平台设置不会自动共享；在设置中导出.evabackup，在目标平台本地导入。所有原图、字体、样式、防烧屏与计时状态均本地处理。1.0回退数据不删除。没有保证软件防烧屏永不烧屏，没有把模拟器或浏览器测试说成旧手机续航实测。

最终前端摘要 b9ee82fcc696。Android额外实测包括系统文档选择器选择PNG/TTF、原生保存完整备份并本地重新导入；手机方向策略按本轮最后确认执行。
