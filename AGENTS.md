# AGENTS.md

本文件用于指导在本仓库中工作的 AI 开发助手。修改代码前先读本文件，再按任务需要阅读相关源码和测试。

## 项目概览

这是 DeepSeek Harness（DSH）的一个 bundle 插件，包名为 `@hlj/dsh-skill-mcp-panel`。它在左侧边栏提供「技能与MCP」入口，包括：

- 托管/独立 MCP 服务器的配置、状态、OAuth 与运行操作
- 来自 bundle、智能体预设、插件和 `mcp-manager/server` 行的只读服务器
- 技能的发现、搜索、启停、删除、通过子代理安装、打开目录和 ZIP 打包
- 两个 agent 工具：`mcp_panel_state`、`mcp_panel_apply`
- 简体中文和英语界面

已验证的 DSH 版本为 `0.3.0-rc.4`。`package.json` 中的 `engines.dsh` 和 `engines.node` 是兼容性声明。

## 目录结构

| 路径 | 职责 |
|---|---|
| [`package.json`](package.json) | 公开包名、入口、DSH manifest、依赖和发布配置 |
| [`cordis.patch.yml`](cordis.patch.yml) | 把本插件作为 bundle 插入 DSH profile；`name` 必须与包名一致 |
| [`index.js`](index.js) | Host 半体：注册 HTTP API、agent 工具、文件读写和技能安装 |
| [`client.js`](client.js) | Client 半体：由 `window.__ModuleLoader__.load` 加载，注册主面板和侧边栏 |
| [`lib/patch.js`](lib/patch.js) | 纯函数形式的 `cordis.patch.yml` 读写；保留注释和无关配置 |
| [`lib/roots.js`](lib/roots.js) | 技能目录扫描与 `SKILL.md` frontmatter 解析 |
| [`lib/skill.js`](lib/skill.js) | 技能 frontmatter 的启停编辑 |
| [`lib/skill-archive.js`](lib/skill-archive.js) | 不依赖外部命令的 ZIP 打包 |
| [`lib/i18n.js`](lib/i18n.js) | Host 运行时国际化：发现语言文件、Host 文案、Client 字典 |
| [`locale/`](locale/) | **仅存放 DSH 插件元数据**：标题、描述、详情文档路径 |
| [`i18n/`](i18n/) | **仅存放运行时语言字典**：每个语言一个文件，含 `client` 和 `host` |
| [`docs/DETAIL.md`](docs/DETAIL.md) / [`docs/DETAIL.zh.md`](docs/DETAIL.zh.md) | 插件详情页英文 / 中文文档 |
| [`README.md`](README.md) / [`README.zh.md`](README.zh.md) | 面向用户的英文 / 中文说明 |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) / [`docs/DEVELOPMENT.zh.md`](docs/DEVELOPMENT.zh.md) | 面向贡献者的英文 / 中文开发指南 |
| [`test/`](test/) | 按功能拆分的零依赖 Node 测试脚本 |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | GitHub Actions：Node 24/26 上运行测试和打包检查 |

## 常用命令

```sh
npm ci
npm test
npm pack --dry-run
```

- 测试脚本不是测试框架，而是直接运行的 Node 脚本；失败时会打印 `FAIL ...` 并设置非零退出码。
- 修改依赖后更新 `package-lock.json`。不要在未要求时提交 `node_modules`；它已被 `.gitignore` 忽略。
- 本地 `link:` 安装需要先在 checkout 中运行 `npm ci`，因为 pnpm 不会为被链接的包安装依赖：

  ```sh
  dsh plugin --profile <profile> add .
  ```

- `desktop` profile 由 DSH Desktop 管理，不能通过 `dsh plugin --profile desktop ...` 修改；应使用 Desktop 的插件页。

## 架构与修改约定

### 包标识必须同步

修改包名（例如用于 fork）时，不能只改 `package.json`，还要同步：

- `package.json` 的 `name`
- `cordis.patch.yml` 中插件行的 `name`
- `client.js` 的模块 loader `id`
- `index.js` 的导出 `name`
- 相关测试（`test/client.test.mjs`、`test/package.test.mjs`）

Client 与 Host 通过同源 HTTP API 通信。当前 API 路径和请求头门禁使用 `dsh-skill-mcp-panel` 前缀；Host 还保留 `dsh-mcp-skill-panel` 旧前缀别名，用于兼容改名后仍留在已打开页面中的旧 Client。修改或删除这些入口前要检查兼容性影响。

### Host 侧

