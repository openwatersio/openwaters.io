import { CONTACT_EMAIL } from "../../utils/constants";
import { aisStartingPriceUSD } from "./_plans";

export const aisFaq = [
  {
    id: "free-access",
    group: "Access",
    featured: true,
    link: { href: "/ais/pricing/", label: "Compare plans and pricing" },
    q: "Is Open Waters AIS free?",
    a: `Personal use is free. Read the live stream anonymously or get a free personal token for higher limits. Qualifying receiver contributors get higher limits and can use the service commercially within those limits. Self-serve commercial plans start at ${aisStartingPriceUSD} per month.`,
  },
  {
    id: "aisstream-coverage",
    group: "Integrations",
    link: { href: "/ais/vs/aisstream/", label: "Compare AIS coverage" },
    q: "How does coverage compare to aisstream.io?",
    a: "Compare the vessels and areas you need at the same time. Each service has its own receiver and upstream coverage. Open Waters AIS reads aisstream.io as an upstream until aisstream shuts down on 31 December 2026.",
  },
  {
    id: "position-freshness",
    group: "Coverage",
    featured: true,
    link: { href: "/ais/network", label: "Check network coverage and delays" },
    q: "How fresh are the positions?",
    a: "Freshness varies by feed, receiver coverage, and how often the vessel reports. Check the vessel’s last report and the network page’s current source delays.",
  },
  {
    id: "api-key",
    group: "Access",
    featured: true,
    link: { href: "/ais/token/", label: "Generate a token" },
    q: "Do I need an account or an API key?",
    a: "No account is required. The /v1/stream WebSocket accepts anonymous subscriptions without a token. The aisstream-compatible /v0/stream endpoint requires an Open Waters token as APIKey. Generate a token in your browser with no account or email; it never expires.",
  },
  {
    id: "aisstream-shutdown",
    group: "Integrations",
    link: {
      href: "/ais/alternatives/aisstream/",
      label: "Compare aisstream.io alternatives",
    },
    q: "Is aisstream.io shutting down?",
    a: "Yes. aisstream.io shuts down on 31 December 2026 (UTC) and has stopped issuing API keys. Open Waters AIS runs an aisstream-compatible endpoint, so an existing client starts with a new hostname and an Open Waters token. Check the access limits before switching: a free personal token covers a smaller area than a world-wide subscription.",
  },
  {
    id: "switch-from-aisstream",
    group: "Integrations",
    link: { href: "/api/ais/", label: "Read the AIS API documentation" },
    q: "Can I switch from aisstream.io without rewriting my client?",
    a: "The /v0/stream endpoint accepts aisstream.io's subscription format. Point your client at wss://ais.openwaters.io/v0/stream and use an Open Waters token as APIKey. Check the access limits before switching; vessel coverage and source terms can differ.",
  },
  {
    id: "ask-about-ship-traffic",
    group: "Integrations",
    link: { href: "/ais/mcp/", label: "Connect an AI assistant" },
    q: "Can I ask Claude or ChatGPT about ship traffic?",
    a: "Yes. The Open Waters AIS MCP server at https://ais.openwaters.io/mcp works with Claude, Cursor, other MCP clients, and paid ChatGPT plans, with no account or key. Claude lists it in its connector directory.",
  },
  {
    id: "commercial-use",
    group: "Licensing",
    featured: true,
    link: {
      href: "/ais/#display-and-redistribution",
      label: "Read the data terms",
    },
    q: "Can I use the data commercially?",
    a: "Qualifying receiver contributors can use the service commercially within contributor limits. Paid plans include commercial access. Licensing is per source, and the aggregate is not relicensed. If you display or redistribute the data, carry the source's attribution through. The AIS data terms explain how to credit each source and what you can share.",
  },
  {
    id: "satellite-coverage",
    group: "Coverage",
    link: { href: "/ais/network", label: "Check regional coverage" },
    q: "Does Open Waters AIS include satellite coverage?",
    a: "Coastal and volunteer receivers mainly hear vessels within VHF range. Some upstream feeds, including BarentsWatch, can add offshore reports. Coverage varies by region, source, and time. Check the coverage map for reports in your area before relying on offshore tracking.",
  },
  {
    id: "receiver-kit",
    group: "Coverage",
    featured: true,
    link: { href: `mailto:${CONTACT_EMAIL}`, label: "Email us about hosting" },
    q: "Can I get a receiver kit to host an AIS station?",
    a: "For approved sites, Open Waters AIS provides the receiver equipment and software and covers shipping. To propose a site, tell us where it is and where you can mount an antenna.",
  },
  {
    id: "missing-or-stale-vessel",
    group: "Coverage",
    link: {
      href: "/ais/faq/missing-or-stale-vessel/",
      label: "Troubleshoot a missing or stale vessel",
    },
    q: "Why is a vessel missing or stale?",
    a: "Search by MMSI to find the last known report. Area views and vessel tiles age out moving vessels sooner than stationary ones. Check the position timestamp, then look for recent traffic from other vessels in the same area. A vessel can be outside receiver range, have stopped transmitting, or be filtered out by the request. If several vessels go stale together, check the relevant feed on the network page.",
  },
  {
    id: "source-delay",
    group: "Coverage",
    link: { href: "/ais/network", label: "Check source delays" },
    q: "How do I check whether a source is delayed?",
    a: "The network page shows Delay by source and Last for when that source was last heard. A recent feed update can still carry an old position for a particular vessel. Check the vessel's timestamp as well. Partner snapshots, such as AISHub, can deliver positions later than a direct receiver.",
  },
  {
    id: "different-positions",
    group: "Coverage",
    link: {
      href: "/api/ais/#interpreting-ais-fields",
      label: "Interpret AIS fields",
    },
    q: "Why does another provider show a different position?",
    a: "Compare the same MMSI and report time. Providers can receive from different stations, refresh on different schedules, and use different rules for keeping or filtering old reports. The API field guide explains how to read the timestamp and handle position jumps.",
  },
  {
    id: "tracking-gaps",
    group: "Coverage",
    q: "Does a gap mean a ship went dark?",
    a: "A gap means the network has no received position for that period. It can result from receiver coverage, missed messages, equipment problems, or a vessel ceasing to transmit. The last reported point only tells you where the vessel was heard. A gap alone cannot show that AIS was switched off deliberately.",
  },
  {
    id: "spoofed-reports",
    group: "Coverage",
    link: {
      href: "https://www.navcen.uscg.gov/ais-frequently-asked-questions",
      label: "U.S. Coast Guard AIS FAQ",
    },
    q: "Can a position or vessel identity be spoofed?",
    a: "Yes. False AIS reports are possible, and sensor errors or duplicate MMSIs can also make a vessel appear to jump. Check the time and source, compare earlier and later reports, and corroborate with an independent source before drawing a conclusion.",
  },
];
