import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

describe('hero cat asset', () => {
  const hero = readFileSync(join(process.cwd(), 'src/components/HeroCat.tsx'), 'utf-8')

  it('points at the svg that exists in public/img', () => {
    expect(hero).toContain('src="/img/nyam-cat.svg"')
    expect(hero).not.toContain('nyam-cat.gif')
    const file = join(process.cwd(), 'public/img/nyam-cat.svg')
    expect(existsSync(file)).toBe(true)
    expect(readFileSync(file, 'utf-8')).toContain('<svg')
  })
})
