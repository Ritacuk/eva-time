# 更新 EVA 上游

锁定原仓库的单文件快照在 upstream/eva-ui-pannel，包含提交号、SHA-256、README 与完整 LICENSE。采用普通 vendor 目录，因为上游实际只有一个 HTML，submodule/subtree 会增加使用和迁移成本，而不是减少适配工作。

app/core/time-engine.js 只处理时间状态与截止时间，不读取 EVA CSS/DOM。app/eva/adapter.js 负责原数码管、按钮、视觉 class、颜色和动画生命周期；app/eva.js 是实例入口。main.js 使用核心 engine，只有 fitPanel/setVisualActive 等视图操作交给适配器。window.EVA 是现有测试与调试的兼容 facade，contractVersion=1。

最小适配要求 REQUIRED_IDS 与命令语义，测试在原版键盘、开机、最后七秒、时钟/倒计时冻结、供电和獣化之外，还验证核心独立状态。dispose 会取消视觉帧、时钟绘制计时器与电源序列，AbortController 清除视图监听，解除核心订阅；核心截止时间不因卸载视图丢失。

更新流程：

1. `node scripts/upstream/check.mjs --fetch` 只在 .toolchain/upstream 获取候选，生成 docs/upstream/check.json 和 candidate.diff，不改应用代码、不自动合并。
2. 阅读差异及许可证变化；缺少契约 ID 或锁定文件摘要被改会返回失败码，必须先修复适配。
3. 新建升级分支，将确认后的原始文件复制到 vendor 快照并记录真实提交与摘要。不可让下载脚本直接覆盖 Chrono 自有模块。
4. `node scripts/upstream/refresh-view.mjs` 只重建标记边界内的 EVA DOM 与 app/eva.css；本机字体回退与多余闭合 div 是独立的最小提取补丁，手机适配/性能覆盖在 chrono.css。
5. `npm test`、`npm run test:e2e`，运行性能采样和截图脚本，与 docs/screenshots/ 基线比较；检查开机、键盘、供电、警戒、归零与颜色/獣化。
6. 只有人工检查和回归通过后才提交/合并升级。ID 形状一致只是初筛，绝不是自动认定行为兼容。

上游 README MIT 与 LICENSE AGPL-3.0 的冲突仍原样记录，没有因目录拆分自行改变许可。Moveable 另有锁定补丁，更新 EVA 不触碰它。
