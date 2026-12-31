// Choose recognizable waterways, keeping the catalogue's exact station names and directions.
export const SHORTCUTS: Record<string, string[]> = {
  '/currents/us/ca/': [
    'humboldt-bay-entrance-channel',
    'san-francisco-bay-entrance-outside',
    'golden-gate-bridge-0-88-nm-ne-of',
    'carquinez-strait',
    'carquinez-bridge',
    'san-diego-bay-entrance',
  ],
  '/currents/us/wa/': [
    'strait-of-juan-de-fuca-entrance',
    'san-juan-channel',
    'rosario-strait',
    'deception-pass-narrows',
    'admiralty-inlet-off-bush-point',
    'rich-passage-east-end',
  ],
}

export function validateShortcuts(paths: Set<string>) {
  for (const [path, slugs] of Object.entries(SHORTCUTS)) {
    if (slugs.length !== 6 || new Set(slugs).size !== 6) throw new Error(`Expected six different shortcuts for ${path}`)
    for (const slug of slugs) {
      if (!paths.has(path + slug + '/')) throw new Error(`Missing current shortcut: ${path}${slug}/`)
    }
  }
}

export function placeSources(path: string, lang: string = 'en') {
  const sources = [
    './src/routes/-directory.tsx', './src/components/SlackwaterCta.tsx',
    './src/lib/site.ts', './src/lib/discovery.ts',
    './src/lib/words.ts', './src/routes/__root.tsx', './src/lib/region-scope.ts',
    './src/lib/regions.json', './src/lib/administrative.ts', './src/lib/catalogue-server.ts',
    './src/components/SiteFooter.tsx', './src/lib/links.ts', './package.json',
  ]
  sources.push('./src/components/StationIndex.tsx', './src/components/SearchBar.tsx', './src/lib/finder.ts')
  if (lang === 'en' && (path === '/tides/' || path === '/currents/')) {
    sources.push('./src/components/StationFinder.tsx')
  }
  if (SHORTCUTS[path]) sources.push('./src/components/CurrentShortcuts.tsx', './src/lib/current-shortcuts.ts')
  return sources
}
