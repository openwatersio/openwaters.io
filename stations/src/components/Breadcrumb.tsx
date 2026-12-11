import type { ReactNode } from 'react'
import type { Crumb } from '#/lib/catalogue-server'
import { localPath, type Lang } from '#/lib/site'

/**
 * The sub-navigation under the site header: links to the pages above this
 * one, from the kind's index down, with the search bar at the row's end.
 *
 * The site header's logo already links home and the page's heading names the
 * page, so the trail is only the pages in between. `trail` holds database
 * paths and is localized here. `children` sit at the row's end, where the
 * search bar goes; a language menu would take the far end after it.
 */
export function Breadcrumb({
  lang,
  trail,
  children,
}: {
  lang: Lang
  trail: Crumb[]
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-y-2 border-b border-sw-steel/20 pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 print:hidden">
      <nav aria-label="Breadcrumb" className="text-sm text-sw-steel sm:flex-none">
        <ol className="flex flex-wrap gap-x-2">
          {trail.map((c, i) => (
            <li key={c.href} className="contents">
              {i > 0 && <span aria-hidden="true">›</span>}
              <a href={localPath(lang, c.href)} className="hover:text-sw-paper">{c.label}</a>
            </li>
          ))}
        </ol>
      </nav>
      {children}
    </div>
  )
}
