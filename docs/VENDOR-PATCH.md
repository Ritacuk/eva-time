# Moveable 本地兼容修复

实际使用原生 JavaScript `moveable@0.53.0` 的官方 UMD 包；应用没有 React/Vue 依赖入口或构建框架。包内部自带 Croact 和 Moveable 公共实现，其传递依赖在锁文件和许可证清单中列出。

真实双指触摸测试发现，所下载的 UMD 内嵌 Gesto 1.19.4 的 `onDragStart` 存在两个明确错误（与 `node_modules/gesto/src/Gesto.ts` 一致）：

```diff
- const isDragAPI = e.type.indexOf("drag") >= -1;
+ const isDragAPI = e.type.indexOf("drag") >= 0;
- this._isDragAPI = true;
+ this._isDragAPI = isDragAPI;
```

原判断对 `touchstart` 恒为真，第二个触点到达时提前返回，无法进入库自己的 `onPinchStart`。修复后复用原库的 pinch → scale 逻辑，没有另写拖动/缩放算法。

另发现 `Gesto.unset()` 只移除 `mousedown` / `touchstart`，漏掉构造时添加的 `_passCallback`：

```diff
  removeEvent(target, "mousedown", this.onDragStart);
+ removeEvent(target, "mousemove", this._passCallback);
  removeEvent(target, "touchstart", this.onDragStart);
+ removeEvent(target, "touchmove", this._passCallback);
```

应用本身也只创建一个 Moveable，展示时隐藏控制框并拒绝 dragStart / scaleStart，避免每次打开编辑器都创建实例或更换 target。

`scripts/prepare-vendor.mjs` 对锁定的官方压缩包做以上四处确定性替换，检查每个替换点必须唯一，保留原版权头，移除已不适用的 sourcemap 注释。`vendor/provenance.json` 记录原包 SHA-256；`npm run build` 会重新生成。未修改 npm 缓存与 node_modules。升级依赖需重新检查这些位置和真实多点触摸测试。

修复文件仍保留 MIT 上游授权，完整运行时版权见 `docs/licenses/Runtime-dependencies.txt`。
