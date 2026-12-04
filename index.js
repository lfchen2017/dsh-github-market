/**
 * GitHub marketplace data source for the Web Plugins page's Marketplace tab.
 *
 * The browser half asks this route for one page of repositories tagged with a
 * GitHub topic. Successful reads are cached for a short while. When GitHub is
 * unreachable or rate limited, the snapshot bundled beside this file answers
 * instead, so the tab shows plugins rather than an empty error page.
 */
import { readFile } from 'node:fs/promises'

const ROUTE_PATH = '/api/gh-plugin-market/index.json'
const SEARCH_ENDPOINT = 'https://api.github.com/search/repositories'
const SNAPSHOT_FILE = new URL('./snapshot.json', import.meta.url)
const ALLOWED_SORTS = new Set(['stars', 'updated', 'forks'])
const ALLOWED_SCOPES = new Set(['plugins', 'all'])
const CACHE_ENTRIES = 64
/** GitHub search answers at most 1000 results. */
const RESULT_CEILING = 1000
/** A snapshot entry counts as DSH-named when its name or owner mentions dsh. */
const PLUGIN_REPOSITORY = /dsh/iu

const DEFAULTS = {
  topic: 'dsh-plugin',
  perPage: 20,
  cacheTtlMs: 10 * 60 * 1000,
  timeoutMs: 15000,
  maxPage: 50,
  token: '',
}

export const inject = ['webServer']

/**
 * Register the listing route for this profile.
 * @param ctx - Host context carrying the Web server.
 * @param config - optional row configuration; see cordis.patch.yml.
 */
export function apply(ctx, config = {}) {
  const options = resolveOptions(config)
  const cache = new Map()
  const pending = new Map()
  let snapshot = null

  const loadSnapshot = () => {
    snapshot ??= readFile(SNAPSHOT_FILE, 'utf8').then(
      (raw) => JSON.parse(raw),
      () => ({ items: [], generatedAt: null }),
    )
    return snapshot
  }

  const readPage = async (query) => {
    const key = [options.topic, query.text, query.sort, query.scope, query.page].join('\u0000')
    const hit = cache.get(key)
    if (!query.refresh && hit !== undefined && Date.now() - hit.at < options.cacheTtlMs) {
      return hit.value
    }
    const running = pending.get(key)
    if (running !== undefined) return running
    const task = loadPage(ctx, options, query, loadSnapshot)
      .then((value) => {
        cache.delete(key)
        cache.set(key, { at: Date.now(), value })
        while (cache.size > CACHE_ENTRIES) cache.delete(cache.keys().next().value)
        return value
      })
      .finally(() => pending.delete(key))
    pending.set(key, task)
    return task
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PATH,
    resource: async (request) => {
      let query
      try {
        query = parseQuery(new URL(request.url, 'http://market.invalid'), options)
      } catch (error) {
        return json(400, { ok: false, error: { code: 'invalid-request', message: error.message } })
      }
      try {
        return json(200, await readPage(query))
      } catch (error) {
        return json(500, {
          ok: false,
          error: { code: 'internal', message: String(error && error.message ? error.message : error) },
        })
      }
    },
  }), 'github-market: listing route')
}

/**
 * Merge row configuration with defaults, ignoring unusable values.
 * @param config - raw row configuration.
 */
function resolveOptions(config) {
  const source = config && typeof config === 'object' ? config : {}
  const topic = typeof source.topic === 'string' && /^[\w.-]+$/u.test(source.topic.trim())
    ? source.topic.trim()
    : DEFAULTS.topic
  return {
    topic,
    perPage: clampInt(source.perPage, DEFAULTS.perPage, 5, 50),
    cacheTtlMs: clampInt(source.cacheTtlMs, DEFAULTS.cacheTtlMs, 30_000, 24 * 60 * 60 * 1000),
    timeoutMs: clampInt(source.timeoutMs, DEFAULTS.timeoutMs, 2_000, 60_000),
    maxPage: clampInt(source.maxPage, DEFAULTS.maxPage, 1, 100),
    token: typeof source.token === 'string' ? source.token.trim() : '',
  }
}

/**
 * Read and validate the query parameters of one browser request.
 * @param url - request URL resolved against a placeholder origin.
 * @param options - resolved row options.
 */
function parseQuery(url, options) {
  const text = (url.searchParams.get('q') ?? '').trim()
  if (text.length > 200) throw new Error('q must be at most 200 characters')
  const sort = url.searchParams.get('sort') ?? 'stars'
  if (!ALLOWED_SORTS.has(sort)) throw new Error('sort must be stars, updated, or forks')
  const scope = url.searchParams.get('scope') ?? 'all'
  if (!ALLOWED_SCOPES.has(scope)) throw new Error('scope must be plugins or all')
  const page = Number(url.searchParams.get('page') ?? '1')
  if (!Number.isInteger(page) || page < 1 || page > options.maxPage) {
    throw new Error(`page must be an integer between 1 and ${options.maxPage}`)
  }
  return { text, sort, scope, page, refresh: url.searchParams.get('refresh') === '1' }
}

