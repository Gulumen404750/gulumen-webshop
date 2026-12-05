#!/usr/bin/env node
/**
 * CI: fail on production high/critical advisories with a non-breaking semver fix.
 * Major-only upgrades (Next 15+, Sentry 11+) and documented LTS exceptions are allowed.
 */
const { execSync } = require('node:child_process')

const ALLOW_UNFIXED = new Set(['next'])
const MAJOR_UPGRADE_ONLY = new Set(['@sentry/nextjs', 'rollup', 'postcss'])

function readAuditJson() {
  try {
    const out = execSync('npm audit --omit=dev --json', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return JSON.parse(out)
  } catch (err) {
    if (err.stdout) return JSON.parse(err.stdout)
    throw err
  }
}

function hasNonBreakingFix(entry) {
  const f = entry.fixAvailable
  if (f === true) return true
  if (f && typeof f === 'object') return f.isSemVerMajor !== true
  return false
}

function main() {
  const data = readAuditJson()
  const vulns = data.vulnerabilities ?? {}
  const blockers = []

  for (const [name, entry] of Object.entries(vulns)) {
    const severity = entry.severity
    if (severity !== 'high' && severity !== 'critical') continue

    if (hasNonBreakingFix(entry)) {
      blockers.push(`${name} (${severity}): run npm audit fix --omit=dev or bump dependency`)
      continue
    }

    if (ALLOW_UNFIXED.has(name)) continue

    const f = entry.fixAvailable
    const majorOnly = f && typeof f === 'object' && f.isSemVerMajor === true
    if (majorOnly && MAJOR_UPGRADE_ONLY.has(name)) continue

    if (!f) {
      blockers.push(`${name} (${severity}): no fix available — replace or override dependency`)
    }
  }

  if (blockers.length > 0) {
    console.error('npm audit (production) blocking issues:\n')
    for (const line of blockers) console.error(`  - ${line}`)
    process.exit(1)
  }

  console.log('npm audit (production): OK (non-breaking highs/criticals resolved; major upgrades triaged)')
}

main()