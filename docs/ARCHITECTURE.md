# 1.1.0 维护边界

- `upstream/eva-ui-pannel/`：锁定 347d799 原始 HTML、README、LICENSE 与摘要。原始 src 文件也保留。
- `app/eva/adapter.js`：原数码管几何、按钮、键盘和动画；只消费共享 clock 的 snapshot/subscribe，输出原命令。可 dispose 清除监听、帧与视觉计时器。`app/eva.js` 仅组装一个实例并保留旧 facade。
- `app/core/time-engine.js`：纯数据截止时间、供电、暂停、原小方块冻结语义、状态恢复。与 EVA 的类名、SVG、尺寸无关。计算与视觉刷新分离。
- `app/core/scenes.js / media.js / fonts.js / format.js / backup.js / db.js / power.js`：独立场景、受限图片/字体资源、本地格式、事务备份与实际帧采样。没有后端或插件系统。
- `app/main.js`：现有 DOM 与单个 Moveable 编辑器的组装、中文抽屉和两个视图。继续复用 1.0 的编辑/边界/漂移逻辑，没有换框架。
- `app/platform/`：Web/PWA、Android 和 Tauri 的少量差异；原生项目只承担窗口、常亮、全屏、返回和保存文件。三者使用同一份 `dist-native` 前端，不维护多套业务代码。

EVA 静态时钟按秒对齐，倒计时以 rAF 按 60/30Hz 绘制百分秒；核心不会用高频 interval 累减时间。图片倒计时 30/15Hz 绘制，数值仍按同一绝对截止时间计算。隐藏页面停止视觉刷新；切回 EVA 清理图片 URL 和无用字体；黑屏覆盖暂停绘制，但不改变截止时间。图片只解码当前场景，标准最多两张 URL（过渡旧图），省电一张，不预解码下一张原图。

原图与显示缓存分开，缩略图可见时才加载。显示缓存最多三项；画布用完缩到 1×1、ImageBitmap.close、旧 Blob URL revoke。字体只注册当前时间/日期和编辑预览需要的 FontFace，移走和删除时从 document.fonts 移除。备份采用 Blob 分块文件而非全量 base64；原生保存时用 512KB IPC 分块。

更新流程及接口初筛见 [UPSTREAM.md](UPSTREAM.md)。新上游只在候选目录比较，接口不符失败退出，任何情况下都不自动覆盖或合并自有代码。Moveable/Gesto 四个补丁仍以构建断言保护。
