# 部署与发布

扩展以 ZIP 包交付到 Chrome 网上应用店。服务器用于托管公开隐私政策页面。

## 生成扩展包

1. 确保用于发布的提交通过 GitHub Actions 全量回归。确认 [package.json](../alignread-extension/package.json) 的版本号高于网上应用店已发布的版本。 [回归工作流](../.github/workflows/regression.yml)
2. 在 WSL 的项目根目录运行以下命令。需要 nvm、Node.js、npm 及 `unzip`。核对包内的 `manifest.json` 与计划发布的版本一致，并保存 ZIP 的 SHA-256 值。

   ```bash
   cd alignread-extension
   nvm use
   npm ci
   npm run check
   npm run build
   npm run zip
   extension_version="$(node -p 'require("./package.json").version')"
   extension_zip=".output/alignread-extension-${extension_version}-chrome.zip"
   unzip -t "$extension_zip"
   unzip -p "$extension_zip" manifest.json
   sha256sum "$extension_zip"
   ```

3. 按[本地开发](development.md#启动)中的步骤将这次生产构建加载到 Chrome，检查设置页、网页翻译和 PDF 阅读，确认表现与送审资料一致。

## 部署隐私政策页面

1. 准备一个可以公开访问的 HTTPS 静态站点。将政策域名解析到服务器，配置 Nginx 站点的域名、静态文件根目录和覆盖该域名的 TLS 证书。用于上传的 SSH 账号需要能写入静态文件目录。 [Nginx HTTPS 配置](https://nginx.org/en/docs/http/configuring_https_servers.html)
2. 在 WSL 项目根目录上传静态页面。将账号、主机和站点根目录占位符换成部署环境的值。

   ```bash
   scp docs/store/privacy-policy.html '<SSH 用户>@<SSH 主机>:<站点根目录>/privacy-policy.html'
   ```

3. 如调整了 Nginx 配置，先通过 SSH 登录服务器，再验证配置并重新加载。只更新静态文件时可直接验证页面。

   ```bash
   ssh '<SSH 用户>@<SSH 主机>'
   ```

   登录后在服务器上执行下面的命令。检查通过后才会重新加载配置。

   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```
4. 将验证命令中的网址换成部署后的公开政策地址。确认最终状态为 200、媒体类型为 `text/html`，然后在 Chrome 无痕窗口打开该网址核对完整正文。 [隐私政策正文](privacy-policy.md)

   ```bash
   curl --fail --silent --show-error --location --max-time 20 --output /dev/null \
     --write-out '%{http_code} %{content_type}\n%{url_effective}\n' \
     'https://<公开政策域名>/privacy-policy.html'
   ```

## 上传与送审

1. 登录 Chrome 网上应用店开发者后台，从现有 AlignRead 条目进入「软件包（Package）」，上传已验证的 ZIP。 [开发者后台](https://chrome.google.com/webstore/devconsole) · [更新条目](https://developer.chrome.com/docs/webstore/update)
2. 在「商店详情（Store listing）」核对简体中文描述和宣传素材。在「隐私（Privacy）」中更新权限用途和数据申报，填写上一步验证的公开隐私政策地址。 [商店展示资料](chrome-web-store.md) · [隐私申报说明](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
3. 核对发布地区和可见性。若审核需要凭据或专用操作步骤，在开发者后台的「测试说明（Test instructions）」填写。 [审核测试说明](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions)
4. 提交审核。需要自行决定上线时间时，关闭自动发布，审核通过后手动发布。上线后打开公开条目，核对版本、描述、截图和隐私政策链接，再更新版本记录。 [送审与发布](https://developer.chrome.com/docs/webstore/publish) · [版本记录](version.md)

仅修改商店标题、说明或截图时，可以在现有条目更新对应资料并重新提交审核。 [商店资料更新说明](https://developer.chrome.com/docs/webstore/update#update-the-listing-metadata)
