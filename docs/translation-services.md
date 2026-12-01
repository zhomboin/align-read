# 翻译服务配置

在扩展弹窗点击「设置」，在「翻译服务」左侧列表中选择目标服务，查看状态标记（`未配置`、`待授权`、`可用`、`当前使用`）。填写凭据并勾选外发同意后点击「保存」，允许浏览器对该服务域名的访问权限。可点击「测试连接」验证连通性（未完成前置步骤时会直接提示原因），最后点击右上角「设为当前服务」启用。点击「清除配置」会通过确认弹窗移除该服务的本地凭据与授权。

双栏、原位、段落双语、选词、段落快捷键与 PDF 翻译共用当前翻译服务及外发授权。切换服务或更新凭据后，重新开启对应翻译功能即可生效。

## AI 翻译 API

PDF 阅读与导出复用当前翻译服务授权。选择「整份 PDF」或点击下载译文时，尚未翻译的段落会分批发送给所选服务，支持中途取消。原文件、页面图像和导出文件均在本机处理。

下表列出内置预设及默认模型，可按账户开通情况修改为兼容文本 Chat Completions 的模型名称。

| 服务 | 默认模型 | 获取凭据与配置 |
| --- | --- | --- |
| ChatGPT（OpenAI） | `gpt-5.4-mini` | 使用 [OpenAI API 平台](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) 的项目 API 密钥 |
| Gemini | `gemini-3.1-flash-lite` | 使用 [Gemini API](https://ai.google.dev/gemini-api/docs/openai) 的 Google AI Studio 密钥 |
| Grok | `grok-4.3` | 使用 [xAI API](https://docs.x.ai/developers/rest-api-reference/inference/chat-completions) 的推理 API 密钥 |
| GLM（智谱） | `glm-5.3-flash` | 使用 [智谱开放平台](https://docs.bigmodel.cn/cn/guide/models/vlm/glm-5.3-flash) 的 API 密钥 |
| Kimi | `kimi-k3` | 使用 [Kimi API 开放平台](https://platform.kimi.com/docs/models) 的 API 密钥 |
| 豆包（火山方舟） | `doubao-seed-2-0-lite-260215` | 使用[火山方舟数据面](https://docs.volcengine.com/docs/ark/base-url-and-authentication?lang=zh) API 密钥，模型栏可填推理接入点 ID |
| 腾讯混元 | `hy3` | 使用[腾讯云 TokenHub](https://cloud.tencent.com/document/product/1823/132252) 的 API 密钥 |
| DeepSeek | `deepseek-flash` | 使用 [DeepSeek API](https://api-docs.deepseek.com/) 的 API 密钥 |
| MiniMax | `MiniMax-M3.1-Flash` | 按密钥所属站点选择[中国站](https://platform.minimax.cn/docs/api-reference/text-openai-api)或[国际站](https://platform.minimax.io/docs/api-reference/text-openai-api) |
| AI 翻译 | 由用户填写 | 填写完整 HTTPS Chat Completions 地址、模型名称及 API 密钥 |

内置预设的接口地址以只读状态展示；自定义 AI 服务或切换 MiniMax 站点时，需为新地址填写密钥并重新授权，浏览器仅申请所填接口主机的访问权限。

## 其他翻译 API

- **有道智云**：在控制台开通[批量文本翻译（NMT）](https://ai.youdao.com/DOCSIRMA/html/trans/api/plwbfy/index.html)，填写应用 ID 和应用密钥，按提示授予 `openapi.youdao.com` 的访问权限。
- **Google Cloud Translation Basic**：在 Google Cloud 启用计费和 [Cloud Translation API](https://docs.cloud.google.com/translate/docs/setup)，创建限制为该 API 的密钥，按提示授予 `translation.googleapis.com` 的访问权限。
