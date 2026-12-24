# ASTRIX Pocket Worlds — Cloudflare game host and realtime rooms

This Worker serves the built Vite game shell/static assets and owns the
multiplayer realtime plane. It does not connect to Neon Postgres, does not hold
database credentials, and does not serve cloud-world save/load APIs.

## Architecture

- `GET /health`: Worker health.
- `GET /`, `GET /assets/*` and SPA routes: Vite production frontend files,
  staged into the Worker as static assets. Static file requests do not need a
  separate always-on Node web server.
- `WSS /lobby?roomId=<code>`: Central Lobby presence, one SQLite-backed Durable
  Object per lobby room.
- `WSS /voice?roomId=<code>`: WebRTC signalling, one Durable Object per voice
  room. Audio itself stays peer-to-peer between browsers.
- Every DO uses the WebSocket Hibernation API and serialized socket attachments
  so idle room connections do not require a continuously running Worker
  isolate.
- Room identifiers are namespaced as `lobby:<code>` and `voice:<code>`.
- Caps: 32 joined Lobby players, 8 joined Voice participants, plus 64 Lobby and
  16 Voice open sockets per room (including clients that have not joined yet).
- Per-socket payload size/rate checks and movement coordinate/emote/signalling
  validation are enforced by the Durable Object. Sockets whose outbound queue
  exceeds 256 KiB are closed with a retryable slow-consumer code, protecting
  other players from one stalled browser.
- Durable alarms close unauthenticated handshakes after 10 seconds and close
  idle authenticated sockets at JWT expiry, broadcasting departure and
  releasing room capacity.
- Lobby movement is coalesced to one network update per 250 ms at most; local
  movement remains immediate and the last stopped tile is flushed.
- Every socket authenticates with a Neon Managed Auth JWT verified by the
  Durable Object against the configured JWKS and issuer. The verified subject
  is bound to the socket attachment; an account may hold at most two sessions
  per room/channel. A socket that never authenticates is closed by a durable
  10-second alarm.
- Lobby and Voice clients obtain tokens before opening sockets, refresh them
  during long sessions, and reconnect with capped exponential backoff after
  transient network loss. Voice retains the explicitly granted microphone
  stream while retrying; the player can still mute or leave at any time.
- No world document, avatar file or inventory is broadcast through Postgres.

## Voice TURN relay

The Worker exposes `POST /turn-credentials`. It verifies the caller's Neon
Managed Auth JWT and allowed Origin before asking Cloudflare Realtime for
short-lived ICE credentials. The long-lived TURN key never reaches the browser;
the client receives one-hour credentials and refreshes them every 45 minutes
during a live voice room, and again after reconnect.
If TURN is not configured or temporarily unavailable, the client falls back to
public STUN, but restrictive NATs/firewalls may still prevent peer audio.

After the first Worker deployment, create a TURN key in Cloudflare Dashboard
under **Realtime → TURN Server** (or with the Cloudflare Realtime CLI), then
store the returned key ID and secret as Worker secrets:

```sh
npx wrangler secret put TURN_KEY_ID
npx wrangler secret put TURN_KEY_API_TOKEN
```

Do not put either value in `wrangler.toml`, frontend variables, GitHub source,
or browser code. The TURN key needs Cloudflare Realtime permissions. TURN
service is metered by relayed traffic; monitor usage in Cloudflare Realtime
analytics. Credentials are tagged with a one-way hash of the authenticated
user ID, not an email address or other profile data.

To verify the relay after secrets are configured, run a browser test with
`RTCPeerConnection({ iceServers, iceTransportPolicy: "relay" })` and confirm
that a candidate with `type === "relay"` is gathered. A Worker bundle test
does not prove that the account's TURN key is configured or that real networks
can reach the relay.

## Service split

The cloud-world REST API runs separately on Neon Functions in the same
Singapore region as the database. Its URL is the value of
`VITE_CLOUD_API_URL`. Authentication uses Neon Managed Better Auth; the
browser obtains a short-lived signed JWT and sends it to that Function.

The frontend build variables are:

