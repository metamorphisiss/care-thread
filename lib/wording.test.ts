import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(__dirname, '..')
const DIRS = ['app', 'components', 'lib']

// Existing disclaimers that legitimately say what the tool is NOT.
const ALLOWED = [
  'Research prototype — not a diagnostic device',
  'No real health claims. No diagnosis. Just pattern change.',
  'It does not diagnose or treat',
]

const BANNED: Array<[string, RegExp]> = [
  ['oxidative stress detected', /oxidative stress detected/i],
  ['oxidative stress is rising', /oxidative stress is rising/i],
  ['disease', /\bdisease\b/i],
  ['diagnosis', /\bdiagnosis\b/i],
  ['at risk of', /at risk of/i],
  ['SpO2', /SpO\s?2|SpO₂/],
  ['composite "Vulnerability score"', /Vulnerability score/i],
  ['percentile', /\bpercentile\b/i],
  ['emoji', /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u],
  ['old name RedoxRadar', /redox/i],
  ['old study id RR-001', /RR-001/],
  ['old RR monogram', /brand-mark">RR</],
]

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return files(p)
    return /\.(tsx?|css)$/.test(name) && !name.endsWith('.test.ts') ? [p] : []
  })
}

describe('wording rules (spec check 8)', () => {
  const all = DIRS.flatMap((d) => files(join(ROOT, d)))

  it('scans a meaningful number of source files', () => {
    expect(all.length).toBeGreaterThan(20)
  })

  for (const [label, re] of BANNED) {
    it(`no page or component contains ${label}`, () => {
      const hits = all.flatMap((f) => {
        let text = readFileSync(f, 'utf8')
        for (const a of ALLOWED) text = text.split(a).join('')
        return text
          .split('\n')
          .map((line, i) => ({ line, i }))
          .filter(({ line }) => re.test(line))
          .map(({ line, i }) => `${relative(ROOT, f)}:${i + 1}: ${line.trim().slice(0, 80)}`)
      })
      expect(hits).toEqual([])
    })
  }
})
