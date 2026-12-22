/**
 * Host-side messages used by HTTP responses, tool results, and session titles.
 * The browser owns the full UI dictionary; this table only localizes strings
 * that originate in the Host half.
 */

export const HOST_MESSAGES = {
  zh: {
    patchParseFailed: 'cordis.patch.yml 解析失败：{detail}',
    patchRootNotArray: 'cordis.patch.yml 顶层必须是 YAML 数组',
    serverConfigObject: '服务器配置必须是对象',
    stdioCommandRequired: 'stdio 服务器必须有 command',
    httpUrlRequired: 'streamable-http 服务器必须有 http(s) url',
    serverNameInvalid: 'serverName 必须是 1-32 位 [A-Za-z0-9_-]',
    managerRowsMultiple: '找到 {count} 个 mcp-manager 行，请先合并为一个',
    managerProfileMissing: 'profile 里没有 mcp-manager 行',
    managerServerMissing: 'mcp-manager 里没有 "{name}"',
    clientRowIdExists: 'id "{id}" 已存在',
    clientRowMissing: 'profile 里找不到 MCP 行 "{id}"',
    skillFrontmatterMissing: '技能文件缺少 YAML frontmatter',
    zipContentTooLarge: '技能内容过大，无法写入标准 ZIP',
    zipPathMissing: '该技能没有可打包的文件路径',
    zipPathUnsupported: '该技能路径不是普通文件或目录，无法打包',
    zipTooManyFiles: '技能文件数量超过标准 ZIP 上限',
    managerProvidedGlobally: 'mcp-manager 由全局配置提供，无法在这里修改；请先修改全局配置',
    managerOverriddenGlobally: 'mcp-manager 的配置由全局配置覆盖，无法在这里修改；请先修改全局配置',
    managerRowsDuplicateProfile: '当前配置里有多条 mcp-manager 行，请先合并',
    serverProvidedGlobally: '该服务器由全局配置提供，无法在这里修改',
    skillPathMissing: '缺少技能路径',
    skillNotListed: '该技能不在当前技能列表中',
    bundledSkillOpenBlocked: '内置技能位于应用安装包内，无法在文件管理器中打开所在目录',
    skillDirectoryMissing: '技能所在目录不存在：{directory}',
    desktopFilesUnavailable: '当前 DSH 未提供本地文件打开服务',
    desktopOpenUnsupported: '当前运行环境无法在系统文件管理器中打开目录',
    desktopOpenFailed: '系统文件管理器未能打开该目录：{detail}',
    uploadFilesEmpty: '没有选择文件',
    uploadTooLarge: '技能来源超过 32MB 限制',
    uploadTargetEmpty: '没有可写入的技能来源',
    agentsUnavailable: '当前 DSH 没有 agents 服务',
    agentPresetsUnavailable: 'agent-presets 服务不可用',
    skillSourceMissing: '缺少技能来源',
    skillUrlInvalid: '网络地址必须是 http(s)',
    subagentsUnavailable: '当前 DSH 没有 subagents 服务',
    subagentUnavailable: '没有可用的子代理服务或 provider（spawn/fork）',
    managerRowUneditable: 'mcp-manager 已挂载但不在可编辑配置中，无法安全追加；请先在来源配置中创建 manager 行',
    profileManagerMissing: '当前配置里没有 mcp-manager 行',
    profileHasNoManager: '当前 profile 没有 mcp-manager',
    connectionFailed: '连接失败',
    skillNotManaged: '该技能不在可管理的技能目录里',
    readOnlySkillDelete: '内置或只读技能不能删除',
    unremovableSkillPath: '只能删除技能文件或技能目录',
    invalidSkillFile: '不是有效的技能文件',
    skillRootDeleteBlocked: '不能删除技能根目录',
    skillFilePathInvalid: '技能文件路径必须是绝对 .md 文件',
    skillFileMissing: '技能文件不存在：{path}',
    unknownOperation: '未知操作：{op}',
    invalidJsonPayload: 'json 不是合法 JSON：{detail}',
    methodNotAllowed: '不支持的请求方法',
    missingGate: '缺少插件请求头',
    crossOriginRejected: '跨源请求已被拒绝',
    requestTooLarge: '请求体过大',
    installSessionTitle: '技能与MCP · 安装',
    installDefaultLabel: '安装技能',
    subagentStopped: '子代理结束原因：{reason}',
  },
  en: {
    patchParseFailed: 'Could not parse cordis.patch.yml: {detail}',
    patchRootNotArray: 'The top level of cordis.patch.yml must be a YAML array',
    serverConfigObject: 'Server configuration must be an object',
    stdioCommandRequired: 'A stdio server requires a command',
    httpUrlRequired: 'A streamable-http server requires an http(s) URL',
    serverNameInvalid: 'serverName must be 1–32 characters from [A-Za-z0-9_-]',
    managerRowsMultiple: 'Found {count} mcp-manager rows; merge them into one first',
    managerProfileMissing: 'No mcp-manager row in the profile',
    managerServerMissing: 'No "{name}" entry in mcp-manager',
    clientRowIdExists: 'The id "{id}" already exists',
    clientRowMissing: 'Could not find the MCP row "{id}" in the profile',
    skillFrontmatterMissing: 'The skill file is missing YAML frontmatter',
    zipContentTooLarge: 'Skill content is too large for a standard ZIP',
    zipPathMissing: 'This skill has no file path to package',
    zipPathUnsupported: 'This skill path is neither a regular file nor a directory and cannot be packaged',
    zipTooManyFiles: 'The number of skill files exceeds the standard ZIP limit',
    managerProvidedGlobally: 'mcp-manager is provided by the global configuration and cannot be changed here; edit the global configuration first',
    managerOverriddenGlobally: 'mcp-manager is overridden by the global configuration and cannot be changed here; edit the global configuration first',
    managerRowsDuplicateProfile: 'The current configuration has multiple mcp-manager rows; merge them first',
    serverProvidedGlobally: 'This server is provided by the global configuration and cannot be changed here',
    skillPathMissing: 'Missing skill path',
    skillNotListed: 'This skill is not in the current skill list',
    bundledSkillOpenBlocked: 'This built-in skill is inside the app package and cannot be opened in the file manager',
    skillDirectoryMissing: 'Skill directory does not exist: {directory}',
    desktopFilesUnavailable: 'The current DSH install does not provide a local file open service',
    desktopOpenUnsupported: 'The current environment cannot open directories in the system file manager',
    desktopOpenFailed: 'The system file manager could not open the directory: {detail}',
    uploadFilesEmpty: 'No files selected',
    uploadTooLarge: 'Skill source exceeds the 32 MB limit',
    uploadTargetEmpty: 'No skill source could be written',
    agentsUnavailable: 'The current DSH install does not provide the agents service',
    agentPresetsUnavailable: 'The agent-presets service is unavailable',
    skillSourceMissing: 'Missing skill source',
    skillUrlInvalid: 'The URL must start with http(s)://',
    subagentsUnavailable: 'The current DSH install does not provide the subagents service',
    subagentUnavailable: 'No usable subagent service or provider (spawn/fork)',
    managerRowUneditable: 'mcp-manager is mounted but not in editable configuration, so it cannot be appended safely; create a manager row in its source configuration first',
    profileManagerMissing: 'The current configuration has no mcp-manager row',
    profileHasNoManager: 'This profile has no mcp-manager',
    connectionFailed: 'Connection failed',
    skillNotManaged: 'This skill is not inside a manageable skills directory',
    readOnlySkillDelete: 'Built-in and read-only skills cannot be deleted',
    unremovableSkillPath: 'Only skill files or skill directories can be deleted',
    invalidSkillFile: 'Not a valid skill file',
    skillRootDeleteBlocked: 'The skills root directory cannot be deleted',
    skillFilePathInvalid: 'The skill path must be an absolute .md file',
    skillFileMissing: 'Skill file does not exist: {path}',
    unknownOperation: 'Unknown operation: {op}',
    invalidJsonPayload: 'json is not valid JSON: {detail}',
    methodNotAllowed: 'Method not allowed',
    missingGate: 'Missing plugin gate header',
    crossOriginRejected: 'Cross-origin request rejected',
    requestTooLarge: 'Request body too large',
    installSessionTitle: 'Skills & MCP · Install',
    installDefaultLabel: 'Install skill',
    subagentStopped: 'Subagent stopped: {reason}',
  },
}

