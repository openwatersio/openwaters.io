import { usesReviewedRegions } from '../src/lib/region-scope.ts'
import { administrativeRegion, loadStations } from '@slackwater/database'
import { readFile, writeFile, rename } from 'node:fs/promises'
import { resolve } from 'node:path'
import { runnerImport } from 'vite'

const db = await loadStations()
const { module: { loadCatalogue } } = await runnerImport(resolve('src/lib/catalogue.ts'), { configFile: false })
const groups = new Map()
const seen = new Set()
for (const station of loadCatalogue()) {
  if (!usesReviewedRegions(station.path)) continue
  const key = station.kind + '/' + station.id
  if (seen.has(key)) throw Error('Duplicate station ' + key)
  seen.add(key)
  const record = db.byId(station.id)
  if (!record?.license?.commercial_use) throw Error('Check licence for ' + key)
  const region = administrativeRegion(record)
  if (!region) throw Error('Unreviewed region for ' + key)
  const { code, en, local } = region
  if (!en || !local || !code.startsWith(record.country_code + '-')) throw Error('Invalid region for ' + key)
  const group = groups.get(code) ?? { en, local, stations: [] }
  if (group.en !== en || group.local !== local) throw Error('Conflicting names for ' + code)
  group.stations.push(key)
  groups.set(code, group)
}
for (const country of ['FR', 'DE', 'ES']) {
  if (![...groups.keys()].some(code => code.startsWith(country + '-'))) throw Error('Missing regions for ' + country)
}
for (const group of groups.values()) group.stations.sort()
const file = new URL('../src/lib/regions.json', import.meta.url)
const previous = await readFile(file, 'utf8')
const next = JSON.stringify(Object.fromEntries([...groups].sort()), null, 2) + '\n'
if (process.argv.includes('--check')) {
  if (previous !== next) throw Error('Region index changed. Run node --experimental-strip-types tools/sync-regions.mjs and review the diff.')
} else {
  for (const { stations } of Object.values(JSON.parse(previous))) {
    for (const key of stations) {
      if (!seen.has(key)) throw Error('Review the removal of ' + key + ' before deleting its entry and regenerating.')
    }
  }
  const temp = new URL(file.href + '.' + process.pid)
  await writeFile(temp, next)
  await rename(temp, file)
}
