# 实测与验收报告

2026-10-30，Linux，Playwright 1.61.1 / Chromium 149.0.7827.55，浏览器时区 Asia/Shanghai。最终核心浏览器测试针对实际构建目录 `dist/`（4174 端口），不是静态效果图或仅代码检查。

结果：**24 项浏览器测试通过，0 失败、0 跳过；3 项算法测试通过。** 浏览器测试用时约 43.0 秒。机器结果见 [test-results.json](test-results.json)，算法输出见 [unit-test-results.txt](unit-test-results.txt)。测试源码在 `tests/e2e/chrono.spec.js` 与 `tests/care.test.mjs`。

## 验收覆盖

| 场景 | 实际验证方式与结果 |
|---|---|
| 原版开机、充能、电源、时钟切换 | 真实打开、检查 mask 过渡终值，Tab/Enter 风格键盘激活小方块，检查 0→1→2→0 状态与 pw |
| INTERNAL / EXTERNAL、备用、速度指示 | 真实键盘激活；指示条和备用状态正确；原按钮未被误用成主题切换 |
| EOE/ROE、獣化、Escape | 真实激活与退出，状态 class 正确；桌面截图人工查看 |
| 倒计时、警戒、归零 | 真实启动短倒计时，检查最后 7 秒 danger 与结束 zero，截图危险状态；切回时钟停止倒计时闪烁；归零后改下一轮时长、重载仍归零且保持红色 |
| 主题切换共享状态 | 运行中点击 EVA/图片切换，剩余量继续减少、截止时间连续；暂停后重载仍暂停，恢复正常；从时钟页恢复也同步 EVA 的显示 class |
| 原小方块的冻结语义 | 倒计时切到 24/12 时钟会冻结，切回继续；单纯更换 EVA/图片主题不冻结 |
| 配置修改不打断当轮 | 运行中把下一轮改成 5 秒，当轮与重载后的剩余量不被截短；重新开始才用新时长 |
| 图片添加、更换、删除、重载 | 真实 file chooser / setInputFiles 上传 PNG，IndexedDB 恢复，缩略图和背景正常；移除仅安全来源可用的 randomUUID 后仍能导入，适应普通 HTTP 预览 |
| 背景编辑 | 实际操作铺满/完整/裁剪选项、位置、缩放；分别检查 opacity、brightness、blur CSS 值 |
| 时间样式 | 真实表单修改字体、大小、颜色、透明度和框体外观；重载后仍保留；极大字号与 12H AM/PM 均能容纳 |
| 鼠标拖动与边角缩放 | Playwright 原生鼠标按下/移动/抬起，实际矩形位置与大小改变，保存后恢复 |
| 手指拖动与双指缩放 | Chromium CDP Input.dispatchTouchEvent 发真实多点触摸流，移动有效；双指由原库 scale 事件缩小，不是直接调用应用坐标函数 |
| 展示锁定/编辑 | 完成后再拖动不改变保存位置；选中显示四角，展示隐藏；支持方向键及 Shift 微调 |
| 对齐与可找回 | 移动到边界仍在屏内；恢复居中、横竖切换布局有效；Moveable 中线吸附启用 |
| 防烧屏 | 加速时钟推进采样，EVA 整体/时间框偏移有变化且不出边界；编辑/关闭漂移立即归位，保存布局未被漂移写入 |
| 黑屏、低亮度 | 检查独立覆盖层，推进至闲置黑屏，实际点击唤醒；这是网页覆盖层 |
| 全屏和 API 缺失 | Chromium 桌面实际进入/退出 Fullscreen；移除 Fullscreen/Wake Lock 后显示降级提示，无崩溃 |
| 轮播 | 两张本地图片，实际等待约 10 秒验证切换，未靠直接改当前图片 ID 代替 |
| 手机/桌面布局 | 375×812、390×844、844×390、1366×768、1920×1080；检查根 scrollWidth、面板/时间框/按钮边界、数字高度、竖屏按钮间无重叠，保存截图 |
| 离线 | 等 Service Worker 控制页面后，浏览器 context.setOffline(true)，实际 reload，图片、时钟、Moveable 均可继续使用 |
| 异常存储 | 注入损坏 JSON/错误类型、QuotaExceededError、拒绝 IndexedDB，页面继续启动并能切换/编辑，安全降级 |
| 无外部服务 | 真实监听浏览器 request/response/console，正常编辑切换链路无外站请求、HTTP 失败或控制台错误 |
| 隐藏的 EVA 动画 | 真实代理 canvas fillRect 计数：獣化在图片模式停止绘制，回 EVA 后继续；到点归零返回时数码管确认为 0 |
| 循环与资源 | 20 轮主题来回切换及编辑器开关，GC 后 DOM、监听器无增加，定时器未持续增长，详见下表 |
| 长时校时 | 加速推进 48 小时，时钟持续校正；注入 visibilitychange 隐藏/恢复并推进截止时间，倒计时立即追赶并归零 |

visibilitychange 测试通过受控可见性属性和真实事件触发；48 小时是 Playwright 加速时钟，**不是连续运行 48 小时的物理设备测试**。

## 资源采样

