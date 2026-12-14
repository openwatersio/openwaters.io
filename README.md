# openwaters.io

The source for [openwaters.io](https://openwaters.io), including the Astro website, tides and currents API, API gateway, and tide and current station pages. All four run on Cloudflare Workers.

## Development

Use Node.js 22.23.4 or newer and npm.

```sh
npm ci
npm run dev
```

The website runs on `http://localhost:4321` and the tides API runs on `http://localhost:3001`. Use `npm run dev:website` or `npm run dev:api` to run one service.

Run the local checks with:

```sh
npm run build
npm test -w website
npm run build -w api
npm test -w api
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the repository layout, conventions, and deployment details.

## Deployment

Cloudflare Workers Builds creates pull request previews and deploys merges to `main` for the website, API, and gateway. GitHub Actions deploys the station pages from `stations/`. This website does not use versioned releases.

## License

openwaters.io is © Open Water Software, LLC. The code is [MIT](LICENSE). The site's written content is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Data served by the APIs and shown on the site keeps its own license, listed at [openwaters.io/license](https://openwaters.io/license/). Neither license covers the Open Waters, Slackwater, and project names, logos, or icons.

### Link preview cards

`MainLayout` generates a 1200×630 PNG at `/share-card` using the page's
`title` and `description`. Set `og={{ title: "Short title", description: "Short summary" }}`
to customize the card text, or `image="/og/custom.png"` to supply a complete image.
Set `og={{ background: "ais" }}` to use the vessel map background; text overrides can be combined with it.
The renderer uses workers-og and bundled Inter fonts over a Seascape bathymetric background.
Text is bounded to the card; keep titles to two lines and descriptions to four.
Fonts cover Latin and Latin Extended; other scripts need additional fonts.

Regenerate the default Gorringe Bank background with:

```sh
python3 website/scripts/og-bathymetry.py
```

The generator needs Python with GDAL and NumPy, the GDAL command-line tools,
`curl`, installed npm dependencies, and Chrome (or Playwright Chromium).
Use `--lon`, `--lat`, and `--zoom` to select the **center of the image**, and
`--output /tmp/background.png` to preview a different location. `--sigma`
controls display smoothing in source elevation pixels (default 3).

It fetches Seascape's z9 Terrarium elevation tiles, smooths the joined elevation
surface, derives 25 m contours, and emphasizes the 100 m contours. MapLibre
renders thin round-joined lines with faint live Seascape hillshade. It saves a
1200×630 text-free PNG and a JSON sidecar with the view and generation parameters.
The card renderer supplies the logo, header and text fade. The background uses
real bathymetry smoothed for illustration, not navigation; the underlying
[Seascape data licenses](https://openwaters.io/charts/seascape#license) still apply.
