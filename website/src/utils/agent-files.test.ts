import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import {
  aisPlans,
  aisStartingPriceUSD,
  aisTrialDays,
} from "../pages/ais/_plans.ts";
import { pageToMarkdown } from "./markdown.ts";
import { formatPrice } from "./pricing-currency.ts";

// Checks the built site, so it only runs after `npm run build`. CI never
// skips, so a build that stops writing dist/client fails instead of passing.
const dist = new URL("../../dist/client/", import.meta.url);
const skip =
  process.env.CI !== "true" &&
  !existsSync(dist) &&
  "no dist/ (run npm run build first)";
const read = (file: string) => readFileSync(new URL(file, dist), "utf8");
const readBuffer = (file: string) => readFileSync(new URL(file, dist));

test(
  "404 page points agents at the sitemap, llms.txt and API docs",
  { skip },
  () => {
    const html = read("404.html");
    assert.match(html, /<h1[^>]*>Page not found<\/h1>/);
    for (const href of [
      "/sitemap.xml",
      "/llms.txt",
      "/api/",
      "/openapi.json",
    ]) {
      assert.ok(html.includes(`href="${href}"`), `missing link to ${href}`);
    }
  },
);

test("the 404 page is not listed in the sitemap", { skip }, () => {
  assert.doesNotMatch(read("sitemap.xml"), /404/);
});

test("station pages live on the stations Worker, not here", { skip }, () => {
  assert.doesNotMatch(read("sitemap.xml"), /\/tides\/stations\//);
  assert.ok(!existsSync(new URL("tides/stations/", dist)));
  // The website has no hub page: /tides/ belongs to the stations Worker.
  assert.ok(!existsSync(new URL("tides/index.html", dist)));
  for (const page of ["tides/slackwater/", "tides/database/"]) {
    const md = read(`${page}index.md`);
    assert.match(md, /\]\(\/tides\/en\/\)/, page);
    assert.doesNotMatch(md, /https:\/\/slackwater\.xyz\/tides\//, page);
    assert.match(md, /https:\/\/slackwater\.xyz\/\)/, `${page}: app link`);
  }
});

test("every link to slackwater.xyz names its placement", { skip }, () => {
  for (const file of globSync("**/*.html", { cwd: dist })) {
    for (const [, href] of read(file).matchAll(
      /href="(https:\/\/slackwater\.xyz[^"]*)"/g,
    )) {
      assert.match(href, /utm_content=/, `${file}: ${href}`);
    }
  }
});

test(
  "openapi.json is an OpenAPI 3 document served from the site root",
  { skip },
  () => {
    const doc = JSON.parse(read("openapi.json"));
    assert.match(doc.openapi, /^3\./);
    assert.equal(doc.servers[0].url, "https://api.openwaters.io");
    assert.ok(doc.paths["/tides/stations/{source}/{id}"]);
    assert.ok(doc.paths["/currents/events"]);
  },
);

