# AlignRead（对阅）

AlignRead 是桌面 Chrome 的网页与 PDF 翻译扩展。它可以在同一页并排显示原文和译文，也可以直接在原网页或每段原文下方显示译文。扩展支持浅色和深色界面。

## 功能

- 网页双栏对照支持原文定位、联动滚动和栏宽调整。原位翻译可随时恢复原文，段落双语在每段下方显示译文。
- 选词翻译适合查询单词和短句。段落快捷键可以翻译选区涉及的完整段落。
- PDF 支持侧栏对照、独立标签页原位阅读和可搜索的译文 PDF 下载。阅读器可保留识别出的公式、图表和表格。

## 安装与部署

使用桌面 Chrome 116 或更新版本，从 Chrome 网上应用店添加扩展。安装后在浏览器工具栏打开 AlignRead。 [安装 AlignRead](https://chromewebstore.google.com/detail/alignread/eknjmgokcpffbikmkcnahgmbgcmdjihf?hl=zh-CN)

从源码运行请参阅[本地开发](docs/development.md)，打包分发和隐私政策页面的部署步骤见[部署与发布](docs/deployment.md)。

## 常用配置

1. 打开「设置 → 翻译服务」，选择一个服务并填写凭据。勾选同意发送待译文字，保存并授予域名权限。
2. 点击「测试连接」确认服务可用。要切换到新服务，点击「设为当前服务」。
3. 打开要翻译的网页，在扩展弹窗选择原文语言和译文语言，再点击所需翻译模式。默认自动检测原文语言，译为简体中文。

- [使用手册](docs/user-guide.md)
- [配置说明](docs/configuration.md)
- [翻译服务配置](docs/translation-services.md)
- [隐私政策](docs/privacy-policy.md)
- [版本记录](docs/version.md)
