# 秘塔搜索与网页读取

> 一个 **DeepSeek Harness（DSH）Bundle**：通过 Streamable HTTP 接入秘塔（Metaso）官方 MCP 服务，让 Agent 具备联网搜索、网页正文读取、RAG 问答与专题知识库检索能力。

[English](README.en.md) | 简体中文

![秘塔搜索与网页读取：左侧搜索，右侧读取正文](docs/preview.svg)

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A5%200.2.2--rc.5-4b6687)](https://github.com/deepseek-ai)
[![MCP](https://img.shields.io/badge/MCP-streamable--http-458b87)](https://modelcontextprotocol.io)

## 目录

- [功能](#功能)
- [提供的工具](#提供的工具)
- [环境要求](#环境要求)
- [安装](#安装)
- [配置凭据](#配置凭据)
- [使用](#使用)
- [安全与隐私](#安全与隐私)
- [工作原理](#工作原理)
- [项目结构](#项目结构)
- [开发与校验](#开发与校验)
- [常见问题](#常见问题)
- [版本与兼容](#版本与兼容)
- [许可证](#许可证)

## 功能

- **联网搜索**：把自然语言查询交给秘塔搜索，返回标题、链接与摘要，可按网页、文档、论文、图片、视频、播客等范围检索。
- **网页正文读取**：给定 URL，返回清洗后的 Markdown 或纯文本正文，便于后续总结、引用与归档。
- **RAG 问答**：直接向秘塔提问，由秘塔检索并生成带引用的回答。
- **专题知识库**：列出、检索当前账号可访问的 V2 专题，并读取专题内文件的原始内容。

这是一个**纯配置型 Bundle**：不包含构建步骤和本地服务，只向 DSH 组合中插入一条 MCP 客户端配置。

## 提供的工具

安装后，Agent 侧的工具名为 `mcp__metaso__<原始工具名>`：

| 工具 | 作用 | 主要参数 |
| --- | --- | --- |
| `mcp__metaso__metaso_web_search` | 联网搜索网页、文档、论文、图片、视频、播客 | `q`、`size`、`scope`、`includeSummary`、`includeRawContent` |
| `mcp__metaso__metaso_web_reader` | 读取指定 URL 的正文 | `url`、`format`（`markdown` / `json`） |
| `mcp__metaso__metaso_chat` | 基于秘塔检索的 RAG 问答 | `message`、`model` |
| `mcp__metaso__metaso_topic_list` | 列出当前账号可访问的专题 | — |
| `mcp__metaso__metaso_topic_search` | 在指定专题的知识库中检索片段 | `topic_id`、`query`、`size` |
| `mcp__metaso__metaso_topic_file_content` | 下载专题内指定文件的原始内容（base64） | `topic_id`、`file_uuid` |

> 专题相关工具依赖账号已开通对应能力；实际可用工具以首次握手后 DSH 的列表为准。

## 环境要求

| 项目 | 要求 |
| --- | --- |
| DeepSeek Harness | `0.2.2-rc.5` 或更高（需要 `credentials` 服务与凭据模板展开） |
| 秘塔账号 | 在 [Search API Playground](https://metaso.cn/search-api/playground) 创建 API Key |
| 网络 | 可访问 `https://metaso.cn/api/mcp` |
| 包管理器 | 仅从 GitHub 安装或更新时需要 `pnpm` |

## 安装

### 方式一：从 GitHub 安装（推荐）

在 DSH 中打开侧边栏 **Plugins**，选择安装 Bundle，填入：

```text
github:tonyw5186-cell/metaso-search-reader
```

或让 Agent 调用 `plugin_manager`：

```json
{
  "action": "install_bundle",
  "target": "github:tonyw5186-cell/metaso-search-reader"
}
```

安装前 DSH 会先用 `git ls-remote` 检查仓库可达性；安装完成后 Bundle 默认启用。

### 方式二：本地目录（开发调试）

```powershell
git clone https://github.com/tonyw5186-cell/metaso-search-reader.git
```

然后把**仓库根目录的绝对路径**作为安装目标：

```json
{
  "action": "install_bundle",
  "target": "C:\\path\\to\\metaso-search-reader"
}
```

本地目录会以 `link:` 方式登记，修改文件后重载即可生效，无需重新安装。

### 方式三：手动登记（不推荐）

在 profile 的 `package.json` 中增加依赖，并把包名加入 `dsh.profile.bundles` 后重启 DSH。手动编辑容易与 Bundle 选择状态不同步，优先使用前两种方式。

## 配置凭据

1. 打开 [秘塔 Search API Playground](https://metaso.cn/search-api/playground)，创建 API Key。
2. 打开 DSH 凭据文件（默认 `<用户目录>/.dsh/.credentials.yaml`，Windows 为 `C:\Users\<你的用户名>\.dsh\.credentials.yaml`），写入：

   ```yaml
   version: 1

   refs:
     METASO_API_KEY: "你的 API Key"
   ```

   也可以在 **Settings → Credentials** 中新增同名 Key，效果相同。

3. 保存后自动重载，无需重启 DSH。

Bundle 内只保存 `${credential:METASO_API_KEY}` 模板，**不包含任何密钥**。请不要把 `.credentials.yaml` 或 `.env` 提交到版本库。

## 使用

安装并配置 Key 后，直接用自然语言提出需求即可，例如：

```text
用秘塔搜索“DeepSeek Harness 插件机制”，读取前三条结果的正文并给出摘要和链接。
```

Agent 会按需调用对应工具。也可以显式指定：

```json
{
  "q": "MCP 2026-07-28 协议变更",
  "size": 5,
  "scope": "webpage",
  "includeSummary": true
}
```

工具命名规则为 `mcp__<serverName>__<rawName>`，本 Bundle 的 `serverName` 固定为 `metaso`，因此会话历史与权限规则在重启后保持稳定。

## 安全与隐私

- **数据外发**：搜索词、待读取 URL 及请求上下文会发送到秘塔服务器，可能消耗账号配额或产生费用。
- **密钥存放**：API Key 只保存在本机 DSH 凭据存储中；仓库与运行配置里只有模板引用。
- **不是隔离边界**：凭据文件仅限当前 OS 用户读取，但以同一用户运行的 Agent 工具进程仍可读取该文件，不要把它当作对 Agent 的沙箱。
- **关闭即失效**：在 Plugins 中关闭或移除本 Bundle 后，`mcp__metaso__*` 工具立即不可用；是否产生费用以秘塔账号侧为准。
- **上游可用性**：秘塔 MCP 端点、工具集合与计费策略由秘塔维护，可能随版本变化。

## 工作原理

`cordis.patch.yml` 向 DSH 组合插入一条 MCP 客户端记录：

```yaml
- insert:
    - id: mcp-metaso
      name: '@deepseek-ai/dsh-mcp-client'
      inject:
        - credentials
      config:
        serverName: metaso
        transport: streamable-http
        url: https://metaso.cn/api/mcp
        headers:
          Authorization: 'Bearer ${credential:METASO_API_KEY}'
        expandTemplates: true
        startupTimeoutMs: 20000
        failOnStartupError: false
```

关键点：

- `inject: [credentials]`：凭据模板需要 credentials 服务，缺失时会报 `MCP credential templates require a credentials provider`。
- `expandTemplates: true`：运行时解析 `${credential:...}`，并在诊断信息中脱敏已解析的值。
- `failOnStartupError: false`：秘塔不可达时 DSH 仍正常启动，只是暂时没有这些工具；MCP 客户端会按退避策略自动重连。
- `startupTimeoutMs: 20000`：限制模板解析、握手与首次工具同步的总时长。

## 项目结构

```text
metaso-search-reader/
├── package.json            # Bundle 清单（dsh.bundle.patch 指向补丁）
├── cordis.patch.yml        # 插入 mcp-metaso 行
├── locale/
│   ├── zh.json             # 中文标题、说明与详情页
│   └── en.json             # 英文标题、说明与详情页
├── docs/
│   ├── DETAIL.md           # 英文插件详情（单图）
│   ├── DETAIL.zh.md        # 中文插件详情（单图）
│   └── preview.svg         # 功能示意图（640×300，无文字）
├── icon.svg                # 插件图标（36×36）
├── scripts/validate.mjs    # 本地校验脚本
├── README.md               # 中文说明
├── README.en.md            # English README
├── CHANGELOG.md
└── LICENSE
```

## 开发与校验

本项目无构建步骤。修改后运行：

```powershell
node scripts/validate.mjs
```

校验内容：

- `package.json` 可解析，必要字段与 `files` 清单完整；
- `cordis.patch.yml` 包含预期的服务名、传输方式、端点、凭据模板与 `inject` 依赖；
- 中英文 locale 可解析，`meta.detail` 指向的文档存在；
- 图标与详情图存在且未超出大小限制；
- 仓库文本中不存在明文 Bearer Token 或 API Key。

## 常见问题

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| 工具列表里没有 `mcp__metaso__*` | Bundle 未启用，或首次连接失败 | 在 Plugins 中确认已启用；检查网络能否访问 `metaso.cn` |
| 报错 `MCP credential templates require a credentials provider` | 缺少 `inject: [credentials]`，或 DSH 版本过低 | 使用本仓库的最新配置；升级 DSH |
| 状态为 `waiting-credentials` | 未配置 `METASO_API_KEY`，或值为空 | 写入凭据文件并保存；空字符串会被拒绝 |
| 调用返回 401 / 403 | Key 无效、过期，或配额用尽 | 到秘塔控制台检查 Key 与额度 |
| 启动超时 | 网络不通或代理拦截 | 确认出网与代理设置；必要时调大 `startupTimeoutMs` |
| 安装返回 `already-installed` | 同名 Bundle 已安装 | 先 `remove_bundle`，再重新 `install_bundle` |

## 版本与兼容

- 当前版本：`1.0.1`，详见 [CHANGELOG.md](CHANGELOG.md)。
- 要求 DSH `>= 0.2.2-rc.5`；`engines.dsh` 会在安装时参与兼容性检查。
- 不依赖任何 npm 运行时包，只使用 DSH 内置的 `@deepseek-ai/dsh-mcp-client`。

## 许可证

[MIT](LICENSE) © 2026 tonyw5186-cell

秘塔（Metaso）名称与服务的相关权利归其所有者；本仓库仅提供接入配置，不包含秘塔的代码或数据。
