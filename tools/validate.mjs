/**
 * Repository checks: manifest, patch, locale resources, snapshot, artwork, and
 * the browser bundle's dictionaries. Standalone; no dependencies.
 *
 * Usage: node tools/validate.mjs
 */
import { readFile, readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const problems = []

/** Leading bytes that identify a supported raster format. */
const RASTER_MAGIC = {
  png: [0x89, 0x50, 0x4e, 0x47],
  jpg: [0xff, 0xd8, 0xff],
  jpeg: [0xff, 0xd8, 0xff],
  webp: [0x52, 0x49, 0x46, 0x46],
  gif: [0x47, 0x49, 0x46],
}

/** Check one detail image: a self-contained SVG, or a real raster file. */
async function verifyImage(relative) {
  const extension = relative.slice(relative.lastIndexOf('.') + 1).toLowerCase()
  if (extension === 'svg') {
    const body = await text(relative)
    if (body === '') return
    if (!/<svg[\s\S]*<\/svg>\s*$/u.test(body)) fail(`${relative}: not a complete SVG`)
    if (/<script|onload=|<image|<foreignObject|<style/u.test(body)) {
      fail(`${relative}: SVG must stay self-contained (no script/style/image/foreignObject)`)
    }
    if (Buffer.byteLength(body) > 5 * 1024 * 1024) fail(`${relative}: detail images must stay under 5 MiB`)
    return
  }
  const magic = RASTER_MAGIC[extension]
  if (magic === undefined) {
    fail(`${relative}: unsupported image type (use svg, png, jpg, webp, or gif)`)
    return
  }
  let buffer
  try {
    buffer = await readFile(join(ROOT, relative))
  } catch (error) {
    fail(`${relative}: cannot be read (${error.message})`)
    return
  }
  const head = [...buffer.subarray(0, magic.length)]
  if (!magic.every((byte, index) => head[index] === byte)) {
    fail(`${relative}: bytes do not look like a ${extension.toUpperCase()} image`)
  }
  if (buffer.length > 5 * 1024 * 1024) fail(`${relative}: detail images must stay under 5 MiB`)
}

/** Record one failure and keep going so a run reports every issue. */
function fail(message) {
  problems.push(message)
}

/** Read a file as UTF-8, recording a failure instead of throwing. */
async function text(relative) {
  try {
    return await readFile(join(ROOT, relative), 'utf8')
  } catch (error) {
    fail(`${relative}: cannot be read (${error.message})`)
    return ''
  }
}

/** Read and parse JSON, recording a failure instead of throwing. */
async function json(relative) {
  const raw = await text(relative)
  if (raw === '') return undefined
  try {
    return JSON.parse(raw)
  } catch (error) {
    fail(`${relative}: invalid JSON (${error.message})`)
    return undefined
  }
}

const manifest = await json('package.json')
if (manifest !== undefined) {
  if (typeof manifest.name !== 'string' || manifest.name === '') fail('package.json: name is required')
  if (manifest.private !== true) fail('package.json: private must be true (install from Git, not npm)')
  if (manifest.type !== 'module') fail('package.json: type must be "module"')
  if (manifest.dsh === undefined || manifest.dsh.bundle === undefined) fail('package.json: dsh.bundle.patch is required')
  if (manifest.dsh !== undefined && manifest.dsh.client === undefined) fail('package.json: dsh.client is required')
  const exportsMap = manifest.exports ?? {}
  for (const key of ['.', './client', './icon']) {
    if (exportsMap[key] === undefined) fail(`package.json: exports["${key}"] is required`)
  }
  if (exportsMap['./locale/*.json'] === undefined) fail('package.json: exports["./locale/*.json"] is required')
  const files = Array.isArray(manifest.files) ? manifest.files : []
  for (const required of ['index.js', 'client.js', 'cordis.patch.yml', 'snapshot.json', 'icon.svg', 'locale/*.json', 'docs']) {
    if (!files.includes(required)) fail(`package.json: files[] is missing "${required}"`)
  }
  if (files.includes('README.md') && !files.includes('README.zh.md')) {
    fail('package.json: files[] lists README.md but not its Chinese counterpart README.zh.md')
  }
  if (files.includes('README.zh.md') && !files.includes('README.md')) {
    fail('package.json: files[] lists README.zh.md but not README.md')
  }
  for (const exported of Object.values(exportsMap)) {
    const path = String(exported).replace(/^\.\//u, '')
    if (path.includes('*')) continue
    await text(path)
  }
}

const patch = await text('cordis.patch.yml')
if (patch !== '') {
  if (!/^- insert:/mu.test(patch)) fail('cordis.patch.yml: expected an "- insert:" list')
  const name = manifest?.name
  if (name !== undefined && !patch.includes(name)) fail(`cordis.patch.yml: does not reference "${name}"`)
  if (!/^\s*(?:-\s*)?id:\s+\S+/mu.test(patch)) fail('cordis.patch.yml: inserted row needs an id')
}

const en = await json('locale/en.json')
const zh = await json('locale/zh.json')
for (const [file, dict] of [['locale/en.json', en], ['locale/zh.json', zh]]) {
  if (dict === undefined) continue
  if (typeof dict.meta?.title !== 'string' || dict.meta.title === '') fail(`${file}: meta.title is required`)
  if (typeof dict.meta?.description !== 'string' || dict.meta.description.length < 40) {
    fail(`${file}: meta.description should explain the capability`)
  }
  if (typeof dict.meta?.detail !== 'string') {
    fail(`${file}: meta.detail is required`)
  } else {
    const detail = dict.meta.detail
    if (!detail.endsWith('.md') && !detail.endsWith('.markdown')) fail(`${file}: meta.detail must end in .md`)
    const body = await text(detail)
    if (body !== '') {
      const image = body.match(/^!\[[^\]]+\]\(([^)]+)\)\s*$/mu)
      if (image === null) fail(`${detail}: expected one image line "![alt](file)"`)
      else await verifyImage(join(dirname(detail), image[1]))
    }
  }
}

