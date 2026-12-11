import type { ReactNode } from 'react'
import type { Crumb } from '#/lib/catalogue-server'
import { localPath, ORIGIN, type Lang } from '#/lib/site'

/**
 * The trail above a page: Open Waters, every page between, then the page itself.
 *
 * `trail` holds database paths and is localized here. `children` sit at the
 * row's end, where the search bar goes.
 */
export function Breadcrumb({
  lang,
  trail,
  current,
  children,
}: {
  lang: Lang
  trail: Crumb[]
  current: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-y-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 print:hidden">
      <nav aria-label="Breadcrumb" className="text-sm text-sw-steel sm:flex-none">
        <ol className="flex flex-wrap gap-x-2">
          <li><a href={`${ORIGIN}/`} className="hover:text-sw-paper">Open Waters</a></li>
          {trail.map((c) => (
            <li key={c.href} className="contents">
              <span aria-hidden="true">›</span>
              <a href={localPath(lang, c.href)} className="hover:text-sw-paper">{c.label}</a>
            </li>
          ))}
          <li aria-hidden="true">›</li>
          <li aria-current="page" className="text-sw-foam">{current}</li>
        </ol>
      </nav>
      {children}
    </div>
  )
}