- `VITE_MULTIPLAYER_URL=wss://<worker-subdomain>.workers.dev/lobby`
- `VITE_VOICE_SIGNALING_URL=wss://<worker-subdomain>.workers.dev/voice`
- `VITE_CLOUD_API_URL=<matching Neon Function URL>`
- `VITE_NEON_AUTH_URL=<matching Neon Managed Auth base URL>`

The deploy workflow also sets the Worker-side `NEON_AUTH_BASE_URL` and
`NEON_AUTH_JWKS_URL` from the same GitHub Actions variables. This matching is
required: the JWT issuer checked by the Durable Objects must be the same Auth
project used by the browser. The old test-project defaults were removed from
`wrangler.toml` to prevent environment mismatch.

The realtime Worker never receives or stores `DATABASE_URL`, Neon owner
credentials, or Neon Auth signing keys. World writes happen only on explicit
create/save/share/revision actions; movement, presence and voice signalling
stay in the room layer.

## Deploy game frontend and realtime together

The private GitHub repository can stay private: the frontend is built by the
Worker project and uploaded as Cloudflare Workers Assets. GitHub Pages is not
required, and no separate Node process is needed for the game shell.

The build path is shared by Cloudflare Git Builds, local Wrangler and the
manual GitHub Actions workflow:

- `server/cloudflare/wrangler.toml` uses `[build].command = "npm run build:assets"`.
- `server/cloudflare/build-assets.mjs` installs the locked frontend dependencies
  when needed, builds Vite with the verified production Auth/API/Worker URLs,
  then atomically replaces the ignored `server/cloudflare/public/` output.
- `wrangler deploy` and `wrangler deploy --dry-run` both run the same asset
  build command before uploading the Worker bundle.

For the Cloudflare Git integration, open **Workers & Pages → astrix-pocket-worlds
→ Settings → Builds** and verify:

1. Repository: `Astrix2815/ASTRIX-Pocket-Worlds`, production branch: `main`.
2. Root directory: `server/cloudflare`.
3. Deploy command: `npx wrangler deploy`.
4. Leave the separate CI Build command empty. The Wrangler deploy command
   invokes the repository's `[build].command`; configuring a second frontend
   build command would build the app twice.

The production Worker is `astrix-pocket-worlds` at
`https://astrix-pocket-worlds.chillchill1825.workers.dev`. The Wrangler name
and account ID are pinned in `wrangler.toml`; the Neon Auth and Function
endpoints are verified defaults in the asset builder. The Cloudflare Git
integration manages its own build token.

For the optional manual GitHub Actions workflow, add only the dedicated secret
`POCKET_WORLDS_CF_API_TOKEN` with Workers Editor permission scoped to this
Worker. Optional variables `CLOUDFLARE_WORKER_URL`, `GAME_ORIGINS`,
`NEON_AUTH_URL`, `CLOUD_API_URL`, `AUTH_SOCIAL_PROVIDERS` and
`NEON_AUTH_JWKS_URL` override the verified defaults. The manual workflow
runs Worker protocol tests, the same frontend asset build, Wrangler dry-run,
deploy, then checks `/health` and `/`.

Never put the Cloudflare token in source code, workflow YAML or chat. Do not
grant Zone/DNS access unless you later add a custom domain or Worker route; the
default `workers.dev` hostname does not need one.

The last independently identified Production Worker Version ID is
`38a25346-9b9b-4764-a50a-12ec6d3e0810`. The current GitHub `main` commit is
`1bf60913810d610ecbe5054d648a9fb309d7b3bd`; PR #55 added read-only
Production smoke checks and was merged on 24 Dec 2026. Post-merge CI run
`51493329288` passed all four jobs. The same CI confirmed the Production
Worker `/health` endpoint and root game shell return successfully, but it did
not inspect the active Worker Version ID or prove that current `main` runtime
code has been deployed. Neon Production `worldapi` deployment #17 is active
on Node.js 24; the relevant schema migrations through `0006` are applied.

