# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project uses
[Semantic Versioning](https://semver.org/).

## [0.4.3] - 2026-12-22

### Changed

- Moved the Client and Host runtime dictionaries into `i18n/<language>.json`.
  `locale/<language>.json` now contains only DSH plugin metadata.
- The Host discovers language files automatically and serves the Client
  dictionaries through the plugin API. Adding a language no longer requires
  code changes; add `i18n/<language>.json` and optionally
  `locale/<language>.json`.

## [0.4.2] - 2026-12-22

### Fixed

- Keep the pre-rename HTTP API path and plugin gate header working as a
  compatibility alias. An already-loaded Client from before the package rename
  no longer receives an empty 405 response and fails while parsing JSON.

## [0.4.1] - 2026-12-22

Initial public release.

### Added

- A sidebar entry and full-page panel in DSH for skills and MCP servers.
- MCP management for `mcp-manager` servers, `mcp-manager/server` rows, and
  independent `dsh-mcp-client` servers, including profile/global layers, live
  status, restart, connection tests, and OAuth actions.
- Read-only visibility for servers provided by bundles, agent presets, and
  plugin registrations.
- Skills discovery across project, user, bundled, and registry providers,
  with search, filters, details, enable/disable, and delete actions.
- Skill installation through a DSH subagent from an archive, local directory,
  or URL.
- Open-containing-folder and ZIP packaging actions for skills.
- Simplified Chinese and English UI, metadata, detail documentation, Host
  errors, and installation session titles.
- `mcp_panel_state` and `mcp_panel_apply` agent tools.
- Automated tests and a GitHub Actions CI workflow.
