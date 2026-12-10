#!/usr/bin/env node
/**
 * Validate the Metaso search bundle without installing it.
 *
 * Checks the manifest, the loader patch, both locales, the detail documents,
 * the artwork, and that no plaintext credential leaked into the repository.
 *
 * Usage: node scripts/validate.mjs
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const failures = []

function check(condition, message) {
  if (!condition) failures.push(message)
}

function read(relativePath) {
  return readFileSync(path.join(root, relativePath), 'utf8')
}

function fileExists(relativePath) {
  return existsSync(path.join(root, relativePath)) && statSync(path.join(root, relativePath)).isFile()
}

function sizeOf(relativePath) {
  return statSync(path.join(root, relativePath)).size
}

/* ------------------------------------------------------------------ *
 * 1. Required files
 * ------------------------------------------------------------------ */
const requiredFiles = [
  'package.json',
  'cordis.patch.yml',
  'locale/zh.json',
  'locale/en.json',
  'icon.svg',
  'docs/DETAIL.md',
  'docs/DETAIL.zh.md',
  'docs/preview.svg',
  'README.md',
  'README.en.md',
  'CHANGELOG.md',
  'LICENSE',
]
for (const file of requiredFiles) {
  check(fileExists(file), `missing required file: ${file}`)
}

/* ------------------------------------------------------------------ *
 * 2. Manifest
 * ------------------------------------------------------------------ */
let manifest
try {
  manifest = JSON.parse(read('package.json'))
} catch (error) {
  failures.push(`package.json is not valid JSON: ${error.message}`)
}

if (manifest) {
  check(
    typeof manifest.name === 'string' && /^(@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/i.test(manifest.name),
    'package.json: "name" must be a valid package name',
  )
  check(
    typeof manifest.version === 'string' && /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(manifest.version),
    'package.json: "version" must be semver',
  )
  check(manifest.private === true, 'package.json: "private" must be true')
  check(manifest.type === 'module', 'package.json: "type" must be "module"')
  check(
    manifest.dsh?.bundle?.patch === './cordis.patch.yml',
    'package.json: dsh.bundle.patch must be "./cordis.patch.yml"',
  )
  check(
    manifest.exports?.['./locale/*.json'] === './locale/*.json',
    'package.json: must export "./locale/*.json"',
  )
  check(manifest.exports?.['./icon'] === './icon.svg', 'package.json: must export "./icon" as "./icon.svg"')
  check(
    typeof manifest.engines?.dsh === 'string' && manifest.engines.dsh.length > 0,
    'package.json: "engines.dsh" must declare a compatible DSH range',
  )
  for (const entry of ['cordis.patch.yml', 'locale/*.json', 'docs', 'icon.svg']) {
    check(
      Array.isArray(manifest.files) && manifest.files.includes(entry),
      `package.json: "files" must include "${entry}"`,
    )
  }
}

/* ------------------------------------------------------------------ *
 * 3. Loader patch
 * ------------------------------------------------------------------ */
const patch = read('cordis.patch.yml')
const patchChecks = [
  [/^-\s+insert:\s*$/m, 'patch must insert at least one row'],
  [/\bid:\s*mcp-metaso\b/, 'patch row id must be "mcp-metaso"'],
  [/\bname:\s*'@deepseek-ai\/dsh-mcp-client'/, 'patch row must use @deepseek-ai/dsh-mcp-client'],
  [/\binject:\s*\n\s*-\s*credentials\b/, 'patch row must inject the credentials service'],
  [/\bserverName:\s*metaso\b/, 'patch must set serverName: metaso'],
  [/\btransport:\s*streamable-http\b/, 'patch must use the streamable-http transport'],
  [/\burl:\s*https:\/\/metaso\.cn\/api\/mcp\b/, 'patch must point at https://metaso.cn/api/mcp'],
  [
    /\bAuthorization:\s*'Bearer \$\{credential:METASO_API_KEY\}'/,
    'patch must reference ${credential:METASO_API_KEY} through the Bearer template',
  ],
  [/\bexpandTemplates:\s*true\b/, 'patch must set expandTemplates: true'],
]
for (const [pattern, message] of patchChecks) {
  check(pattern.test(patch), `cordis.patch.yml: ${message}`)
}

/* ------------------------------------------------------------------ *
 * 4. Locales and detail documents
 * ------------------------------------------------------------------ */
for (const locale of ['zh', 'en']) {
  const relativePath = `locale/${locale}.json`
  let data
  try {
    data = JSON.parse(read(relativePath))
  } catch (error) {
    failures.push(`${relativePath} is not valid JSON: ${error.message}`)
    continue
  }
  const meta = data.meta ?? {}
  check(typeof meta.title === 'string' && meta.title.trim() !== '', `${relativePath}: meta.title is required`)
  check(
    typeof meta.description === 'string' && meta.description.trim() !== '',
    `${relativePath}: meta.description is required`,
  )
  check(
    typeof meta.detail === 'string' && /^docs\/[\w.-]+\.md$/.test(meta.detail),
    `${relativePath}: meta.detail must be a docs/*.md path`,
  )
  if (typeof meta.detail === 'string') {
    check(fileExists(meta.detail), `${relativePath}: meta.detail points at a missing file (${meta.detail})`)
    if (fileExists(meta.detail)) {
      const lines = read(meta.detail)
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean)
      check(lines.length === 1, `${meta.detail}: must contain exactly one image line`)
      check(lines[0]?.includes('](preview.svg)'), `${meta.detail}: image must reference preview.svg`)
    }
  }
  if (locale === 'en' && typeof meta.title === 'string') {
    check(/^[A-Z]/.test(meta.title), `${relativePath}: meta.title must use sentence case`)
  }
}

