Raw NMEA sentences for a chartplotter, OpenCPN, or your own decoder: every message Open Waters hears, deduplicated across all receivers, on `wss://ais.openwaters.io/v1/nmea`. It requires [contributor access or above](#limits). Connect with an eligible token or from the same network as a qualifying UDP feed. Add `?bbox=minLat,minLon,maxLat,maxLon` (repeatable) to limit it to an area.

[websocat](https://github.com/vi/websocat) prints frames as lines. Replace the example email with your contact address, or use a URL that identifies your application.

```sh
websocat -t --ua 'nmea-bridge/1.0 (you@example.org)' \
  'wss://ais.openwaters.io/v1/nmea?key=<your token>&bbox=51,-11,53,-8'
```

### Read the feed over UDP

Use the bridge below to send each WebSocket frame as one UDP datagram. Run it on the same machine as the viewer, or replace `127.0.0.1` with the viewer's LAN address.

```sh
websocat -t -u --ua 'nmea-bridge/1.0 (you@example.org)' \
  'wss://ais.openwaters.io/v1/nmea?key=<your token>&bbox=51,-11,53,-8' udp:127.0.0.1:10110
```

- **OpenCPN:** In Options → Connections → Add Connection, choose Network and UDP. Set the port to `10110`, leave the address blank or use `0.0.0.0`, and enable input only. See the [OpenCPN UDP connection guide](https://opencpn.org/wiki/dokuwiki/doku.php?id=opencpn:manual_basic:set_options:connections:advanced#udp_input).
- **Signal K:** In Server → Data Connections, add an NMEA 0183 connection with UDP as the source and `10110` as the port. See [Signal K data connections](https://github.com/SignalK/signalk-server/blob/master/docs/setup/configuration.md#set-up-data-connections).

If the port is already in use, choose an unused UDP port in both the bridge and the viewer. Keep network readback out of any output that feeds Open Waters AIS.

### Read the feed in AIS-catcher

Use the WebSocket-to-UDP bridge above rather than `AIS-catcher -t wss://…`, which is unsupported by the hardware-tested AIS-catcher v0.70-3425 build. Keep your hardware receiver running separately.

In one terminal, start a viewer with UDP input and community sharing disabled:

```sh
AIS-catcher -x 127.0.0.1 10110 -N 8100 -X off
```

Then run the `websocat` bridge above in a second terminal on the same computer. Open [localhost:8100](http://localhost:8100/) for the viewer. Do not add MQTT, HTTP, or UDP sharing outputs to this viewer: that would send the network’s traffic back as your own reception. Combined-input setups need explicit output-group routing; see the [AIS-catcher guide](/ais/ais-catcher/#readback).

Choose a bounding box for your area. AIS-catcher v0.70-3425’s vessel table holds 4,096 vessels; a worldwide feed can churn through it before static messages arrive, leaving vessels unnamed. The bounding box preserves useful detail, rather than just reducing processing load.

### NMEA sentences and TAG blocks

One text frame per message, sentences joined by CRLF. Each carries a NMEA 4.10 TAG block naming the station (`s:`), the time it was heard (`c:`, unix seconds), and the license its source publishes under (`t:`):

```
\s:2573010,c:1787234980,t:NLOD-2.0*2E\!BSVDM,1,1,,B,13noH:00000H@P@RSPEakGK@0D33,0*43
```

Messages from JSON sources (such as Digitraffic and BarentsWatch) are re-encoded as `!AIVDM` with `t:` naming their terms. A station's own-ship `!AIVDO` is sent as `!AIVDM` too, so your chartplotter doesn't take another vessel's position for yours. Filter on `t:` if you only want receiver data. A message heard only by an unauthenticated UDP receiver is included once a trusted source has heard the same vessel.

If your decoder rejects sentences with TAG blocks, use this bridge instead. It strips the leading block from each sentence and sends one UDP datagram per sentence, including each part of a multipart AIS message. The station, time, and license metadata are removed with the block.

```sh
websocat -t -u -0 --ua 'nmea-bridge/1.0 (you@example.org)' \
  'wss://ais.openwaters.io/v1/nmea?key=<your token>&bbox=51,-11,53,-8' - |
  tr '\000' '\n' |
  awk '{ sub(/^\\[^\\]*\\/, ""); print; fflush() }' |
  websocat -t -u - udp:127.0.0.1:10110
```

### Restart the bridge after a disconnect

On Linux with systemd, save the unit below as `/etc/systemd/system/openwaters-nmea.service`. This example reads from the same network as a qualifying UDP feed. Adjust the bounding box, UDP destination, and executable path for your installation. Replace the example email with your contact address.

```ini
[Unit]
Description=Open Waters AIS NMEA to UDP
Wants=network-online.target
After=network-online.target

[Service]
ExecStart=/usr/bin/websocat -t -u --ua "nmea-bridge/1.0 (you@example.org)" "wss://ais.openwaters.io/v1/nmea?bbox=51,-11,53,-8" udp:127.0.0.1:10110
Restart=always
RestartSec=10s

[Install]
WantedBy=multi-user.target
```

If the service needs a token, use `--basic-auth-file` (available in websocat 1.14.2). Save `x:<your token>` as a single line in `/etc/openwaters-nmea.auth`, owned by root with mode `0600`, and add `--basic-auth-file /etc/openwaters-nmea.auth` before the WebSocket URL.

Run `sudo systemctl daemon-reload`, then `sudo systemctl enable --now openwaters-nmea.service`. Check connection errors with `sudo journalctl -u openwaters-nmea.service`.
