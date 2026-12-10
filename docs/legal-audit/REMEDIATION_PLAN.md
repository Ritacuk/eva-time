# REMEDIATION_PLAN.md — 最小整改清单

审计日期：2026-10-31 · 每项给出：文件、动作、成本、解锁的发布场景。
**本清单仅为建议，未做任何实际修改**；执行前需仓库所有者确认。

## 风险汇总

| 等级 | 数量 | 编号 |
|---|---|---|
| **P0（发布阻塞）** | **1** | R-A |
| **P1（发布前应整改）** | **4** | R1, R2, R3, R4 |
| P2（可改善） | 4 | R5, R6, R7, R8 |
| INFO（合规，无需整改） | 多项 | 见各报告 |

---

## P0

### R-A · 公开发行二进制前必须提供对应源码（AGPL §6）
- **缺口**：当前 GitHub 仓库为 Private；百度网盘发行目录无源码包 → 对外公开分享安装包时，接收者无法获得 AGPL 要求的完整对应源码（应用 JS 源码虽内嵌，但构建脚本/构建说明未随发行物提供，不足以满足严格标准）。
- **最小方案（三选一，推荐 A+B 并用）**：
  - A. 将 GitHub 仓库切 Public（源码义务最干净的履行方式；零构建成本）；
  - B. 在每个发行目录（GitHub Release / 网盘 v1.1.x）放置 `source.zip`——项目已具备可复现能力（1.1.0 源码包曾生成并校验过，22,000,684 B / 1028 文件），重新用同一提交生成即可；
  - C. 产物内"关于"页提供长期有效源码链接。
- **涉及**：发行流程/发布文档；不改代码。
- **解锁**：场景 C、D（公开安装包）。

## P1

### R1 · 清除仓内残留的 MIT 自我声明（与自身 LICENSE 矛盾）
- **文件**：`README.zh-CN.md:100-104`、`README.en.md:100-104`（"界面代码：MIT © 2026" / "Interface code: MIT © 2026"）。
- **动作**：改写为如"界面代码源自 EVA-UI-Pannel（上游 README 声明 MIT、LICENSE 为 AGPL-3.0，冲突未由作者澄清）；本仓库按上游 LICENSE 文件以 AGPL-3.0 提供，详见 LICENSE 与 docs/legal-audit/"。保留 EVA Matisse 版权警示原文。
- **成本**：10 分钟。**说明**：上游 README 原文在 `upstream/eva-ui-pannel/` 与 `src/` 中原样保留，不受影响；本仓库自己的 README 不应重复一个与自身 LICENSE 矛盾的声明。

### R2 · 增加非官方粉丝作品免责声明（Khara 指南"不得被误认官方"）
- **文件**：① `README.md` 首屏（中英双语各一段）；② 应用设置/关于处（可下一版本随包更新，非代码阻塞项）。
- **内容要点**：本项目为非官方粉丝作品，与 Khara／『新世纪福音战士』权利方无任何关联；"EVA"及相关名称的权利归其权利人；本作品不使用任何官方图像、音频或标志；依 Khara 粉丝创作指南无偿发布。
- **成本**：20 分钟。

### R3 · 补 package.json `license` 字段
- **文件**：`package.json` → `"license": "AGPL-3.0-only"`（或 `-or-later`，与 LICENSE 首行表述一致；建议 `-or-later` 以匹配标准头，如 LICENSE 未指定"or later"则用 `-only` 并同步确认）。
- **成本**：2 分钟。

### R4 · Linux 包内补应用自身版权文件
- **文件/产物**：DEB 增加 `usr/share/doc/eva-chrono/copyright`（含 AGPL 声明 + 上游版权 + 字体警示）；AppImage 的 `usr/share/doc/eva-chrono/` 同样放置；Windows 可选在安装目录放 `LICENSE.txt`。
- **成本**：构建脚本 `scripts/package.py` / tauri 配置加若干行；**需一次重新打包**（下一版本执行即可，非本次标签热修）。

## P2

### R5 · 澄清上游基点版本口径
- `README.md:68` 已写上游快照保存；建议补一句"基于上游 347d799（2026-10），上游最新为 f9e053a，更新流程见 docs/UPSTREAM.md"。成本 5 分钟。

### R6 · 主要源文件加 AGPL 声明头（SPDX）
- 对 `app/`、`scripts/` 关键文件加 `// SPDX-License-Identifier: AGPL-3.0-only` + 版权行；或至少在 `docs/` 中说明"整个仓库适用 AGPL-3.0"。成本 30–60 分钟（可选，AGPL 不强制逐文件头）。

### R7 · DEB 桌面文件命名
- `usr/share/applications/Chrono.desktop` → `eva-chrono.desktop`（与包名一致，避免与其他 Chrono 桌面项冲突）。需下次打包。

### R8 · 公开仓库时的标签说明
- 若切 Public，在 Release/README 附上游链接与冲突说明链接（docs/legal-audit/），体现善意披露。

## 明确不建议做的"整改"

- ❌ 不要把 LICENSE 改成 MIT（除非上游作者书面确认其为 MIT 且授权你如此处理）。
- ❌ 不要把商业字体 EVA Matisse 打进任何发行物（当前 local() 方案是正确答案）。
- ❌ 不要为"规避 SmartScreen"购买证书当作合规前提（它是体验与信任问题，不是法律前置）。
- ❌ 不要发布 npm 包（无消费场景，徒增许可与维护面）。

## 执行顺序建议

1. 先做 R1–R3（纯文档/元数据，10–30 分钟）→ 解锁"GitHub Public 源码"。
2. 再做 R-A（源码随行方案）→ 解锁"公开安装包"。
3. R4/R7 并入下一次版本打包；R2 的应用内部分同样随下一版。
4. 全程不动 `v1.1.0` 标签：文档级整改若需提交，走新提交；发行物若重建，建议升 `v1.1.1` 而非移动旧标签。