/* ------------------------------------------------------------------ *
 * 5. Artwork
 * ------------------------------------------------------------------ */
const MAX_ICON_BYTES = 256 * 1024
const MAX_DETAIL_IMAGE_BYTES = 5 * 1024 * 1024

if (fileExists('icon.svg')) {
  check(sizeOf('icon.svg') <= MAX_ICON_BYTES, `icon.svg: must be at most ${MAX_ICON_BYTES} bytes`)
  const icon = read('icon.svg').trimStart()
  check(icon.startsWith('<svg'), 'icon.svg: must start with <svg')
  check(/viewBox=/.test(icon), 'icon.svg: must declare a viewBox')
}

if (fileExists('docs/preview.svg')) {
  check(
    sizeOf('docs/preview.svg') <= MAX_DETAIL_IMAGE_BYTES,
    `docs/preview.svg: must be at most ${MAX_DETAIL_IMAGE_BYTES} bytes`,
  )
  const preview = read('docs/preview.svg')
  for (const [pattern, message] of [
    [/^<svg[\s>]/, 'docs/preview.svg: must start with <svg'],
    [/viewBox="0 0 640 300"/, 'docs/preview.svg: must use the 640×300 viewBox'],
  ]) {
    check(pattern.test(preview), message)
  }
  for (const [pattern, message] of [
    [/<script/i, 'docs/preview.svg: must not contain script elements'],
    [/<foreignObject/i, 'docs/preview.svg: must not contain foreignObject'],
    [/<style/i, 'docs/preview.svg: must not contain style elements'],
    [/\son\w+\s*=/i, 'docs/preview.svg: must not contain event handlers'],
    [/\btext\s*=/i, 'docs/preview.svg: must not contain text elements'],
    [/href=["']https?:/i, 'docs/preview.svg: must not reference remote resources'],
  ]) {
    check(!pattern.test(preview), message)
  }
}

/* ------------------------------------------------------------------ *
 * 6. No plaintext secrets
 * ------------------------------------------------------------------ */
const textExtensions = new Set(['.json', '.yml', '.yaml', '.md', '.mjs', '.js', '.cjs', '.svg', '.txt', '.html', '.css'])
const ignoredDirectories = new Set(['.git', 'node_modules', '.pnpm-store', 'coverage', 'dist'])
const secretPatterns = [
  [/Bearer\s+(?!\$\{credential:)[A-Za-z0-9._~+/=-]{12,}/, 'plaintext Bearer token'],
  [/\b(?:api[-_]?key|apikey|token)\b\s*[:=]\s*["'][A-Za-z0-9._~+/=-]{16,}["']/i, 'literal API key assignment'],
]

function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (ignoredDirectories.has(entry.name)) continue
      walk(path.join(directory, entry.name))
      continue
    }
    if (!entry.isFile()) continue
    if (!textExtensions.has(path.extname(entry.name).toLowerCase())) continue

    const absolutePath = path.join(directory, entry.name)
    const relativePath = path.relative(root, absolutePath).replaceAll('\\', '/')
    const content = readFileSync(absolutePath, 'utf8')
    for (const [pattern, label] of secretPatterns) {
      check(!pattern.test(content), `${relativePath}: found a ${label}; remove it before publishing`)
    }
  }
}
walk(root)

/* ------------------------------------------------------------------ *
 * Report
 * ------------------------------------------------------------------ */
if (failures.length > 0) {
  console.error(`FAIL: ${failures.length} issue(s) found`)
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}

console.log(`PASS: bundle "${manifest.name}@${manifest.version}" is valid`)
console.log(
  `  files: ${requiredFiles.length} required files, ${manifest.files.length} manifest entries, locales zh/en, detail image 640×300`,
)
