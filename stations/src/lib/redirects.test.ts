import { describe, expect, it } from 'vitest'
import { buildRedirects } from './redirects'

describe('static page redirects', () => {
  it('redirects exact pages and station siblings permanently without a catch-all', () => {
    const rules = buildRedirects('en', ['/tides/us/wa/seattle/', '/tides/us/wa/tacoma/'], ['/tides/us/wa/'])
    expect(rules).toContain('/tides/en/us/wa /tides/en/us/wa/ 308')
    expect(rules).toContain('/tides/en/us/wa/:page /tides/en/us/wa/:page/ 308')
    expect(rules).not.toContain('/*')
  })

  it('writes every source and target inside the language folder', () => {
    const rules = buildRedirects('en', ['/tides/us/wa/seattle/', '/currents/us/wa/narrows/'], ['/tides/', '/currents/us/'])
    for (const line of rules.trim().split('\n')) {
      const [from, to] = line.split(' ')
      expect(from, line).toMatch(/^\/(tides|currents)\/en(\/|$)/)
      expect(to, line).toMatch(/^\/(tides|currents)\/en\//)
    }
    expect(rules).toContain('/tides/en /tides/en/ 308')
  })

  it('uses exact rules for small groups to stay within Cloudflare limits', () => {
    const paths = Array.from({ length: 101 }, (_, i) => [`/tides/c${i}/a/`, `/tides/c${i}/b/`]).flat()
    const rules = buildRedirects('en', paths).trim().split('\n')
    expect(rules.filter((line) => line.includes(':page'))).toHaveLength(100)
    expect(rules.filter((line) => !line.includes(':page') && line.endsWith(' 308'))).toHaveLength(2)
    expect(() => buildRedirects('en', [], Array.from({ length: 2001 }, (_, i) => `/tides/p${i}/`))).toThrow('2,000')
  })
})
