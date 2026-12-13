import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(__dirname, '..')
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  packageManager?: string
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
}

/** Vercel picks pnpm when the packageManager field says so or a pnpm-lock.yaml exists; otherwise npm. */
function deployLockfile(): { manager: 'pnpm' | 'npm'; text: string } {
  const pnpm = pkg.packageManager?.startsWith('pnpm') || existsSync(join(ROOT, 'pnpm-lock.yaml'))
  const file = pnpm ? 'pnpm-lock.yaml' : 'package-lock.json'
  return { manager: pnpm ? 'pnpm' : 'npm', text: existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : '' }
}

describe('deploy install', () => {
  it('the lockfile the deploy will use lists every dependency', () => {
    const { manager, text } = deployLockfile()
    const missing = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)].filter(
      (name) =>
        manager === 'npm'
          ? !text.includes(`"node_modules/${name}"`)
          : !text.includes(`\n      ${name}:`) && !text.includes(`\n      '${name}':`),
    )
    expect({ manager, missing }).toEqual({ manager, missing: [] })
  })
})
