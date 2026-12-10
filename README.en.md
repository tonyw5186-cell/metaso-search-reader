# Metaso Search and Page Reading

> A **DeepSeek Harness (DSH) bundle** that connects the Metaso remote MCP server over Streamable HTTP, giving the agent web search, page text reading, RAG chat, and topic knowledge-base retrieval.

English | [简体中文](README.md)

![Metaso search results feeding a page reader](docs/preview.svg)

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A5%200.2.2--rc.5-4b6687)](https://github.com/deepseek-ai)
[![MCP](https://img.shields.io/badge/MCP-streamable--http-458b87)](https://modelcontextprotocol.io)

## Table of Contents

- [Features](#features)
- [Provided tools](#provided-tools)
- [Requirements](#requirements)
- [Installation](#installation)
- [Configure credentials](#configure-credentials)
- [Usage](#usage)
- [Security and privacy](#security-and-privacy)
- [How it works](#how-it-works)
- [Project layout](#project-layout)
- [Development and validation](#development-and-validation)
- [Troubleshooting](#troubleshooting)
- [Version and compatibility](#version-and-compatibility)
- [License](#license)

## Features

- **Web search**: send a natural-language query to Metaso and get titles, links, and summaries; optionally scope the search to web pages, documents, papers, images, videos, or podcasts.
- **Page reading**: given a URL, return the cleaned page body as Markdown or plain text for summarization, citation, and archival.
- **RAG chat**: ask Metaso a question and receive a retrieval-grounded answer with references.
- **Topic knowledge bases**: list and search the V2 topics available to the account, and read the original content of a topic file.

This is a **configuration-only bundle**: it has no build step and runs no local service. It inserts one MCP client entry into the DSH composition.

## Provided tools

After installation, tool names on the agent side are `mcp__metaso__<rawName>`:

| Tool | Purpose | Main parameters |
| --- | --- | --- |
| `mcp__metaso__metaso_web_search` | Search web pages, documents, papers, images, videos, podcasts | `q`, `size`, `scope`, `includeSummary`, `includeRawContent` |
| `mcp__metaso__metaso_web_reader` | Read the body of a URL | `url`, `format` (`markdown` / `json`) |
| `mcp__metaso__metaso_chat` | Retrieval-grounded Q&A | `message`, `model` |
| `mcp__metaso__metaso_topic_list` | List topics available to the account | — |
| `mcp__metaso__metaso_topic_search` | Search snippets inside one topic | `topic_id`, `query`, `size` |
| `mcp__metaso__metaso_topic_file_content` | Download a topic file's original content (base64) | `topic_id`, `file_uuid` |

> Topic tools depend on account entitlements. The authoritative list is whatever DSH discovers after the first handshake.

## Requirements

| Item | Requirement |
| --- | --- |
| DeepSeek Harness | `0.2.2-rc.5` or newer (needs the `credentials` service and credential-template expansion) |
| Metaso account | Create an API key in the [Search API Playground](https://metaso.cn/search-api/playground) |
| Network | Reachability of `https://metaso.cn/api/mcp` |
| Package manager | `pnpm` only when installing or updating from GitHub |

## Installation

### Option 1: install from GitHub (recommended)

Open **Plugins** in the DSH sidebar, choose to install a bundle, and enter:

```text
github:tonyw5186-cell/metaso-search-reader
```

Or let the agent call `plugin_manager`:

```json
{
  "action": "install_bundle",
  "target": "github:tonyw5186-cell/metaso-search-reader"
}
```

DSH checks repository reachability with `git ls-remote` before installing. A newly installed bundle is enabled by default.

### Option 2: local directory (development)

```powershell
git clone https://github.com/tonyw5186-cell/metaso-search-reader.git
```

Then install using the **absolute path of the repository root**:

```json
{
  "action": "install_bundle",
  "target": "C:\\path\\to\\metaso-search-reader"
}
```

A local directory is recorded as a `link:` dependency, so file changes apply after a reload without reinstalling.

### Option 3: manual registration (not recommended)

Add the package as a dependency in the profile's `package.json` and add its name to `dsh.profile.bundles`, then restart DSH. Manual edits can drift from the bundle selection state; prefer the options above.

## Configure credentials

1. Open the [Metaso Search API Playground](https://metaso.cn/search-api/playground) and create an API key.
2. Open the DSH credential file (default `<home>/.dsh/.credentials.yaml`; on Windows `C:\Users\<you>\.dsh\.credentials.yaml`) and add:

   ```yaml
   version: 1

   refs:
     METASO_API_KEY: "your-api-key"
   ```

   You can also add the same key through DSH's credential configuration UI.

3. Saving reloads the store automatically; no restart is needed.

The bundle stores only the `${credential:METASO_API_KEY}` template and **contains no secret**. Never commit `.credentials.yaml` or `.env` to a repository.

## Usage

Once the bundle is installed and the key is configured, ask in natural language, for example:

```text
Search Metaso for "DeepSeek Harness plugin architecture", read the first three results, and summarize them with links.
```

The agent calls the appropriate tools on demand. A direct call looks like:

```json
{
  "q": "MCP 2026-07-28 protocol changes",
  "size": 5,
  "scope": "webpage",
  "includeSummary": true
}
```

Tool names follow `mcp__<serverName>__<rawName>`. This bundle fixes `serverName` to `metaso`, so session history and permission rules stay stable across restarts.

## Security and privacy

- **Data leaves the machine**: search queries, requested URLs, and request context are sent to Metaso and may consume account quota or incur charges.
- **Key storage**: the API key lives only in the local DSH credential store; the repository and runtime configuration contain a template reference only.
- **Not an isolation boundary**: the credential file is readable only by your OS user, but agent tool processes run as that same user and can read it. Do not treat it as a sandbox.
- **Disabling removes the tools**: turning the bundle off or removing it makes every `mcp__metaso__*` tool unavailable. Billing is determined by the Metaso account.
- **Upstream availability**: the Metaso MCP endpoint, tool set, and pricing are maintained by Metaso and may change.

## How it works

`cordis.patch.yml` inserts one MCP client entry into the DSH composition:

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

Key points:

- `inject: [credentials]` — credential templates need the credentials service; without it activation fails with `MCP credential templates require a credentials provider`.
- `expandTemplates: true` — resolves `${credential:...}` at runtime and redacts resolved values from diagnostics.
- `failOnStartupError: false` — DSH still starts when Metaso is unreachable; the tools are simply absent and the MCP client reconnects with backoff.
- `startupTimeoutMs: 20000` — bounds template resolution, handshake, and the initial tool sync.

## Project layout

```text
metaso-search-reader/
├── package.json            # Bundle manifest (dsh.bundle.patch points at the patch)
├── cordis.patch.yml        # Inserts the mcp-metaso entry
├── locale/
│   ├── zh.json             # Chinese title, description, detail document
│   └── en.json             # English title, description, detail document
├── docs/
│   ├── DETAIL.md           # English bundle detail (single image)
│   ├── DETAIL.zh.md        # Chinese bundle detail (single image)
│   └── preview.svg         # Feature illustration (640×300, text-free)
├── icon.svg                # Bundle icon (36×36)
├── scripts/validate.mjs    # Local validation
├── README.md               # Chinese README
├── README.en.md            # English README
├── CHANGELOG.md
└── LICENSE
```

## Development and validation

There is no build step. After editing, run:

```powershell
node scripts/validate.mjs
```

The script checks:

- `package.json` parses and declares the required fields and `files` entries;
- `cordis.patch.yml` contains the expected server name, transport, endpoint, credential template, and `inject` dependency;
- both locales parse and their `meta.detail` documents exist;
- the icon and detail image exist and stay within size limits;
- no plaintext Bearer token or API key appears in repository text.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| No `mcp__metaso__*` tools | Bundle disabled, or the first connection failed | Check that it is enabled in Plugins; verify access to `metaso.cn` |
| `MCP credential templates require a credentials provider` | Missing `inject: [credentials]`, or DSH too old | Use the current configuration; upgrade DSH |
| State is `waiting-credentials` | `METASO_API_KEY` missing or empty | Write the key and save; empty values are rejected |
| 401 / 403 from a call | Invalid or expired key, or exhausted quota | Check the key and quota in the Metaso console |
| Startup timeout | Network or proxy blocks the endpoint | Fix egress/proxy settings; raise `startupTimeoutMs` if needed |
| `already-installed` | A bundle with the same name is installed | `remove_bundle`, then `install_bundle` again |

## Version and compatibility

- Current version: `1.0.1`; see [CHANGELOG.md](CHANGELOG.md).
- Requires DSH `>= 0.2.2-rc.5`; `engines.dsh` participates in the installation compatibility check.
- No npm runtime dependencies; it uses the built-in `@deepseek-ai/dsh-mcp-client`.

## License

[MIT](LICENSE) © 2026 tonyw5186-cell

The Metaso name and service are the property of their owners. This repository provides only the integration configuration and contains no Metaso code or data.
