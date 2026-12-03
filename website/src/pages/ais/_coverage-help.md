### Troubleshoot AIS coverage

**Does Open Waters AIS include satellite coverage?** Coastal and volunteer receivers mainly hear vessels within VHF range. Some upstream feeds, including BarentsWatch, can add offshore reports. Coverage varies by region, source, and time. Check the [coverage map](/ais/network) for reports in your area before relying on offshore tracking.

**Why is a vessel missing or stale?** Search by MMSI to find the last known report. Area views and vessel tiles age out moving vessels sooner than stationary ones. Check the position timestamp, then look for recent traffic from other vessels in the same area. A vessel can be outside receiver range, have stopped transmitting, or be filtered out by the request. If several vessels go stale together, check the relevant feed on the network page.

**How do I check whether a source is delayed?** The [network page](/ais/network) shows **Delay** by source and **Last** for when that source was last heard. A recent feed update can still carry an old position for a particular vessel. Check the vessel's timestamp as well. Partner snapshots, such as AISHub, can deliver positions later than a direct receiver.

**Why does another provider show a different position?** Compare the same MMSI and report time. Providers can receive from different stations, refresh on different schedules, and use different rules for keeping or filtering old reports. The [API field guide](/api/ais/#interpreting-ais-fields) explains how to read the timestamp and handle position jumps.

**Does a gap mean a ship went dark?** A gap means the network has no received position for that period. It can result from receiver coverage, missed messages, equipment problems, or a vessel ceasing to transmit. The last reported point only tells you where the vessel was heard. A gap alone cannot show that AIS was switched off deliberately.

**Can a position or vessel identity be spoofed?** Yes. False AIS reports are possible, and sensor errors or duplicate MMSIs can also make a vessel appear to jump. Check the time and source, compare earlier and later reports, and corroborate with an independent source before drawing a conclusion. See the [U.S. Coast Guard AIS FAQ](https://www.navcen.uscg.gov/ais-frequently-asked-questions).
