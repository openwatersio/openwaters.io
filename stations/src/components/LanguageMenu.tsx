import { words } from '#/lib/words'
import { messages } from '#/lib/messages'
import { useEffect, useRef, useState } from 'react'
import { LANG_COOKIE, LANG_NAMES, localPath, type Lang } from '#/lib/site'

/** A year, so the choice outlasts the session. */
const YEAR_SECONDS = 31536000

/**
 * The language menu at the end of the breadcrumb row.
 *
 * A `<details>` disclosure, so it opens without JavaScript, and each language
 * is a plain link to the same page in it. Once hydrated, choosing one first
 * saves the choice in the `ow-lang` cookie, which only addresses that name no
 * language read; without JavaScript the link still works and only the save is
 * lost. Escape and a click outside close it, also only once hydrated.
 *
 * `path` is the page's database path. Pages that exist only at one moment pass
 * their station's path, so every link goes to the station page itself.
 */
export function LanguageMenu({ lang, path, available }: { lang: Lang; path: string; available: readonly Lang[] }) {
  const [offer, setOffer] = useState<Lang>()
  useEffect(() => {
    if (available.length < 2 || document.cookie.split(';').some(c => c.trim().startsWith(LANG_COOKIE + '='))) return
    const choice = navigator.languages.map(tag => tag.split('-')[0].toLowerCase()).find(code => available.some(l => l === code))
    if (choice && choice !== lang) setOffer(available.find(l => l === choice))
  }, [lang, path, available.join(',')])
  const remember = (code: Lang) => {
    document.cookie = `${LANG_COOKIE}=${code}; Path=/; Max-Age=${YEAR_SECONDS}; SameSite=Lax; Secure`
    setOffer(undefined)
  }
  const details = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = () => { if (details.current) details.current.open = false }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !details.current?.open) return
      close()
      details.current.querySelector('summary')?.focus()
    }
    const onPress = (event: Event) => {
      if (!details.current?.contains(event.target as Node)) close()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPress)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPress)
    }
  }, [])

  return (
    <>
    {offer && <span className="order-last basis-full text-sm" lang={offer}>
      <a className="underline" href={localPath(offer, path)} onClick={() => remember(offer)}>{words(offer, 'switchTo')} {LANG_NAMES[offer]}</a>
      <button type="button" className="ml-4" onClick={() => remember(lang)}>{words(offer, 'dismiss')}</button>
    </span>}
    <details ref={details} className="relative order-2 ml-auto shrink-0 sm:order-none sm:ml-0 print:hidden">
      <summary
        aria-label={`${messages[lang].Language}: ${LANG_NAMES[lang]}`}
        className="flex h-9 sm:h-8 cursor-pointer list-none items-center gap-1.5 rounded-full border border-sw-steel/40 bg-sw-navy-deep px-3 text-sm text-sw-paper hover:border-sw-foam focus-visible:border-sw-foam focus-visible:outline-none [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.5" />
          <ellipse cx="8" cy="8" rx="2.75" ry="6.5" />
          <path d="M1.5 8h13" />
        </svg>
        <span aria-hidden="true" className="font-medium">{lang.toUpperCase()}</span>
      </summary>
      <ul className="absolute right-0 top-full z-30 mt-2 min-w-40 rounded-xl border border-sw-steel/30 bg-sw-navy-deep p-1.5 shadow-xl">
        {available.map((l) => (
          <li key={l}>
            <a
              href={localPath(l, path)}
              hrefLang={l}
              lang={l}
              aria-current={l === lang ? 'true' : undefined}
              onClick={() => remember(l)}
              className="flex items-center justify-between gap-4 rounded-lg px-3 py-1.5 text-sm text-sw-paper hover:bg-sw-steel/20"
            >
              {LANG_NAMES[l]}
              {l === lang && <span aria-hidden="true">✓</span>}
            </a>
          </li>
        ))}
      </ul>
    </details>
    </>
  )
}
