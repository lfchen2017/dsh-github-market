/**
 * Marketplace tab for the Web Plugins page.
 *
 * Lists repositories tagged with the GitHub topic dsh-plugin and installs one
 * through the page's own install dialog. Copy is registered through the Client
 * locale service; the listing arrives from this bundle's Host route.
 */
window.__ModuleLoader__.load({
  id: 'dsh-github-market',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'dshGithubMarket'
    const ENDPOINT = 'api/gh-plugin-market/index.json'
    const DEFAULT_TOPIC_PAGE = 'https://github.com/topics/dsh-plugin'

    const en = {
      tab: 'Marketplace',
      title: 'GitHub plugin marketplace',
      subtitle: 'Plugins for DeepSeek Harness that carry the GitHub topic dsh-plugin. Install one through the same flow as any other plugin.',
      source: 'Topic',
      search: 'Search plugins',
      'sort.label': 'Sort',
      'sort.stars': 'Most stars',
      'sort.updated': 'Recently updated',
      scope: 'DSH-named repositories only',
      'scope.hint': 'When checked, only repositories whose name mentions dsh are listed. Every repository that uses the topic is listed by default.',
      refresh: 'Refresh',
      loading: 'Loading repositories…',
      refreshing: 'Refreshing…',
      loadingMore: 'Loading more…',
      countUnit: 'repositories',
      'count.snapshotUnit': 'snapshot entries',
      'limit.note': 'GitHub search returns at most 1,000 results. Refine the search to narrow the list.',
      install: 'Install',
      'install.hint': 'Opens the Plugins install dialog with this repository.',
      'install.unavailable': 'Installing is unavailable on this page.',
      github: 'GitHub',
      'github.hint': 'Opens the repository on GitHub.',
      archived: 'Archived',
      noDescription: 'No description provided.',
      loadMore: 'Load more',
      retry: 'Retry',
      clearSearch: 'Clear search',
      showAll: 'Show all topic repositories',
      'empty.title': 'No repositories match this search',
      'empty.hint': 'Try another keyword, or clear the search to list the topic.',
      'error.title': 'Could not load the marketplace',
      'error.rate': 'GitHub is rate limiting searches from this Host. Wait a minute, then retry.',
      'error.network': 'This Host cannot reach the GitHub API.',
      'error.upstream': 'GitHub returned an unexpected response.',
      'error.invalid': 'The search request was rejected.',
      'error.internal': 'The Host could not complete the request.',
      'snapshot.rate': 'GitHub is rate limiting searches, so the snapshot bundled with this plugin is shown.',
      'snapshot.offline': 'GitHub is unreachable from this Host, so the snapshot bundled with this plugin is shown.',
      'snapshot.built': 'Snapshot date',
      'snapshot.subset': 'The bundled snapshot holds DSH-named repositories only.',
      note: 'Installations run through the Plugins install flow and can take a few minutes. Only a repository that declares a DSH bundle can be installed, and the package must sit at the repository root.',
    }

    const zh = {
      tab: '插件市场',
      title: 'GitHub 插件市场',
      subtitle: '列出带有 GitHub topic dsh-plugin 的 DeepSeek Harness 插件，并通过 Plugins 的安装流程安装。',
      source: '来源',
      search: '搜索插件',
      'sort.label': '排序',
      'sort.stars': '星标最多',
      'sort.updated': '最近更新',
      scope: '仅显示名称含 dsh 的仓库',
      'scope.hint': '勾选后只列出名称含 dsh 的仓库；默认列出使用该 topic 的全部仓库。',
      refresh: '刷新',
      loading: '正在加载仓库…',
      refreshing: '正在刷新…',
      loadingMore: '正在加载更多…',
      countUnit: '个仓库',
      'count.snapshotUnit': '条快照',
      'limit.note': 'GitHub 搜索最多返回 1000 条结果，可细化关键词缩小范围。',
      install: '安装',
      'install.hint': '在 Plugins 的安装对话框中打开该仓库。',
      'install.unavailable': '当前页面无法发起安装。',
      github: 'GitHub',
      'github.hint': '在 GitHub 上打开该仓库。',
      archived: '已归档',
      noDescription: '暂无描述。',
      loadMore: '加载更多',
      retry: '重试',
      clearSearch: '清空搜索',
      showAll: '显示全部 topic 仓库',
      'empty.title': '没有匹配的仓库',
      'empty.hint': '换个关键词，或清空搜索查看该 topic。',
      'error.title': '插件市场加载失败',
      'error.rate': 'GitHub 对该 Host 的搜索请求已限流，请稍候重试。',
      'error.network': '此 Host 无法访问 GitHub API。',
      'error.upstream': 'GitHub 返回了异常响应。',
      'error.invalid': '搜索请求被拒绝。',
      'error.internal': 'Host 未能完成请求。',
      'snapshot.rate': 'GitHub 搜索已限流，正在显示插件内置的快照。',
      'snapshot.offline': '此 Host 无法访问 GitHub，正在显示插件内置的快照。',
      'snapshot.built': '快照日期',
      'snapshot.subset': '内置快照只包含名称含 dsh 的仓库。',
      note: '安装会走 Plugins 的安装流程，可能需要几分钟。只有声明了 DSH bundle 的仓库可以安装，且包必须位于仓库根目录。',
    }

    const ERROR_KEYS = {
      'rate-limit': 'error.rate',
      network: 'error.network',
      'invalid-response': 'error.upstream',
      upstream: 'error.upstream',
      'invalid-request': 'error.invalid',
      internal: 'error.internal',
    }

    const CSS = `
.ghm-root{display:flex;flex-direction:column;gap:12px;padding-bottom:24px;color:var(--dsw-alias-label-primary);font-size:13px}
.ghm-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:8px}
.ghm-heading{margin:0;font-size:15px;font-weight:600;line-height:1.4}
.ghm-sub{margin:2px 0 0;max-width:62ch;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.5}
.ghm-topic-link{flex:none;color:var(--dsw-alias-label-secondary);font-size:12px;text-decoration:none;border-bottom:1px solid var(--dsw-alias-border-l1);padding-bottom:1px}
.ghm-topic-link:hover{color:var(--dsw-alias-brand-primary);border-color:currentColor}
.ghm-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.ghm-search-wrap{display:flex;flex:1 1 220px;min-width:160px}
.ghm-search,.ghm-select{height:32px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px}
.ghm-search{width:100%;padding:0 10px}
.ghm-search::placeholder{color:var(--dsw-alias-label-secondary)}
.ghm-select{padding:0 8px}
.ghm-check{display:inline-flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer;user-select:none}
.ghm-check input{margin:0;accent-color:var(--dsw-alias-brand-primary)}
.ghm-search:focus-visible,.ghm-select:focus-visible,.ghm-button:focus-visible,.ghm-check input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.ghm-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1;white-space:nowrap;cursor:pointer;text-decoration:none}
.ghm-button:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));border-color:var(--dsw-alias-border-l2)}
.ghm-button:disabled{opacity:.55;cursor:not-allowed}
.ghm-button-accent{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-border-l2)}
.ghm-count{margin:0;min-height:16px;color:var(--dsw-alias-label-secondary);font-size:12px}
.ghm-notice{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary);font-size:12px;line-height:1.5}
.ghm-notice-detail{color:var(--dsw-alias-label-secondary);font-size:12px}
.ghm-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
.ghm-card{display:flex;flex-direction:column;gap:8px;min-width:0;padding:14px;border-radius:var(--dsw-radius-xl,16px);border:.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l1));background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-1))}
.ghm-card:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));border-color:var(--dsw-alias-border-l2)}
.ghm-card-head{display:flex;align-items:center;gap:10px;min-width:0}
.ghm-mark{display:flex;flex:none;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary);font-size:13px;font-weight:600}
.ghm-card-id{display:flex;flex:1;flex-direction:column;min-width:0}
.ghm-card-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600}
.ghm-card-owner{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:12px}
.ghm-tag{flex:none;padding:2px 6px;border-radius:999px;border:1px solid currentColor;font-size:11px}
.ghm-tag-warn{color:var(--dsw-alias-state-warn-primary)}
.ghm-card-desc{display:-webkit-box;overflow:hidden;margin:0;min-height:37px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.55;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.ghm-card-topics{display:flex;flex-wrap:wrap;gap:4px;margin:0}
.ghm-chip{padding:1px 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px}
.ghm-card-meta{display:flex;flex-wrap:wrap;gap:10px;color:var(--dsw-alias-label-secondary);font-size:12px}
.ghm-meta{display:inline-flex;align-items:center;gap:4px}
.ghm-card-actions{display:flex;gap:8px;margin-top:2px}
.ghm-card-actions .ghm-button{flex:1}
.ghm-panel{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:16px;border-radius:var(--dsw-radius-xl,16px);border:.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l1));background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-1))}
.ghm-panel-title{margin:0;font-size:13px;font-weight:600}
.ghm-panel-text{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.55}
.ghm-panel-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:2px}
.ghm-panel-error .ghm-panel-title{color:var(--dsw-alias-state-error-primary)}
.ghm-footer{display:flex;justify-content:center}
.ghm-footer .ghm-button{min-width:180px}
.ghm-skel-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
.ghm-skel-card{position:relative;overflow:hidden;height:172px;border-radius:var(--dsw-radius-xl,16px);border:.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l1));background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-1))}
.ghm-skel-card::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(127,127,127,.1),transparent);animation:ghm-pulse 1.4s ease-in-out infinite}
@keyframes ghm-pulse{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
.ghm-foot-note{margin:4px 0 0;max-width:78ch;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.5}
.ghm-limit-note{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.5}
.ghm-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
@media (prefers-reduced-motion:reduce){.ghm-skel-card::after{animation:none}}
`

    const compactNumber = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })

    /** Compact a star count without throwing on unusual locales. */
    function formatCount(value) {
      if (!Number.isFinite(value)) return '0'
      try {
        return compactNumber.format(value)
      } catch {
        return String(value)
      }
    }

    /** Render an ISO timestamp as a plain calendar date. */
    function formatDate(value) {
      if (typeof value !== 'string' && typeof value !== 'number') return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      return date.toISOString().slice(0, 10)
    }

    /** Keep the first occurrence of each repository, preserving order. */
    function mergePages(previous, added) {
      const seen = new Set(previous.map((item) => item.fullName))
      const merged = previous.slice()
      for (const item of added) {
        if (seen.has(item.fullName)) continue
        seen.add(item.fullName)
        merged.push(item)
      }
      return merged
    }

    /** Ask the Host route for one page. */
    async function fetchPage(params, signal) {
      const url = new URL(ENDPOINT, document.baseURI)
      if (params.text) url.searchParams.set('q', params.text)
      url.searchParams.set('sort', params.sort)
      url.searchParams.set('scope', params.scope)
      url.searchParams.set('page', String(params.page))
      if (params.refresh) url.searchParams.set('refresh', '1')
      const response = await fetch(url.toString(), {
        signal,
        headers: { accept: 'application/json' },
      })
      let payload = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }
      if (payload && typeof payload === 'object' && 'ok' in payload) return payload
      return { ok: false, error: { code: response.status === 400 ? 'invalid-request' : 'upstream' } }
    }

    /** Localize one failed read. */
    function errorText(error, t) {
      const key = error && ERROR_KEYS[error.code] ? ERROR_KEYS[error.code] : 'error.upstream'
      return t(key)
    }

    /** One plugin repository card. */
    function MarketCard(props) {
      const item = props.item
      const t = props.t
      const install = props.install
      const canInstall = typeof install === 'function'
      const topics = Array.isArray(item.topics)
        ? item.topics.filter((topic) => topic !== 'dsh-plugin' && topic !== 'dsh' && topic !== 'deepseek-harness').slice(0, 3)
        : []
      const mark = typeof item.name === 'string' && item.name !== '' ? item.name.slice(0, 1).toUpperCase() : '?'
      const installLabel = `${t('install')} ${item.fullName}`
      const githubLabel = `${t('github')} ${item.fullName}`

      const onInstall = () => {
        if (!canInstall) return
        try {
          install({
            spec: `github:${item.fullName}`,
            title: item.fullName,
            version: `ref:${item.defaultBranch || 'HEAD'}`,
          })
        } catch (error) {
          console.error('dsh-github-market: install action failed', error)
        }
      }

      return h('li', { className: 'ghm-card' },
        h('div', { className: 'ghm-card-head' },
          h('span', { className: 'ghm-mark', 'aria-hidden': 'true' }, mark),
          h('div', { className: 'ghm-card-id' },
            h('span', { className: 'ghm-card-name', title: item.fullName }, item.name),
            h('span', { className: 'ghm-card-owner' }, item.owner),
          ),
          item.archived ? h('span', { className: 'ghm-tag ghm-tag-warn' }, t('archived')) : null,
        ),
        h('p', { className: 'ghm-card-desc' }, item.description || t('noDescription')),
        topics.length > 0
          ? h('p', { className: 'ghm-card-topics' }, topics.map((topic) => h('span', { key: topic, className: 'ghm-chip' }, topic)))
          : null,
        h('div', { className: 'ghm-card-meta' },
          h('span', { className: 'ghm-meta' }, '★ ', formatCount(item.stars)),
          item.language ? h('span', { className: 'ghm-meta' }, item.language) : null,
          formatDate(item.updatedAt) ? h('span', { className: 'ghm-meta' }, formatDate(item.updatedAt)) : null,
        ),
        h('div', { className: 'ghm-card-actions' },
          h('button', {
            type: 'button',
            className: 'ghm-button ghm-button-accent',
            onClick: onInstall,
            disabled: !canInstall,
            'aria-label': canInstall ? installLabel : `${installLabel} — ${t('install.unavailable')}`,
            title: canInstall ? t('install.hint') : t('install.unavailable'),
          }, t('install')),
          h('a', {
            className: 'ghm-button',
            href: item.url,
            target: '_blank',
            rel: 'noreferrer',
            'aria-label': githubLabel,
            title: t('github.hint'),
          }, t('github')),
        ),
      )
    }

    /** The Plugins page Marketplace tab. */
    function Marketplace(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => en[key] || key
      const install = typeof props.install === 'function' ? props.install : null

      const [text, setText] = React.useState('')
      const [applied, setApplied] = React.useState('')
      const [sort, setSort] = React.useState('stars')
      const [scope, setScope] = React.useState('all')
      const [reload, setReload] = React.useState(0)
      const [loadingMore, setLoadingMore] = React.useState(false)
      const [view, setView] = React.useState({
        status: 'loading',
        items: [],
        total: 0,
        nextPage: null,
        mode: 'live',
        sourceUrl: DEFAULT_TOPIC_PAGE,
        warning: null,
        generatedAt: 0,
        fetchedAt: 0,
        error: null,
      })

      const refreshRef = React.useRef(false)
      const controllerRef = React.useRef(null)
      const seqRef = React.useRef(0)

      React.useEffect(() => {
        const timer = setTimeout(() => setApplied(text.trim()), 320)
        return () => clearTimeout(timer)
      }, [text])

      const request = React.useCallback(async (params) => {
        if (controllerRef.current) controllerRef.current.abort()
        const controller = new AbortController()
        controllerRef.current = controller
        const seq = ++seqRef.current
        if (params.append) {
          setLoadingMore(true)
        } else {
          setView((previous) => ({
            ...previous,
            status: previous.items.length > 0 ? 'refreshing' : 'loading',
            error: null,
          }))
        }
        try {
          const payload = await fetchPage({
            text: applied,
            sort,
            scope,
            page: params.page,
            refresh: params.refresh,
          }, controller.signal)
          if (seq !== seqRef.current) return
          if (payload.ok !== true) {
            setView((previous) => ({ ...previous, status: 'error', error: payload.error || { code: 'upstream' } }))
            return
          }
          setView((previous) => ({
            status: 'ready',
            items: params.append ? mergePages(previous.items, payload.items) : payload.items,
            total: payload.total,
            nextPage: payload.hasMore ? params.page + 1 : null,
            mode: payload.mode,
            sourceUrl: payload.sourceUrl || DEFAULT_TOPIC_PAGE,
            warning: payload.warningCode ? { code: payload.warningCode, detail: payload.warningDetail || '' } : null,
            generatedAt: payload.generatedAt || 0,
            fetchedAt: payload.fetchedAt || 0,
            error: null,
          }))
        } catch (error) {
          if (error && error.name === 'AbortError') return
          if (seq !== seqRef.current) return
          setView((previous) => ({ ...previous, status: 'error', error: { code: 'network' } }))
        } finally {
          if (seq === seqRef.current) setLoadingMore(false)
        }
      }, [applied, sort, scope])

      React.useEffect(() => {
        const refresh = refreshRef.current
        refreshRef.current = false
        void request({ page: 1, append: false, refresh })
        return () => {
          if (controllerRef.current) controllerRef.current.abort()
        }
      }, [request, reload])

      const refreshNow = React.useCallback(() => {
        refreshRef.current = true
        setReload((value) => value + 1)
      }, [])

      const loadMore = React.useCallback(() => {
        if (view.nextPage === null || loadingMore) return
        void request({ page: view.nextPage, append: true, refresh: false })
      }, [loadingMore, request, view.nextPage])

      const clearSearch = React.useCallback(() => {
        setText('')
        setApplied('')
      }, [])

      const showAllTopic = React.useCallback(() => {
        setScope('all')
      }, [])

      const showSkeleton = view.status === 'loading' && view.items.length === 0
      const showError = view.status === 'error' && view.items.length === 0
      const showEmpty = view.status !== 'error' && view.status !== 'loading' && view.items.length === 0
      const countText = view.items.length === 0
        ? ''
        : view.mode === 'snapshot'
          ? `${view.total} ${t('count.snapshotUnit')}`
          : `${view.items.length} / ${view.total} ${t('countUnit')}`
      const limitReached = view.mode === 'live' && view.nextPage === null && view.total > view.items.length
      const snapshotNotice = view.mode === 'snapshot'
        ? h('p', { className: 'ghm-notice', role: 'status' },
          view.warning && view.warning.code === 'rate-limit' ? t('snapshot.rate') : t('snapshot.offline'),
          view.generatedAt ? ` · ${t('snapshot.built')} ${formatDate(view.generatedAt)}` : '',
          view.scope === 'all' ? ` · ${t('snapshot.subset')}` : '',
          view.warning && view.warning.detail
            ? h('span', { className: 'ghm-notice-detail' }, view.warning.detail)
            : null,
        )
        : null
      const statusText = view.status === 'loading'
        ? t('loading')
        : view.status === 'refreshing' ? t('refreshing') : countText

      return h('div', { className: 'ghm-root' },
        h('style', { dangerouslySetInnerHTML: { __html: CSS } }),

        h('header', { className: 'ghm-head' },
          h('div', null,
            h('h2', { className: 'ghm-heading' }, t('title')),
            h('p', { className: 'ghm-sub' }, t('subtitle')),
          ),
          h('a', {
            className: 'ghm-topic-link',
            href: view.sourceUrl,
            target: '_blank',
            rel: 'noreferrer',
          }, `${t('source')}: ${view.sourceUrl.replace(/^https?:\/\//u, '')}`),
        ),

        h('div', { className: 'ghm-toolbar' },
          h('div', { className: 'ghm-search-wrap' },
            h('input', {
              type: 'search',
              className: 'ghm-search',
              value: text,
              placeholder: t('search'),
              'aria-label': t('search'),
              spellCheck: false,
              autoComplete: 'off',
              onChange: (event) => setText(event.target.value),
            }),
          ),
          h('label', { className: 'ghm-check' },
            h('input', {
              type: 'checkbox',
              checked: scope === 'plugins',
              'aria-describedby': 'ghm-scope-hint',
              onChange: (event) => setScope(event.target.checked ? 'plugins' : 'all'),
            }),
            h('span', null, t('scope')),
            h('span', { id: 'ghm-scope-hint', className: 'ghm-sr' }, t('scope.hint')),
          ),
          h('select', {
            className: 'ghm-select',
            value: sort,
            'aria-label': t('sort.label'),
            onChange: (event) => setSort(event.target.value),
          },
          h('option', { value: 'stars' }, t('sort.stars')),
          h('option', { value: 'updated' }, t('sort.updated')),
          ),
          h('button', {
            type: 'button',
            className: 'ghm-button',
            onClick: refreshNow,
            disabled: view.status === 'loading' || view.status === 'refreshing',
          }, t('refresh')),
        ),

        h('p', { className: 'ghm-count', role: 'status' }, statusText),

        snapshotNotice,

        view.status === 'error' && view.items.length > 0
          ? h('p', { className: 'ghm-notice', role: 'alert' }, errorText(view.error, t))
          : null,

        showSkeleton
          ? h('div', { className: 'ghm-skel-grid', 'aria-hidden': 'true' },
            h('div', { className: 'ghm-skel-card' }),
            h('div', { className: 'ghm-skel-card' }),
            h('div', { className: 'ghm-skel-card' }),
            h('div', { className: 'ghm-skel-card' }),
          )
          : showError
            ? h('div', { className: 'ghm-panel ghm-panel-error', role: 'alert' },
              h('p', { className: 'ghm-panel-title' }, t('error.title')),
              h('p', { className: 'ghm-panel-text' }, errorText(view.error, t)),
              view.error && (view.error.detail || view.error.message)
                ? h('p', { className: 'ghm-panel-text' }, view.error.detail || view.error.message)
                : null,
              h('div', { className: 'ghm-panel-actions' },
                h('button', { type: 'button', className: 'ghm-button', onClick: refreshNow }, t('retry')),
              ),
            )
            : showEmpty
              ? h('div', { className: 'ghm-panel', role: 'status' },
                h('p', { className: 'ghm-panel-title' }, t('empty.title')),
                h('p', { className: 'ghm-panel-text' }, t('empty.hint')),
                h('div', { className: 'ghm-panel-actions' },
                  text !== '' || applied !== ''
                    ? h('button', { type: 'button', className: 'ghm-button', onClick: clearSearch }, t('clearSearch'))
                    : null,
                  scope === 'plugins'
                    ? h('button', { type: 'button', className: 'ghm-button', onClick: showAllTopic }, t('showAll'))
                    : null,
                ),
              )
              : h('ul', { className: 'ghm-grid' },
                view.items.map((item) => h(MarketCard, { key: item.fullName, item, t, install })),
              ),

        limitReached ? h('p', { className: 'ghm-limit-note' }, t('limit.note')) : null,

        view.nextPage !== null
          ? h('div', { className: 'ghm-footer' },
            h('button', {
              type: 'button',
              className: 'ghm-button',
              onClick: loadMore,
              disabled: loadingMore,
            }, loadingMore ? t('loadingMore') : t('loadMore')),
          )
          : null,

        h('p', { className: 'ghm-foot-note' }, t('note')),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, 'en', en), 'dsh-github-market: english dictionary')
        ctx.effect(() => ctx.locale.register(NS, 'zh', zh), 'dsh-github-market: chinese dictionary')
        // A plain string keeps the tab label resilient: it is resolved without
        // consulting the locale dictionary, so a missing namespace cannot blank it.
        const active = String(ctx.locale.getLocale().active || 'en').toLowerCase()
        const labelText = active.startsWith('zh') ? zh.tab : en.tab
        ctx.slots.inject('plugins.tab', () => ctx.slots.register({
          name: 'plugins.tab',
          id: 'github-market',
          order: 20,
          label: labelText,
          locale: NS,
        }, Marketplace))
      },
    }
  },
})