/**
 * Read one page, trying the direct GitHub API first, then the Host web service,
 * and falling back to the bundled snapshot.
 * @param ctx - Host context.
 * @param options - resolved row options.
 * @param query - validated query.
 * @param loadSnapshot - lazy snapshot reader.
 */
async function loadPage(ctx, options, query, loadSnapshot) {
  let failure
  try {
    return livePayload(options, query, await fromGitHub(options, query))
  } catch (error) {
    failure = error
  }
  try {
    return livePayload(options, query, await fromWebService(ctx, options, query))
  } catch (error) {
    failure = error
  }
  return snapshotPayload(options, query, failure, await loadSnapshot())
}

/**
 * Fetch one page directly, which supports an authorization header and reports
 * GitHub's rate-limit headers.
 * @param options - resolved row options.
 * @param query - validated query.
 */
async function fromGitHub(options, query) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs)
  try {
    const response = await fetch(searchUrl(options, query), {
      headers: {
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'dsh-github-market',
        ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      },
      signal: controller.signal,
    })
    const body = await response.text()
    if (response.status !== 200) throw httpError(response.status, body, response.headers)
    return { ...parseSearchBody(body), rateLimit: rateLimitOf(response.headers) }
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw marketError('network', 'the GitHub request timed out')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Fetch one page through the Host web service, whose provider may have its own
 * egress when the process cannot reach GitHub directly.
 * @param ctx - Host context.
 * @param options - resolved row options.
 * @param query - validated query.
 */
async function fromWebService(ctx, options, query) {
  const web = ctx.get('web')
  if (!web || typeof web.fetch !== 'function') {
    throw marketError('network', 'no web fetch provider is available')
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs)
  try {
    const result = await web.fetch({ url: searchUrl(options, query) }, controller.signal)
    const body = result && result.body && typeof result.body.content === 'string' ? result.body.content : ''
    if (result.statusCode !== 200) throw httpError(result.statusCode, body, null)
    return parseSearchBody(body)
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw marketError('network', 'the GitHub request timed out')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Compose a live response payload.
 * @param options - resolved row options.
 * @param query - validated query.
 * @param result - parsed GitHub page.
 */
function livePayload(options, query, result) {
  const items = result.items.map(normalizeItem).filter((item) => item !== undefined)
  const consumed = (query.page - 1) * options.perPage + items.length
  return {
    ok: true,
    mode: 'live',
    topic: options.topic,
    scope: query.scope,
    sort: query.sort,
    sourceUrl: topicUrl(options.topic),
    fetchedAt: Date.now(),
    page: query.page,
    total: result.total,
    items,
    hasMore: items.length > 0 && consumed < RESULT_CEILING && consumed < result.total && query.page < options.maxPage,
    ...(result.rateLimit === undefined ? {} : { rateLimit: result.rateLimit }),
  }
}

/**
 * Compose a snapshot response payload for the same query.
 * @param options - resolved row options.
 * @param query - validated query.
 * @param failure - last upstream failure.
 * @param snapshot - parsed bundled snapshot document.
 */
function snapshotPayload(options, query, failure, snapshot) {
  const all = Array.isArray(snapshot.items) ? snapshot.items : []
  const scoped = query.scope === 'plugins'
    ? all.filter((item) => PLUGIN_REPOSITORY.test(`${item.owner ?? ''} ${item.name ?? ''} ${item.fullName ?? ''}`))
    : all
  const terms = query.text.toLowerCase().split(/\s+/u).filter(Boolean)
  const matched = scoped.filter((item) => matches(item, terms))
  matched.sort(comparator(query.sort))
  const start = (query.page - 1) * options.perPage
  const items = matched.slice(start, start + options.perPage)
  return {
    ok: true,
    mode: 'snapshot',
    topic: options.topic,
    scope: query.scope,
    sort: query.sort,
    sourceUrl: topicUrl(options.topic),
    fetchedAt: snapshot.generatedAt ? Date.parse(snapshot.generatedAt) : 0,
    generatedAt: snapshot.generatedAt ?? null,
    page: query.page,
    total: matched.length,
    items,
    hasMore: start + items.length < matched.length,
    warningCode: failure && failure.code === 'rate-limit'
      ? 'rate-limit'
      : failure && failure.code === 'network' ? 'network' : 'upstream',
    warningDetail: failure && (failure.detail || failure.message) ? failure.detail || failure.message : '',
  }
}

/**
 * Whether a snapshot entry mentions every search term.
 * @param item - normalized snapshot entry.
 * @param terms - lowercase search terms.
 */
function matches(item, terms) {
  if (terms.length === 0) return true
  const haystack = [
    item.name,
    item.fullName,
    item.description,
    Array.isArray(item.topics) ? item.topics.join(' ') : '',
  ].join(' ').toLowerCase()
  return terms.every((term) => haystack.includes(term))
}

/**
 * Comparator for one supported sort.
 * @param sort - stars, updated, or forks.
 */
function comparator(sort) {
  if (sort === 'updated') {
    return (a, b) => Date.parse(b.updatedAt ?? 0) - Date.parse(a.updatedAt ?? 0)
  }
  if (sort === 'forks') return (a, b) => (b.forks ?? 0) - (a.forks ?? 0)
  return (a, b) => (b.stars ?? 0) - (a.stars ?? 0)
}

/**
 * Keep only the fields the tab uses.
 * @param repo - one GitHub repository record.
 */
function normalizeItem(repo) {
  if (!repo || typeof repo.full_name !== 'string') return undefined
  return {
    fullName: repo.full_name,
    owner: repo.owner && typeof repo.owner.login === 'string' ? repo.owner.login : repo.full_name.split('/')[0],
    name: typeof repo.name === 'string' ? repo.name : repo.full_name,
    description: typeof repo.description === 'string' ? repo.description : '',
    stars: Number.isFinite(repo.stargazers_count) ? repo.stargazers_count : 0,
    forks: Number.isFinite(repo.forks_count) ? repo.forks_count : 0,
    language: typeof repo.language === 'string' ? repo.language : null,
    updatedAt: typeof repo.pushed_at === 'string' ? repo.pushed_at : repo.updated_at ?? null,
    url: typeof repo.html_url === 'string' ? repo.html_url : `https://github.com/${repo.full_name}`,
    topics: Array.isArray(repo.topics) ? repo.topics.filter((topic) => typeof topic === 'string') : [],
    defaultBranch: typeof repo.default_branch === 'string' ? repo.default_branch : null,
    archived: repo.archived === true,
  }
}

/**
 * Build the GitHub search URL for one query.
 * @param options - resolved row options.
 * @param query - validated query.
 */
function searchUrl(options, query) {
  const terms = [`topic:${options.topic}`]
  if (query.scope === 'plugins') terms.push('dsh in:name')
  if (query.text !== '') terms.push(query.text)
  const url = new URL(SEARCH_ENDPOINT)
  url.searchParams.set('q', terms.join(' '))
  url.searchParams.set('sort', query.sort)
  url.searchParams.set('order', 'desc')
  url.searchParams.set('per_page', String(options.perPage))
  url.searchParams.set('page', String(query.page))
  return url.toString()
}

/**
 * Parse a GitHub search body.
 * @param body - response text.
 */
function parseSearchBody(body) {
  let parsed
  try {
    parsed = JSON.parse(body)
  } catch {
    throw marketError('invalid-response', 'GitHub did not return JSON')
  }
  if (!parsed || !Array.isArray(parsed.items)) {
    throw marketError('invalid-response', 'GitHub returned an unexpected payload')
  }
  return { total: Number(parsed.total_count) || 0, items: parsed.items }
}

/**
 * Classify a non-200 GitHub answer.
 * @param status - HTTP status.
 * @param body - response text.
 * @param headers - optional response headers.
 */
function httpError(status, body, headers) {
  let message = ''
  try {
    const parsed = JSON.parse(body)
    if (parsed && typeof parsed.message === 'string') message = parsed.message
  } catch {
    // Not JSON: keep the status-based wording.
  }
  if (status === 403 || status === 429) {
    return marketError('rate-limit', message || `GitHub answered ${status}`, rateLimitOf(headers))
  }
  return marketError('upstream', message || `GitHub answered ${status}`)
}

/**
 * Read rate-limit facts from response headers.
 * @param headers - response headers or null.
 */
function rateLimitOf(headers) {
  if (!headers || typeof headers.get !== 'function') return undefined
  const remaining = Number(headers.get('x-ratelimit-remaining'))
  const reset = Number(headers.get('x-ratelimit-reset'))
  if (!Number.isFinite(remaining) && !Number.isFinite(reset)) return undefined
  return {
    ...(Number.isFinite(remaining) ? { remaining } : {}),
    ...(Number.isFinite(reset) ? { reset } : {}),
  }
}

/**
 * Build a classified error.
 * @param code - stable error code.
 * @param detail - human-readable detail.
 * @param rateLimit - optional rate-limit facts.
 */
function marketError(code, detail, rateLimit) {
  const error = new Error(detail)
  error.name = 'MarketError'
  error.code = code
  error.detail = detail
  if (rateLimit !== undefined) error.rateLimit = rateLimit
  return error
}

/**
 * GitHub topic page for one topic.
 * @param topic - topic name.
 */
function topicUrl(topic) {
  return `https://github.com/topics/${encodeURIComponent(topic)}`
}

/**
 * Clamp a configured integer.
 * @param value - configured value.
 * @param fallback - default value.
 * @param min - lower bound.
 * @param max - upper bound.
 */
function clampInt(value, fallback, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.round(number)))
}

/**
 * JSON response with no-store caching.
 * @param status - HTTP status.
 * @param body - serializable payload.
 */
function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}