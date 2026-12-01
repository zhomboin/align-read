# 项目进度

## 当前状态

- **统一视觉与深色模式**：弹窗、设置页、双栏译文栏、原位浮条、选词卡片、段落译文与 PDF 阅读器共用一套浅色 / 深色配色变量与扁平控件体系；网页注入界面自动匹配深色背景站点。 [界面变量](../alignread-extension/src/shared/tokens.css) · [页面主题检测](../alignread-extension/src/shared/page-theme.ts)
- **工具栏弹窗与全局快捷键**：弹窗顶部一键开启或切换「双栏对照」「原位翻译」「段落双语」，运行中突出暂停、重试与关闭操作；支持 `Alt+D` 与 `Alt+S` 全局快捷键。 [弹窗实现](../alignread-extension/entrypoints/popup/main.tsx) · [使用说明](../README.md#配置翻译和开始使用)
- **设置页与服务管理**：采用顶部标签导航（翻译服务、阅读偏好、PDF 阅读、快捷键、站点与缓存）与 12 项服务状态列表，提供首次三步配置引导、即时偏好保存、域名格式校验及统一的危险操作确认弹窗。 [设置页实现](../alignread-extension/entrypoints/options/main.tsx) · [服务配置](translation-services.md)
- **网页对照、原位与段落双语**：双栏译文栏采用单行紧凑工具栏、完成后自动收起进度条、可见分隔条拖动手柄、跟随原文正文字号，并支持译文段落方向键漫游焦点与单句定位；支持 SPA 动态增量更新与 30 秒无进展超时重试。 [双栏面板](../alignread-extension/src/reader/ui/reader-panel.tsx) · [架构说明](architecture.md)
- **选词与段落快捷键翻译**：选词卡片支持卡片内文字自由拖选与复制按钮即时反馈；段落翻译支持单按 `Ctrl` 或自定义快捷键逐段展示译文。 [选词卡片](../alignread-extension/src/selection/panel.ts) · [回归覆盖](test-plan.md)
- **论文与 PDF 阅读导出**：支持当前标签页侧边栏连续对照、独立标签页原位查看与整份可搜索译文 PDF 下载，保留公式、矩阵、横线表格与图表。 [本地开发](development.md) · [商店发布指南](chrome-web-store.md)

## 后续规划

- 推进 PDF 原译段落联动定位、个人术语表及细粒度站点规则。 [版本记录](version.md)
- 发布新版本前按上架指南同步商店安装包、截图与公开隐私政策页面。 [商店发布指南](chrome-web-store.md) · [验收计划](test-plan.md)
