# 开发指南

[English](DEVELOPMENT.md) | 简体中文

## 环境要求

- DSH `^0.3.0-rc.4`
- Node.js `^24.22.3` 或 `>=26.13.1`
- npm

## 本地检查

```sh
npm ci
npm test
npm pack --dry-run
```

`npm pack --dry-run` 检查发布包是否包含运行时文件、文档、图标、README 和 LICENSE，且不包含 `node_modules`。

## 本地安装

```sh
npm ci
dsh plugin --profile <profile> add .
```

本地 `link:` 安装会保留 checkout 自己的 `node_modules`，pnpm 不会为被链接的包自动安装依赖，所以请先运行 `npm ci`。`desktop` profile 由 DSH Desktop 应用管理，请通过其插件页安装。

## 国际化

- `locale/<language>.json` 只存放插件元数据（`title`、`description` 和可选的 `detail`），DSH 会在激活插件前读取。
- `i18n/<language>.json` 存放运行时文案，分为 `client`（浏览器界面）和 `host`（Host 错误与安装会话标题）两节。
- 新增语言时，复制 `i18n/en.json` 为 `i18n/<language>.json` 并翻译两节；如有本地化的插件元数据，再添加 `locale/<language>.json`。如果 DSH 还未注册该语言 id（内置或语言包），也需要在那里注册。无需改代码：Host 会自动发现语言文件，Client 通过插件 API 获取字典。

## 开发约定

- `yaml` 是唯一的第三方运行依赖，用于读写 `cordis.patch.yml`、解析智能体预设中的 MCP 行，以及解析 `SKILL.md` frontmatter。
- Fork 如果修改包名，需要同步更新 `package.json`、`cordis.patch.yml` 的插件行、`client.js` 的模块 loader `id`、`index.js` 的导出 `name`，以及相关测试。
- `package.json` 的 `engines.dsh` 声明支持的 DSH 版本；当前验证版本是 `0.3.0-rc.4`。
