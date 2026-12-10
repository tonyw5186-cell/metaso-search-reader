# Changelog

All notable changes to this bundle are documented in this file.

## [Unreleased]

### Added

- 仓库规范化：补充中英文 README、MIT 许可证、CHANGELOG、`.gitignore`、`.gitattributes`。
- 新增插件详情文档（`docs/DETAIL.md`、`docs/DETAIL.zh.md`）与功能示意图 `docs/preview.svg`，用于 DSH Plugins 页面展示。
- 新增 `scripts/validate.mjs`，校验清单、补丁、locale、资源与明文密钥。
- `package.json` 补充 `description`、`license`、`repository`、`homepage`、`bugs`、`keywords`、`engines.dsh`。

## [1.0.1] - 2026-11-26

### Fixed

- 在 `cordis.patch.yml` 的 `mcp-metaso` 行补充 `inject: [credentials]`，修复激活失败：`MCP credential templates require a credentials provider`。

## [1.0.0] - 2026-11-25

### Added

- 首次发布：通过 Streamable HTTP 接入秘塔 MCP（`https://metaso.cn/api/mcp`）。
- 提供 `metaso_web_search`、`metaso_web_reader`、`metaso_chat` 与专题相关工具。
- 使用 `${credential:METASO_API_KEY}` 凭据模板，配合 `expandTemplates` 在运行时解析并脱敏。
- 中英文 locale 与 36×36 图标。
