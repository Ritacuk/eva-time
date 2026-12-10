# 原工程检查

检查日期：2026-10-30。克隆前 `eva-time` 不存在，没有覆盖已有修改。原仓库为 https://gitee.com/AmadeusC204/eva-ui-pannel ，提交 `347d799973d47dfa86bbd0712e65479ce0effa32`，开发分支 `feat/eva-chrono`。

原工程只有 `src/活動限界まで.html` 一个入口，1833 行，内联 CSS/SVG/JS，没有 package.json、服务器或构建步骤。原 README 两种语言和原 LICENSE 均已阅读并原样保留。原页面可以静态服务或双击；新增模块/PWA 需 HTTP(S)。

已用真实 Chromium 在 1366×768、390×844、844×390 打开原页面；操作 INTERNAL、EXTERNAL、电源和标题小方块，验证开机、厘秒倒计时、24/12 小时切换、键盘 Enter 与关机。截图在 `screenshots/baseline/`，机器结果在 `baseline-results.json`。没有借代码审查替代这些操作。原页面会请求缺失商业字体并返回 404，是上游已有问题，新增入口改为 `local()` 字体后不再请求该资源。

原有倒计时以 `performance.now()` 截止时间和 rAF 渲染，不是逐秒累减。模式切到时钟时会冻结倒计时，切回继续；EXTERNAL 会重置。原有 SLOW / NORMAL / RACING / STOP 的 handler 只调用 `setActiveBar`，改变指示条，没有倍速或暂停计算。本项目原样保留这组指示交互；额外的「暂停/恢复」在设置抽屉中，未为原按钮编造倍速数值。

原版还带 EOE/ROE 配色与獣化动画，均保留。原 SUBSCRIBE 面板外观保留，但打开 bilibili 的在线动作已停用，以满足本地时钟范围；ROE 下獣化交互与 Escape 仍可用。

许可证证据有冲突：`README.zh-CN.md` / `README.en.md` 声明 MIT © 2026，而仓库 `LICENSE` 实际全文是 AGPL-3.0。不能据此替作者裁决授权。交付保留两份证据和完整源码，保守遵循现存 LICENSE 的源码交付要求，不把该衍生项目重新宣称为 MIT，也不声称已解决争议。对外分发前应向原作者确认。没有打包未提供的 EVA Matisse 商业字体。
