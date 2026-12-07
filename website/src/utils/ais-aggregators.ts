import type { aisComparisons } from "./ais-comparisons";

interface AisAggregator {
  name: string;
  protocols: string;
  signup: string;
  benefit: string;
  setupUrl: string;
  checkedOn: string;
  comparison?: keyof typeof aisComparisons;
  needsVerification?: true;
}

export const aisAggregators: AisAggregator[] = [
  {
    name: "AIS-catcher Community Map",
    protocols: "Built-in sharing or UDP",
    signup:
      "Radio inputs can share anonymously. Get a station key for named sharing.",
    benefit: "Public station page and coverage statistics with a key.",
    setupUrl: "https://www.aiscatcher.org/about",
    checkedOn: "2026-12-07",
  },
  {
    name: "AIS Friends",
    protocols: "UDP",
    signup: "Apply for a dedicated port.",
    benefit: "Station monitoring and API access for qualifying stations.",
    setupUrl: "https://www.aisfriends.com/terms-of-use",
    checkedOn: "2026-12-07",
  },
  {
    name: "AISHub",
    protocols: "UDP",
    signup:
      "Apply with an operational receiver. AISHub sends the connection details.",
    benefit:
      "Station statistics and API access to combined data for qualifying stations.",
    setupUrl: "https://www.aishub.net/join-us",
    comparison: "aishub",
    checkedOn: "2026-12-07",
  },
  {
    name: "Airframes",
    protocols: "HTTP, UDP, QUIC",
    signup:
      "Choose a station ID for HTTP, claim a UDP station by IP, or use xng for QUIC.",
    benefit: "Station counts and vessel tracks on Airframes maps.",
    setupUrl: "https://docs.airframes.io/docs/feeding/ais/",
    checkedOn: "2026-12-07",
  },
  {
    name: "aprs.fi",
    protocols: "HTTP",
    signup: "Create an account and get your AIS password.",
    benefit:
      "Public station listing and receiver statistics if you add a station location.",
    setupUrl: "https://fi.aprs.fi/page/ais_feeding",
    checkedOn: "2026-12-07",
  },
  {
    name: "Boat Beacon",
    protocols: "UDP",
    signup: "Use the shared port or ask Pocket Mariner for a dedicated port.",
    benefit: "A dedicated port lets you view your own station’s live data.",
    setupUrl:
      "https://pocketmariner.com/ais-ship-tracking/cover-your-area/set-up-and-ais-shore-station/",
    checkedOn: "2026-12-07",
  },
  {
    name: "HPRadar",
    protocols: "UDP (reported)",
    signup:
      "The docker-shipfeeder guide lists an output. Current provider signup details are unconfirmed.",
    benefit: "Unknown.",
    setupUrl: "https://github.com/sdr-enthusiasts/docker-shipfeeder",
    needsVerification: true,
    checkedOn: "2026-12-07",
  },
  {
    name: "MarineTraffic",
    protocols: "UDP",
    signup: "Create an account and add a receiving station for a unique port.",
    benefit: "Public station page and reception statistics.",
    setupUrl:
      "https://support.marinetraffic.com/en/articles/9552981-how-to-add-your-ais-station-and-share-data",
    checkedOn: "2026-12-07",
  },
  {
    name: "MyShipTracking",
    protocols: "UDP or TCP",
    signup:
      "Create a free account and add a station to receive a dedicated port.",
    benefit: "Chief Officer account and station monitoring.",
    setupUrl:
      "https://www.myshiptracking.com/help-center/contributors/add-your-station",
    checkedOn: "2026-12-07",
  },
  {
    name: "Open Waters AIS",
    protocols: "UDP, MQTT, HTTP",
    signup:
      "Send UDP without an account. Use a station token for MQTT or HTTP.",
    benefit:
      "Qualifying stations get higher API limits and commercial access within those limits.",
    setupUrl: "/ais/contribute/",
    checkedOn: "2026-12-07",
  },
  {
    name: "RadarVirtuel (ADS-B Network)",
    protocols: "HTTP",
    signup: "Find your station ID and request activation.",
    benefit: "Dedicated station page with reception charts.",
    setupUrl: "https://radarvirtuel.com/contribute",
    checkedOn: "2026-12-07",
  },
  {
    name: "SDRMap",
    protocols: "HTTP via AIS-catcher",
    signup: "Request a station name and credentials by email.",
    benefit: "Contributor benefits are unspecified in the feeding guide.",
    setupUrl: "https://github.com/sdrmap/docs/wiki/2.1-Feeding",
    checkedOn: "2026-12-07",
  },
  {
    name: "ShipFinder",
    protocols: "UDP or TCP",
    signup: "Use the shared port. Contacting ShipFinder is optional.",
    benefit: "Contributors can ask for free apps.",
    setupUrl: "https://shipfinder.co/about/coverage/",
    checkedOn: "2026-12-07",
  },
  {
    name: "ShippingExplorer",
    protocols: "Ask the provider",
    signup: "Contact ShippingExplorer for feed settings.",
    benefit: "Personal ShippingExplorer license.",
    setupUrl: "https://www.shippingexplorer.net/en/freeaccess",
    checkedOn: "2026-12-07",
  },
  {
    name: "ShipXplorer",
    protocols: "UDP or SXFeeder",
    signup: "Request a UDP port or claim a linked receiver with a sharing key.",
    benefit: "Business membership with a claimed receiver.",
    setupUrl: "https://www.shipxplorer.com/addcoverage",
    checkedOn: "2026-12-07",
  },
  {
    name: "VesselFinder",
    protocols: "UDP",
    signup:
      "Apply with your equipment and location. VesselFinder sends forwarding settings.",
    benefit: "Premium account and public station page.",
    setupUrl: "https://stations.vesselfinder.com/become-partner",
    comparison: "vesselfinder",
    checkedOn: "2026-12-07",
  },
  {
    name: "VesselTracker",
    protocols: "UDP or TCP (reported)",
    signup:
      "Contact the antenna partner team to confirm how to connect your receiver.",
    benefit: "Antenna partner program. Confirm eligibility with the provider.",
    setupUrl: "https://www.vesseltracker.com/de/static/antenna-partner.html",
    needsVerification: true,
    checkedOn: "2026-12-07",
  },
];
