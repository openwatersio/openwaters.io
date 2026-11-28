# openwaters.io

The source for [openwaters.io](https://openwaters.io), including the Astro website, tides and currents API, and API gateway. All three run on Cloudflare Workers.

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
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the repository layout, conventions, and deployment details.

## Deployment

Cloudflare Workers Builds creates pull request previews and deploys merges to `main`. This website does not use versioned releases.

## License

openwaters.io is © Open Water Software, LLC. The code is [MIT](LICENSE). The site's written content is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Data served by the APIs and shown on the site keeps its own license, listed at [openwaters.io/license](https://openwaters.io/license/). Neither license covers the Open Waters, Slackwater, and project names, logos, or icons.

### Link preview cards

`MainLayout` generates a 1200×630 PNG at `/share-card` using the page's
`title` and `description`. Set `og={{ title: "Short title", description: "Short summary" }}`
to customize the card text, or `image="/og/custom.png"` to supply a complete image.
The renderer uses workers-og and bundled Inter fonts over the AIS map background.
Text is bounded to the card; keep titles to two lines and descriptions to four.
Fonts cover Latin and Latin Extended; other scripts need additional fonts.
