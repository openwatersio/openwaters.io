import assert from "node:assert/strict";
import { test } from "node:test";

import { aisPlans, aisStartingPrice, aisTrialDays } from "./_plans.ts";

test("self-serve AIS plans use the approved monthly and annual ladder", () => {
  assert.deepEqual(
    aisPlans.map((plan) => plan.name),
    ["Personal", "Fleet", "Region", "World", "Custom"],
  );
  const prices = Object.fromEntries(
    aisPlans
      .filter((plan) => plan.annual)
      .map((plan) => [plan.name, [plan.price, plan.annual]]),
  );
  assert.deepEqual(prices, {
    Fleet: [14, 140],
    Region: [24, 240],
    World: [49, 490],
  });
  assert.equal(aisStartingPrice, 14);
  assert.equal(aisTrialDays, 30);
});

test("each plan and interval uses its approved replacement Payment Link", () => {
  const links = Object.fromEntries(
    aisPlans
      .filter((plan) => plan.annual)
      .map((plan) => [plan.name, [plan.href, plan.yearlyHref]]),
  );
  assert.deepEqual(links, {
    Fleet: [
      "https://buy.stripe.com/cNidRb50T0Au0ar1RDbo40b",
      "https://buy.stripe.com/bJe6oJfFxdngf5lcwhbo40c",
    ],
    Region: [
      "https://buy.stripe.com/cNi5kF1OHerk7CT7bXbo40d",
      "https://buy.stripe.com/cNicN70KD0Au1evbsdbo40e",
    ],
    World: [
      "https://buy.stripe.com/00wdRbeBtfvo2iz67Tbo40f",
      "https://buy.stripe.com/9B6aEZ2SL3MG2iz3ZLbo40g",
    ],
  });
});
