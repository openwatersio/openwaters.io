import { formatPrice } from "../../utils/pricing-currency.ts";

// Checkout goes through Stripe Payment Links, one per plan and billing period.
// Stripe charges each buyer in their local currency.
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
    href: "/ais/token/",
  },
  {
    name: "Fleet",
    summary: "Specific vessels worldwide by MMSI or IMO.",
    vessels: "500 vessel IDs",
    area: "MMSI/IMO only",
    streams: "5 streams",
    messages: "unlimited messages",
    price: 49,
    annual: 490,
    cta: "Start a trial",
    href: "https://buy.stripe.com/aFa9AV50Tab47CT3ZLbo406",
    yearlyHref: "https://buy.stripe.com/4gM3cxbph3MG2izfItbo407",
  },
  {
    name: "Region",
    summary: "Follow traffic in your region or subscribe by MMSI or IMO.",
    vessels: "2,000 vessel IDs",
    area: "2,500 square degrees",
    streams: "10 streams",
    messages: "unlimited messages",
    price: 99,
    annual: 990,
    cta: "Start a trial",
    href: "https://buy.stripe.com/28E4gB2SLgzs7CT67Tbo405",
    yearlyHref: "https://buy.stripe.com/00wfZjald0AucXd1RDbo408",
  },
  {
    name: "World",
    summary: "All vessels worldwide without vessel or area limits.",
    vessels: "Unlimited vessels",
    area: "any area",
    streams: "10 streams",
    messages: "unlimited messages",
    price: 199,
    annual: 1990,
    cta: "Start a trial",
    href: "https://buy.stripe.com/6oU7sNdxpgzs6yPgMxbo403",
    yearlyHref: "https://buy.stripe.com/3cI00lctl3MG9L1fItbo409",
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
  ...aisPlans
    .filter((plan) => plan.href.startsWith("https://buy.stripe.com/"))
    .map((plan) => plan.price),
);
export const aisStartingPriceUSD = formatPrice(
  aisStartingPrice,
  "USD",
  "en-US",
);
