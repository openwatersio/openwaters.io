// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { LanguageMenu } from './LanguageMenu'
import { LANG_COOKIE } from '#/lib/site'

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

let root: Root | undefined
let container: HTMLElement
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  container?.remove()
  document.cookie = `${LANG_COOKIE}=; Max-Age=0; Path=/`
})

async function mount() {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root!.render(<LanguageMenu lang="en" path="/tides/ca/bc/victoria/" available={['en']} />))
  return container.querySelector('details') as HTMLDetailsElement
}

describe('LanguageMenu in the browser', () => {
  it('saves the choice in the ow-lang cookie when a language is chosen', async () => {
    const details = await mount()
    const link = details.querySelector('a[hreflang="en"]') as HTMLAnchorElement
    // Navigation is the browser's job; the click must not be cancelled.
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    link.addEventListener('click', (e) => e.preventDefault())
    await act(async () => { link.dispatchEvent(click) })
    expect(document.cookie).toContain('ow-lang=en')
  })

  it('closes on Escape', async () => {
    const details = await mount()
    await act(async () => { details.open = true })
    expect(details.open).toBe(true)
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(details.open).toBe(false)
  })

  it('closes on a click outside', async () => {
    const details = await mount()
    await act(async () => { details.open = true })
    await act(async () => { document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })) })
    expect(details.open).toBe(false)
  })
})
