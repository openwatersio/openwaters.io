// Run with node website/scripts/check-navigation.mjs after npm run build.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { chromium } from "playwright-core";

const dist = new URL("../dist/client/", import.meta.url);
const browser = await chromium
  .launch()
  .catch(() => chromium.launch({ channel: "chrome" }));
try {
  for (const [width, height, javaScriptEnabled] of [
    [812, 375, true],
    [900, 1024, false],
    [375, 812, false],
    [768, 1024, true],
    [1023, 768, false],
    [1024, 768, true],
    [1440, 900, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      javaScriptEnabled,
    });
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (
        url.origin !== "http://localhost" ||
        !["document", "stylesheet", "font", "script"].includes(
          route.request().resourceType(),
        )
      )
        return route.abort();
      const file = url.pathname.slice(1) || "index.html";
      return route.fulfill({ path: join(fileURLToPath(dist), file) });
    });
    await page.goto("http://localhost/");
    const header = page.locator("#site-header");
    if (width < 1024) await header.getByLabel("Toggle menu").click();
    const links = header.locator("a:visible");
    assert.equal(
      await header.locator('a[href="/currents/en/"]:visible').count(),
      1,
    );
    const about = links.filter({ hasText: "About" });
    if (width === 812) {
      await header.getByLabel("Toggle menu").focus();
      for (let i = 0; i < (await links.count()); i++) {
        await page.keyboard.press("Tab");
        if (await about.evaluate((el) => el.matches(":focus"))) break;
      }
      assert(await about.evaluate((el) => el.matches(":focus")));
    }
    await about.scrollIntoViewIfNeeded({ timeout: 2000 });
    const box = await about.boundingBox();
    assert(
      box && box.y >= 0 && box.y + box.height <= height,
      `About is offscreen at ${width}x${height}`,
    );
    assert(await header.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await page.close();
  }
} finally {
  await browser.close();
}
