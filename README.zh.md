# 技能与MCP

[English](README.md) | 简体中文

[![CI](https://github.com/hlj/dsh-skill-mcp-panel/actions/workflows/ci.yml/badge.svg)](https://github.com/hlj/dsh-skill-mcp-panel/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

一个用于管理 DeepSeek Harness 技能与 MCP 服务器的插件。它会在左侧边栏加入 **技能与MCP** 入口，面板跟随 DSH 的语言设置显示简体中文或英语。

## 功能

- **技能页优先** — 打开面板默认显示技能页，可在顶部切换到 MCP 服务器页。
- **管理 MCP 服务器** — 新增、编辑、启停、删除托管服务器和独立 `dsh-mcp-client` 行；查看连接状态、重启、测试连接并处理 OAuth。
- **查看所有生效服务器** — 只读展示安装包、智能体预设、插件和 `mcp-manager/server` 行提供的服务器。
- **管理技能** — 搜索和筛选文件技能与注册表技能，查看来源和详情，启停文件技能，并在确认后删除。
- **安装技能** — 通过 DSH 子代理从压缩文件、本机目录或网络地址安装。
- **打开或打包技能** — 通过 DSH 的文件服务打开技能所在目录，或在技能操作菜单中将技能打包为 ZIP。
- **中英双语** — 面板文案、插件元数据、详情文档和 Host 错误均提供简体中文和英语。

## 环境要求

- DeepSeek Harness `^0.3.0-rc.4`
- 通过命令行安装时需要一个 CLI profile（例如 `web`）；`desktop` profile 由 DSH Desktop 应用管理。

## 安装

安装到 DSH CLI profile：

```sh
dsh plugin --profile web add @hlj/dsh-skill-mcp-panel
```

如果 npm 包尚未发布，请使用下面的 GitHub 固定 tag 安装命令。

也可以直接从 GitHub 安装。建议固定到发布 tag，避免之后推送悄悄改变实际运行的代码：

```sh
dsh plugin --profile web add github:hlj/dsh-skill-mcp-panel#v0.4.2
```

将 `web` 替换为你要使用的 DSH profile。安装后正常启动该 profile，在左侧边栏打开 **技能与MCP** 即可。

> **DSH Desktop：** `desktop` profile 由 Electron 独占，不能使用 `dsh plugin --profile desktop ...` 修改。请在 Desktop 应用的插件页安装。

更新或移除 CLI profile 中的插件：

```sh
dsh plugin --profile web add @hlj/dsh-skill-mcp-panel@latest
dsh plugin --profile web remove @hlj/dsh-skill-mcp-panel
```

确认安装后 bundle 层已进入配置：

```sh
dsh --profile web --dump-config
```

### 本地开发安装

```sh
git clone https://github.com/hlj/dsh-skill-mcp-panel.git
cd dsh-skill-mcp-panel
npm ci
dsh plugin --profile web add .
```

请先运行 `npm ci`：本地 `link:` 安装会保留 checkout 自己的 `node_modules`，pnpm 不会自动给被链接的包安装 `yaml` 依赖。

## 使用

### 技能页

- 可按名称、描述、何时使用、路径或提供方搜索，并按「全部 / 启用 / 停用 / 只读」筛选。
- 可以指定用于发现项目技能的项目目录，对应 `.dsh/skills` 和 `.agents/skills`。
- 点击详情可查看何时使用、文件路径、提供方和来源目录。
- 文件技能可在列表中启停。**安装技能** 支持压缩文件、包含 `SKILL.md` 的本机目录或网络地址。
- 每个技能条目的 `⋯` 菜单可打开所在目录、打包为 ZIP；可删除的文件技能还提供删除操作。
- 内置技能和注册表技能只读，不提供破坏性操作。

### MCP 服务器页

页面顶部会简短说明托管服务器与独立服务器的区别：

- **托管服务器** 位于 `mcp-manager.config.servers`，由 `mcp-manager` 服务统一加载；本面板可重启、测试连接并处理 OAuth。
- **独立服务器** 是单独的 `@deepseek-ai/dsh-mcp-client` 行，可在这里新增、编辑和启停，不经过 `mcp-manager`。
- **其他生效的服务器** 来自安装包、智能体预设或插件注册，在本面板只读展示，便于确认它们已生效。

当前 profile 配置与全局 home 配置都可以编辑。全局配置会被所有 profile 使用，并可能覆盖当前配置中的同名条目，因此面板在写入前会要求确认。

### Agent 工具

面板操作同时注册为 agent 工具：

- `mcp_panel_state` — 读取当前 / 全局配置、托管与独立 MCP 服务器、实时状态、其他生效的服务器和技能清单。
- `mcp_panel_apply` — 执行与界面相同的 MCP 和技能操作，包括 `skill-open-dir` 和 `skill-zip`。

## 权限与影响范围

插件运行在本机 DSH Host 内，注册一个同源 HTTP API 和上面的两个 agent 工具。它可以：

- 读写当前 profile 和全局 `cordis.patch.yml`；
- 查看 DSH 与用户配置的本机技能目录；
- 通过 DSH 子代理执行用户发起的技能安装；
- 在 DSH 的 `desktopFiles` 服务可用时打开技能所在目录。

插件不会启动自己的常驻服务、不上报遥测，也不会向外部服务发送数据。网络地址安装和 OAuth 均来自用户通过 DSH 发起的操作，并使用 DSH 已配置的服务。

完整行为、写入方式和限制见 [docs/DETAIL.zh.md](docs/DETAIL.zh.md)，英文版见 [docs/DETAIL.md](docs/DETAIL.md)。

## 开发

需要 Node.js `^24.22.3` 或 `>=26.13.1`（DSH 0.3.0-rc.4 支持的范围）和 npm。

```sh
npm ci
npm test
npm pack --dry-run
```

测试覆盖 Host 处理器与文件写入、Client 渲染与语言切换、HTTP 错误本地化、技能归档以及随包元数据。仓库同时提供 GitHub Actions 工作流执行同样的检查。

## License

MIT © hlj