/** Map DSH locale ids and browser-style tags to a supported Host locale. */
export function normalizeLocale(locale) {
  return String(locale ?? '').toLowerCase().split(/[-_]/)[0] === 'zh' ? 'zh' : 'en'
}

/** Translate one Host message, falling back to English and then the key. */
export function translate(locale, key, params = {}) {
  const dict = HOST_MESSAGES[normalizeLocale(locale)] ?? HOST_MESSAGES.en
  const template = dict[key] ?? HOST_MESSAGES.en[key] ?? key
  return String(template).replace(/\{(\w+)\}/g, (match, name) =>
    name in params ? String(params[name]) : match)
}

/** An error that keeps its message key so HTTP responses can re-localize it. */
export class LocalizedError extends Error {
  constructor(key, params = {}) {
    super(translate('zh', key, params))
    this.name = 'LocalizedError'
    this.i18nKey = key
    this.i18nParams = params
  }
}

export function localizedError(key, params = {}) {
  return new LocalizedError(key, params)
}

/** Convert a thrown error to the requested language, avoiding mixed languages. */
export function localizeError(error, locale) {
  if (error && typeof error.i18nKey === 'string' && error.i18nKey in HOST_MESSAGES.en) {
    return translate(locale, error.i18nKey, error.i18nParams ?? {})
  }
  return String(error?.message ?? error)
}

/** Localize the conventional `{ ok: false, error, errorKey }` result shape. */
export function localizeResult(result, locale) {
  if (!result || result.ok !== false || typeof result.errorKey !== 'string') return result
  return { ...result, error: translate(locale, result.errorKey, result.errorParams ?? {}) }
}
