import { formatPrice } from "../../utils/pricing-currency.ts";

// Checkout goes through Stripe Payment Links, one per plan and billing period.
const checkoutLinks = {
  Fleet: {
    monthly: "https://buy.stripe.com/cNidRb50T0Au0ar1RDbo40b",
    annual: "https://buy.stripe.com/bJe6oJfFxdngf5lcwhbo40c",
  },
  Region: {
    monthly: "https://buy.stripe.com/cNi5kF1OHerk7CT7bXbo40d",
    annual: "https://buy.stripe.com/cNicN70KD0Au1evbsdbo40e",
  },
  World: {
    monthly: "https://buy.stripe.com/00wdRbeBtfvo2iz67Tbo40f",
    annual: "https://buy.stripe.com/9B6aEZ2SL3MG2iz3ZLbo40g",
  },
} satisfies Record<
  "Fleet" | "Region" | "World",
  { monthly: string | undefined; annual: string | undefined }
>;

export const aisPlans = [
  {
    name: "Personal",
    summary: "For hobby projects, students, and non-commercial research.",
    vessels: "50 vessels",
    area: "400 square degrees",
    streams: "2 streams",
    messages: "50 messages/s per stream",
    price: 0,
    cta: "Get a free token",
    href: "/account/ais/tokens",
  },
  {
    name: "Fleet",
    summary: "Specific vessels worldwide by MMSI or IMO.",
    vessels: "500 vessel IDs",
    area: "MMSI/IMO only",
    streams: "5 streams",
    messages: "unlimited messages",
    price: 14,
    annual: 140,
    cta: "Start a trial",
    href: checkoutLinks.Fleet.monthly,
    yearlyHref: checkoutLinks.Fleet.annual,
  },
  {
    name: "Region",
    summary: "Follow traffic in your region or subscribe by MMSI or IMO.",
    vessels: "2,000 vessel IDs",
    area: "2,500 square degrees",
    streams: "10 streams",
    messages: "unlimited messages",
    price: 24,
    annual: 240,
    cta: "Start a trial",
    href: checkoutLinks.Region.monthly,
    yearlyHref: checkoutLinks.Region.annual,
  },
  {
    name: "World",
    summary: "All vessels worldwide without vessel or area limits.",
    vessels: "Unlimited vessels",
    area: "any area",
    streams: "10 streams",
    messages: "unlimited messages",
    price: 49,
    annual: 490,
    cta: "Start a trial",
    href: checkoutLinks.World.monthly,
    yearlyHref: checkoutLinks.World.annual,
  },
  {
    name: "Custom",
    summary: "Custom limits and an SLA for your business.",
    vessels: "custom vessel limit",
    area: "custom area",
    streams: "custom stream limit",
    messages: "unlimited messages",
    price: 499,
    cta: "Contact us",
    href: "/contact/",
  },
];

export const aisTrialDays = 30;
export const aisStartingPrice = Math.min(
  ...aisPlans.filter((plan) => plan.annual).map((plan) => plan.price),
);
export const aisStartingPriceUSD = formatPrice(
  aisStartingPrice,
  "USD",
  "en-US",
);

// The lowest-priced paid plan's annual price, for copy that compares a year's total with it.
export const aisStartingAnnualPriceUSD = formatPrice(
  Math.min(...aisPlans.flatMap((plan) => (plan.annual ? [plan.annual] : []))),
  "USD",
  "en-US",
);
