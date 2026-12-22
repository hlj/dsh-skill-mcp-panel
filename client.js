window.__ModuleLoader__.load({
  id: '@local/dsh-mcp-skill-panel',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useMemo, useRef } = React

    const NS = 'dsh.mcpSkillPanel'
    const PANEL_ID = 'mcp-skill-panel'
    const ENDPOINT = '/dsh-mcp-skill-panel/api'

    const zh = {
      nav: '技能与MCP',
      mcpNav: 'MCP 服务器',
      skillNav: '技能',
      mcpSubtitle: '查看 MCP 服务器的连接状态，并管理托管与独立服务器。',
      mcpHelpLabel: '托管与独立的区别',
      mcpHelpManaged: '托管服务器由 mcp-manager 统一管理，可重启、测试连接并处理授权。',
      mcpHelpIndependent: '独立服务器每台单独一行，直接由 DSH 加载；可在本面板新增、编辑和启停，不经过 mcp-manager。',
      skillSubtitle: '按来源列出全部技能；文件技能可停用，内置技能只读。',
      refresh: '刷新',
      addManager: '新增托管服务器',
      addRow: '新增独立服务器',
      edit: '编辑',
      save: '保存',
      cancel: '取消',
      remove: '删除',
      enable: '启用',
      disable: '停用',
      restart: '重启',
      probe: '测试连接',
      migrate: '改为手动添加',
      enabled: '已启用',
      disabled: '已停用',
      builtin: '内置',
      empty: '暂无条目',
      loadFailed: '错误：',
      profileLayer: '当前配置',
      homeLayer: '全局配置',
      managerGroup: '托管服务器',
      serverRowGroup: '托管独立行（只读）',
      rowGroup: '独立服务器（手动添加）',
      managerHint: '由 mcp-manager 统一挂载和管理，可重启、测试连接。',
      serverRowHint: 'mcp-manager 的独立行；本面板只展示状态和运行时操作，配置请在 DSH 连接器或来源文件中修改。',
      rowHint: '每台服务器单独一行，不经过 mcp-manager。',
      colName: '名称',
      colTransport: '传输',
      colTarget: '目标',
      colState: '状态',
      colActions: '操作',
      colDescription: '说明',
      nameLabel: '服务器名称',
      idLabel: 'ID',
      configLabel: '配置（JSON）',
      noManager: '托管服务器管理不可用（未加载 mcp-manager）；重启/测试连接暂不可用。',
      confirmRemove: '确定删除该服务器？',
      saved: '已保存',
      probeOk: '连接成功',
      restarted: '已重启',
      migrated: '已迁移',
      stdio: 'stdio',
      http: 'HTTP',
      readonlyLayer: '只读',
      cwdLabel: '项目目录',
      cwdPlaceholder: '留空则使用默认目录',
      searchPlaceholder: '搜索技能…',
      skillsCount: '{n} 个',
      serversCount: '{n} 个',
      rootProjectDsh: '项目 · .dsh/skills',
      rootProjectAgents: '项目 · .agents/skills',
      rootUserDsh: '用户 · ~/.dsh/skills',
      rootUserAgents: '用户 · ~/.agents/skills',
      rootBundled: '随应用安装',
      rootRegistry: '插件提供',
      tipToggle: '停用后模型不会自动调用该技能',
      jsonError: 'JSON 解析错误：',
      autoId: '留空自动生成',
      editorNew: '新增 MCP 服务器',
      editorEdit: '编辑 MCP 服务器',
      moreActions: '更多操作',
      othersTitle: '其他生效的服务器',
      othersNote: '由安装包、智能体预设或插件提供；本面板只读，请在来源处修改。',
      globalTag: '全局',
      globalNote: '全局配置会被所有 profile 使用，并覆盖当前配置中的同名条目；保存前请确认。',
      globalManagerNote: '全局 mcp-manager 名单会覆盖当前配置里的整份服务器名单；保存前请确认其他 profile 的服务器已包含。',
      confirmGlobal: '这会修改全局配置，影响所有 profile。确定继续？',
      scopeLabel: '保存到',
      sourceBundle: '安装包',
      sourcePlugin: '插件注册',
      sourcePreset: '智能体预设',
      presetLabel: '预设',
      statusConnected: '已连接',
      statusConnecting: '连接中',
      statusReconnecting: '重连中',
      statusWaitingCredentials: '等待凭据',
      statusWaitingAuthorization: '待授权',
      statusFailed: '连接失败',
      statusClosed: '已断开',
      statusUnknown: '未知',
      toolsCount: '{n} 个工具',
      probeFailed: '连接失败：',
      auth: '授权',
      authCancel: '取消授权',
      authSignOut: '登出',
      authOpen: '打开授权页面',
      authStarted: '已开始授权，请在新页面完成登录后刷新状态。',
      authWaiting: '等待浏览器授权…',
      authConfirmSignOut: '确定清除该服务器的本地授权？',
      authSignedOut: '已登出',
      authCancelled: '已取消授权',
      authFailed: '授权失败：',
      layerError: '读取失败：',
      duplicateManager: '这一层有多条 mcp-manager 行，请先合并；合并前不会写入。',
      filterAll: '全部',
      skillDetails: '详情',
      skillHideDetails: '收起',
      skillWhen: '何时使用',
      skillPath: '文件',
      skillProvider: '提供方',
      skillSourceDir: '来源目录',
      skillOpenDir: '打开所在目录',
      skillZip: '打包 ZIP',
      skillOpening: '打开中…',
      skillZipping: '打包中…',
      skillNoPath: '该技能没有可用的文件路径',
      skillInternalPath: '该技能位于应用安装包内，无法在文件管理器中打开',
      registryUnavailable: '技能注册表不可用，只显示文件技能。',
      registryIncomplete: '技能注册表未完整加载，列表可能不完整。',
      noMatch: '没有匹配的技能',
      skillsEmpty: '暂无技能',
      clearCwd: '清除',
      skillToggledOn: '已启用 {name}',
      skillToggledOff: '已停用 {name}',
      deleteSkill: '删除',
      confirmDeleteSkill: '确定删除技能「{name}」？这会从磁盘删除技能文件/目录。',
      skillDeleted: '已删除 {name}',
      requestFailed: '请求失败',
      uploadFailed: '上传失败',
      readFailed: '读取失败',
      installSkill: '安装技能',
      installTitle: '安装新技能',
      installSource: '来源类型',
      installArchive: '压缩文件',
      installDirectory: '本机目录',
      installUrl: '网络地址',
      installHint: '安装由 DSH 子代理执行；面板只负责把来源交给子代理。',
      installArchiveHint: '支持 .zip / .tar / .tar.gz / .tgz',
      installDirectoryHint: '选择包含 SKILL.md 的目录',
      installUrlHint: '支持压缩包、SKILL.md 或仓库地址',
      installWorking: '已交给 DSH 子代理安装，可能需要一段时间…',
      installDone: '安装完成',
      installStart: '开始安装',
      installBusy: '安装中…',
      installChooseFile: '选择压缩文件',
      installChooseDir: '选择目录',
      installFailed: '安装失败：',
      installNoSource: '请先选择文件、目录或填写地址',
      installSelected: '已选择',
      installShowDetails: '查看详情',
      installHideDetails: '收起详情',
      installAnother: '再装一个',
      installClose: '完成',
      installRetry: '重试',
      installConclusion: '子代理已完成安装。',
      installPathLabel: '目录',
      installDescriptionLabel: '说明',
    }
    const en = {
      nav: 'Skills & MCP',
      mcpNav: 'MCP servers',
      skillNav: 'Skills',
      mcpSubtitle: 'Check MCP server connections and manage managed and independent servers.',
      mcpHelpLabel: 'Managed vs. independent',
      mcpHelpManaged: 'Managed servers are loaded together by mcp-manager, with restart, connection test, and authorization available.',
      mcpHelpIndependent: 'Independent servers are one row each and load directly through DSH; add, edit, enable, or disable them here without mcp-manager.',
      skillSubtitle: 'All skills by source; file-backed ones can be disabled, built-ins are read-only.',
      refresh: 'Refresh',
      addManager: 'Add managed server',
      addRow: 'Add independent server',
      edit: 'Edit',
      save: 'Save',
      cancel: 'Cancel',
      remove: 'Delete',
      enable: 'Enable',
      disable: 'Disable',
      restart: 'Restart',
      probe: 'Test connection',
      migrate: 'Convert to manual',
      enabled: 'Enabled',
      disabled: 'Disabled',
      builtin: 'Built-in',
      empty: 'No entries',
      loadFailed: 'Error: ',
      profileLayer: 'Current configuration',
      homeLayer: 'Global configuration',
      managerGroup: 'Managed servers',
      serverRowGroup: 'Manager server rows (read-only)',
      rowGroup: 'Independent servers (manual)',
      managerHint: 'Mounted and managed by mcp-manager; restart and test connection are available.',
      serverRowHint: 'A manager server row. This panel shows status and runtime actions; edit its config in the DSH Connectors tab or its source file.',
      rowHint: 'One row per server, outside mcp-manager.',
      colName: 'Name',
      colTransport: 'Transport',
      colTarget: 'Target',
      colState: 'State',
      colActions: 'Actions',
      colDescription: 'Description',
      nameLabel: 'Server name',
      idLabel: 'ID',
      configLabel: 'Config (JSON)',
      noManager: 'Managed server controls unavailable (mcp-manager not loaded); restart/test unavailable.',
      confirmRemove: 'Delete this server?',
      saved: 'Saved',
      probeOk: 'Connected',
      restarted: 'Restarted',
      migrated: 'Migrated',
      stdio: 'stdio',
      http: 'HTTP',
      readonlyLayer: 'read-only',
      cwdLabel: 'Project dir',
      cwdPlaceholder: 'Empty uses the default directory',
      searchPlaceholder: 'Search skills…',
      skillsCount: '{n} total',
      serversCount: '{n} total',
      rootProjectDsh: 'Project · .dsh/skills',
      rootProjectAgents: 'Project · .agents/skills',
      rootUserDsh: 'User · ~/.dsh/skills',
      rootUserAgents: 'User · ~/.agents/skills',
      rootBundled: 'Bundled with app',
      rootRegistry: 'Provided by plugins',
      tipToggle: 'Disabling stops the model from invoking this skill automatically',
      jsonError: 'JSON error: ',
      autoId: 'Auto when empty',
      editorNew: 'Add MCP server',
      editorEdit: 'Edit MCP server',
      moreActions: 'More actions',
      othersTitle: 'Other active servers',
      othersNote: 'Provided by a bundle, agent preset, or plugin; read-only here — edit at the source.',
      globalTag: 'Global',
      globalNote: 'The global configuration is shared by every profile and overrides same-named entries in the current configuration; confirm before saving.',
      globalManagerNote: 'A global mcp-manager list replaces the entire server list in the current configuration; make sure every other profile server is included before saving.',
      confirmGlobal: 'This changes the global configuration and affects every profile. Continue?',
      scopeLabel: 'Save to',
      sourceBundle: 'Bundle',
      sourcePlugin: 'Plugin',
      sourcePreset: 'Agent preset',
      presetLabel: 'Preset',
      statusConnected: 'Connected',
      statusConnecting: 'Connecting',
      statusReconnecting: 'Reconnecting',
      statusWaitingCredentials: 'Waiting for credentials',
      statusWaitingAuthorization: 'Authorization needed',
      statusFailed: 'Failed',
      statusClosed: 'Disconnected',
      statusUnknown: 'Unknown',
      toolsCount: 'Tools: {n}',
      probeFailed: 'Connection failed: ',
      auth: 'Authorize',
      authCancel: 'Cancel authorization',
      authSignOut: 'Sign out',
      authOpen: 'Open authorization page',
      authStarted: 'Authorization started; finish in the new page, then refresh.',
      authWaiting: 'Waiting for browser authorization…',
      authConfirmSignOut: 'Clear the local authorization for this server?',
      authSignedOut: 'Signed out',
      authCancelled: 'Authorization cancelled',
      authFailed: 'Authorization failed: ',
      layerError: 'Read failed: ',
      duplicateManager: 'This layer declares more than one mcp-manager row; merge them first. Writes are blocked until then.',
      filterAll: 'All',
      skillDetails: 'Details',
      skillHideDetails: 'Hide',
      skillWhen: 'When to use',
      skillPath: 'File',
      skillProvider: 'Provider',
      skillSourceDir: 'Source dir',
      skillOpenDir: 'Open containing folder',
      skillZip: 'Pack ZIP',
      skillOpening: 'Opening…',
      skillZipping: 'Packaging…',
      skillNoPath: 'This skill has no usable file path',
      skillInternalPath: 'This built-in skill is inside the app package and cannot be opened in a file manager',
      registryUnavailable: 'The skills registry is unavailable; only file-backed skills are shown.',
      registryIncomplete: 'The skills registry is incomplete; the list may be partial.',
      noMatch: 'No matching skills',
      skillsEmpty: 'No skills',
      clearCwd: 'Clear',
      skillToggledOn: 'Enabled {name}',
      skillToggledOff: 'Disabled {name}',
      deleteSkill: 'Delete',
      confirmDeleteSkill: 'Delete the skill "{name}"? This removes its file or directory from disk.',
      skillDeleted: 'Deleted {name}',
      requestFailed: 'Request failed',
      uploadFailed: 'Upload failed',
      readFailed: 'Read failed',
      installSkill: 'Install skill',
      installTitle: 'Install a new skill',
      installSource: 'Source',
      installArchive: 'Archive file',
      installDirectory: 'Local directory',
      installUrl: 'Network URL',
      installHint: 'A DSH subagent performs the install; the panel only hands over the source.',
      installArchiveHint: 'Supports .zip / .tar / .tar.gz / .tgz',
      installDirectoryHint: 'Choose a directory that contains SKILL.md',
      installUrlHint: 'Archive, raw SKILL.md, or repository URL',
      installWorking: 'Handed to a DSH subagent; this may take a while…',
      installDone: 'Installed',
      installStart: 'Install',
      installBusy: 'Installing…',
      installChooseFile: 'Choose archive',
      installChooseDir: 'Choose directory',
      installFailed: 'Install failed: ',
      installNoSource: 'Choose a file/directory or enter an address first',
      installSelected: 'Selected',
      installShowDetails: 'Show details',
      installHideDetails: 'Hide details',
      installAnother: 'Install another',
      installClose: 'Done',
      installRetry: 'Retry',
      installConclusion: 'The subagent completed the install.',
      installPathLabel: 'Directory',
      installDescriptionLabel: 'Description',
    }

    const ROOT_LABEL = {
      'project-dsh': 'rootProjectDsh',
      'project-agents': 'rootProjectAgents',
      'user-dsh': 'rootUserDsh',
      'user-agents': 'rootUserAgents',
      bundled: 'rootBundled',
    }

    let requestLocale = ''

    function api(op, args) {
      return fetch(ENDPOINT, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'content-type': 'application/json',
          'x-dsh-plugin': 'dsh-mcp-skill-panel',
          ...(requestLocale ? { 'x-dsh-locale': requestLocale } : {}),
        },
        body: JSON.stringify({ op, args: args || {} }),
      })
        .then((response) => response.json().then((payload) => ({ ok: response.ok, payload })))
        .catch((error) => ({ ok: false, payload: { ok: false, error: String(error && error.message) } }))
    }

    function downloadZip(filename, base64) {
      const binary = window.atob(String(base64 || ''))
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }))
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.style.display = 'none'
      document.body.appendChild(link)
      try {
        link.click()
      } finally {
        link.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    }

    const CSS = `
      .msp-page { width: 100%; min-width: 0; height: 100%; min-height: 0;
        color: var(--dsw-alias-label-primary, #1f2328); background: var(--dsw-alias-bg-base, #ffffff);
        font-size: 14px; line-height: 1.6; display: flex; overflow: hidden; }
      .msp-scroll { scrollbar-gutter: stable; flex: 1; min-height: 0; overflow: auto; }
      .msp-content { max-width: 860px; margin: 0 auto; padding: 28px clamp(24px, 4vw, 48px) 48px; }
      @media (width <= 767px) { .msp-content { padding-inline: 20px; } }

      .msp-heading { flex-wrap: wrap; justify-content: space-between; align-items: center;
        gap: 16px; margin-bottom: 4px; display: flex; }
      .msp-headingTitle { font-size: 20px; font-weight: 650; letter-spacing: .2px; margin: 0; }
      .msp-headingDesc { font-size: 13px; opacity: .62; margin: 4px 0 0; }
      .msp-headingActions { display: flex; gap: 8px; flex-wrap: wrap; }

      .msp-tabs { display: flex; gap: 4px; margin: 20px 0 20px; border-bottom: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26)); }
      .msp-tab { font-size: 13.5px; padding: 7px 14px 9px; border: 0; background: transparent;
        color: inherit; cursor: pointer; opacity: .58; border-bottom: 2px solid transparent; margin-bottom: -1px;
        transition: opacity .15s ease; }
      .msp-tab:hover { opacity: .85; }
      .msp-tab[data-on='1'] { opacity: 1; font-weight: 600; border-bottom-color: var(--dsw-alias-brand-primary, #2b6cb0); }

      .msp-section { margin-bottom: 28px; }
      .msp-sectionHead { display: flex; align-items: baseline; gap: 10px; margin-bottom: 10px; }
      .msp-sectionTitle { font-size: 14px; font-weight: 650; letter-spacing: .2px; }
      .msp-sectionCount { font-size: 12px; opacity: .5; }
      .msp-roTag { font-size: 11px; font-weight: 500; padding: 1px 8px; border-radius: 999px;
        border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26)); opacity: .6; }
      .msp-globalTag { font-size: 11px; font-weight: 550; padding: 1px 8px; border-radius: 999px;
        color: var(--dsw-alias-state-warning-primary, #b7791f);
        border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warning-primary, #b7791f) 38%, transparent); }

      .msp-group { margin-bottom: 14px; }
      .msp-groupLabel { font-size: 11.5px; font-weight: 600; opacity: .52; letter-spacing: .5px;
        text-transform: uppercase; margin: 14px 0 6px; }
      .msp-list { border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26));
        border-radius: 10px; overflow: visible; }
      .msp-list > :first-child { border-top-left-radius: 9px; border-top-right-radius: 9px; }
      .msp-list > :last-child { border-bottom-left-radius: 9px; border-bottom-right-radius: 9px; }
      .msp-list > * + * { border-top: 1px solid
        color-mix(in srgb, var(--dsw-alias-border-l, rgba(127,127,127,.26)) 55%, transparent); }
      .msp-row { display: flex; align-items: center; gap: 12px; padding: 10px 14px;
        background: transparent; transition: background .12s ease; }
      .msp-row:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.07)); }
      .msp-rowMain { flex: 1; min-width: 0; }
      .msp-rowTitle { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
      .msp-rowName { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px;
        font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .msp-rowSub { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px;
        opacity: .5; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 460px; }
      .msp-rowDesc { font-size: 12.5px; opacity: .68; margin-top: 2px;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .msp-tag { flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        min-width: 58px; font-size: 11px; font-weight: 550; padding: 2px 9px; border-radius: 999px;
        border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26)); opacity: .75; }
      .msp-tag::before { content: ''; flex: none; width: 6px; height: 6px; border-radius: 50%;
        background: currentColor; }
      .msp-tag[data-k='on'] { color: var(--dsw-alias-state-success-primary, #2f855a);
        border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #2f855a) 40%, transparent); opacity: 1; }
      .msp-tag[data-k='off'] { opacity: .45; }
      .msp-tag[data-k='builtin'] { opacity: .5; }
      .msp-tag[data-k='warn'] { color: var(--dsw-alias-state-warning-primary, #b7791f);
        border-color: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #b7791f) 40%, transparent); opacity: 1; }
      .msp-tag[data-k='err'] { color: var(--dsw-alias-state-error-primary, #c0392b);
        border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #c0392b) 40%, transparent); opacity: 1; }
      .msp-tag[data-k='muted'] { opacity: .5; }
      .msp-actions { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }

      .msp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        font-size: 12px; padding: 4px 11px; border-radius: 6px;
        border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26)); background: transparent; color: inherit;
        cursor: pointer; transition: background .12s ease, border-color .12s ease; white-space: nowrap; }
      .msp-btn:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.09)); }
      .msp-btn:disabled { opacity: .4; cursor: default; }
      .msp-row .msp-btn { border-color: transparent; }
      .msp-row .msp-btn:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12)); }
      .msp-btn[data-k='primary'] { border-color: var(--dsw-alias-brand-primary, #2b6cb0);
        color: var(--dsw-alias-brand-primary, #2b6cb0); font-weight: 550; }
      .msp-btn[data-k='primary']:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary, #2b6cb0) 12%, transparent); }
      .msp-btnSpin { flex: none; width: 11px; height: 11px; border: 2px solid currentColor;
        border-top-color: transparent; border-radius: 50%; animation: msp-spin .8s linear infinite; }
      .msp-btn[data-k='danger'] { color: var(--dsw-alias-state-error-primary, #c0392b);
        border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #c0392b) 35%, transparent); }
      .msp-btn[data-k='danger']:hover { background: var(--dsw-alias-interactive-bg-hover-danger, rgba(192,57,43,.12));
        border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #c0392b) 45%, transparent);
        color: var(--dsw-alias-state-error-primary, #c0392b); }

      .msp-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 18px; }
      .msp-input { font-size: 13px; padding: 5px 11px; border-radius: 7px;
        border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26)); background: transparent; color: inherit;
        min-width: 240px; transition: border-color .12s ease; }
      .msp-input::placeholder { opacity: .45; }
      .msp-input:focus { outline: none; border-color: var(--dsw-alias-brand-primary, #2b6cb0); }
      .msp-toolbarLabel { font-size: 12.5px; opacity: .55; }

      .msp-chips { display: flex; gap: 6px; flex-wrap: wrap; margin: 0 0 18px; }
      .msp-chip { font-size: 12px; padding: 3px 10px; border-radius: 999px;
        border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26)); background: transparent;
        color: inherit; cursor: pointer; opacity: .6; }
      .msp-chip:hover { opacity: .85; }
      .msp-chip[data-on='1'] { opacity: 1; font-weight: 600;
        border-color: var(--dsw-alias-brand-primary, #2b6cb0);
        color: var(--dsw-alias-brand-primary, #2b6cb0);
        background: color-mix(in srgb, var(--dsw-alias-brand-primary, #2b6cb0) 9%, transparent); }
      .msp-chipCount { opacity: .6; margin-left: 3px; font-variant-numeric: tabular-nums; }

      .msp-note { font-size: 12.5px; opacity: .58; margin: 0 0 14px; }
      .msp-mcpHelp { margin: 16px 0 18px; padding: 10px 14px; border-radius: 10px;
        border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary, #2b6cb0) 22%,
          var(--dsw-alias-border-l, rgba(127,127,127,.26)));
        background: color-mix(in srgb, var(--dsw-alias-brand-primary, #2b6cb0) 4%, transparent); }
      .msp-mcpHelpTitle { font-size: 12px; font-weight: 600; letter-spacing: .2px;
        opacity: .72; margin-bottom: 5px; }
      .msp-mcpHelpText { font-size: 12.5px; line-height: 1.55; opacity: .7; }
      .msp-mcpHelpText + .msp-mcpHelpText { margin-top: 3px; }
      .msp-warn { font-size: 13px; color: var(--dsw-alias-state-warning-primary, #b7791f);
        margin: 0 0 14px; padding: 8px 12px; border-radius: 8px;
        background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #b7791f) 8%, transparent); }
      .msp-error { font-size: 13px; color: var(--dsw-alias-state-error-primary, #c0392b);
        margin: 0 0 14px; padding: 8px 12px; border-radius: 8px;
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #c0392b) 8%, transparent); }
      .msp-ok { font-size: 13px; color: var(--dsw-alias-state-success-primary, #2f855a); margin: 0 0 12px; }
      .msp-statusDock { position: sticky; top: 0; z-index: 20; padding: 6px 0; margin-bottom: 8px;
        background: var(--dsw-alias-bg-base, #ffffff); }
      .msp-statusDock .msp-error, .msp-statusDock .msp-ok { margin-bottom: 0; }
      .msp-statusDock > * + * { margin-top: 6px; }
      .msp-auth { font-size: 13px; margin: 0 0 12px; padding: 8px 12px; border-radius: 8px;
        border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26));
        display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .msp-auth a { color: var(--dsw-alias-brand-primary, #2b6cb0); }
      .msp-empty { padding: 34px 0; text-align: center; opacity: .55; font-size: 13px; }
      .msp-empty svg { display: block; margin: 0 auto 8px; }
      .msp-loading { padding: 48px 0; text-align: center; opacity: .5; font-size: 13px; }
      .msp-loading::before { content: ''; display: block; width: 16px; height: 16px; margin: 0 auto 10px;
        border: 2px solid currentColor; border-top-color: transparent; border-radius: 50%;
        animation: msp-spin .8s linear infinite; }
      @keyframes msp-spin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { .msp-loading::before, .msp-btnSpin { animation: none; } }

      .msp-more { position: relative; display: inline-flex; }
      .msp-moreBtn { font-size: 13px; line-height: 1; padding: 5px 8px; letter-spacing: 1px; }
      .msp-menu { position: absolute; right: 0; top: calc(100% + 4px); z-index: 40; min-width: 148px;
        padding: 5px; border-radius: 9px; border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26));
        background: var(--dsw-alias-bg-base, #fff); box-shadow: 0 8px 24px rgba(0,0,0,.14); }
      .msp-menuItem { display: block; width: 100%; text-align: left; font-size: 12.5px; padding: 6px 10px;
        border: 0; border-radius: 6px; background: transparent; color: inherit; cursor: pointer; white-space: nowrap; }
      .msp-menuItem:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.09)); }
      .msp-menuItem:disabled { opacity: .4; cursor: default; }
      .msp-menuItem:disabled:hover { background: transparent; }
      .msp-menuItem[data-k='danger'] { color: var(--dsw-alias-state-error-primary, #c0392b); }
      .msp-menuItem[data-k='danger']:hover { background: var(--dsw-alias-interactive-bg-hover-danger, rgba(192,57,43,.12)); }
      .msp-menuSep { height: 1px; margin: 4px 6px; background: var(--dsw-alias-border-l, rgba(127,127,127,.2)); }

      .msp-details { padding: 10px 14px; border-radius: 0; border: 0;
        background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.05)); }
      .msp-kv { display: flex; gap: 10px; font-size: 12px; margin-top: 4px; }
      .msp-kvLabel { opacity: .5; flex: none; min-width: 58px; }
      .msp-kvValue { word-break: break-word; }
      .msp-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; }

      .msp-editor { border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26)); border-radius: 12px;
        margin-bottom: 20px; overflow: hidden; background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.06)); }
      .msp-editorHead { padding: 13px 18px; font-size: 14px; font-weight: 650; letter-spacing: .2px;
        border-bottom: 1px solid color-mix(in srgb, var(--dsw-alias-border-l, rgba(127,127,127,.26)) 55%, transparent); }
      .msp-editorBody { padding: 16px 18px; display: flex; flex-direction: column; gap: 14px; }
      .msp-editorBody .msp-warn, .msp-editorBody .msp-note, .msp-editorBody .msp-ok { margin-bottom: 0; }
      .msp-editorFields { display: flex; gap: 14px; flex-wrap: wrap; }
      .msp-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
      .msp-editorFields > .msp-field { flex: 1 1 200px; }
      .msp-fieldFull { flex: none; width: 100%; }
      .msp-fieldLabel { font-size: 12px; opacity: .6; }
      .msp-field .msp-input { width: 100%; box-sizing: border-box; min-width: 0; }
      .msp-textarea { width: 100%; box-sizing: border-box; min-height: 128px;
        font-family: ui-monospace, Menlo, monospace; font-size: 12.5px; line-height: 1.55;
        padding: 10px 12px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26));
        background: var(--dsw-alias-bg-base, #ffffff); color: inherit; resize: vertical; }
      .msp-textarea:focus { outline: none; border-color: var(--dsw-alias-brand-primary, #2b6cb0); }
      .msp-editorActions { display: flex; gap: 8px; padding: 0 18px 16px; justify-content: flex-end; }
      .msp-editorError { font-size: 12.5px; color: var(--dsw-alias-state-error-primary, #c0392b); padding: 0; }

      .msp-seg { display: inline-flex; gap: 3px; padding: 3px; border-radius: 9px; width: fit-content;
        border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26));
        background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.07)); }
      .msp-segItem { position: relative; display: inline-flex; align-items: center; font-size: 12.5px;
        padding: 5px 14px; border-radius: 6px; cursor: pointer; opacity: .6;
        transition: opacity .12s ease, background .12s ease; }
      .msp-segItem:hover { opacity: .85; }
      .msp-segItem[data-on='1'] { opacity: 1; font-weight: 600;
        background: var(--dsw-alias-bg-base, #fff); box-shadow: 0 1px 4px rgba(0,0,0,.12); }
      .msp-segItem input { position: absolute; opacity: 0; pointer-events: none; }

      .msp-file { position: relative; display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
        cursor: pointer; min-height: 28px; }
      .msp-file input[type='file'] { position: absolute; width: 1px; height: 1px; opacity: 0; }
      .msp-fileName { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; opacity: .7;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 380px; }

      .msp-installResultHead { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; }
      .msp-installResultHead.is-ok { color: var(--dsw-alias-state-success-primary, #2f855a); }
      .msp-installResultHead.is-error { color: var(--dsw-alias-state-error-primary, #c0392b); }
      .msp-installSummary { display: flex; flex-direction: column; gap: 4px; }
      .msp-installMeta { display: flex; gap: 8px; font-size: 12px; line-height: 1.5; }
      .msp-installMetaLabel { flex: 0 0 auto; color: var(--dsw-alias-label-tertiary, #718096); }
      .msp-installMetaValue { min-width: 0; overflow-wrap: anywhere; color: var(--dsw-alias-label-secondary, #4a5568); }
      .msp-installDetails { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
      .msp-installOutput { width: 100%; box-sizing: border-box; max-height: 240px; overflow: auto; white-space: pre-wrap;
        word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px;
        line-height: 1.5; padding: 10px 12px; border-radius: 8px;
        border: 1px solid var(--dsw-alias-border-l, rgba(127,127,127,.26));
        background: var(--dsw-alias-bg-base, #ffffff); }
    `
    const CSS_ID = 'dsh-mcp-skill-panel-css'
    function ensureCss() {
      if (typeof document === 'undefined') return
      const existing = document.getElementById(CSS_ID)
      if (existing) {
        // Module may be re-applied (hot reload) while the old <style> persists;
        // refresh it so new markup never renders against stale CSS.
        if (existing.textContent !== CSS) existing.textContent = CSS
        return
      }
      const style = document.createElement('style')
      style.id = CSS_ID
      style.textContent = CSS
      document.head.appendChild(style)
    }

    const Tag = ({ kind, children, title }) =>
      h('span', { className: 'msp-tag', 'data-k': kind || '', title: title || '' }, children)

    // Empty list placeholder: small inbox icon plus the message.
    const Empty = ({ text }) =>
      h('div', { className: 'msp-empty' },
        h('svg', { width: 30, height: 30, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
          strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
          h('path', { d: 'M4 13.5 5.6 6a1 1 0 0 1 1-.8h10.8a1 1 0 0 1 1 .8L20 13.5' }),
          h('path', { d: 'M4 13.5h4.2l1.4 2.5h4.8l1.4-2.5H20V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18z' })),
        h('div', null, text))

    /** The visible status of one managed server, compressed to a tag. */
    function statusInfo(t, status, enabled, managed) {
      if (!managed) {
        return { kind: enabled ? 'on' : 'off', label: enabled ? t('enabled') : t('disabled'), title: '' }
      }
      const state = status && status.state
      if (state === 'connected') {
        return { kind: 'on', label: t('statusConnected'), title: t('toolsCount', { n: status.toolCount ?? 0 }) }
      }
      if (state === 'connecting') return { kind: 'warn', label: t('statusConnecting'), title: '' }
      if (state === 'reconnecting') {
        return { kind: 'warn', label: t('statusReconnecting'), title: status.lastError || '' }
      }
      if (state === 'waiting-credentials') {
        return { kind: 'warn', label: t('statusWaitingCredentials'), title: status.lastError || '' }
      }
      if (state === 'waiting-authorization') {
        return { kind: 'warn', label: t('statusWaitingAuthorization'), title: status.lastError || '' }
      }
      if (state === 'failed') {
        return {
          kind: 'err',
          label: t('statusFailed'),
          title: status.lastError || status.result?.cleanupError || '',
        }
      }
      if (state === 'closed') {
        return { kind: 'muted', label: t('statusClosed'), title: status.result?.cleanupError || '' }
      }
      if (state === 'disabled' || enabled === false) {
        return { kind: 'off', label: t('disabled'), title: '' }
      }
      return { kind: enabled ? 'on' : 'off', label: enabled ? t('enabled') : t('disabled'), title: '' }
    }

    function sourceLabel(t, other) {
      if (other.source === 'preset') return t('sourcePreset')
      if (other.kind === 'registered' || other.source === 'plugin') return t('sourcePlugin')
      if (other.kind === 'client') return t('sourceBundle')
      return t('sourceBundle')
    }

    /** Secondary row actions live behind one overflow button. */
    function MoreMenu({ items, label, disabled = false, busy = false, busyLabel }) {
      const [open, setOpen] = useState(false)
      const ref = useRef(null)
      useEffect(() => {
        if (!open) return undefined
        const close = (event) => {
          if (ref.current && !ref.current.contains(event.target)) setOpen(false)
        }
        const esc = (event) => { if (event.key === 'Escape') setOpen(false) }
        document.addEventListener('mousedown', close)
        document.addEventListener('keydown', esc)
        return () => {
          document.removeEventListener('mousedown', close)
          document.removeEventListener('keydown', esc)
        }
      }, [open])
      if (items.length === 0) return null
      return h('span', { className: 'msp-more', ref },
        h('button', {
          className: 'msp-btn msp-moreBtn',
          'aria-label': busy ? (busyLabel || label) : label,
          'aria-busy': busy ? 'true' : undefined,
          'aria-haspopup': 'menu',
          'aria-expanded': open ? 'true' : 'false',
          disabled,
          onClick: () => setOpen((v) => !v),
        }, busy
          ? h('span', { className: 'msp-btnSpin', 'aria-hidden': true })
          : '⋯'),
        open
          ? h('div', { className: 'msp-menu', role: 'menu' },
              items.map((item, index) =>
                item === 'sep'
                  ? h('div', { className: 'msp-menuSep', key: 'sep' + index })
                  : h('button', {
                      key: item.label,
                      className: 'msp-menuItem',
                      'data-k': item.danger ? 'danger' : '',
                      role: 'menuitem',
                      disabled: Boolean(item.disabled),
                      title: item.title,
                      'aria-label': item.disabled && item.title ? `${item.label}: ${item.title}` : undefined,
                      onClick: () => {
                        if (item.disabled) return undefined
                        setOpen(false)
                        return item.onSelect()
                      },
                    }, item.label)))
          : null,
      )
    }

    // ------------------------------------------------------------------ MCP
    function McpTab({ t }) {
      const [state, setState] = useState(null)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [auth, setAuth] = useState(null)
      const [busy, setBusy] = useState(false)
      const [editor, setEditor] = useState(null)
      const busyRef = useRef(false)

      const load = useCallback((silent = false) => {
        if (!silent) setBusy(true)
        return api('state', {}).then(({ ok, payload }) => {
          if (!silent) setBusy(false)
          if (!ok || payload.ok === false) setError(payload.error || t('requestFailed'))
          else { setError(''); setState(payload) }
          return payload
        })
      }, [])
      useEffect(() => { load() }, [load])
      useEffect(() => { busyRef.current = busy }, [busy])
      useEffect(() => {
        const id = setInterval(() => {
          if (busyRef.current) return
          if (typeof document !== 'undefined' && document.hidden) return
          load(true)
        }, 15000)
        return () => clearInterval(id)
      }, [load])

      const run = useCallback((op, args, message) => {
        setNotice('')
        setAuth(null)
        setError('')
        setBusy(true)
        return api(op, args).then(({ ok, payload }) => {
          setBusy(false)
          if (!ok || payload.ok === false) {
            setError(payload.error || t('requestFailed'))
            return null
          }
          setError('')
          if (message) setNotice(message)
          load(true)
          return payload
        })
      }, [load])

      const refresh = () => load()

      const toggleManager = (entry, scope) => {
        if (scope === 'home' && !window.confirm(t('confirmGlobal'))) return
        run('manager-toggle', { name: entry.serverName, enabled: !entry.enabled, scope }, t('saved'))
      }

      const toggleRow = (entry, scope) => {
        if (scope === 'home' && !window.confirm(t('confirmGlobal'))) return
        // The patch stores the loader's negative `disabled` flag; row-toggle takes positive `enabled`.
        run('row-toggle', { id: entry.id, enabled: entry.disabled === true, scope }, t('saved'))
      }

      const removeManager = (entry, scope) => {
        const prompt = scope === 'home' ? `${t('confirmGlobal')}\n${t('confirmRemove')}` : t('confirmRemove')
        if (!window.confirm(prompt)) return
        run('manager-delete', { name: entry.serverName, scope }, t('saved'))
      }

      const removeRow = (entry, scope) => {
        const prompt = scope === 'home' ? `${t('confirmGlobal')}\n${t('confirmRemove')}` : t('confirmRemove')
        if (!window.confirm(prompt)) return
        run('row-delete', { id: entry.id, scope }, t('saved'))
      }

      const migrate = (entry, scope) => {
        if (scope === 'home' && !window.confirm(t('confirmGlobal'))) return null
        const rowId = 'mcp-' + entry.serverName.replace(/[^a-z0-9-]/gi, '-').toLowerCase()
        return run('row-add', {
          id: rowId,
          config: { ...entry.entry, serverName: entry.serverName },
          scope,
        }).then((payload) => {
          if (payload) return run('manager-delete', { name: entry.serverName, scope }, t('migrated'))
          return null
        })
      }

      const probe = (name) => {
        setBusy(true)
        setError('')
        setNotice('')
        setAuth(null)
        return api('manager-probe', { name }).then(({ ok, payload }) => {
          setBusy(false)
          const detail = payload && payload.probe ? payload.probe : null
          if (!ok || payload.ok === false || (detail && detail.ok === false)) {
            setError(t('probeFailed') + String((detail && detail.message) || (payload && payload.error) || t('requestFailed')))
            return
          }
          const tools = detail && Number.isFinite(detail.toolCount) ? detail.toolCount : 0
          const info = detail && detail.serverInfo
            ? ` · ${detail.serverInfo.name} ${detail.serverInfo.version}`
            : ''
          setNotice(`${t('probeOk')} · ${t('toolsCount', { n: tools })}${info}`)
          load(true)
        })
      }

      const authorize = (name) => {
        setBusy(true)
        setError('')
        setNotice('')
        setAuth(null)
        return api('manager-authorize', { name }).then(({ ok, payload }) => {
          setBusy(false)
          if (!ok || payload.ok === false) {
            setError(t('authFailed') + String(payload.error || t('requestFailed')))
            return
          }
          const attempt = payload.attempt || {}
          setAuth({ name, url: attempt.authorizationUrl, id: attempt.id })
          setNotice(attempt.phase === 'authorized' ? t('saved') : (attempt.authorizationUrl ? t('authStarted') : t('authWaiting')))
          load(true)
        })
      }

      const cancelAuth = (name, id) => {
        if (!id) return
        run('manager-authorize-cancel', { name, id }, t('authCancelled')).then((payload) => {
          if (payload) setAuth(null)
        })
      }

      const signOut = (name) => {
        if (!window.confirm(t('authConfirmSignOut'))) return
        run('manager-signout', { name }, t('authSignedOut')).then((payload) => {
          if (payload) setAuth(null)
        })
      }

      const editorFor = (kind, entry, scope = 'profile') => setEditor({ kind, entry, scope })

      const renderManagerRow = (layer, entry) => {
        const config = entry.entry || {}
        const target = config.transport === 'stdio'
          ? [config.command, ...(config.args || [])].join(' ')
          : config.url
        const st = statusInfo(t, entry.status, entry.enabled, true)
        const canManage = !!(state && state.services && state.services.manager)
        const editable = layer.editable === true
        const items = editable ? [
          canManage
            ? { label: t('restart'), onSelect: () => run('manager-restart', { name: entry.serverName }, t('restarted')) }
            : null,
          canManage ? { label: t('probe'), onSelect: () => probe(entry.serverName) } : null,
          canManage && (entry.oauth || entry.authorization)
            ? {
                label: entry.authorization ? t('authCancel') : t('auth'),
                onSelect: () => entry.authorization
                  ? cancelAuth(entry.serverName, entry.authorization.id)
                  : authorize(entry.serverName),
              }
            : null,
          canManage && entry.authorization && entry.authorization.authorizationUrl
            ? {
                label: t('authOpen'),
                onSelect: () => window.open(entry.authorization.authorizationUrl, '_blank', 'noopener'),
              }
            : null,
          canManage && entry.oauth
            ? { label: t('authSignOut'), onSelect: () => signOut(entry.serverName) }
            : null,
          { label: t('migrate'), onSelect: () => migrate(entry, layer.layer) },
          'sep',
          { label: t('remove'), danger: true, onSelect: () => removeManager(entry, layer.layer) },
        ].filter(Boolean) : []
        const detail = st.kind === 'err' || st.kind === 'warn' ? st.title : ''
        return h('div', { className: 'msp-row', key: layer.layer + '-m-' + entry.serverName },
          h('div', { className: 'msp-rowMain' },
            h('div', { className: 'msp-rowTitle' },
              h('span', { className: 'msp-rowName', title: entry.serverName }, entry.serverName),
              h(Tag, { kind: st.kind, title: st.title }, st.label)),
            h('div', { className: 'msp-rowSub', title: target || '' },
              `${config.transport === 'stdio' ? t('stdio') : t('http')} · ${target || '—'}`),
            detail ? h('div', { className: 'msp-rowDesc', title: detail }, detail) : null,
          ),
          editable ? h('div', { className: 'msp-actions' },
            h('button', { className: 'msp-btn', disabled: busy, onClick: () => toggleManager(entry, layer.layer) },
              entry.enabled ? t('disable') : t('enable')),
            h('button', { className: 'msp-btn', disabled: busy, onClick: () => editorFor('manager', entry, layer.layer) }, t('edit')),
            h(MoreMenu, { items, label: t('moreActions') }),
          ) : null,
        )
      }

      const renderServerRow = (layer, row) => {
        const st = statusInfo(t, row.status, !row.disabled, true)
        const editable = layer.editable === true
        const canManage = !!(state && state.services && state.services.manager)
        const items = editable && canManage ? [
          { label: t('restart'), onSelect: () => run('manager-restart', { name: row.serverName }, t('restarted')) },
          { label: t('probe'), onSelect: () => probe(row.serverName) },
          row.oauth || row.authorization
            ? {
                label: row.authorization ? t('authCancel') : t('auth'),
                onSelect: () => row.authorization
                  ? cancelAuth(row.serverName, row.authorization.id)
                  : authorize(row.serverName),
              }
            : null,
          row.authorization && row.authorization.authorizationUrl
            ? {
                label: t('authOpen'),
                onSelect: () => window.open(row.authorization.authorizationUrl, '_blank', 'noopener'),
              }
            : null,
          row.oauth ? { label: t('authSignOut'), onSelect: () => signOut(row.serverName) } : null,
        ].filter(Boolean) : []
        const detail = st.kind === 'err' || st.kind === 'warn' ? st.title : ''
        return h('div', { className: 'msp-row', key: layer.layer + '-sr-' + row.id },
          h('div', { className: 'msp-rowMain' },
            h('div', { className: 'msp-rowTitle' },
              h('span', { className: 'msp-rowName', title: row.serverName }, row.serverName),
              h(Tag, { kind: st.kind, title: st.title }, st.label)),
            h('div', { className: 'msp-rowSub', title: row.endpoint || '' },
              `${row.transport === 'stdio' ? t('stdio') : t('http')} · ${row.endpoint || '—'}`),
            detail ? h('div', { className: 'msp-rowDesc', title: detail }, detail) : null,
          ),
          editable && items.length
            ? h('div', { className: 'msp-actions' }, h(MoreMenu, { items, label: t('moreActions') }))
            : null,
        )
      }

      const renderClientRow = (layer, row) => {
        const st = statusInfo(t, undefined, !row.disabled, false)
        const editable = layer.editable === true
        return h('div', { className: 'msp-row', key: layer.layer + '-r-' + row.id },
          h('div', { className: 'msp-rowMain' },
            h('div', { className: 'msp-rowTitle' },
              h('span', { className: 'msp-rowName', title: row.serverName }, row.serverName),
              h(Tag, { kind: st.kind }, st.label)),
            h('div', { className: 'msp-rowSub', title: row.endpoint || '' },
              `${row.transport === 'stdio' ? t('stdio') : t('http')} · ${row.endpoint || '—'}`),
          ),
          editable ? h('div', { className: 'msp-actions' },
            h('button', { className: 'msp-btn', disabled: busy, onClick: () => toggleRow(row, layer.layer) },
              row.disabled ? t('enable') : t('disable')),
            h('button', { className: 'msp-btn', disabled: busy, onClick: () => editorFor('row', row, layer.layer) }, t('edit')),
            h(MoreMenu, {
              items: [{ label: t('remove'), danger: true, onSelect: () => removeRow(row, layer.layer) }],
              label: t('moreActions'),
            }),
          ) : null,
        )
      }

      const group = (label, rows, hint) => rows.length === 0
        ? null
        : h('div', { className: 'msp-group' },
            h('div', { className: 'msp-groupLabel', title: hint || '' }, label),
            h('div', { className: 'msp-list' }, ...rows))

      const section = (layer) => {
        const manager = layer.manager || []
        const serverRows = layer.serverRows || []
        const rows = layer.rows || []
        const total = manager.length + serverRows.length + rows.length
        const isGlobal = layer.global === true || layer.layer === 'home'
        return h('div', { className: 'msp-section' },
          h('div', { className: 'msp-sectionHead' },
            h('span', { className: 'msp-sectionTitle', title: layer.path || '' },
              t(layer.layer === 'profile' ? 'profileLayer' : 'homeLayer')),
            h('span', { className: 'msp-sectionCount' }, t('serversCount', { n: total })),
            isGlobal ? h('span', { className: 'msp-globalTag' }, t('globalTag')) : null,
            layer.editable ? null : h('span', { className: 'msp-roTag' }, t('readonlyLayer')),
          ),
          layer.error ? h('div', { className: 'msp-error', role: 'alert' }, t('layerError') + layer.error) : null,
          layer.duplicateManager ? h('div', { className: 'msp-warn' }, t('duplicateManager')) : null,
          isGlobal && total > 0 ? h('div', { className: 'msp-warn' }, t('globalNote')) : null,
          group(t('managerGroup'), manager.map((entry) => renderManagerRow(layer, entry)), t('managerHint')),
          group(t('serverRowGroup'), serverRows.map((row) => renderServerRow(layer, row)), t('serverRowHint')),
          group(t('rowGroup'), rows.map((row) => renderClientRow(layer, row)), t('rowHint')),
          total === 0 ? h(Empty, { text: t('empty') }) : null,
        )
      }

      const renderOtherRow = (other) => {
        const st = other.status ? statusInfo(t, other.status, true, true) : null
        const meta = other.endpoint
          ? `${other.transport === 'stdio' ? t('stdio') : t('http')} · ${other.endpoint}`
          : ''
        const preset = other.presetName ? `${t('presetLabel')}: ${other.presetName}` : ''
        const sub = [meta, preset].filter(Boolean).join(' · ')
        return h('div', { className: 'msp-row', key: 'other-' + (other.key || other.id || other.name) },
          h('div', { className: 'msp-rowMain' },
            h('div', { className: 'msp-rowTitle' },
              h('span', { className: 'msp-rowName', title: other.name }, other.name),
              h(Tag, { kind: 'muted' }, sourceLabel(t, other)),
              other.disabled && !other.status ? h(Tag, { kind: 'off' }, t('disabled')) : null,
              st ? h(Tag, { kind: st.kind, title: st.title }, st.label) : null),
            sub ? h('div', { className: 'msp-rowSub', title: sub }, sub) : null,
          ),
        )
      }

      const others = state && Array.isArray(state.others) ? state.others : []
      const allowGlobal = !!(state && state.services && state.services.scopes)
      const othersSection = others.length === 0 ? null : h('div', { className: 'msp-section' },
        h('div', { className: 'msp-sectionHead' },
          h('span', { className: 'msp-sectionTitle' }, t('othersTitle')),
          h('span', { className: 'msp-sectionCount' }, t('serversCount', { n: others.length })),
        ),
        h('p', { className: 'msp-note' }, t('othersNote')),
        h('div', { className: 'msp-list' }, others.map(renderOtherRow)),
      )

      const authNotice = auth ? h('div', { className: 'msp-auth', role: 'status' },
        h('span', null, auth.url ? t('authStarted') : t('authWaiting')),
        auth.url
          ? h('a', { href: auth.url, target: '_blank', rel: 'noopener noreferrer' }, t('authOpen'))
          : null,
        auth.id
          ? h('button', { className: 'msp-btn', disabled: busy, onClick: () => cancelAuth(auth.name, auth.id) },
              t('authCancel'))
          : null,
      ) : null

      return h('div', null,
        h('div', { className: 'msp-heading' },
          h('div', null,
            h('h2', { className: 'msp-headingTitle' }, t('mcpNav')),
            h('p', { className: 'msp-headingDesc' }, t('mcpSubtitle')),
          ),
          h('div', { className: 'msp-headingActions' },
            h('button', { className: 'msp-btn', onClick: refresh, disabled: busy }, t('refresh')),
            h('button', {
              className: 'msp-btn',
              'data-k': 'primary',
              disabled: busy,
              onClick: () => editorFor('manager-new', undefined, 'profile'),
            }, t('addManager')),
            h('button', {
              className: 'msp-btn',
              disabled: busy,
              onClick: () => editorFor('row-new', undefined, 'profile'),
            }, t('addRow')),
          ),
        ),
        h('div', { className: 'msp-mcpHelp', role: 'note' },
          h('div', { className: 'msp-mcpHelpTitle' }, t('mcpHelpLabel')),
          h('div', { className: 'msp-mcpHelpText' }, t('mcpHelpManaged')),
          h('div', { className: 'msp-mcpHelpText' }, t('mcpHelpIndependent')),
        ),
        state && state.services && !state.services.manager
          ? h('div', { className: 'msp-note' }, t('noManager')) : null,
        error ? h('div', { className: 'msp-error', role: 'alert' }, t('loadFailed') + error) : null,
        notice ? h('div', { className: 'msp-ok', role: 'status', 'aria-live': 'polite' }, notice) : null,
        authNotice,
        editor ? h(Editor, { t, editor, allowGlobal, onCancel: () => setEditor(null), run }) : null,
        !state
          ? (error ? null : h('div', { className: 'msp-loading' }, '…'))
          : h('div', null,
              section(state.profile),
              section(state.home),
              othersSection),
      )
    }

    function Editor({ t, editor, allowGlobal, onCancel, run }) {
      const existing = editor.entry || {}
      const isNew = editor.kind.endsWith('-new')
      const editingManager = editor.kind === 'manager' || editor.kind === 'manager-new'
      const [name, setName] = useState(editor.kind === 'manager' ? existing.serverName : '')
      const [id, setId] = useState(editor.kind === 'row' ? existing.id : '')
      const [scope, setScope] = useState(editor.scope || 'profile')
      const [text, setText] = useState(() => {
        const seed = editor.kind === 'manager'
          ? { ...existing.entry }
          : editor.kind === 'row'
            ? { ...existing.config }
            : { transport: 'stdio', command: 'npx', args: ['-y', 'some-mcp-server'] }
        if (editor.kind === 'manager' || editor.kind === 'manager-new') delete seed.serverName
        if (editor.kind === 'row' || editor.kind === 'row-new') delete seed.enabled
        return JSON.stringify(seed, null, 2)
      })
      const [error, setError] = useState('')
      const targetScope = isNew ? scope : (editor.scope || 'profile')

      const save = () => {
        let config
        try { config = JSON.parse(text) } catch (e) { setError(t('jsonError') + e.message); return }
        if (targetScope === 'home' && !window.confirm(t('confirmGlobal'))) return
        if (editor.kind === 'manager-new') {
          run('manager-set', { name, entry: config, scope: targetScope }, t('saved'))
            .then((payload) => payload && onCancel())
        } else if (editor.kind === 'manager') {
          run('manager-set', { name: existing.serverName, entry: config, scope: targetScope }, t('saved'))
            .then((payload) => payload && onCancel())
        } else if (editor.kind === 'row-new') {
          const rowId = id || ('mcp-' + (config.serverName || name || Math.random().toString(36).slice(2, 8))
            .replace(/[^a-z0-9-]/gi, '-').toLowerCase())
          run('row-add', { id: rowId, config, scope: targetScope }, t('saved'))
            .then((payload) => payload && onCancel())
        } else {
          run('row-set', { id: existing.id, config, scope: targetScope }, t('saved'))
            .then((payload) => payload && onCancel())
        }
      }

      return h('div', { className: 'msp-editor' },
        h('div', { className: 'msp-editorHead' },
          isNew ? t('editorNew') : t('editorEdit')),
        h('div', { className: 'msp-editorBody' },
          h('div', { className: 'msp-editorFields' },
            editor.kind === 'manager' || editor.kind === 'manager-new'
              ? h('div', { className: 'msp-field' },
                  h('span', { className: 'msp-fieldLabel' }, t('nameLabel')),
                  h('input', {
                    className: 'msp-input',
                    value: name,
                    disabled: editor.kind === 'manager',
                    onChange: (e) => setName(e.target.value),
                  }))
              : null,
            editor.kind === 'row-new'
              ? h('div', { className: 'msp-field' },
                  h('span', { className: 'msp-fieldLabel' }, t('idLabel') + ' · ' + t('autoId')),
                  h('input', {
                    className: 'msp-input',
                    value: id,
                    onChange: (e) => setId(e.target.value),
                  }))
              : null,
            h('div', { className: 'msp-field' },
              h('span', { className: 'msp-fieldLabel' }, t('scopeLabel')),
              isNew && allowGlobal
                ? h('select', {
                    className: 'msp-input',
                    value: scope,
                    onChange: (e) => setScope(e.target.value),
                  },
                    h('option', { value: 'profile' }, t('profileLayer')),
                    h('option', { value: 'home' }, t('homeLayer')))
                : h('span', { className: 'msp-toolbarLabel' },
                    t(targetScope === 'home' ? 'homeLayer' : 'profileLayer'))),
          ),
          targetScope === 'home'
            ? h('div', { className: 'msp-warn' }, t(editingManager ? 'globalManagerNote' : 'globalNote'))
            : null,
          h('div', { className: 'msp-field msp-fieldFull' },
            h('span', { className: 'msp-fieldLabel' }, t('configLabel')),
            h('textarea', {
              className: 'msp-textarea',
              value: text,
              spellCheck: false,
              onChange: (e) => setText(e.target.value),
            })),
          error ? h('div', { className: 'msp-editorError' }, error) : null,
        ),
        h('div', { className: 'msp-editorActions' },
          h('button', { className: 'msp-btn', 'data-k': 'primary', onClick: save }, t('save')),
          h('button', { className: 'msp-btn', onClick: onCancel }, t('cancel')),
        ),
      )
    }

    // -------------------------------------------------------------- Skills
    function SkillsTab({ t }) {
      const [data, setData] = useState(null)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [busy, setBusy] = useState(false)
      const [cwd, setCwd] = useState('')
      const [query, setQuery] = useState('')
      const [filter, setFilter] = useState('all')
      const [expanded, setExpanded] = useState(() => new Set())
      const [installer, setInstaller] = useState(null)
      const [zipBusy, setZipBusy] = useState('')
      const [openBusy, setOpenBusy] = useState('')

      const load = useCallback((silent = false, nextCwd = '') => {
        if (!silent) setBusy(true)
        return api('skills', nextCwd ? { cwd: nextCwd } : {}).then(({ ok, payload }) => {
          if (!silent) setBusy(false)
          if (!ok || payload.ok === false) setError(payload.error || t('requestFailed'))
          else { setError(''); setData(payload) }
          return payload
        })
      }, [])
      useEffect(() => { load() }, [load])

      const toggle = (skill) => {
        setBusy(true)
        setNotice('')
        setError('')
        return api('skill-toggle', { path: skill.path, disabled: !skill.disabled }).then(({ ok, payload }) => {
          setBusy(false)
          if (!ok || payload.ok === false) {
            setError(String(payload.error || t('requestFailed')))
            return
          }
          setError('')
          setNotice(skill.disabled ? t('skillToggledOn', { name: skill.name }) : t('skillToggledOff', { name: skill.name }))
          load(true, cwd)
        })
      }

      const deleteSkill = (skill) => {
        if (!window.confirm(t('confirmDeleteSkill', { name: skill.name }))) return undefined
        setBusy(true)
        setNotice('')
        setError('')
        return api('skill-delete', { path: skill.path, cwd }).then(({ ok, payload }) => {
          setBusy(false)
          if (!ok || payload.ok === false) {
            setError(String(payload.error || t('requestFailed')))
            return
          }
          setError('')
          setNotice(t('skillDeleted', { name: skill.name }))
          load(true, cwd)
        })
      }

      const openDirectory = (skill, key) => {
        if (!skill.path || busy) return undefined
        setBusy(true)
        setOpenBusy(key)
        setNotice('')
        setError('')
        return api('skill-open-dir', { path: skill.path, cwd }).then(({ ok, payload }) => {
          setBusy(false)
          setOpenBusy('')
          if (!ok || payload.ok === false) {
            setError(String(payload.error || t('requestFailed')))
            return
          }
          setError('')
        })
      }

      const zipSkill = (skill, key) => {
        if (!skill.path || busy) return undefined
        setBusy(true)
        setZipBusy(key)
        setNotice('')
        setError('')
        return api('skill-zip', { path: skill.path, cwd }).then(({ ok, payload }) => {
          setBusy(false)
          setZipBusy('')
          if (!ok || payload.ok === false) {
            setError(String(payload.error || t('requestFailed')))
            return
          }
          try {
            downloadZip(payload.filename, payload.base64)
          } catch (downloadError) {
            setError(String(downloadError && downloadError.message))
            return
          }
          setError('')
        })
      }

      const all = (data && data.skills) || []
      const counts = useMemo(() => ({
        all: all.length,
        enabled: all.filter((skill) => !skill.disabled).length,
        disabled: all.filter((skill) => skill.disabled).length,
        builtin: all.filter((skill) => skill.readOnly).length,
      }), [all])

      const groups = useMemo(() => {
        const q = query.trim().toLowerCase()
        const filtered = all.filter((skill) => {
          if (q) {
            const haystack = [skill.name, skill.description, skill.whenToUse, skill.path, skill.provider, skill.root]
              .filter(Boolean).join(' ').toLowerCase()
            if (!haystack.includes(q)) return false
          }
          if (filter === 'enabled') return !skill.disabled
          if (filter === 'disabled') return skill.disabled
          if (filter === 'builtin') return skill.readOnly
          return true
        })
        const out = []
        const byLabel = new Map()
        for (const skill of filtered) {
          const label = skill.root || 'registry'
          let group = byLabel.get(label)
          if (!group) {
            group = { label, rootPath: skill.rootPath || '', items: [] }
            byLabel.set(label, group)
            out.push(group)
          }
          if (!group.rootPath && skill.rootPath) group.rootPath = skill.rootPath
          group.items.push(skill)
        }
        return out
      }, [all, query, filter])

      // Known filesystem roots get a localized label; registry providers show
      // their own name, which tells the user where the skill came from.
      const rootLabel = (label) => {
        const key = ROOT_LABEL[label]
        if (key) return t(key)
        if (label === 'registry' || label === 'filesystem') return t('rootRegistry')
        return label || t('rootRegistry')
      }

      const toggleExpanded = (key) => {
        setExpanded((previous) => {
          const next = new Set(previous)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          return next
        })
      }

      const patchInstaller = (patch) =>
        setInstaller((current) => (current ? { ...current, ...patch } : current))

      const openInstaller = () => setInstaller({
        mode: 'url',
        files: [],
        url: '',
        busy: false,
        notice: '',
        error: '',
        result: null,
        done: false,
        success: false,
        detailsOpen: false,
      })

      const closeInstaller = () => {
        if (installer && !installer.busy) setInstaller(null)
      }

      const readSourceFile = (file) => new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          const data = String(reader.result || '')
          resolve({
            path: file.webkitRelativePath || file.name,
            base64: data.slice(data.indexOf(',') + 1),
          })
        }
        reader.onerror = () => reject(reader.error || new Error(t('readFailed')))
        reader.readAsDataURL(file)
      })

      const startInstall = async () => {
        if (!installer) return
        const mode = installer.mode
        let source = null
        if (mode === 'url') {
          if (!installer.url.trim()) {
            patchInstaller({ error: t('installNoSource'), notice: '', result: null })
            return
          }
          source = { kind: 'url', url: installer.url.trim() }
        } else {
          const files = installer.files || []
          if (files.length === 0) {
            patchInstaller({ error: t('installNoSource'), notice: '', result: null })
            return
          }
          patchInstaller({ busy: true, error: '', notice: t('installWorking'), result: null })
          try {
            const payloads = await Promise.all(files.map(readSourceFile))
            const uploaded = await api('skill-source', {
              kind: mode,
              name: files[0]?.name || 'source',
              files: payloads,
            })
            if (!uploaded.ok || uploaded.payload.ok === false) {
              throw new Error((uploaded.payload && uploaded.payload.error) || t('uploadFailed'))
            }
            source = { kind: mode, path: uploaded.payload.path }
          } catch (error) {
            setInstaller((current) => (current ? {
              ...current,
              busy: false,
              notice: '',
              error: t('installFailed') + String(error && error.message ? error.message : error),
              done: true,
              success: false,
              detailsOpen: false,
              files: [],
              url: '',
            } : current))
            return
          }
        }

        patchInstaller({ busy: true, error: '', notice: t('installWorking'), result: null })
        const label = mode === 'url' ? installer.url.trim() : (installer.files?.[0]?.name || '')
        const result = await api('skill-install', { ...source, label })
        if (!result.ok || result.payload.ok === false) {
          setInstaller((current) => (current ? {
            ...current,
            busy: false,
            notice: '',
            error: t('installFailed') + String((result.payload && result.payload.error) || t('requestFailed')),
            result: result.payload,
            done: true,
            success: false,
            detailsOpen: false,
            files: [],
            url: '',
          } : current))
          return
        }
        setInstaller((current) => (current ? {
          ...current,
          busy: false,
          notice: '',
          error: '',
          result: result.payload,
          done: true,
          success: true,
          detailsOpen: false,
          files: [],
          url: '',
        } : current))
        load(true, cwd)
      }

      const detailRow = (label, value, mono) => value
        ? h('div', { className: 'msp-kv' },
            h('span', { className: 'msp-kvLabel' }, label),
            h('span', { className: 'msp-kvValue' + (mono ? ' msp-mono' : '') }, value))
        : null

      const filterChips = [
        { key: 'all', label: t('filterAll'), count: counts.all },
        { key: 'enabled', label: t('enabled'), count: counts.enabled },
        { key: 'disabled', label: t('disabled'), count: counts.disabled },
        { key: 'builtin', label: t('readonlyLayer'), count: counts.builtin },
      ]

      const empty = groups.length === 0
        ? h(Empty, { text: query.trim() || filter !== 'all' ? t('noMatch') : t('skillsEmpty') })
        : null

      const installModes = [
        { value: 'url', label: t('installUrl') },
        { value: 'directory', label: t('installDirectory') },
        { value: 'archive', label: t('installArchive') },
      ]
      const installHint = installer ? {
        archive: t('installArchiveHint'),
        directory: t('installDirectoryHint'),
        url: t('installUrlHint'),
      }[installer.mode] : ''
      const firstSelected = installer && installer.files && installer.files.length > 0
        ? installer.files[0]
        : null
      const selectedDirectory = firstSelected
        ? String(firstSelected.webkitRelativePath || firstSelected.name || '').split('/')[0]
        : ''
      const onPickFiles = (e) => patchInstaller({
        files: [...(e.target.files || [])],
        error: '',
        notice: '',
        result: null,
      })
      const installSourceInput = installer
        ? installer.mode === 'url'
          ? h('input', {
              className: 'msp-input',
              value: installer.url,
              placeholder: 'https://…',
              disabled: installer.busy,
              onChange: (e) => patchInstaller({ url: e.target.value, error: '', notice: '', result: null }),
            })
          : h('label', { className: 'msp-file' },
              h('input', Object.assign(
                { type: 'file', disabled: installer.busy, onChange: onPickFiles },
                installer.mode === 'directory'
                  ? { webkitdirectory: '', directory: '', multiple: true }
                  : { accept: '.zip,.tar,.gz,.tgz,.tar.gz' },
              )),
              h('span', { className: 'msp-btn' },
                t(installer.mode === 'directory' ? 'installChooseDir' : 'installChooseFile')),
              firstSelected
                ? h('span', { className: 'msp-fileName' },
                    `${t('installSelected')}: ${
                      installer.mode === 'archive' ? firstSelected.name : selectedDirectory}`)
                : null)
        : null

      const installForm = installer && !installer.done ? h('div', { className: 'msp-editor' },
        h('div', { className: 'msp-editorHead' }, t('installTitle')),
        h('div', { className: 'msp-editorBody' },
          h('div', { className: 'msp-field' },
            h('span', { className: 'msp-fieldLabel' }, t('installSource')),
            h('div', { className: 'msp-seg', role: 'radiogroup', 'aria-label': t('installSource') },
              installModes.map((mode) => h('label', {
                key: mode.value,
                className: 'msp-segItem',
                'data-on': installer.mode === mode.value ? '1' : '0',
              },
                h('input', {
                  type: 'radio',
                  name: 'msp-install-mode',
                  value: mode.value,
                  checked: installer.mode === mode.value,
                  disabled: installer.busy,
                  onChange: () => patchInstaller({
                    mode: mode.value,
                    files: [],
                    url: '',
                    error: '',
                    notice: '',
                    result: null,
                  }),
                }),
                mode.label)))),
          h('div', { className: 'msp-field' },
            h('span', { className: 'msp-fieldLabel' }, installHint),
            installSourceInput),
          h('p', { className: 'msp-note' }, t('installHint')),
          installer.notice ? h('div', { className: 'msp-ok' }, installer.notice) : null,
          installer.error ? h('div', { className: 'msp-editorError' }, installer.error) : null,
        ),
        h('div', { className: 'msp-editorActions' },
          h('button', {
            className: 'msp-btn',
            'data-k': 'primary',
            disabled: installer.busy,
            onClick: startInstall,
          },
            installer.busy ? h('span', { className: 'msp-btnSpin', 'aria-hidden': true }) : null,
            installer.busy ? t('installBusy') : t('installStart')),
          h('button', { className: 'msp-btn', disabled: installer.busy, onClick: closeInstaller }, t('cancel')),
        ),
      ) : null

      const installPath = installer && installer.result ? installer.result.path : ''
      const installDescription = installer && installer.result ? installer.result.description : ''
      const installResultView = installer && installer.done ? h('div', { className: 'msp-editor' },
        h('div', { className: 'msp-editorHead' }, t('installTitle')),
        h('div', { className: 'msp-editorBody' },
          h('div', {
            className: 'msp-installResultHead' + (installer.success ? ' is-ok' : ' is-error'),
          },
            h('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
              strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
              installer.success
                ? h('path', { d: 'M20 6 9 17l-5-5' })
                : h('path', { d: 'M18 6 6 18M6 6l12 12' })),
            installer.success ? t('installDone') : (installer.error || t('installFailed'))),
          installer.success
            ? (installPath || installDescription
                ? h('div', { className: 'msp-installSummary' },
                    installPath
                      ? h('div', { className: 'msp-installMeta' },
                          h('span', { className: 'msp-installMetaLabel' }, t('installPathLabel')),
                          h('span', { className: 'msp-installMetaValue msp-mono' }, installPath))
                      : null,
                    installDescription
                      ? h('div', { className: 'msp-installMeta' },
                          h('span', { className: 'msp-installMetaLabel' }, t('installDescriptionLabel')),
                          h('span', { className: 'msp-installMetaValue' }, installDescription))
                      : null)
                : h('p', { className: 'msp-note' }, t('installConclusion')))
            : null,
          installer.result && installer.result.output
            ? h('div', { className: 'msp-installDetails' },
                h('button', {
                  className: 'msp-btn',
                  onClick: () => patchInstaller({ detailsOpen: !installer.detailsOpen }),
                }, installer.detailsOpen ? t('installHideDetails') : t('installShowDetails')),
                installer.detailsOpen
                  ? h('pre', { className: 'msp-installOutput' }, installer.result.output)
                  : null)
            : null,
        ),
        h('div', { className: 'msp-editorActions' },
          h('button', { className: 'msp-btn', 'data-k': 'primary', onClick: openInstaller },
            installer.success ? t('installAnother') : t('installRetry')),
          h('button', { className: 'msp-btn', onClick: closeInstaller }, t('installClose')),
        ),
      ) : null

      const installPanel = installForm || installResultView

      return h('div', null,
        h('div', { className: 'msp-heading' },
          h('div', null,
            h('h2', { className: 'msp-headingTitle' }, t('skillNav')),
            h('p', { className: 'msp-headingDesc' }, t('skillSubtitle')),
          ),
          h('div', { className: 'msp-headingActions' },
            h('input', {
              className: 'msp-input',
              placeholder: t('searchPlaceholder'),
              value: query,
              onChange: (e) => setQuery(e.target.value),
            }),
            h('button', {
              className: 'msp-btn',
              'data-k': 'primary',
              disabled: busy || !!installer,
              onClick: openInstaller,
            }, t('installSkill')),
            h('button', { className: 'msp-btn', onClick: () => load(false, cwd), disabled: busy }, t('refresh')),
          ),
        ),
        h('div', { className: 'msp-toolbar' },
          h('span', { className: 'msp-toolbarLabel' }, t('cwdLabel')),
          h('input', {
            className: 'msp-input',
            placeholder: t('cwdPlaceholder'),
            value: cwd,
            onChange: (e) => setCwd(e.target.value),
            onKeyDown: (e) => e.key === 'Enter' && load(false, cwd),
          }),
          cwd
            ? h('button', { className: 'msp-btn', disabled: busy, onClick: () => { setCwd(''); load(false, '') } },
                t('clearCwd'))
            : null,
        ),
        installPanel,
        data && (!data.registryAvailable || data.registryComplete === false)
          ? h('div', { className: 'msp-note' }, data.registryAvailable ? t('registryIncomplete') : t('registryUnavailable'))
          : null,
        h('div', { className: 'msp-chips' },
          filterChips.map((chip) => h('button', {
            key: chip.key,
            className: 'msp-chip',
            'data-on': filter === chip.key ? '1' : '0',
            'aria-pressed': filter === chip.key ? 'true' : 'false',
            onClick: () => setFilter(chip.key),
          }, h('span', null, chip.label, h('span', { className: 'msp-chipCount' }, chip.count))))),
        (error || notice)
          ? h('div', { className: 'msp-statusDock' },
              error ? h('div', { className: 'msp-error', role: 'alert' }, t('loadFailed') + error) : null,
              notice ? h('div', { className: 'msp-ok', role: 'status', 'aria-live': 'polite' }, notice) : null)
          : null,
        !data
          ? (error ? null : h('div', { className: 'msp-loading' }, '…'))
          : h('div', null,
              empty,
              groups.map((group) => h('div', { className: 'msp-section', key: group.label },
                h('div', { className: 'msp-sectionHead' },
                  h('span', { className: 'msp-sectionTitle', title: group.rootPath || '' }, rootLabel(group.label)),
                  h('span', { className: 'msp-sectionCount' }, t('skillsCount', { n: group.items.length })),
                ),
                h('div', { className: 'msp-list' },
                  group.items.map((skill) => {
                    const key = skill.path || (skill.provider ? skill.provider + ':' : '') + skill.name
                    const isExpanded = expanded.has(key)
                    const canToggle = !skill.readOnly && skill.path && skill.path.endsWith('.md')
                    const tagKind = skill.disabled ? 'off' : skill.readOnly ? 'builtin' : 'on'
                    const tagLabel = skill.disabled ? t('disabled') : skill.readOnly ? t('readonlyLayer') : t('enabled')
                    const hasDetails = !!(skill.whenToUse || skill.path || skill.provider || skill.rootPath)
                    const hasPath = Boolean(skill.path)
                    const isAppPackage = hasPath && /(^|[\\/])[^\\/]+\.asar([\\/]|$)/i.test(skill.path)
                    const canOpenDir = hasPath && !isAppPackage
                    const openDirHint = !hasPath
                      ? t('skillNoPath')
                      : isAppPackage ? t('skillInternalPath') : undefined
                    const zipHint = hasPath ? undefined : t('skillNoPath')
                    const menuItems = [
                      {
                        label: t('skillOpenDir'),
                        title: openDirHint,
                        disabled: busy || !canOpenDir,
                        onSelect: () => openDirectory(skill, key),
                      },
                      {
                        label: t('skillZip'),
                        title: zipHint,
                        disabled: busy || !hasPath,
                        onSelect: () => zipSkill(skill, key),
                      },
                    ]
                    if (canToggle) {
                      menuItems.push('sep', {
                        label: t('deleteSkill'),
                        danger: true,
                        onSelect: () => deleteSkill(skill),
                      })
                    }
                    return h(React.Fragment, { key },
                      h('div', { className: 'msp-row' },
                        h('div', { className: 'msp-rowMain' },
                          h('div', { className: 'msp-rowTitle' },
                            h('span', { className: 'msp-rowName', title: skill.name }, skill.name),
                            h(Tag, { kind: tagKind }, tagLabel)),
                          h('div', { className: 'msp-rowDesc', title: skill.description || '' },
                            skill.description || ''),
                        ),
                        h('div', { className: 'msp-actions' },
                          hasDetails
                            ? h('button', {
                                className: 'msp-btn',
                                'aria-expanded': isExpanded ? 'true' : 'false',
                                onClick: () => toggleExpanded(key),
                              }, isExpanded ? t('skillHideDetails') : t('skillDetails'))
                            : null,
                          canToggle
                            ? h('button', {
                                className: 'msp-btn',
                                title: t('tipToggle'),
                                disabled: busy,
                                onClick: () => toggle(skill),
                              }, skill.disabled ? t('enable') : t('disable'))
                            : null,
                          h(MoreMenu, {
                            items: menuItems,
                            label: t('moreActions'),
                            disabled: busy,
                            busy: openBusy === key || zipBusy === key,
                            busyLabel: openBusy === key
                              ? t('skillOpening')
                              : zipBusy === key ? t('skillZipping') : undefined,
                          }),
                        ),
                      ),
                      isExpanded
                        ? h('div', { className: 'msp-details' },
                            detailRow(t('skillWhen'), skill.whenToUse, false),
                            detailRow(t('skillPath'), skill.path, true),
                            detailRow(t('skillProvider'), skill.provider, false),
                            detailRow(t('skillSourceDir'), skill.rootPath, true),
                          )
                        : null,
                    )
                  }),
                ))),
            ),
      )
    }

    // --------------------------------------------------------------- Panel
    function Panel({ t }) {
      const [tab, setTab] = useState('skill')
      return h('div', { className: 'msp-page' },
        h('div', { className: 'msp-scroll' },
          h('div', { className: 'msp-content' },
            h('div', { className: 'msp-tabs', role: 'tablist' },
              h('button', {
                className: 'msp-tab',
                role: 'tab',
                'aria-selected': tab === 'skill' ? 'true' : 'false',
                'data-on': tab === 'skill' ? '1' : '0',
                onClick: () => setTab('skill'),
              }, t('skillNav')),
              h('button', {
                className: 'msp-tab',
                role: 'tab',
                'aria-selected': tab === 'mcp' ? 'true' : 'false',
                'data-on': tab === 'mcp' ? '1' : '0',
                onClick: () => setTab('mcp'),
              }, t('mcpNav')),
            ),
            tab === 'skill' ? h(SkillsTab, { t }) : h(McpTab, { t }),
          ),
        ),
      )
    }

    function PanelIcon(props) {
      const size = (props && props.size) || 20
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
          strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
          style: { display: 'block', opacity: props && props.active ? 1 : 0.75 }, 'aria-hidden': true },
        h('rect', { x: 3, y: 4.5, width: 18, height: 5, rx: 2 }),
        h('rect', { x: 3, y: 12.5, width: 11, height: 4.5, rx: 2, opacity: 0.7 }),
        h('circle', { cx: 17.2, cy: 17.5, r: 3.1 }),
        h('path', { d: 'M15.7 17.5l1 1 1.9-2.1' }),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ensureCss()
        const t = ctx.locale.bind(NS)
        const syncRequestLocale = () => {
          const snapshot = ctx.locale.getLocale?.()
          if (snapshot && typeof snapshot.active === 'string') requestLocale = snapshot.active
        }
        ctx.effect(() => {
          syncRequestLocale()
          const unsubscribe = ctx.locale.subscribe?.(syncRequestLocale)
          return typeof unsubscribe === 'function' ? unsubscribe : undefined
        }, 'dsh-mcp-skill-panel: request locale')
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-mcp-skill-panel: dictionaries')
        ctx.effect(() =>
          ctx.slots.inject('main', () =>
            ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, (props) =>
              h(Panel, { t: props && props.t ? props.t : t }))), 'dsh-mcp-skill-panel: main panel')
        ctx.effect(() =>
          ctx.slots.inject('sidebar.panellist', () =>
            ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 50,
              label: () => t('nav'), locale: NS }, PanelIcon)),
          'dsh-mcp-skill-panel: sidebar entry')
      },
    }
  },
})