PR #52 is still open and not merged. Its current head is
`259674b2d79d7e764ad41cba5dd738cbdf49137e`. Cloudflare's latest Preview status
shows `https://b301c60c-astrix-pocket-worlds.chillchill1825.workers.dev`
at commit `16ba51c`; the direct Nexus City Preview at
`https://d7dbcc5a-astrix-pocket-worlds.chillchill1825.workers.dev/?preview=city`
was tested with Playwright in CI run #1552 (desktop and mobile passed 2/2).
The commits after the tested deployment changed only Preview test/docs files,
not the game runtime. This Preview is intentionally offline-only and does not
provide Auth, cloud saves, shared Multiplayer or Voice. It does not update
Production.

Before public launch, complete the real Discord browser sign-in/session test,
signed-in cloud-world CRUD, Player Save two-device sync, private asset
upload/list/download/delete round-trip, authenticated moderation and private
invitation tests, deployed reconnect/load tests, and TURN relay verification.
The moderator queue fails closed until the Function secret
`MODERATOR_USER_IDS` is configured with verified moderator account IDs.
Cloudflare TURN key ID/secret are not confirmed configured; real cross-network
relay remains unverified. The manual deploy workflow requires
`POCKET_WORLDS_CF_API_TOKEN` (or the documented legacy token) in the GitHub
Actions `production` environment. The Cloudflare Git integration's root
directory, build command and deploy command are stored in Cloudflare, not in
the repository; retain the configured production branch and deployment
settings documented above.

A non-finalizing Neon snapshot restore has been rehearsed on isolated branch
`restore-drill-2026-12-24`. Better Auth metadata and the private `player-assets`
bucket have been re-provisioned on that branch; the `worldapi` Function is
still absent there, and OAuth plus signed storage CRUD are not verified. A
Neon restore does not restore Cloudflare Durable Object state. See
[`docs/RECOVERY_RUNBOOK.md`](../../docs/RECOVERY_RUNBOOK.md).
The older standalone Node service in `server/voice/` is an unauthenticated
prototype kept for local protocol experiments only; **do not deploy it for
public players**.

## Local checks

```sh
npm install
npm test
npm run dry-run
npm run dev
```

The dev script allows `http://localhost:5173`. Use a separate room code for
each local test. No development or production database connection is needed
for realtime-only tests.

## Realtime load testing

