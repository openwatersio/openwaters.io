You can read without a token. See [Limits](#limits) for anonymous access and the contributor limits earned when reading from a qualifying UDP network. A personal token raises the anonymous limits and lets you send data in. One from an account also reads [tracks older than 7 days](#older-tracks).

**Send a `User-Agent`.** All requests require a valid `User-Agent` header that names your app, version, and a URL or email address, such as `my-app/1.2 (you@example.org)`. See the [User-Agent policy](/terms/user-agent/).

**Get a token.** Create a personal token [in your account](/account/ais/tokens), or via the API with [`POST /v1/keys`](#post-v1-keys). The request must be signed with your device key, an Ed25519 or ML-DSA-44 key, and unsigned requests are refused. A token never expires unless the request asks for a `ttl`. See [Limits](#limits) for what a personal token allows.

**Keep a token to one person and one product.** Do not share one token among separate people or separate products to get around a limit. The [terms of use](/terms/#your-account-and-api-credentials) forbid it. A non-commercial app that installs on many devices can register a personal token for each install. See [per-install tokens](/ais/build/#can-each-install-have-its-own-ais-token).

**Claim UDP credit.** You can [link a UDP station to your account](/ais/contribute/#udp-credit). Without an account, the `bind_ip` option of [`POST /v1/keys`](#post-v1-keys) attaches the credit of the UDP station at your public address to a personal token. The personal token can still be used from another network. An explicit `cidr` restriction on an operator-issued token limits where that token can be used.

**Send the token** as `Authorization: Bearer <token>`, as `?key=<token>` on the URL, as the `APIKey` field on the aisstream.io-compatible stream, as an HTTP Basic password (`anything:<token>`, which is what AIS-catcher's `USERPWD` sends), or as the MQTT `CONNECT` password (`wssmqtt://x:<token>@…`). A token that is invalid, expired, revoked, used from outside its `cidr`, or short of the role for the action is refused. It never falls back to anonymous access.
