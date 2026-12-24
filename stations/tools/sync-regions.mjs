import { usesReviewedRegions } from '../src/lib/region-scope.ts'
// Run from stations with Node 24. Until the database release, pass a
// slackwater-database checkout containing the reviewed resolver.
import { loadStations } from '@slackwater/database'
import { writeFile, rename } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runnerImport } from 'vite'

const { administrativeRegion } = await import(process.argv[2]
  ? pathToFileURL(resolve(process.argv[2], 'packages/database/src/administrative-region.ts')).href
  : '@slackwater/database')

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
  if (!region) {
    // Monaco uses a legacy French path. The pre-correction database
    // places Tubuai 113 in the Atlantic. Neither has a verified label here.
    if (station.id === 'ticon/monaco_fontvieille-22-fra-refmar' ||
        (station.id === 'ticon/tubuai-113-fra-refmar' && record.latitude === record.longitude)) continue
    throw Error('Unreviewed region for ' + key)
  }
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
const temp = new URL(file.href + '.' + process.pid)
await writeFile(temp, JSON.stringify(Object.fromEntries([...groups].sort()), null, 2) + '\n')
await rename(temp, file)
