import { SHORTCUTS } from '#/lib/current-shortcuts'
import type { StationRow } from '#/lib/catalogue-server'
import { localPath } from '#/lib/site'

export function CurrentShortcuts({ path, rows }: { path: string; rows: StationRow[] }) {
  const picks = SHORTCUTS[path]?.flatMap(slug => rows.find(r => r.path === path + slug + '/') ?? [])
  if (!picks?.length) return null
  return (
    <>
      <section className="mt-8">
        <h2 className="text-xl font-semibold text-sw-paper">Slack water and peak currents by waterway</h2>
        <p className="mt-2 max-w-2xl text-sw-steel">
          Choose a station for local slack water times and peak flood and ebb speeds.
          Check the position in the name to distinguish stations on the same passage.
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {picks.map(row => (
            <li key={row.path}>
              <a className="flex h-full items-center rounded-lg border border-sw-steel/30 px-4 py-3 text-sw-leaf hover:underline" href={localPath('en', row.path)}>
                {row.name}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <h2 className="mt-10 text-xl font-semibold text-sw-paper">All current stations</h2>
    </>
  )
}
