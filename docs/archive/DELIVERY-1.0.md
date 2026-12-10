# 交付与文件变更

开发目录 `/home/ritacuk/projects/ai/eva-time`，独立分支 `feat/eva-chrono`。从不存在该目录开始克隆；未动其他 ai 项目。

## 实际文件

| 路径 | 改动 |
|---|---|
| `src/活動限界まで.html`、`README.zh-CN.md`、`README.en.md`、`LICENSE` | 上游原样保留，Git 核对无修改 |
| `.gitignore` | 追加依赖、构建、测试临时文件与交付包忽略规则 |
| `index.html` | 新入口；复用原 SVG/DOM，补显示层、图片时钟、控制按钮和抽屉；修正上游多余的闭合 div |
| `app/eva.css` | 原样提取原视觉样式；商业字体改为 local() 加系统回退，不请求缺失字体 |
| `app/eva.js` | 原计时/动画/交互；增加单一共享接口、暂停持久化、截止时间恢复、隐藏恢复、手机尺寸，停用订阅外链 |
| `app/chrono.css` | 图片时钟、编辑/展示、中文抽屉、safe area、手机重排、边界与漂移样式 |
| `app/main.js` | 本地图片、Moveable、文字/框体/背景编辑、主题切换、全屏、常亮降级、黑屏、轮播和显示调度 |
| `app/storage.js` | 配置 schema 清洗、localStorage 异常处理、IndexedDB 图片操作 |
| `app/care.js` | 有明确出处的圆周和圆盘公式、边界限制 |
| `vendor/moveable.min.js`、`vendor/provenance.json` | 锁定官方包、本地兼容补丁与原包校验值 |
| `public/icon.svg`、`icon-192.png`、`icon-512.png` | 自制简单应用图标，无外部字体/图片 |
| `manifest.webmanifest`、`sw.js` | 可安装 PWA 元数据、同源资源预缓存和断网回退 |
| `package.json`、`package-lock.json` | 只锁定 Moveable 和测试工具，原生模块，无应用框架 |
| `scripts/serve.mjs` | 本地静态 HTTP 服务，可选现有可信 TLS 证书；不是应用后端 |
| `scripts/build.mjs`、`prepare-vendor.mjs`、`notices.mjs` | 可重复生成 dist、兼容库与版权清单 |
| `scripts/package.py` | 标准库打包静态 PWA、完整源码及 SHA-256 校验 |
| `scripts/baseline.mjs`、`smoke.mjs`、`gallery.mjs`、`soak.mjs` | 基线、实际页面截图和短时资源验证 |
| `tests/care.test.mjs`、`tests/e2e/chrono.spec.js`、`playwright.config.js` | 3 项算法、24 项实际交互测试 |
| `tests/fixtures/wallpaper.png` | 原生绘制的本地渐变，仅作上传/截图测试 |
| `README.md` | 中文启动、使用、手机/PWA、数据、许可与限制 |
| `docs/BASELINE.md`、`REFERENCES.md`、`VENDOR-PATCH.md`、`TESTING.md`、`DELIVERY.md` | 检查依据、源码文件/提交、采用程度、修复、验收和交付 |
| `docs/licenses/`、`docs/reference-source/` | 完整引用版权/许可、所移植算法的源码快照 |
| `docs/*results*`、`docs/screenshots/` | 实际测试输出、资源记录、原版与构建版截图 |

## 完成范围

两个显示模式，共享倒计时/时钟状态，原版视觉与主要交互，手机独立竖屏重排，本地图片及轮播，时间对象鼠标/手指拖动、双指/四角等比例缩放，中线吸附，实时样式编辑，展示锁定，本地恢复，圆周/圆盘漂移、低亮度覆盖、闲置黑屏、全屏与常亮降级，完整离线 PWA。没有增加天气、账号、同步、AI、后台服务或遥测。

## 新依赖

- 运行时直接依赖：`moveable@0.53.0`，已本地打包；包内 Croact 等传递实现与 MIT 版权逐项列在 `licenses/Runtime-dependencies.txt`。
- 开发测试：`@playwright/test@1.61.1`；浏览器只用于开发测试。
- 临时通过 npx 使用 Prettier 格式化，没有加入运行时、package.json 或锁文件。
- 没有 React/Vue 应用、Vite、数据库服务、云依赖或 APK 工程。

## 产物

- `dist/`：可直接静态服务的完整 PWA，包括同源运行资产、版权文件和文档，解压说明为 `启动说明.txt`。
- `artifacts/eva-chrono-pwa.zip`：dist 的可部署静态包。
- `artifacts/eva-chrono-source.zip`：完整可维护源码、测试、锁文件、截图和参考记录，排除 node_modules、.git、临时报告目录与交付包自身。
- `artifacts/SHA256SUMS.txt`：两个 ZIP 的 SHA-256，供传输后核对。
- `playwright-report/index.html`：本地 HTML 浏览器报告；机器结果和稳定性采样已保留在 docs，包含于源码包。

在本机源码目录执行 `npm run dev`，打开 http://localhost:4173 。仅使用静态包时执行 `python3 -m http.server 8080` 并访问 http://localhost:8080 。手机 PWA 的 HTTPS 条件和未验证设备限制见 README 与 TESTING。
