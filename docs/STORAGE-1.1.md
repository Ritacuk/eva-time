# 1.1.0 本地数据与迁移

1.0 的 eva-chrono 数据库和 eva-chrono-settings-v1-backup 配置保留。1.1 使用 eva-chrono-v2（images 原图、media 元数据/缩略图、cache 屏幕显示缓存、fonts 字体、state 完整配置），不升级/清空旧数据库。原有每张图片会成为独立场景，并继承旧版样式；原先选中的图片、横竖布局、文字与防烧屏设置恢复。复制失败时旧数据不受影响。

配置 version=2，场景包含 imageId、background、text、date、layouts。当前场景的这些字段也投影到 localStorage 顶层，兼容上一版的可见设置与测试；持久化以 IndexedDB state 为完整来源。所有引用都在本机。复制场景共享原图，删除最后一个引用才删除原图。

导出 .evabackup 为版本化 JSON 清单加原始 Blob，避免将所有大图片转成 base64。包含 SHA-256、文件类型、大小、设置和计时状态。导入先逐个验证、解码后释放，再以单个 IndexedDB 事务写入原图、字体、场景和配置。清单、尺寸、校验或配额失败会中止，保留当前数据。备份上限 512 MB，单图 30 MB，字体单文件 10 MB/总量 32 MB。备份校验需要安全环境（HTTPS、localhost 或本地应用）。缓存与缩略图可重建，无须备份。

1.0 回退：使用 v1.0.0 构建，并将 eva-chrono-settings-v1-backup 内容恢复到 eva-chrono-settings；旧数据库从未删除。1.1 新增的场景/字体不能由 1.0 理解，回退不自动抹去它们。跨 PWA、Android、桌面存储不共享，需通过完整备份转移。
