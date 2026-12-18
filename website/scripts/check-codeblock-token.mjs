// Checks the two behaviours CodeBlock.astro adds, against the real built page:
// the copy button writes the block's current text, and `<token>` is replaced by
// the API token the account page leaves in localStorage. Commands that send a
// receiver's data need a station's token, so they keep the placeholder.
//
//   node scripts/check-codeblock-token.mjs
//
// Needs a dev server; it starts one itself on a free port. Run from website/.

import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";

const FAKE = "ak1.THIS_IS_A_TEST_TOKEN_NOT_A_REAL_ONE";
const PLACEHOLDER = "<token>";

const server = spawn("npx", ["astro", "dev", "--port", "4399"], {
  stdio: ["ignore", "pipe", "pipe"],
});
let base = "";
const ready = new Promise((resolve, reject) => {
  const onData = (b) => {
    const m = String(b).match(/http:\/\/localhost:\d+/);
    if (m) {
      base = m[0];
      resolve();
    }
  };
  server.stdout.on("data", onData);
  server.stderr.on("data", onData);
  setTimeout(
    () => reject(new Error("dev server did not start in 60s")),
    60_000,
  );
});

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "  ok  " : "  FAIL"}  ${what}`);
  if (!ok) fails.push(what);
};

try {
  await ready;
  // playwright-core ships no browser; prefer a Playwright-managed Chromium and
  // fall back to an installed Chrome, same as scripts/og-ais.mjs.
  const browser = await chromium
    .launch()
    .catch(() => chromium.launch({ channel: "chrome" }));
  const ctx = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await ctx.newPage();

  const token = page.locator("[data-code][data-token]");
  const save = (value) =>
    page.evaluate(
      (v) => localStorage.setItem("aiscast.token", JSON.stringify(v)),
      value,
    );

  // 1. No token: the placeholder has to survive, or someone without a token gets
  //    a command with nothing where it goes.
  await page.goto(`${base}/ais/ais-catcher/`, { waitUntil: "networkidle" });
  check(
    (await token.allInnerTexts()).every((t) => t.includes(PLACEHOLDER)),
    "placeholder kept with no token",
  );

  // 2. With a token, in the shape the account page writes.
  await save({ token: FAKE, claims: { sub: "test", exp: 0 } });
  await page.reload({ waitUntil: "networkidle" });
  const filled = await token.allInnerTexts();
  check(
    filled.length === 1 &&
      filled[0].includes("/v1/nmea") &&
      filled[0].includes(FAKE) &&
      !filled[0].includes(PLACEHOLDER),
    "the command that reads the network carries the token",
  );

  // 3. Commands that send keep the placeholder.
  for (const path of ["/ais/ais-catcher/", "/ais/contribute/"]) {
    await page.goto(base + path, { waitUntil: "networkidle" });
    const plain = await page
      .locator("[data-code]:not([data-token])")
      .allTextContents();
    check(
      plain.some((t) => t.includes(PLACEHOLDER)) &&
        plain.every((t) => !t.includes(FAKE)),
      `${path}: receiver commands keep the placeholder`,
    );
  }
  await page.goto(`${base}/ais/ais-catcher/`, { waitUntil: "networkidle" });

  // 4. Copy puts the substituted text on the clipboard, not the template.
  const block = page
    .locator(".group.relative", { has: page.locator("[data-token]") })
    .first();
  await block.locator("[data-copy]").click();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check(clip.includes(FAKE), "clipboard carries the substituted token");
  check(!clip.includes(PLACEHOLDER), "clipboard carries no placeholder");
  check(
    (await block.locator("[data-copy-label]").innerText()) === "Copied",
    "button confirms the copy",
  );

  // 5. An expired token is no token.
  await save({ token: "ak1.EXPIRED", claims: { sub: "test", exp: 1 } });
  await page.reload({ waitUntil: "networkidle" });
  const expired = await token.first().innerText();
  check(
    expired.includes(PLACEHOLDER) && !expired.includes("EXPIRED"),
    "expired token leaves the placeholder in the command",
  );

  await browser.close();
} finally {
  server.kill("SIGTERM");
  // Bounded: astro dev leaves vite workers that can outlive SIGTERM, and a
  // bare await here hangs the script after every check has already passed.
  await Promise.race([
    once(server, "exit").catch(() => {}),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
}

console.log(fails.length ? `\n${fails.length} failed` : "\nall checks passed");
process.exit(fails.length ? 1 : 0);
