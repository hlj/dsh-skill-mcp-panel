# 换机器部署说明

## 一句话

插件里曾有一行 `import` 指向 DSH 自带的包，换机器（或重启 App）后 Node 找不到它，插件起不来。**已删掉该行，改成本地 20 行实现**，现在零外部 DSH 依赖。

## 故障长什么样

插件装好后不生效，日志里是：

```
mcp-skill-panel (@local/dsh-mcp-skill-panel): failed to import:
Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@deepseek-ai/dsh-tools'
imported from /path/to/dsh-mcp-skill-panel/index.js
```

界面表现：侧边栏没有入口，面板打不开，两个 agent 工具（`mcp_panel_*`）消失。

## 为什么会这样

`index.js` 里原来有这么一行：

```js
import { defineTool } from '@deepseek-ai/dsh-tools';
```

Node 遇到 `import` 会在**真实磁盘**上逐层向上找这个包：

```
dsh-mcp-skill-panel/node_modules/   ← 没有
上层项目的 node_modules/             ← 没有
你的 home/node_modules/              ← 没有
/                                     ← 没有
```

DSH 自己也在用这个包，但它放在 App 安装包里（`/Applications/DeepSeek Harness.app/…/app.asar/…`）。**Node 不会去 app.asar 里找**，所以「DSH 自带」不等于「插件能直接 import」。

另外插件是用软链接装进 profile 的（`link:`），这种装法 pnpm **不会给被 link 的包装任何依赖**，插件目录下自然也不会有这个包。

本机可以直接复现：

```sh
node -e 'require.resolve("@deepseek-ai/dsh-tools", { paths: ["…/dsh-mcp-skill-panel"] })'
# → MODULE_NOT_FOUND
```

之前能跑，是因为某个目录里残留过一份 `node_modules/@deepseek-ai/`，恰好被 Node 翻到。属于碰运气，不是配置正确。

## 怎么改的

### 1. 删掉那行 import

```diff
-import { defineTool } from '@deepseek-ai/dsh-tools';
```

工具注册表由 DSH 启动时加载好，通过 `ctx` 传进插件，不需要 import：

```js
export function apply(ctx) {
  ctx.tools.register({ ... });   // ctx 是框架给的，tools 已就绪
}
```

`defineTool` 只是个便利函数（省点打字 + 参数校验），不用它没有任何影响。

### 2. 换成自带的本地实现

`ctx.tools.register()` 只要求四样：`name`、`parameters`（JSON Schema）、`output.render`（必须是函数）、`execute`。

```js
function tool({ name, description, parameters = {}, output, execute }) {
  const properties = {};
  const required = [];
  for (const [key, spec] of Object.entries(parameters)) {
    const { required: isRequired, ...schema } = spec;
    properties[key] = schema;
    if (isRequired) required.push(key);
  }
  return {
    name,
    description,
    parameters: { type: 'object', properties, ...(required.length > 0 ? { required } : {}) },
    output,
    async execute(args) {
      return execute(args ?? {});
    },
  };
}
```

### 3. 两处调用改名

```diff
-      defineTool({
+      tool({
         name: 'mcp_panel_state',

-      defineTool({
+      tool({
         name: 'mcp_panel_apply',
```

### 4. 自由形状参数改成 JSON 字符串

`additionalProperties: true` 这种写法不是所有框架版本都接受，改成收一个字符串再自己解析：

```diff
         parameters: {
           op: { type: 'string', required: true, description: 'Operation name.' },
-          args: { type: 'object', description: 'Operation payload.', additionalProperties: true },
+          json: { type: 'string', description: 'Operation payload as a JSON object string; omit for no arguments.' },
         },
```

```diff
-          const result = await handler(args.args ?? {});
+          let payload = {};
+          if (typeof args.json === 'string' && args.json.trim() !== '') {
+            try { payload = JSON.parse(args.json); }
+            catch (error) { throw new Error(`json 不是合法 JSON：${error.message}`); }
+          }
+          const result = await handler(payload);
```

调用方式：

```
mcp_panel_apply op=manager-probe json={"name":"context7"}
mcp_panel_apply op=skills                     ← 省略 json 即空参数
```

## 换机器部署清单

1. **拷源码目录**（整个 `dsh-mcp-skill-panel/`，含 `lib/`、`locale/`、`docs/`、`icon.svg`）。
2. **保证 `yaml` 存在**——这是唯一剩下的第三方依赖（`lib/patch.js`、`lib/roots.js` 用它解析 YAML）。
   - 本仓库采用**自带**方式：`node_modules/yaml`（2.9.1）就在插件目录里，拷目录时一并带上即可；
   - 若不带 `node_modules`，在插件目录里跑一次 `npm install --omit=dev` 补回。
3. **装进 profile**：插件页 → Add plugin → 选本地目录，或
   ```sh
   dsh plugin --profile <name> add /path/to/dsh-mcp-skill-panel
   ```
4. **刷新页面 / 重启 App** 让 client 与 host 都重载。
5. 自检：侧边栏出现「技能与MCP」；`mcp_panel_state` 可调用。

## 自检命令（无需 DSH）

```sh
# 1) 入口能否在任意目录被 import（证明不依赖 DSH 安装路径）
cd /tmp && node -e 'import("/path/to/dsh-mcp-skill-panel/index.js").then(m=>console.log("OK", Object.keys(m)))'
# → OK [ 'apply', 'inject', 'name' ]

# 2) 确认没有任何 DSH 包引用
grep -rn "from '@deepseek-ai" /path/to/dsh-mcp-skill-panel/index.js /path/to/dsh-mcp-skill-panel/lib/
# → 无输出

# 3) 跑测试
cd /path/to/dsh-mcp-skill-panel && node test/patch.test.mjs && node test/skill.test.mjs \
  && node test/roots.test.mjs && node test/client.test.mjs
```

## 可移植性现状

| 依赖 | 类型 | 说明 |
|---|---|---|
| `node:fs` `node:path` `node:os` `node:module` | Node 内置 | ✅ 无需安装 |
| `yaml` | 第三方 | ✅ 已声明在 `dependencies`，目录内自带一份 |
| `@deepseek-ai/*` | DSH 内置 | ✅ **零引用**（本次修复） |

> 唯一还带 `@deepseek-ai` 字样的地方是 `lib/roots.js` 里 `createRequire(...).resolve('@deepseek-ai/dsh-agent-preset/package.json')`，用于定位"安装内置技能"目录。它**包在 try/catch 里**，解析失败只会少一个技能分组，不会让插件起不来。