- 不要重新引入 `@deepseek-ai/*` 运行时 `import`。插件通过 `link:` 安装时 Node 无法从 DSH 的 `app.asar` 内解析这些包。
- `lib/roots.js` 中有一处包在 `try/catch` 内的 `createRequire(...).resolve('@deepseek-ai/dsh-agent-preset/package.json')`，只是可选地定位随应用安装的内置技能；它失败不应导致插件启动失败。
- 第三方运行依赖只有 `yaml`，用于读写 `cordis.patch.yml`、解析智能体预设中的 MCP 行和 `SKILL.md` frontmatter。
- 修改 `cordis.patch.yml` 时优先用 `lib/patch.js` 的纯函数和 YAML Document 树，不要用会丢注释或无关配置的整文件重写。
- 可本地化的 Host 错误使用 `localizedError(key, params)`；在 HTTP 层由 `localizeError`/`localizeResult` 根据 `x-dsh-locale` 请求头切换语言。不要直接拼接裸的中文或英文错误字符串。
- 新增操作时同时考虑 Host handler、Client 调用、agent 工具、测试和副作用清理。请求必须保留同源校验和 `x-dsh-plugin` 门禁。

### Client 侧

- `client.js` 是 DSH 的浏览器模块，不是 ESM 文件；它调用 `window.__ModuleLoader__.load({ id, factory })`，用 `require('react')` 获取 React。
- 不要直接在 `client.js` 中使用 `import ... from '../i18n/...json'`，也不要直接读取文件系统。运行时字典是通过 Host API 获取的。
- 可见界面字符串必须走 `t(key, params)`，不要硬编码中文或英文。字典加载后通过 `ctx.locale.register(NS, dictionaries)` 注册；槽位注册带有 `locale: NS`。
- `apply(ctx)` 是异步的：它先获取字典，再注册 locale、主面板和侧边栏。字典获取失败时应抛出明确错误，而不是用空字典继续渲染。
- 视觉样式沿用 DSH theme token；不要依赖外部 CDN、图片或全局样式覆盖。
- 使用 `React.createElement` / `h(...)` 写法，当前项目没有 JSX 构建步骤。

## 国际化设计

国际化内容分成两种不同生命周期的文件：

### `locale/<language>.json`：DSH 插件元数据

- 只包含 `meta`：`title`、`description` 和可选的 `detail`。
- DSH 在**不激活插件**时读取它，用于插件列表和详情页。
- DSH 会扫描 `locale/` 下所有 `.json` 文件，并把文件名当作语言 id。不要在 `locale/` 中放其它用途的 JSON，也不要用 `ui.zh.json` 这类非语言文件名。
- 当前已有 `zh.json`、`en.json`。`meta.detail` 指向对应语言的详情文档。

### `i18n/<language>.json`：运行时字典

每个文件包含两节：

```json
{
  "client": { "...": "浏览器界面文案" },
  "host": { "...": "Host 错误与其它 Host 文案" }
}
```

- `client` 注册给 DSH 的 `ctx.locale` 服务，由 `t()` 使用。
- `host` 由 `lib/i18n.js` 读取，用于 HTTP 错误、工具结果和安装会话标题。
- 所有字典键都必须存在于 `i18n/en.json` 中；新增语言的键集合、占位符必须和英文一致。值必须是字符串，不能用函数；插值使用 `{name}` 形式。
- `lib/i18n.js` 会动态扫描 `i18n/*.json`。Host 通过 `client-locales` API 把全部 Client 字典发给浏览器。
- 新增语言无需修改 Host 或 Client 代码，只需：
  1. 复制 `i18n/en.json` 为 `i18n/<language>.json`，翻译 `client`、`host`；
  2. 如需本地化的插件标题/描述，创建 `locale/<language>.json`（可选指定本地化详情文档）；
  3. 确保 DSH 已注册该语言 id（内置语言或通过语言包）。
- 当前 Client 的语言回退和 Host 的 `translate()` 都会最终回退到英文。
- 若语言相关改动涉及新键，记得同时更新两类测试：
  - `test/i18n.test.mjs`：语言文件完整性、占位符、元数据隔离；
  - `test/http-i18n.test.mjs`：HTTP 边界语言切换。

## 测试与文档约定

- 运行 `npm test`；测试必须能在没有本机 `~/.dsh` profile 的 CI 环境中通过。不要在测试中依赖个人路径或真实 profile 文件。
- 修改行为时更新对应测试。新增用户可见文案时同步更新 `i18n/zh.json`、`i18n/en.json`；新增插件元数据文案时同步更新 `locale/zh.json`、`locale/en.json`。
- 文档成对维护：
  - `README.md` ↔ `README.zh.md`
  - `docs/DETAIL.md` ↔ `docs/DETAIL.zh.md`
  - `docs/DEVELOPMENT.md` ↔ `docs/DEVELOPMENT.zh.md`

  英文是主版本，中文版应保持内容一致。
- 提交前至少运行 `npm test` 和 `npm pack --dry-run`。后者用于确认 `files` 列表没有遗漏运行时文件、也确认 `node_modules` 没有进入发布包。
