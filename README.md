# Skills & MCP

English | [简体中文](README.zh.md)

[![CI](https://github.com/hlj/dsh-skill-mcp-panel/actions/workflows/ci.yml/badge.svg)](https://github.com/hlj/dsh-skill-mcp-panel/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A DeepSeek Harness plugin for managing skills and MCP servers. It adds **Skills & MCP** to the left sidebar, with a full-page panel that follows your DSH language setting (Simplified Chinese and English).

## Features

- **Skills first** — the Skills tab opens by default and can be switched to MCP servers from the tab bar.
- **Manage MCP servers** — add, edit, enable, disable, and delete managed servers and independent `dsh-mcp-client` rows; view live connection status, restart, test connections, and handle OAuth.
- **See every active server** — read-only lists for servers provided by bundles, agent presets, plugins, and `mcp-manager/server` rows.
- **Manage skills** — search and filter filesystem and registry skills, inspect their source, enable or disable file-backed skills, and delete them after confirmation.
- **Install skills** — install from a ZIP/TAR archive, a local directory, or a URL through a DSH subagent.
- **Open or package skills** — open a skill's containing folder through DSH's file service, or build a ZIP archive from the skill row menu.
- **Two languages** — all panel copy, plugin metadata, detail pages, and Host errors are available in Simplified Chinese and English.

## Requirements

- DeepSeek Harness `^0.3.0-rc.4`
- A CLI profile such as `web` for the command-line install flow. The `desktop` profile is managed by the DSH Desktop app.

## Install

Install into a DSH CLI profile:

```sh
dsh plugin --profile web add @hlj/dsh-skill-mcp-panel
```

If the npm package is not available yet, use the pinned GitHub install command below.

You can also install directly from GitHub. Pin a release tag so a later push cannot change what runs on your machine:

```sh
dsh plugin --profile web add github:hlj/dsh-skill-mcp-panel#v0.4.1
```

Replace `web` with the DSH profile you want to use. After installation, start that profile normally and open **Skills & MCP** in the sidebar.

> **DSH Desktop:** the `desktop` profile cannot be changed with `dsh plugin --profile desktop ...`; the CLI rejects it because Electron owns that profile. Install from the Desktop app's Plugins page instead.

To update or remove the package in a CLI profile:

```sh
dsh plugin --profile web add @hlj/dsh-skill-mcp-panel@latest
dsh plugin --profile web remove @hlj/dsh-skill-mcp-panel
```

To confirm the bundle layer was composed after installation:

```sh
dsh --profile web --dump-config
```

### Local development install

```sh
git clone https://github.com/hlj/dsh-skill-mcp-panel.git
cd dsh-skill-mcp-panel
npm ci
dsh plugin --profile web add .
```

Run `npm ci` first: a linked checkout keeps its own `node_modules`, and the linked package's `yaml` dependency is not installed automatically by pnpm.

## Use

### Skills tab

- Search by name, description, when-to-use text, path, or provider, then filter by **All**, **Enabled**, **Disabled**, or **Read-only**.
- Set the project directory used to discover project skills in `.dsh/skills` and `.agents/skills`.
- Choose **Details** to inspect when a skill applies, its file path, provider, and source directory.
- File-backed skills can be enabled or disabled from the list. **Install skill** accepts an archive, a local directory containing `SKILL.md`, or a URL.
- The `⋯` menu opens the containing directory, packages the skill as a ZIP, and offers **Delete** for removable file-backed skills.
- Built-in and registry-provided skills are read-only and do not expose destructive actions.

### MCP servers tab

The page starts with a short explanation of the difference between managed and independent servers:

- **Managed servers** live in `mcp-manager.config.servers` and are loaded together by the `mcp-manager` service. They support restart, connection tests, and OAuth controls here.
- **Independent servers** are individual `@deepseek-ai/dsh-mcp-client` rows. They can be added, edited, enabled, or disabled here without going through `mcp-manager`.
- **Other active servers** from bundles, agent presets, and plugin registrations are listed read-only so they are easy to discover.

The current profile configuration and the global home configuration are both editable. Global changes affect every profile and may override same-named entries in the current configuration, so the panel asks for confirmation before writing them.

### Agent tools

The panel actions are also registered as agent tools:

- `mcp_panel_state` — inspect the profile and global layer, managed and independent MCP servers, live status, other active servers, and the skill catalog.
- `mcp_panel_apply` — apply the same MCP and skill operations as the UI, including `skill-open-dir` and `skill-zip`.

## Permissions and scope

The plugin runs inside the local DSH Host and registers a same-origin HTTP API plus the two agent tools above. It can:

- read and write the current profile and global `cordis.patch.yml` files;
- inspect the local skill directories configured for DSH and the user;
- invoke a DSH subagent to install a skill from the source you provide;
- open a skill's directory through DSH's `desktopFiles` service when available.

The plugin does not run a service of its own, collect telemetry, or send data to an external service. URL installs and OAuth follow actions you initiate through DSH and its configured services.

See [docs/DETAIL.md](docs/DETAIL.md) for the complete behavior, write path, and limitations; a Chinese version is in [docs/DETAIL.zh.md](docs/DETAIL.zh.md).

## Development

Requires Node.js `^24.22.3` or `>=26.13.1` (the range supported by DSH 0.3.0-rc.4) and npm.

```sh
npm ci
npm test
npm pack --dry-run
```

The test suite covers the Host handlers and file writes, Client rendering and locale switching, HTTP error localization, skill archive creation, and the bundled metadata. The repository also has a GitHub Actions workflow for the same checks.

## License

MIT © hlj
