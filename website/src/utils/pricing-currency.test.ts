import assert from "node:assert/strict";
import { test } from "node:test";
import { pricingCurrency, formatPrice } from "./pricing-currency.ts";

test("currency follows the browser locale region", () => {
  for (const locale of ["de-DE", "fr-FR", "en-IE", "bg-BG", "de"]) {
    assert.equal(pricingCurrency(locale), "EUR");
  }
  for (const locale of ["en-US", "en-GB", "fr-CA", "de-CH", "invalid_locale"]) {
    assert.equal(pricingCurrency(locale), "USD");
  }
});

test("currency formatting keeps monthly and annual amounts unchanged", () => {
  assert.equal(formatPrice(199, "USD", "en-US"), "$199");
  assert.equal(formatPrice(199, "EUR", "en-US"), "€199");
  assert.equal(formatPrice(1990, "EUR", "de-DE"), "1.990 €");
});
