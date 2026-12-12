import { describe, expect, it } from 'vitest'
import { buildHeaders, withRobots } from './robots'

describe('withRobots', () => {
  it('marks responses noindex until launch', () => {
    expect(withRobots(new Response('x')).headers.get('x-robots-tag')).toBe('noindex')
  })

  it('keeps the body, status and other headers', async () => {
    const out = withRobots(new Response('body', { status: 404, headers: { 'x-a': '1' } }))
    expect(out.status).toBe(404)
    expect(out.headers.get('x-a')).toBe('1')
    expect(await out.text()).toBe('body')
  })

  it('works on a response whose headers are immutable', () => {
    const immutable = Response.redirect('https://openwaters.io/', 302)
    expect(withRobots(immutable).headers.get('x-robots-tag')).toBe('noindex')
  })
})

describe('buildHeaders', () => {
  it('marks every path noindex', () => {
    expect(buildHeaders(false)).toMatch(/^\/\*\n {2}X-Robots-Tag: noindex$/m)
  })

  it('writes the fallback without a trailing space, or Nitro would skip its cache rule', () => {
    expect(buildHeaders(false)).not.toMatch(/^\/\* /m)
  })

  it('says nothing once indexable', () => {
    expect(buildHeaders(true)).toBe('')
  })
})