const snapshot = await json('snapshot.json')
if (snapshot !== undefined) {
  if (!Array.isArray(snapshot.items)) fail('snapshot.json: items must be an array')
  else if (snapshot.items.length === 0) fail('snapshot.json: items must not be empty')
  else {
    for (const item of snapshot.items) {
      if (typeof item.fullName !== 'string' || !item.fullName.includes('/')) fail('snapshot.json: every item needs fullName "owner/repo"')
      if (!Number.isFinite(item.stars)) fail(`snapshot.json: ${item.fullName} needs a numeric stars value`)
    }
  }
  if (Number.isNaN(Date.parse(snapshot.generatedAt))) fail('snapshot.json: generatedAt must be an ISO timestamp')
}

const icon = await text('icon.svg')
if (icon !== '') {
  if (!/<svg[\s\S]*<\/svg>\s*$/u.test(icon)) fail('icon.svg: not a complete SVG')
  if (!icon.includes('viewBox')) fail('icon.svg: needs a viewBox')
  if (/<script|onload=|<image|<foreignObject|<style/u.test(icon)) fail('icon.svg: must stay self-contained (no script/style/image/foreignObject)')
  if (Buffer.byteLength(icon) > 256 * 1024) fail('icon.svg: icons must stay under 256 KiB')
}

const client = await text('client.js')
if (client !== '') {
  if (!client.includes('__ModuleLoader__')) fail('client.js: must register through window.__ModuleLoader__.load')
  const idMatch = client.match(/id:\s*'([^']+)'/u)
  if (idMatch !== null && manifest !== undefined && idMatch[1] !== manifest.name) {
    fail(`client.js: registration id "${idMatch[1]}" must equal the package name "${manifest.name}"`)
  }
  const extract = (startMarker, endMarker) => {
    const start = client.indexOf(startMarker)
    if (start < 0) return undefined
    const from = start + startMarker.length
    const to = client.indexOf(endMarker, from)
    if (to < from) return undefined
    return client.slice(from, to).trim().replace(/,$/u, '')
  }
  const enDict = extract('const en = ', '\n\n    const zh = ')
  const zhDict = extract('const zh = ', '\n\n    const ERROR_KEYS')
  if (enDict === undefined || zhDict === undefined) fail('client.js: could not locate the en/zh dictionaries')
  else {
    try {
      const enKeys = Object.keys(new Function(`return (${enDict})`)()).sort()
      const zhKeys = Object.keys(new Function(`return (${zhDict})`)()).sort()
      if (enKeys.length < 20) fail('client.js: the dictionaries look incomplete')
      if (JSON.stringify(enKeys) !== JSON.stringify(zhKeys)) fail('client.js: en and zh dictionaries must define the same keys')
      const used = new Set()
      for (const match of client.matchAll(/\bt\('([^']+)'\)/gu)) used.add(match[1])
      for (const match of client.matchAll(/'((?:error|count|scope|snapshot)\.[a-z.]+)'/gu)) used.add(match[1])
      const missing = [...used].filter((key) => !enKeys.includes(key))
      if (missing.length > 0) fail(`client.js: keys used but not localized: ${missing.join(', ')}`)
    } catch (error) {
      fail(`client.js: dictionaries could not be parsed (${error.message})`)
    }
  }
}

const entries = await readdir(ROOT)
if (entries.includes('node_modules')) fail('node_modules must not be committed')
for (const leftover of ['debug-last-request.json', 'debug-last-client.json']) {
  if (entries.includes(leftover)) fail(`${leftover} is a diagnostic leftover and must not ship`)
}

if (problems.length > 0) {
  console.error(`validate: ${problems.length} problem(s)`)
  for (const problem of problems) console.error(` - ${problem}`)
  process.exit(1)
}
console.log('validate: package manifest, patch, locales, snapshot, artwork, and client dictionaries are consistent')