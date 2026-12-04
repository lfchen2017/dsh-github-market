/**
 * Rebuild snapshot.json from a saved GitHub search response, so the tab keeps
 * working when GitHub is unreachable or rate limited.
 *
 * Usage: node tools/make-snapshot.mjs <saved-response.txt> [out.json] [sort]
 */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const [source, target = join(ROOT, 'snapshot.json'), sort = 'stars'] = process.argv.slice(2)
if (!source) {
  console.error('usage: node tools/make-snapshot.mjs <saved-response.txt> [out.json] [sort]')
  process.exit(1)
}

const raw = await readFile(source, 'utf8')
const start = raw.indexOf('{"total_count"')
if (start < 0) {
  console.error('could not locate the JSON payload in the saved response')
  process.exit(1)
}

// The saved body may be followed by tool text; keep the longest valid prefix.
const parsed = (() => {
  for (let end = raw.lastIndexOf('}'); end > start; end = raw.lastIndexOf('}', end - 1)) {
    try {
      return JSON.parse(raw.slice(start, end + 1))
    } catch {
      // shrink and retry
    }
  }
  return undefined
})()
if (parsed === undefined || !Array.isArray(parsed.items)) {
  console.error('the saved response does not hold a GitHub search payload')
  process.exit(1)
}

const items = parsed.items.map((repo) => ({
  fullName: repo.full_name,
  owner: repo.owner?.login ?? repo.full_name.split('/')[0],
  name: repo.name,
  description: repo.description ?? '',
  stars: repo.stargazers_count ?? 0,
  forks: repo.forks_count ?? 0,
  language: repo.language ?? null,
  updatedAt: repo.pushed_at ?? repo.updated_at ?? null,
  url: repo.html_url,
  topics: repo.topics ?? [],
  defaultBranch: repo.default_branch ?? null,
  archived: Boolean(repo.archived),
}))

await writeFile(target, `${JSON.stringify({
  generatedAt: new Date().toISOString(),
  topic: 'dsh-plugin',
  query: 'topic:dsh-plugin dsh in:name',
  sort,
  total: parsed.total_count ?? items.length,
  items,
}, null, 2)}\n`, 'utf8')
console.log(`wrote ${target}: ${items.length} repositories, upstream total ${parsed.total_count ?? items.length}`)