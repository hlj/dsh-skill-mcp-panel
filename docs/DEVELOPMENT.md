# 开发与本地安装

## 环境

- DSH `^0.3.0-rc.4`
- Node.js `^24.22.3` 或 `>=26.13.1`
- npm

## 安装依赖与测试

```sh
npm ci
npm test
npm pack --dry-run
```

`npm pack --dry-run` 用来确认发布包包含运行时入口、`lib/`、`locale/`、`docs/`、图标、README 和 LICENSE，且没有带入 `node_modules`。

## 本地 `link:` 安装

```sh
npm ci
dsh plugin --profile <profile> add .
```

本地 `dsh plugin add .` 会把这个 checkout 链接进 profile。pnpm 不会为被链接的包自动安装依赖，所以要先在本目录运行 `npm ci`，确保 `yaml` 可用。

安装后：

```sh
dsh --profile <profile> --dump-config
dsh --profile <profile>
```

`desktop` 是 DSH Desktop 保留的 profile，命令行不能修改它；请通过 Desktop 应用的插件页安装。

## 包标识

公开包名是 `@hlj/dsh-skill-mcp-panel`。包名同时出现在几处，不能只改 `package.json`：

- `package.json` 的 `name`
- `cordis.patch.yml` 中插件行的 `name`
- `client.js` 的模块 loader `id`
- `test/client.test.mjs` 的模块 ID 断言
- `index.js` 的导出 `name`（用于日志与诊断，最好保持一致）

内部 HTTP 路由和 `x-dsh-plugin` 请求头使用 `dsh-skill-mcp-panel` 前缀。Host 还保留旧前缀 `dsh-mcp-skill-panel` 的路由和请求头别名，避免改名后已经加载的旧 Client 报错；不要直接移除这个兼容入口。

## 兼容性与依赖

`package.json` 的 `engines.dsh` 声明了支持的 DSH 版本。当前验证版本是 `0.3.0-rc.4`。

唯一第三方运行依赖是 `yaml`，用于：

- 读写 `cordis.patch.yml`（保留注释和无关配置项）
- 读取智能体预设中的 MCP 行
- 解析 `SKILL.md` frontmatter

`@deepseek-ai/*` 的运行时引用已移除。`lib/roots.js` 中仅有一处包在 `try/catch` 内的 `createRequire(...).resolve('@deepseek-ai/dsh-agent-preset/package.json')`，用于定位随应用安装的内置技能；解析失败只会少一个技能分组，不影响插件启动。

## 发布

1. 更新 `package.json` 的版本号和 `CHANGELOG.md`。
2. 运行 `npm ci`、`npm test`、`npm pack --dry-run`。
3. 发布到 npm：`npm publish --access public`（需要拥有 `@hlj` scope 的 npm 账号）。
4. 创建并推送版本 tag：

   ```sh
   git tag -a v0.4.2 -m "v0.4.2"
   git push origin main --tags
   ```

用户可以通过以下任一方式安装：

```sh
dsh plugin --profile web add @hlj/dsh-skill-mcp-panel
dsh plugin --profile web add github:hlj/dsh-skill-mcp-panel#v0.4.2
```
