## Can I display, store, or redistribute AIS records?

Keep the `source` field with each record when you cache or export it. Each source's terms apply to the data it supplies. A [paid plan or qualifying receiver contribution](/ais/pricing/) covers commercial access to the hosted service. Passing AIS records to someone else as a feed, API response, or download is redistribution, whether you charge for it or share it for free. Check the terms for every source included before you pass records on.

## Where should I put the credit?

Copy the relevant credit lines below and include the source and license links. Include each source used in the view or export. Each event on the [`/v1` stream](/api/ais/#stream-v1) carries the credit line for its source in `attribution`.

- **Interactive map.** Put the credit in the map's attribution control or directly below the map. With Open Waters [vessel tiles](/api/ais/#get-v1-vessels-tiles-json), keep the TileJSON attribution and include any additional credit required by the sources you display.
- **Web or mobile app.** Put credits beside the AIS view or in a clearly labeled **Data sources** panel linked from that view. Keep credits near the data when the source terms require it.
- **Screenshot.** Keep the credit visible in the image or include it in the caption that travels with the screenshot. Include source and license URLs in the caption when the image cannot carry clickable links.
- **Video, livestream, or in-game map.** Treat it like an app: show the credit with the vessels, or in a Data sources screen reachable from that view. For a recording, carry it in the description or caption that travels with the video, as for a screenshot.
- **Report.** Put the credit in the figure caption, table note, or adjacent source note. For example, add “Positions sampled every five minutes” when you publish a report based on sampled data and the source permits the change. For a data export, carry the relevant notices and links in the export's metadata or an accompanying README.

## Which terms and credits apply to my source?

### Kystverket (`kystverket`)

> Contains data under the [Norwegian Licence for Open Government Data (NLOD) 2.0](https://data.norge.no/nlod/en/2.0) distributed by the [Norwegian Coastal Administration](https://www.kystverket.no/sjotransport-og-havn/ais/tilgang-pa-ais-data/).

NLOD permits display, internal storage, and redistribution, including commercial reuse, subject to its terms. Keep the source and license notice with redistributed data and clearly identify any changes. Downstream recipients receive the rights directly under NLOD.

### BarentsWatch (`barentswatch`)

> [Data delivered by BarentsWatch](https://www.barentswatch.no/en/articles/api-terms-and-conditions/). AIS data from the [Norwegian Coastal Administration](https://www.kystverket.no/sjotransport-og-havn/ais/tilgang-pa-ais-data/) under [NLOD 2.0](https://data.norge.no/nlod/en/2.0).

The open feed can be displayed, stored, and redistributed under NLOD and the linked BarentsWatch terms. Credit both BarentsWatch and the data owner. The BarentsWatch terms require preserving the delivered data content.

### Fintraffic Digitraffic (`digitraffic`)

> Source: [Fintraffic / digitraffic.fi](https://www.digitraffic.fi/en/terms-of-service/), license [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

CC BY 4.0 permits display, internal storage, and redistribution, including commercial reuse. When sharing the data or an adaptation, keep the source and license notice and indicate changes you made.

### Volunteer receivers

> Contains information from the [Open Waters AIS volunteer database](/ais/faq/license/), available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

Individual volunteer receptions are dedicated to the public domain under [CC0](https://creativecommons.org/publicdomain/zero/1.0/) and the [contributor agreement](/ais/contributor-agreement/). Use the notice above when publicly displaying a map, screenshot, or report made from the volunteer aggregate database.

Internal storage alone does not trigger ODbL share-alike. If you redistribute the aggregate or a substantial part of it, keep its ODbL license and notices with the data. If you publicly use a derivative database, including publishing a map or report made from it, offer the derivative database under ODbL or a compatible license and make the database or its changes available in machine-readable form. Other feeds in a collection retain their own terms.

### AISHub (`aishub`)

Open Waters AIS stopped receiving AISHub data on 1 January 2027. Historical tracks and records you stored earlier can still include AISHub positions, which need this credit:

> Data: [AISHub contributors](https://www.aishub.net).

The [AISHub terms](https://www.aishub.net/terms) allow credited displays and derived products such as statistics and port calls. Those terms prohibit passing raw AIS messages or vessel positions, including historical tracks, to others for free or for money. They apply to new members when they join and to existing members from 1 January 2027. AISHub positions that Open Waters AIS received from AISHub before 1 January 2027 stay under the agreement in force when they were received, so what you already stored keeps the terms it came with. For Open Waters AIS, the new terms apply to AISHub data received from 1 January 2027 onward. The report time and the time you received a position do not establish when Open Waters received it. The stream and historical tracks do not give you that receipt time. Do not redistribute a record unless you can confirm which terms apply and that they permit it.

### aisstream.io (`aisstream`)

The upstream service [has closed](/ais/alternatives/aisstream/). Historical tracks and records you stored earlier can still include positions received from it, credited to aisstream.io. There are no published reuse terms for this source. Confirm permission before relying on its records for display, ongoing storage, or redistribution.

For archived sources and vessel registry details, see the [AIS data policy](https://github.com/openwatersio/aiscast/blob/main/docs/policy.md#licensing-is-per-source).

## Which licenses cover the software?

The aiscast server and viewer use [AGPL-3.0](https://github.com/openwatersio/aiscast/blob/main/LICENSE). The Signal K plugin uses the [MIT license](https://github.com/openwatersio/aiscast/blob/main/signalk-plugin/LICENSE). To run a server of your own or connect another network, see [federation and self-hosting](/ais/faq/federation/). The [data policy](https://github.com/openwatersio/aiscast/blob/main/docs/policy.md) covers licensing and funding. The [privacy policy](/privacy/) covers personal data.
