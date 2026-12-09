# 本地开发

在 WSL Ubuntu 中运行命令，在桌面 Chrome 116 或更新版本中加载扩展。开发需要 Git、Node.js 22（至少 22.13）和 npm。下面用 nvm 安装项目指定的 Node.js 版本。 [nvm 安装说明](https://github.com/nvm-sh/nvm#installing-and-updating) · [Node.js 版本文件](../alignread-extension/.nvmrc)

## 启动

1. 在 WSL 获取源码并安装依赖。已有仓库时，直接进入它的 `alignread-extension/` 目录即可。

   ```bash
   git clone https://github.com/zhomboin/align-read.git
   cd align-read/alignread-extension
   nvm install
   nvm use
   npm ci
   ```

2. 在扩展目录做类型检查和构建。用 `realpath` 查看构建目录的完整位置。

   ```bash
   npm run check
   npm run build
   realpath .output/chrome-mv3
   ```

3. 在 Chrome 打开 `chrome://extensions`，开启「开发者模式」，选择「加载已解压的扩展程序」。选择上一步得到的目录。使用 Windows Chrome 时，在文件选择器中从 `\\wsl.localhost\Ubuntu` 进入 WSL 的构建目录。
4. 按[翻译服务配置](translation-services.md)在扩展中配置测试服务。每次修改后重新运行 `npm run build`，在扩展管理页点击「重新加载」，然后刷新用于测试的网页。

## 定向验证

在扩展目录先执行 `npm run check` 和 `npm run build`，再依改动范围选用下表中的命令。浏览器测试默认使用 PATH 中的 `chromium`。如果使用其他 Linux Chromium 或 Chrome，把 `CHROMIUM_BIN` 设为该程序的绝对路径，例如 `CHROMIUM_BIN='<Linux 浏览器程序的绝对路径>' npm run test:settings`。这些测试使用模拟翻译响应，无需 API 凭据。

| 改动范围 | 命令 |
| --- | --- |
| 设置、服务配置与连接 | `npm run test:settings` |
| 选词翻译 | `npm run test:selection` |
| 双栏布局、正文提取和网页控制 | `npm run test:layout` |
| 原位翻译、段落双语及句子定位 | `npm run test:replace` |
| 动态页面和站内导航 | `npm run test:spa` |
| PDF 阅读、预译与导出 | `npm run test:pdf` |

需要手动验证时，可以在扩展目录启动测试页面。把下方的端口占位符换成一个可用端口。

```bash
python3 -m http.server '<本地测试端口>' --bind localhost --directory tests/fixtures
```

在 Chrome 打开 `http://localhost:<本地测试端口>/`，检查开启翻译、定位原文和关闭后恢复网页。结束后按 Ctrl+C 停止测试服务。

在专用分支开发和提交，通过 PR 合入 `main`。PR 和主分支上的 GitHub Actions 会运行类型检查、构建、全量浏览器回归和 ZIP 完整性检查。 [回归工作流](../.github/workflows/regression.yml) · [部署与发布](deployment.md)