最终 20 轮循环测试，Chrome CDP + 主动 GC：

| 指标 | 前 | 后 |
|---|---:|---:|
| DOM 节点 | 3136 | 3136 |
| JS 事件监听器 | 139 | 139 |
| 活跃 setTimeout（注入计数） | 2 | 1 |
| JS 堆 usedSize | 3,290,688 B | 3,837,980 B |

堆的一次性约 0.52 MiB 变化不等同于内存泄漏或多日稳定性证明；DOM、监听器与定时器未按切换次数增长。原 UMD Gesto 漏解绑被实际定位并修复，详见 [VENDOR-PATCH.md](VENDOR-PATCH.md)。

另做 **60.183 秒真实时间**空闲采样，图片时钟与 EVA 时钟各约半分钟，记录在 [soak-results.json](soak-results.json)。监听器始终 136；最后 20 秒 GC 后 JS 堆为 2,956,980–2,957,076 B；切 EVA 后节点 1742 并保持。期间主线程 TaskDuration 增约 0.162 秒、ScriptDuration 约 0.016 秒，无 pageerror。它只代表此环境短时无头浏览器的主线程采样，不是手机 CPU/GPU、耗电或 OLED 风险测量。

## 截图

| 关键界面 | 文件 |
|---|---|
| EVA 桌面 | [eva-desktop.png](screenshots/chrono/eva-desktop.png) |
| EVA 手机竖屏 | [eva-portrait.png](screenshots/chrono/eva-portrait.png) |
| EVA 手机横屏 | [eva-landscape.png](screenshots/chrono/eva-landscape.png) |
| EVA 警戒 | [eva-danger.png](screenshots/chrono/eva-danger.png) |
| 图片时钟展示 | [photo-display.png](screenshots/chrono/photo-display.png) |
| 图片编辑手柄 | [photo-edit-handles.png](screenshots/chrono/photo-edit-handles.png) |
| 图片样式抽屉 | [photo-editor.png](screenshots/chrono/photo-editor.png) |
| 设置面板 | [settings.png](screenshots/chrono/settings.png) |

这些关键截图从真实运行的构建版生成。图片模式截图用测试脚本生成的本地渐变 PNG，经过实际文件导入；没有远程图片，没有将该图片作为默认应用背景。另有五种视口的自动测试截图。上游基线在 `screenshots/baseline/`，原始检查见 [BASELINE.md](BASELINE.md)。

## 已知限制 / 未验证

- 未做 Android/iPhone 真机安装、横竖切换地址栏、安全区物理显示验证；代表视口和原生触摸流通过浏览器模拟。Firefox、Safari/WebKit 尚未运行测试。
- 未验证几天或几个月连续物理运行，更不能证明 OLED 不会烧屏。只有软件风险缓解。
- Fullscreen、Wake Lock 与 PWA 安装受浏览器、系统、省电模式和可信 HTTPS/localhost 约束。未承诺系统拒绝时仍能常亮。
- 黑色覆盖不是真正息屏，也不直接改变硬件亮度；网页不能接管 Android 充电屏保、系统锁屏或后台唤醒。
- 手机在局域网 HTTP 访问电脑时可预览，但需要可信 HTTPS 才能验证该手机上的安装/离线 API。未搭建公网服务或代办证书。
- 30 MB 单张图片上限；解码不支持或配额不足会提示。数据受来源隔离，清除浏览器数据会丢失。没有云备份或同步。
- 倒计时用 epoch 截止时间，设备系统时钟被大幅手动更改会影响当轮；应用关闭期间没有后台脚本/报警/唤醒承诺。
- 没有打包商业 EVA Matisse，使用系统替代字体；自行合法安装的本机字体能由 local() 读取，但未验证所有平台的字体名称匹配。
- 原 SLOW/NORMAL/RACING/STOP 本来只切指示条；本项目保留原行为，不宣称有不存在的倍速。新增明确暂停位于设置。
- 保留原版桌面装甲/SVG，竖屏确实重新排布、拉伸复用装甲 SVG、给数字保留黑色底与大触摸小方块、适配充能裁切；横屏电源框稍增高，漂移时面板略缩以预留边界。这些是与原版的明确差异。
- 原订阅框装饰保留，外链行为停用；ROE 下獣化操作保留。README MIT 与 LICENSE AGPL-3.0 冲突仍待作者澄清。
- 没有构建 APK。交付完整网页源码与静态 PWA 包。

## 重现

```bash
npm ci
npx playwright install chromium
npm test
npm run test:e2e
npm run build
```

如需复现本次对产物的测试，先在一个终端执行 `node scripts/serve.mjs dist --port 4174`，另一个终端执行：

```bash
EVA_TEST_EXTERNAL=1 EVA_TEST_DIST=1 EVA_TEST_PORT=4174 npm run test:e2e
EVA_GALLERY_URL=http://localhost:4174 node scripts/gallery.mjs
node scripts/soak.mjs
```

`EVA_TEST_EXTERNAL=1` 使用已启动的服务器，避免测试工具在当前代理环境中的自动服务探测问题。应用自身在浏览器中与离线状态运行的测试均实际完成。