The load-test runner requires one short-lived signed access token for each
distinct test account. It rejects missing, expired, duplicate-subject or
incorrectly sized token sets before opening sockets. Never commit test tokens
or include them in CI logs. The exact authenticated procedure and command are
documented in [Authenticated realtime load test](#authenticated-realtime-load-test)
below. Start with 4 clients, then increase to 8, 16 and at most 32 in one room.
Use its dedicated `load-...` room and never load-test a room with active players.

## Free-tier limits and honest capacity

Cloudflare Durable Objects Free currently include 100,000 billed request
units/day and 13,000 GB-s/day. Incoming WebSocket messages are billed at 20:1;
outgoing messages and protocol ping/pong frames do not count as requests. This
is about 2,000,000 incoming WebSocket messages/day before connection handshakes
and other requests.

The client coalesces Lobby positions to at most four updates/second per moving
player and sends only the latest tile after a burst. At that maximum rate, 32
players moving continuously for 24 hours would generate about 552,960 billed
request units/day (32 × 4 × 86,400 ÷ 20), over five times the Free daily request
allowance. The 32-player cap is a safety limit per room, not a promise that a
full room can be active continuously on Free.

A lighter illustrative workload — 2,000 daily players, each in a 15-minute
session with movement updates during 25% of that session — generates about
1.8 million incoming position messages/day, or about 90,000 billed request
units before connection handshakes and other requests. This is a sizing
scenario, not a load-test result or a guaranteed user capacity; actual movement
patterns, room joins, voice sessions and other traffic will change the result.

Use movement coalescing, only broadcast changed positions, throttle emotes,
and do not send NPC dialogue or world-save payloads as presence updates. Monitor
the account-level daily quota, run gradual multi-client tests, and advertise a
population only after measuring the real workload.

Durable Objects shard by room ID, which avoids one global hot room and permits
more rooms to be added horizontally. Free-tier account quotas still apply.
A paid plan or an alternate realtime host may be needed when usage consistently
exceeds those quotas.

## Realtime identity boundary

Lobby and Voice WebSockets require a signed Neon Managed Better Auth JWT.
The browser obtains the token before opening a socket and sends an
`authenticate` message after the WebSocket upgrade. The Durable Object checks
the Ed25519 signature against Neon Auth JWKS, issuer, expiry, not-before,
subject and authenticated role; it binds the verified subject to the socket
attachment and rejects account switching. A player may hold at most two
connections for the same account, room and channel. Unauthenticated sockets
are closed after 10 seconds and authenticated sockets at JWT expiry by Durable
Object alarms, so abandoned connections do not occupy room capacity.

Public room codes remain join labels, not secure invitations. PR #46 adds
account-bound private Lobby invitation ACLs in `main`, including owner-only
creation/revocation and account-bound grants. The corresponding Worker
Production version has not been verified to contain this code; live
cross-account invite/revoke tests remain a release gate. Neon Function #16
provides account-owned block/report APIs and the moderation queue; the queue
is disabled until `MODERATOR_USER_IDS` is configured. Authentication identifies
the player; it does not by itself authorize editing a cloud world.
Cloud-world read/write permissions are enforced separately by the Neon API.

The clients refresh tokens during long sessions and reconnect after transient
network loss. Voice retries with capped exponential backoff and releases the
microphone if the account session expires; the player can mute or leave while
reconnecting. Voice media remains peer-to-peer. Public STUN is the fallback; TURN
credential integration is implemented, but TURN relay is not active until the
Cloudflare TURN key ID/secret are configured and a real relay test succeeds.

## Authenticated realtime load test

The load-test runner follows the production WebSocket protocol: each client first
sends `authenticate` with a Neon Managed Auth JWT, waits for the server's
`authenticated` acknowledgement, and only then joins the shared lobby.

Prepare a local JSON file containing one short-lived access token for each
distinct test account. Never commit it or paste token values into CI logs:

```json
[
  "eyJ...account-1...",
  "eyJ...account-2...",
  "eyJ...account-3...",
  "eyJ...account-4..."
]
```

Run against a deployed Worker:

```sh
npm run load-test -- --url wss://<worker-subdomain>.workers.dev/lobby \\
  --origin https://<game-origin> --token-file .load-test-tokens.json \\
  --clients 4 --seconds 30 --hz 1
```

The number of tokens must exactly match `--clients` (2–32), every token must
be unexpired and have a distinct authenticated subject, and the server still
verifies each signature. The distinct-subject rule is required because each
account is capped at two connections per room/channel. The runner creates a
unique `load-...` room by default, measures received movement broadcasts and
p50/p95/max delivery latency, reports delivery percentage, and exits non-zero
when broadcasts are missing or protocol errors occur. Increase client counts
gradually; the 32-player room cap is not a Free-tier capacity guarantee.

## Not included

- Neon account authentication and world-save API (handled by Neon Function).
- User-owned/private world synchronisation in realtime.
- Character image CDN is not served by the realtime Worker. Private
  owner-scoped upload/list/download/delete endpoints are implemented in the
  Neon Function and backed by the private Neon Storage bucket; real signed-in
  browser round-trip verification remains a release gate.
- Active TURN relay: one-hour credential issuance is implemented, but account
  secrets and cross-network relay verification are still required.
- NPC text-to-speech and shared NPC audio broadcast. NPC local AI currently
  returns text only; WebRTC Voice currently carries player microphone audio.
- The moderation review API and private Lobby invitation ACLs are merged into `main`; Neon migrations 0005/0006 and Function deployment #16 are active. The moderator queue still fails closed until `MODERATOR_USER_IDS` is configured. Matching Cloudflare Worker Production rollout, real block/report and invitation/revocation tests, and an operational audit-retention policy remain outstanding.
- Load-test results on a deployed public Worker.
