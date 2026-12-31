import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageMenu } from './LanguageMenu'

describe('LanguageMenu', () => {
  const html = renderToStaticMarkup(<LanguageMenu lang="en" path="/tides/ca/bc/victoria/" available={['en']} />)

  it('is a disclosure whose summary shows the current code and is named for the language', () => {
    expect(html).toMatch(/^<details/)
    const summary = /<summary[^>]*>(.*?)<\/summary>/s.exec(html)![0]
    expect(summary).toContain('aria-label="Language: English"')
    expect(summary).toContain('<svg')
    expect(summary).toContain('EN')
  })

  it('links each available language to the same page in it', () => {
    expect(html).toContain('href="/tides/en/ca/bc/victoria/"')
    expect(html).toContain('hrefLang="en"')
    expect(html).toContain('lang="en"')
    expect(html).toContain('>English')
  })

  it('marks the current language', () => {
    expect(html).toMatch(/<a [^>]*aria-current="true"/)
  })

  it('stays out of print', () => {
    expect(html).toContain('print:hidden')
  })
})
