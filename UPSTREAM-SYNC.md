# EVA-Time 上游同步指南（UPSTREAM-SYNC）

本文档说明如何长期、低成本、安全地跟踪并同步原型项目 [EVA-UI-Pannel](https://gitee.com/AmadeusC204/eva-ui-pannel) 的上游更新，使后续开发者或 AI Agent 无需重新分析整个工程即可继续维护。

---

## 1. 目录与版本锁定结构

- `upstream/eva-ui-pannel/`：**未经本项目修改的上游正式版本原始源码快照**（含 `src/`、`LICENSE`、`README*.md`、`image/` 与 `lock.json`）。
- `UPSTREAM-LOCK.json`：根目录权威版本锁，分别记录：
  - `stableVersion` / `stableCommit` / `stableCommitDate`：当前锁定的上游正式稳定版本。
  - `files`：快照内全部关键源文件的 SHA-256 校验值。
  - `extraCommits`：从上游 `main` 选择性引入的未发布补丁提交（与正式版严格区分）。
  - `adoptedFeatures` / `notAdoptedFeatures`：已引入与明确不引入的功能及理由。
  - `adapterFiles`：EVA-Time 自身适配层涉及的关键文件。
- `app/eva/`、`app/core/time-engine.js`、`app/main.js`：EVA-Time 自身适配层与独有功能，**严禁被上游脚本直接覆盖**。

---

## 2. 检查上游更新（只读）

```bash
npm run upstream:check
```

该命令执行 `node scripts/upstream/check.mjs --fetch`，行为严格只读：
1. 校验本地 `upstream/eva-ui-pannel/` 全部文件与 `UPSTREAM-LOCK.json` SHA-256 是否一致。
2. 从上游 Gitee 仓库拉取最新 Tags 与 `origin/main` 至 `.toolchain/upstream/repo`（不触碰当前 Git 分支与生产代码）。
3. 若网络不可用，明确输出 `NETWORK_OR_GIT_FETCH_FAILED` 并以退出码 `2` 失败，**绝不误报已是最新**。
4. 对比锁定版本与上游最新稳定 Tag / `main HEAD`，列出新增 Commit、变化文件，自动标记是否影响 `stateMachine`、`configFormat`、`visuals`、`compatibility`。
5. 生成可读报告 [docs/upstream/check.json](docs/upstream/check.json) 与源码差异 [docs/upstream/candidate.diff](docs/upstream/candidate.diff)。

本地离线完整性校验（不联网）：
```bash
node scripts/upstream/check.mjs
```

---

## 3. 确定版本差异与三方移植流程

发现上游有新正式版本（或必要 Bugfix）时，按以下步骤执行：

1. **建立保护分支与恢复点**：
   ```bash
   git tag backup/pre-upstream-sync-$(date +%Y%m%d) HEAD
   git checkout -b feat/upstream-sync-<version>
   ```
2. **阅读真实 Diff**（查看 `docs/upstream/candidate.diff` 及上游新 Tag 源码），建立三方差异清单：
   - **A**：当前 `upstream/eva-ui-pannel/` 锁定快照
   - **B**：上游新稳定版本源码
   - **C**：EVA-Time 当前 `app/` 实现
3. **更新原始源码快照**：
   ```bash
   rm -rf upstream/eva-ui-pannel/src upstream/eva-ui-pannel/image
   git -C .toolchain/upstream/repo archive <NEW_TAG_OR_COMMIT> LICENSE README.md README.en.md image src | tar -x -C upstream/eva-ui-pannel
   ```
4. **更新 `UPSTREAM-LOCK.json` 与 `upstream/eva-ui-pannel/lock.json`**：
   重新计算 `upstream/eva-ui-pannel/src/` 下各文件 SHA-256，更新版本号、完整 Commit SHA、`extraCommits` 与功能清单。
5. **刷新 EVA 视图 DOM 与 CSS**：
   ```bash
   node scripts/upstream/refresh-view.mjs
   ```
   该脚本会先校验快照哈希与 DOM ID 契约，随后仅更新 `app/eva.css`（自动将商业字体 URL 替换为 `local()` 回退）和 `index.html` 中 `<!-- EVA-UPSTREAM:BEGIN -->` 与 `<!-- EVA-UPSTREAM:END -->` 之间的面板标记，**不会触碰计时核心、图片时钟、存储、备份或平台适配代码**。
6. **移植状态机与交互变化至适配层**：
   - 计时核心 `app/core/time-engine.js` 保持为**唯一计时源**，严禁引入第二个独立倒计时循环。
   - 状态机映射与特效更新至 `app/eva/adapter.js`。
   - 有实际意义的新配置整合至 `app/core/scenes.js`、`app/core/backup.js` 与 `app/main.js` 统一设置抽屉（不建立第二套设置系统、不劫持标准 `Tab` 焦点导航）。

---

## 4. 运行验证与视觉回归

```bash
# 1. 单元测试（计时核心、格式、防烧屏、上游契约）
npm test

# 2. 全量 Playwright E2E 回归
npm run test:e2e

# 3. 上游 vs EVA-Time 视觉回归对比
node scripts/upstream/visual-regression.mjs

# 4. 生产构建（自动刷新 Service Worker 缓存版本）
npm run build
```

---

## 5. 版本回滚

如同步后发现严重回归，可随时恢复至同步前基线：

```bash
# 方式一：切回原主分支
git checkout public-main

# 方式二：重置至同步前安全标签
git reset --hard backup/pre-upstream-sync-<YYYYMMDD>
```
