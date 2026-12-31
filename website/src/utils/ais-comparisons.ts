export const aisComparisonHub = "/ais/compare/";

export const aisComparisons = {
  aishub: {
    name: "AISHub",
    checked: "3 December 2026",
    href: "/ais/vs/aishub/",
    intent: "Contributor access and once-a-minute vessel snapshots",
    summary:
      "AISHub gives qualifying AIS station operators an API for polling the combined network. Open Waters AIS lets you start with a live WebSocket or HTTP snapshot before you set up a receiver.",
    rows: [
      [
        "Access",
        "Free personal access and higher limits for qualifying contributors",
        "Combined API access for qualifying receiver operators",
      ],
      [
        "Delivery",
        "WebSocket, server-sent events, and HTTP vessel snapshots",
        "HTTP snapshots in JSON, XML, or CSV, up to once per minute",
      ],
      [
        "Reuse",
        "Follow each source’s terms. Credit AISHub contributors with a link to aishub.net when showing their data. Follow AISHub’s redistribution terms or any applicable written agreement.",
        "Public and customer-facing uses require linked attribution. The terms prohibit redistribution of raw data, including decoded positions and tracks. These terms apply to new members when they join and to existing members from 1 January 2027.",
      ],
    ],
    sections: [
      [
        "How often does your app need updates?",
        "A once-a-minute snapshot can suit a traffic overview or a periodic export. Separate the time your app fetched the snapshot from the timestamp on each vessel position. Open Waters AIS streams reports as it receives them. Positions sourced from AISHub still arrive in periodic snapshots. Check report age by source for your area.",
      ],
      [
        "Can I feed both networks?",
        "If you operate your own receiver, you can contribute your own receptions to both programs, subject to the terms that apply to your station. Open Waters AIS does not pass your receptions on to AISHub. It credits AISHub contributors for part of its terrestrial coverage. Each network qualifies stations separately.",
      ],
    ],
    sources: [
      ["AISHub API documentation", "https://www.aishub.net/api"],
      ["AISHub Terms of Use", "https://www.aishub.net/terms"],
      [
        "AISHub station requirements and data-use rules",
        "https://www.aishub.net/join-us",
      ],
    ],
  },
  vesselfinder: {
    name: "VesselFinder API",
    checked: "3 December 2026",
    href: "/ais/vs/vesselfinder/",
    intent: "Credit-based vessel lookups, voyage data, and port calls",
    summary:
      "VesselFinder offers credit-based vessel and port lookups alongside subscription APIs for fixed areas or vessel lists. Open Waters AIS offers self-serve WebSocket subscriptions when your application needs to follow reports as they arrive.",
    rows: [
      [
        "Known vessel",
        "Latest vessel positions and track queries",
        "Lookup by IMO or MMSI with optional voyage and ship particulars",
      ],
      [
        "Area monitoring",
        "WebSocket subscription by bounding box",
        "LiveData subscription for a predefined area",
      ],
      [
        "Access model",
        "Free personal access and commercial options",
        "Credits for lookup methods and separate flat-fee subscription methods",
      ],
    ],
    sections: [
      [
        "What data needs to come back with each lookup?",
        "If a workflow starts with a list of known ships and needs last port or ship specifications, VesselFinder can return those datasets with position records. Estimate credit usage using the number of records returned and the datasets selected. If your vessels spend time offshore, confirm coverage for the product you plan to buy. If your app displays data to customers, check whether your VesselFinder order permits external display and what attribution it requires.",
      ],
      [
        "How will your map stay current?",
        "For a dashboard following a changing area, an Open Waters AIS bounding-box stream delivers reports over an open connection. Subscribe with snapshot: true to seed the view with recent positions, then use position-report timestamps to track how fresh the coordinates are. Test how fresh the reports are in your ports before choosing a data source.",
      ],
    ],
    sources: [
      ["VesselFinder terms", "https://www.vesselfinder.com/terms"],
      [
        "VesselFinder API methods and credit model",
        "https://api.vesselfinder.com/docs/",
      ],
      [
        "VesselFinder position API",
        "https://www.vesselfinder.com/vessel-positions-api",
      ],
    ],
  },
  datalastic: {
    name: "Datalastic",
    checked: "3 December 2026",
    href: "/ais/vs/datalastic/",
    intent: "Vessel history, radius searches, and historical area reports",
    summary:
      "Datalastic offers HTTP vessel lookups, historical tracks, and reports of past vessel traffic in a selected area. Open Waters AIS focuses on live subscriptions and provides vessel tracks where it has recorded positions.",
    rows: [
      [
        "Live area data",
        "Bounding-box WebSocket stream and HTTP snapshot",
        "HTTP lookup in a radius around a point, port, or vessel",
      ],
      [
        "Historical data",
        "Per-vessel track in GeoJSON or GPX, subject to coverage and access tier",
        "Per-vessel history and downloadable historical area reports",
      ],
      [
        "Access model",
        "Free personal access and commercial options",
        "Paid plans with credit costs that depend on endpoint and results",
      ],
    ],
    sections: [
      [
        "Are you reconstructing a past event?",
        "Datalastic’s historical area report suits questions like which vessels passed a terminal during a specific window. Its vessel history is a separate query for a known ship. Check the archive in your area of interest and estimate usage from returned dates or vessel counts before choosing a plan. Datalastic permits value-added products under its terms and restricts exposing original data or API responses to third parties.",
      ],
      [
        "Are you watching an area as it changes?",
        "For a live port dashboard, an Open Waters AIS stream lets your application apply new reports as they arrive. Keep the most recent position-report timestamp for each vessel so the display can show stale positions. A vessel track from Open Waters AIS can support replay for a known ship when your tier and the archive cover its route and dates.",
      ],
    ],
    sources: [
      [
        "Datalastic API documentation and endpoint credit costs",
        "https://docs.datalastic.com/",
      ],
      ["Datalastic plans", "https://datalastic.com/pricing/"],
      ["Datalastic terms", "https://datalastic.com/terms-of-services/"],
    ],
  },
};

export const aisComparisonLinks = [
  { label: "vs aisstream.io", href: "/ais/vs/aisstream/" },
  { label: "aisstream.io alternatives", href: "/ais/alternatives/aisstream/" },
  ...Object.values(aisComparisons).map(({ name, href }) => ({
    label: `vs ${name}`,
    href,
  })),
  { label: "Compare AIS APIs", href: aisComparisonHub },
];