test(
  "llms.txt follows llmstxt.org: H1, blockquote summary, H2 link sections",
  { skip },
  () => {
    const [title, , summary, ...rest] = read("llms.txt").split("\n");
    assert.match(title, /^# Open Waters$/);
    assert.match(summary, /^> /);
    assert.ok(rest.some((line) => line.startsWith("## ")));
    assert.ok(
      rest.some((line) =>
        line.includes("(https://openwaters.io/openapi.json)"),
      ),
    );
    assert.ok(
      rest.some((line) =>
        line.includes("https://ais.openwaters.io/openapi.json"),
      ),
    );
    assert.ok(
      rest.some((line) => line.includes("https://ais.openwaters.io/mcp")),
      "llms.txt should point agents at the MCP server",
    );
  },
);

test("homepage nests headings instead of a flat run of h2s", { skip }, () => {
  const levels = [...read("index.html").matchAll(/<h([1-6])[\s>]/g)].map((m) =>
    Number(m[1]),
  );
  assert.equal(levels[0], 1);
  assert.ok(levels.includes(2) && levels.includes(3));
  for (let i = 1; i < levels.length; i++) {
    assert.ok(
      levels[i] <= levels[i - 1] + 1,
      `h${levels[i - 1]} skips to h${levels[i]}`,
    );
  }
});

test(
  "every prerendered page has a Markdown sibling with its h1",
  { skip },
  () => {
    const pages = globSync("**/index.html", { cwd: dist }).filter(
      (f) => f !== "404/index.html",
    );
    assert.ok(pages.length > 10, `only ${pages.length} pages`);
    for (const page of pages) {
      const md = read(page.replace(/index\.html$/, "index.md"));
      assert.match(md, /^# \S/m, `${page}: markdown has no h1`);
      assert.ok(!md.includes("[]("), `${page}: empty link`);
      // Angle brackets in prose are fine (<token>, <https://…>); page chrome is not.
      assert.ok(
        !/<(div|span|section|nav|a|svg|script|h[1-6])[\s>]/.test(md),
        `${page}: HTML leaked into markdown`,
      );
    }
    assert.match(read("404.md"), /^# Page not found/m);
    // Astro's HTML compression can glue trailing text to an inline link; catch regressions.
    for (const page of pages) {
      const md = read(page.replace(/index\.html$/, "index.md"));
      assert.ok(
        !/[a-z,.:](\[[^\]]+\]\(|\*\*[A-Za-z]|`[A-Za-z])/.test(md),
        `${page}: text runs into a link, bold or code span without a space`,
      );
      assert.ok(
        !/\]\([^\n)]+\)[A-Za-z]/.test(md),
        `${page}: link runs into the following word without a space`,
      );
    }
  },
);

test("homepage metadata: og:image uses the shared renderer", { skip }, () => {
  const html = read("index.html");
  const src = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  const card = new URL(src!.replaceAll("&amp;", "&"));
  assert.equal(card.origin + card.pathname, "https://openwaters.io/share-card");
  assert.ok(card.searchParams.get("title"));
  assert.ok(card.searchParams.get("description"));
  assert.match(html, /property="og:type" content="website"/);
  assert.match(html, /<html lang="en">/);
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/openwaters\.io\/">/,
  );
});

test("sky metadata uses its own 1200x630 social image", { skip }, () => {
  const html = read("sky/index.html");
  const src = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  const image = readBuffer("og/sky.png");

  assert.equal(src, "https://openwaters.io/og/sky.png");
  assert.equal(image.toString("ascii", 1, 4), "PNG");
  assert.deepEqual(
    [image.readUInt32BE(16), image.readUInt32BE(20)],
    [1200, 630],
  );
});

test(
  "Slackwater app page describes the app and uses its screenshot",
  { skip },
  () => {
    const html = read("apps/slackwater/index.html");
    assert.match(
      html,
      /property="og:image" content="https:\/\/openwaters\.io\/og\/slackwater\.png"/,
    );
    const image = readBuffer("og/slackwater.png");
    assert.deepEqual(
      [image.readUInt32BE(16), image.readUInt32BE(20)],
      [1200, 630],
    );
    const schemas = [
      ...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g),
    ].map((match) => JSON.parse(match[1]!));
    const app = schemas.find(
      (schema) => schema["@type"] === "MobileApplication",
    );
    assert.equal(app.name, "Slackwater");
    assert.equal(app.applicationCategory, "UtilitiesApplication");
    assert.match(app.operatingSystem, /iOS/);
    assert.equal(app.offers.price, "0");
    assert.equal(app.offers.priceCurrency, "USD");
  },
);

test("AIS metadata uses its own 1200x630 social image", { skip }, () => {
  const html = read("ais/index.html");
  const src = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert.ok(src);
  const card = new URL(src.replaceAll("&amp;", "&"));
  assert.equal(card.pathname, "/share-card");
  assert.equal(card.searchParams.get("background"), "ais");
  assert.equal(card.searchParams.get("title"), "Open Waters AIS");
  assert.match(
    html,
    /<title>Open Waters AIS: free, real-time vessel data \| Open Waters<\/title>/,
  );
  assert.match(
    html,
    /name="description" content="Open Waters AIS provides live ship positions, an MCP server for Claude and ChatGPT, and a compatible API for former aisstream\.io clients\."/,
  );
});

for (const route of ["ais/vs/aisstream", "ais/alternatives/aisstream"]) {
  test(
    `${route} directs former key holders to a replacement stream`,
    { skip },
    () => {
      const html = read(`${route}/index.html`);
      const copy = html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
      assert.match(copy, /aisstream\.io has closed/i);
      assert.match(copy, /existing keys no longer work/i);
      assert.match(copy, /wss:\/\/ais\.openwaters\.io\/v0\/stream/);
      assert.match(copy, /APIKey/);
      assert.match(html, /href="\/account\/ais\/tokens"/);
      assert.doesNotMatch(
        html,
        /id="(?:as-status|vs-live)"|until it shuts down/,
      );
    },
  );
}

for (const page of [
  "ais",
  "ais/signalk",
  "ais/ais-catcher",
  "ais/compare",
  "ais/vs/aishub",
  "ais/vs/aisstream",
  "ais/vs/datalastic",
  "ais/vs/vesselfinder",
  "ais/alternatives/aisstream",
  "ais/wikidata",
  "ais/contribute",
  "ais/build",
  "ais/mcp",
  "ais/getting-started/ashore",
  "ais/getting-started/raspberry-pi",
  "ais/getting-started/receiver-kit",
  "api/ais",
]) {
  test(`${page} uses the shared AIS card renderer`, { skip }, () => {
    const html = read(`${page}/index.html`);
    const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert.ok(image);
    const url = new URL(image.replaceAll("&amp;", "&"));
    assert.equal(url.pathname, "/share-card");
    assert.equal(url.searchParams.get("background"), "ais");
    assert.ok(url.searchParams.get("title"));
    assert.ok(url.searchParams.get("description"));
  });
}

for (const [page, image] of [
  ["sky/sun/index.html", "og/sun.png"],
  ["sky/moon/index.html", "og/moon.png"],
]) {
  test(`${page} uses its own 1200x630 social image`, { skip }, () => {
    const html = read(page!);
    const src = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    const buf = readBuffer(image!);

    assert.equal(src, `https://openwaters.io/${image}`);
    assert.equal(buf.toString("ascii", 1, 4), "PNG");
    assert.deepEqual([buf.readUInt32BE(16), buf.readUInt32BE(20)], [1200, 630]);
  });
}

test("homepage Organization contact and profiles", { skip }, () => {
  const html = read("index.html");
  const blocks = [
    ...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g),
  ].map((m) => JSON.parse(m[1]));
  const org = blocks.find((b) => b["@type"] === "Organization");
  assert.ok(org, "no Organization JSON-LD");
  assert.equal(org.contactPoint["@type"], "ContactPoint");
  assert.ok(org.contactPoint.email);
  assert.ok(org.contactPoint.contactType);
  assert.deepEqual(org.sameAs, [
    "https://github.com/openwatersio",
    "https://www.linkedin.com/company/openwatersio/",
  ]);
});

test(
  "homepage WebSite schema prefers the Open Waters site name",
  { skip },
  () => {
    const blocks = [
      ...read("index.html").matchAll(
        /<script type="application\/ld\+json">([^<]+)<\/script>/g,
      ),
    ].map((m) => JSON.parse(m[1]));
    const site = blocks.find((b) => b["@type"] === "WebSite");
    assert.deepEqual(site, {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Open Waters",
      alternateName: "openwaters.io",
      url: "https://openwaters.io/",
    });
  },
);

test("/ais/ describes the service and its questions", { skip }, () => {
  const html = read("ais/index.html");
  const graph = [
    ...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g),
  ]
    .map((m) => JSON.parse(m[1]))
    .flatMap((b) => b["@graph"] ?? b);

  const api = graph.find((b) => b["@type"] === "WebAPI");
  assert.ok(api, "no WebAPI JSON-LD on /ais/");
  assert.equal(api.name, "Open Waters AIS");
  assert.equal(api.url, "https://openwaters.io/ais/");
  assert.equal(api.documentation, "https://openwaters.io/api/ais/");
  assert.equal(api.isAccessibleForFree, true);
  assert.equal(api.offers.url, "https://openwaters.io/ais/pricing/");
  assert.ok(!("price" in api.offers), "offer must not quote a price");

  const faq = graph.find((b) => b["@type"] === "FAQPage");
  assert.ok(faq, "no FAQPage JSON-LD on /ais/");
  assert.equal(faq.mainEntity.length, 5);
  // Check visible content separately so the JSON-LD cannot satisfy the assertion.
  const visible = pageToMarkdown(html);
  assert.match(html, /href="\/ais\/pricing\/"/);
  assert.ok(existsSync(new URL("contact/index.html", dist)));
  for (const q of faq.mainEntity) {
    assert.ok(visible.includes(q.name), `question not rendered: ${q.name}`);
    assert.equal(q.acceptedAnswer["@type"], "Answer");
    assert.ok(
      visible.includes(q.acceptedAnswer.text),
      `answer not rendered: ${q.name}`,
    );
  }
});

test("/ais/faq/ gives each answer a unique permalink", { skip }, () => {
  const hub = read("ais/faq/index.html");
  const targets = [...hub.matchAll(/<a\b[^>]*data-copy-answer[^>]*>/g)].map(
    ([tag]) => tag.match(/href="#([^"]+)"/)?.[1],
  );
  assert.ok(targets.length >= 14);
  assert.equal(new Set(targets).size, targets.length);
  for (const id of targets) {
    assert.ok(id && hub.includes(`id="${id}"`), `missing FAQ target: ${id}`);
  }

  const featured = [
    ...read("ais/index.html").matchAll(/href="\/ais\/faq\/#([^"]+)"/g),
  ];
  assert.equal(featured.length, 5);
  assert.ok(featured.some(([, id]) => id === "receiver-kit"));
  for (const [, id] of featured) assert.ok(targets.includes(id));
  assert.ok(hub.includes('href="/ais/faq/missing-or-stale-vessel/"'));
  assert.ok(
    existsSync(new URL("ais/faq/missing-or-stale-vessel/index.html", dist)),
  );
});

test("AIS pages agree on the advertised starting price", { skip }, () => {
  for (const route of ["ais", "ais/pricing", "ais/vs/aisstream"]) {
    const visible = pageToMarkdown(read(`${route}/index.html`));
    assert.ok(
      visible.includes(`start at ${aisStartingPriceUSD} per month`),
      route,
    );
  }
  const pricing = pageToMarkdown(read("ais/pricing/index.html"));
  const pricingHtml = read("ais/pricing/index.html");
  assert.equal(
    [...pricingHtml.matchAll(/data-ais-plan=/g)].length,
    6,
    "exactly six checkout links",
  );
  assert.ok(
    pricing.includes(
      `World require a card and include a ${aisTrialDays}-day trial`,
    ),
  );
  for (const plan of aisPlans.filter((plan) => plan.annual)) {
    const section = pricing.split(`## ${plan.name}\n`)[1]?.split("\n## ")[0];
    assert.ok(section, plan.name);
    assert.ok(
      section.includes(`${formatPrice(plan.price, "USD", "en-US")} / month`),
      `${plan.name} monthly`,
    );
    assert.ok(
      section.includes(`or ${formatPrice(plan.annual, "USD", "en-US")} / year`),
      `${plan.name} annual`,
    );
    assert.ok(
      section.includes("Start a trial monthly"),
      `${plan.name} monthly CTA`,
    );
    assert.ok(
      section.includes("or start a trial billed yearly"),
      `${plan.name} annual CTA`,
    );
    const marker = `aria-labelledby="plan-${plan.name.toLowerCase()}"`;
    const start = pricingHtml.indexOf(marker);
    const end = pricingHtml.indexOf("</section>", start);
    assert.ok(start >= 0 && end > start, `${plan.name} HTML section`);
    const htmlSection = pricingHtml.slice(start, end);
    const checkoutTags = [...htmlSection.matchAll(/<a\b[^>]*>/g)]
      .map(([tag]) => tag)
      .filter((tag) => tag.includes("data-ais-plan="));
    assert.equal(checkoutTags.length, 2, `${plan.name} checkout links`);
    for (const [interval, href] of [
      ["monthly", plan.href],
      ["annual", plan.yearlyHref],
    ] as const) {
      const tag = checkoutTags.find((tag) => tag.includes(`href="${href}"`));
      assert.ok(tag, `${plan.name} ${interval} href`);
      assert.ok(
        tag.includes(`data-ais-plan="${plan.name.toLowerCase()}"`),
        `${plan.name} ${interval} plan property`,
      );
      assert.ok(
        tag.includes(`data-ais-interval="${interval}"`),
        `${plan.name} ${interval} interval property`,
      );
      const tagStart = htmlSection.indexOf(tag);
      const anchor = htmlSection.slice(
        tagStart,
        htmlSection.indexOf("</a>", tagStart),
      );
      assert.ok(
        anchor.includes(
          interval === "monthly"
            ? "Start a trial monthly"
            : "or start a trial billed yearly",
        ),
        `${plan.name} ${interval} label`,
      );
      assert.ok(
        tag.includes(
          interval === "monthly"
            ? `aria-label="Start a trial monthly for ${plan.name}"`
            : `aria-label="or start a trial billed yearly for ${plan.name}"`,
        ),
        `${plan.name} ${interval} accessible name`,
      );
    }
  }
  const llms = read("llms.txt");
  assert.match(llms, /Fleet is \$14\/month or \$140\/year/);
  assert.match(llms, /Region is \$24\/month or \$240\/year/);
  assert.match(llms, /World is \$49\/month or \$490\/year/);
  assert.match(llms, /requires a card and includes a 30-day trial/);
});

for (const [project, endpoint] of [
  ["ais", "https://ais.openwaters.io/mcp"],
  ["sky", "https://api.openwaters.io/sky/mcp"],
] as const) {
  test(`/${project}/mcp/ is the MCP server's page`, { skip }, () => {
    const url = `https://openwaters.io/${project}/mcp/`;
    const html = read(`${project}/mcp/index.html`);
    assert.ok(html.includes(endpoint));
    const graph = [
      ...html.matchAll(
        /<script type="application\/ld\+json">([^<]+)<\/script>/g,
      ),
    ]
      .map((m) => JSON.parse(m[1]))
      .flatMap((b) => b["@graph"] ?? b);

    const api = graph.find((b) => b["@type"] === "WebAPI");
    assert.equal(api?.url, url);

    const faq = graph.find((b) => b["@type"] === "FAQPage");
    assert.ok(faq, `no FAQPage JSON-LD on ${url}`);
    const visible = pageToMarkdown(html);
    for (const q of faq.mainEntity) {
      assert.ok(visible.includes(q.name), `question not rendered: ${q.name}`);
      assert.ok(
        visible.includes(q.acceptedAnswer.text),
        `answer not rendered: ${q.name}`,
      );
    }

    // The hero links to a heading the Markdown guide generates.
    assert.match(html, /href="#add-it-to-your-assistant"/);
    assert.match(html, /id="add-it-to-your-assistant"/);

    // Absolute links outside the built HTML, which the dead-link test does not read.
    assert.ok(read("sitemap.xml").includes(url));
    const { servers } = JSON.parse(read(".well-known/mcp.json"));
    assert.equal(
      servers.find((s: { endpoint: string }) => s.endpoint === endpoint)
        ?.documentation,
      url,
    );
    assert.ok(read("llms.txt").includes(`(${url}): ${endpoint}`));
  });
}

test(
  "openapi.json operations all carry an operationId and description",
  { skip },
  () => {
    const doc = JSON.parse(read("openapi.json"));
    for (const [path, item] of Object.entries<
      Record<string, { operationId?: string; description?: string }>
    >(doc.paths)) {
      for (const [method, op] of Object.entries(item)) {
        assert.ok(op.operationId, `${method} ${path}`);
        assert.ok(op.description, `${method} ${path}`);
      }
    }
  },
);

test(
  "pricing and positioning are stated, not left to inference",
  { skip },
  () => {
    const llms = read("llms.txt");
    assert.match(llms, /^## Pricing$/m);
    assert.match(llms, /free for non-commercial use/);
    assert.match(llms, /100 requests per minute/);
    assert.match(llms, /^## How Open Waters compares$/m);
    // Agents need the fit and the call, not just the link list.
    assert.match(llms, /^## When to use this$/m);
    assert.match(llms, /api\.openwaters\.io\/tides\/extremes\?latitude=/);
    assert.match(llms, /api\.openwaters\.io\/currents\/events\?latitude=/);
    assert.match(llms, /\(https:\/\/openwaters\.io\/api\/currents\/\)/);
    assert.match(llms, /ais\.openwaters\.io\/v1\/vessels\?bbox=/);
    assert.match(llms, /wrong tool for navigation/);
    const about = read("about/index.md");
    assert.match(about, /^## Is it free\?$/m);
    assert.match(about, /^## How does it compare\?$/m);
  },
);

test(
  "a generic contact button routes through /contact/, not straight to email",
  { skip },
  () => {
    // A mailto is fine where the link text is the address itself; a button
    // labelled "Contact us" has to route, or a bug report lands in a mailbox.
    // Attribute order varies, so match the whole tag and inspect it.
    for (const page of globSync("**/index.html", { cwd: dist })) {
      for (const [tag] of read(page).matchAll(/<a\s[^>]*>/g)) {
        const isButton = /class="[^"]*\bbtn\b[^"]*"/.test(tag);
        const href = tag.match(/href="([^"]+)"/)?.[1];
        assert.ok(
          !(isButton && href?.startsWith("mailto:")),
          `${page}: button links ${href} instead of /contact/`,
        );
      }
    }
    for (const page of ["index", "about", "license", "api", "ais"]) {
      assert.ok(
        read(`${page === "index" ? "" : page + "/"}index.html`).includes(
          'href="/contact/"',
        ),
        `${page}: no link to /contact/`,
      );
    }
  },
);

test("no page depends on the token page the account replaces", { skip }, () => {
  // src/utils/token-redirect.ts keeps the address working for links elsewhere,
  // including the published release notes under /updates/.
  for (const page of globSync("**/*.{html,md,txt}", { cwd: dist })) {
    if (page.startsWith("updates/")) continue;
    assert.doesNotMatch(read(page), /\/ais\/token(?![a-z])/, page);
  }
});

test(
  "the legitimacy pages name the operator and what it collects",
  { skip },
  () => {
    for (const page of ["about", "contact", "privacy"]) {
      const md = read(`${page}/index.md`);
      assert.match(md, /Open Water Software, LLC/, `${page}: no legal entity`);
      assert.match(md, /hello@openwaters\.io/, `${page}: no contact address`);
    }
    // The privacy page is only honest while it names what actually runs.
    const privacy = read("privacy/index.md");
    assert.match(privacy, /Plausible/);
    assert.match(privacy, /localStorage/);
    // The Updates pages' sign-up form posts to Buttondown; see the sign-up test.
    assert.match(
      read("updates/index.html"),
      /action="https:\/\/buttondown\.com\//,
    );
    assert.match(privacy, /Buttondown/);
    assert.match(privacy, /kept for 90 days/);
    // Pages and policies elsewhere link to both anchors.
    const privacyHtml = read("privacy/index.html");
    for (const id of ["vessel-opt-out", "ais-privacy"]) {
      assert.ok(privacyHtml.includes(`id="${id}"`), `privacy missing #${id}`);
    }
    const footer = read("index.html");
    for (const href of [
      "/about/",
      "/contact/",
      "/privacy/",
      "/license/",
      "/terms/",
    ]) {
      assert.ok(footer.includes(`href="${href}"`), `footer missing ${href}`);
    }
  },
);

test(
  "the contributor agreement is a page that the AIS pages link to",
  { skip },
  () => {
    const page = read("ais/contributor-agreement/index.html");
    for (const words of ["Your dedication", "Our commitments", "Leaving"])
      assert.ok(page.includes(words), `agreement missing "${words}"`);
    for (const route of ["ais", "ais/contribute", "ais/pricing", "terms"])
      assert.match(
        read(`${route}/index.html`),
        /href="(https:\/\/openwaters\.io)?\/ais\/contributor-agreement\/"/,
        route,
      );
  },
);

test(
  "the license table keeps its columns in the Markdown copy",
  { skip },
  () => {
    // The Markdown converter flattens tables into one paragraph per cell, so a
    // cell that doesn't name its column can't be told apart from its neighbours.
    const md = read("license/index.md");
    for (const label of ["Code", "Data", "Hosted service"]) {
      assert.match(md, new RegExp(`^${label}: \\S`, "m"), `no ${label} cells`);
    }
    assert.match(md, /^Data: Tiles are ODbL/m);
  },
);

test("the terms publish and the old AIS policy redirects", { skip }, () => {
  assert.match(read("terms/index.md"), /Open Water Software, LLC/);
  assert.match(read("terms/commercial-use/index.md"), /commercial/);
  const redirects = read("_redirects");
  for (const from of ["/ais/privacy", "/ais/privacy/"]) {
    assert.match(redirects, new RegExp(`^${from}\\s+/privacy/\\s+301`, "m"));
  }
  assert.match(
    read("terms/user-agent/index.md"),
    /part of the \[terms of use\]/,
  );
  for (const from of ["/api/user-agent", "/api/user-agent/"]) {
    assert.match(
      redirects,
      new RegExp(`^${from}\\s+/terms/user-agent/\\s+301`, "m"),
    );
  }
});

test("every internal link on a prerendered page resolves", { skip }, () => {
  // Routes served by the AIS, stations and accounts Workers on openwaters.io, not built here.
  const external =
    /^\/(ais\/(vessels|stations|network|map|sitemap)|tides\/(en|_app)|currents\/en|account)([/.?#]|$)/;
  const exists = (path: string) => {
    if (path === "/") return true;
    const clean = path.replace(/^\//, "").replace(/\/$/, "");
    // A page, or a real file like /robots.txt; a bare directory is not a page.
    return (
      existsSync(new URL(`${clean}/index.html`, dist)) ||
      (/\.[a-z0-9]+$/i.test(clean) && existsSync(new URL(clean, dist)))
    );
  };
  for (const page of globSync("**/index.html", { cwd: dist })) {
    for (const [, href] of read(page).matchAll(/href="(\/[^"]*)"/g)) {
      const path = href!.split(/[?#]/, 1)[0]!;
      if (external.test(path) || path.startsWith("/_astro/")) continue;
      assert.ok(exists(path), `${page}: dead link ${href}`);
    }
  }
});
test(
  "currents API page is built, linked, and listed wherever the tides page is",
  { skip },
  () => {
    const html = read("api/currents/index.html");
    assert.match(html, /<h1[^>]*>Currents API<\/h1>/);
    assert.ok(html.includes("https://api.openwaters.io/currents/events"));
    for (const term of ["@N", "maxFlood", "maxEbb", "451"]) {
      assert.ok(html.includes(term), `currents page never mentions ${term}`);
    }
    assert.match(read("api/currents/index.md"), /^# Currents API/m);
    assert.match(
      read("sitemap.xml"),
      /<loc>https:\/\/openwaters\.io\/api\/currents\/<\/loc>/,
    );
    for (const page of ["api/index.html", "api/tides/index.html"]) {
      assert.ok(
        read(page).includes('href="/api/currents/"'),
        `${page} does not link the currents page`,
      );
    }
  },
);

test(
  "AIS API page uses the Open Waters AIS API title everywhere it states it",
  { skip },
  () => {
    const html = read("api/ais/index.html");
    assert.match(html, /<title>Open Waters AIS API \| Open Waters<\/title>/);
    assert.match(html, /<h1[^>]*>Open Waters AIS API<\/h1>/);
    assert.match(read("api/ais/index.md"), /^# Open Waters AIS API/m);
  },
);

test("AIS API page leaves out the operator-only endpoints", { skip }, () => {
  for (const page of ["api/ais/index.html", "api/ais/index.md"]) {
    assert.doesNotMatch(read(page), /\/v1\/admin\b/, `${page} lists one`);
  }
});

test(
  "every site image in the updates pages and feeds was built",
  { skip },
  () => {
    const files = globSync("updates/**/{index.html,rss.xml}", { cwd: dist });
    assert.ok(files.length > 10, `only ${files.length} updates files`);
    let local = 0;
    for (const file of files) {
      // Feeds escape their HTML; &amp; goes last so it isn't decoded twice.
      const text = read(file)
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&");
      // Each srcset candidate is checked like a src.
      const srcs = [
        ...[...text.matchAll(/<img[^>]*?\ssrc="([^"]+)"/g)].map((m) => m[1]),
        ...[...text.matchAll(/\ssrcset="([^"]+)"/g)].flatMap((m) =>
          m[1].split(",").map((c) => c.trim().split(/\s+/)[0]),
        ),
      ];
      for (const src of srcs) {
        const path = src.replace(/^https:\/\/openwaters\.io/, "");
        // Visitors load images only from this site.
        assert.ok(
          path.startsWith("/"),
          `${file}: image from another host ${src}`,
        );
        local++;
        assert.ok(
          existsSync(new URL(`.${path.split("?")[0]}`, dist)),
          `${file}: missing image ${src}`,
        );
      }
    }
    // A published announcement with a local image must have produced one.
    const announcements = globSync("*.md", {
      cwd: new URL("../content/announcements/", import.meta.url),
    }).map((f) =>
      readFileSync(
        new URL(`../content/announcements/${f}`, import.meta.url),
        "utf8",
      ),
    );
    // Builds publish an announcement that isn't a draft and isn't dated ahead.
    const withImages = announcements.filter((a) => {
      const date = /^date: ["']?([\d-]+)/m.exec(a)?.[1];
      return (
        !/^draft: true$/m.test(a) &&
        !(date && Date.parse(date) > Date.now()) &&
        /^image: ["']?\.|!\[[^\]]*\]\(\./m.test(a)
      );
    });
    if (withImages.length)
      assert.ok(local > 0, "no announcement image was built");
  },
);

test(
  "the email sign-up pre-checks the right projects on each Updates page",
  { skip },
  () => {
    const checked = (page: string) =>
      [...read(page).matchAll(/name="tag" value="([a-z]+)" checked/g)].map(
        (m) => m[1],
      );
    assert.deepEqual(checked("updates/index.html"), [
      "ais",
      "tides",
      "charts",
      "sky",
    ]);
    assert.deepEqual(checked("updates/ais/index.html"), ["ais"]);
    assert.deepEqual(checked("updates/announcements/index.html"), []);
    assert.deepEqual(checked("updates/almanac-0-11-0/index.html"), ["sky"]);
    // The form is useless in Markdown, but the feed link beside it is not.
    const md = read("updates/ais/index.md");
    assert.doesNotMatch(md, /Get updates by email/);
    assert.match(md, /\/updates\/ais\/rss\.xml/);
  },
);

test(
  "AIS comparison Markdown identifies the provider in table values",
  { skip },
  () => {
    for (const [slug, name] of [
      ["aishub", "AISHub"],
      ["datalastic", "Datalastic"],
      ["vesselfinder", "VesselFinder API"],
    ]) {
      const markdown = read(`ais/vs/${slug}/index.md`);
      assert.ok(markdown.includes("Open Waters AIS: "));
      assert.ok(markdown.includes(`${name}: `));
    }
  },
);

test(
  "AIS aggregator directory connects setup, comparisons and corrections",
  { skip },
  () => {
    const html = read("ais/compare/index.html");
    assert.match(html, /id="ais-aggregators"/);
    const firstNetwork = html.match(
      /<tbody>\s*<tr>\s*<th scope="row">([^<]+)/,
    )?.[1];
    assert.equal(firstNetwork?.trim(), "Open Waters AIS");
    assert.match(
      html,
      /href="https:\/\/docs\.airframes\.io\/docs\/feeding\/ais\/"/,
    );
    for (const slug of ["aishub", "vesselfinder"]) {
      assert.match(
        html,
        new RegExp(
          `href="/ais/vs/${slug}/" aria-label="Compare Open Waters AIS and`,
        ),
      );
    }
    assert.doesNotMatch(html, /Needs verification/);
    const headings = [...html.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(
      ([, heading]) => heading,
    );
    assert.deepEqual(headings, [
      "Network",
      "Feed method",
      "Free access",
      "Research access",
      "Contributor API",
      "Data rights",
    ]);
    assert.match(
      html,
      /href="https:\/\/github\.com\/openwatersio\/awesome-ais-aggregators">Full directory on GitHub<\/a>/,
    );
    assert.match(html, /Unconfirmed/);
    assert.match(
      html,
      /github\.com\/openwatersio\/awesome-ais-aggregators\/issues\/new\?template=ais-aggregator\.yml/,
    );
    assert.match(
      read("ais/contribute/index.html"),
      /href="\/ais\/compare\/#ais-aggregators"/,
    );
    assert.match(
      read("ais/compare/index.md"),
      /Where to feed your AIS receiver/,
    );
  },
);
