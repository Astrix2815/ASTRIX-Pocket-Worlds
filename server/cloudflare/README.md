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
  validation are enforced by the Durable Object.
- No world document, avatar file or inventory is broadcast through Postgres.

## Service split

The cloud-world REST API runs separately on Neon Functions in the same
Singapore region as the database. Its URL is the value of
`VITE_CLOUD_API_URL`. Authentication uses Neon Managed Better Auth; the
browser obtains a short-lived signed JWT and sends it to that Function.

The frontend build variables are:

- `VITE_MULTIPLAYER_URL=wss://<worker-subdomain>.workers.dev/lobby`
- `VITE_VOICE_SIGNALING_URL=wss://<worker-subdomain>.workers.dev/voice`
- `VITE_CLOUD_API_URL=https://<branch>-worldapi.compute.<cell>.aws.neon.tech/`
- `VITE_NEON_AUTH_URL=<branch Neon Auth base URL>`

The realtime Worker never receives or stores `DATABASE_URL`, Neon owner
credentials, or Neon Auth signing keys. World writes happen only on explicit
create/save/share/revision actions; movement, presence and voice signalling
stay in the room layer.

## Deploy game frontend and realtime together

The private GitHub repository can stay private: the frontend is built by GitHub
Actions and uploaded to the same Worker as static assets. GitHub Pages is not
required, and no separate Node process is needed for the game shell.

1. Create a Cloudflare account and enable its `workers.dev` subdomain.
2. Create a Cloudflare API token with **Workers Admin at the Workers product
   scope** for the first deployment because the workflow creates the Worker.
   After it exists, rotate to **Workers Editor scoped to this Worker** for
   subsequent deployments. Durable Objects inherit the Worker permission.
3. In GitHub, open **Settings → Secrets and variables → Actions** and add:
   - Secret `CLOUDFLARE_API_TOKEN`: the Cloudflare API token.
   - Secret `CLOUDFLARE_ACCOUNT_ID`: the target Cloudflare account ID.
   - Variable `CLOUDFLARE_WORKER_URL`: the exact public HTTPS origin, e.g.
     `https://astrix-pocket-worlds-realtime.<your-subdomain>.workers.dev`.
   - Variable `GAME_ORIGINS`: a comma-separated list of exact HTTPS origins;
     it must include `CLOUDFLARE_WORKER_URL`.
   - Optional variables `NEON_AUTH_URL` and `CLOUD_API_URL` to override the
     provisioned Singapore test endpoints in the frontend build.
4. Open **Actions → Deploy Pocket Worlds realtime → Run workflow**. The workflow
   installs dependencies, builds the frontend with the correct WSS endpoints,
   stages static assets, runs protocol tests and Wrangler dry-run, then deploys.
5. It checks both `/health` and `/` after deployment. The same hostname serves
   the game interface, Lobby/Voice WebSockets and static assets; cloud-world
   REST calls still go directly to Neon Function.

Never put the Cloudflare token in source code, workflow YAML or chat. Keep it in
GitHub Actions Secrets. Do not grant Zone/DNS access unless you later add a
custom domain or Worker route; the default `workers.dev` hostname does not
need one.

The Cloudflare account is not connected directly to this session. The source,
tests and manual deployment workflow are prepared, but the first deployment
still requires the secrets and variables above.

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

## Explicit realtime load test

After deployment, run a small first pass:

```sh
npm run load-test -- --url wss://<worker-subdomain>.workers.dev/lobby \
  --origin https://<game-origin> --clients 4 --seconds 30 --hz 1
```

Increase gradually (4, 8, 16, then at most 32 clients in one room). The runner
reports sent movement messages, received broadcasts, matched broadcasts and
p50/p95/max observed delivery latency. It creates a dedicated `load-...` room
by default and closes all sockets at the end. Do not run heavy tests against
a room with active players.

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

Cloud-world REST operations require a verified Neon Auth JWT. The public
Lobby/Voice WebSocket protocol does not yet verify that JWT: joining currently
requires only a valid room code and a sanitized display name. Room codes are
public join labels, not secure private invitations, and the presence layer does
not yet enforce per-account quotas or block/report controls.

Before opening a large public population, add a short-lived signed session
token to the Lobby/Voice join handshake, verify it at the Worker using the
Neon Auth JWKS, bind player IDs to the verified subject, and add abuse controls
at the edge. Do not use unguessable room codes as a substitute for identity or
authorization. The current per-socket message and connection limits are
defence-in-depth, not full moderation.

## Not included

- Neon account authentication and world-save API (handled by Neon Function).
- User-owned/private world synchronisation in realtime.
- Character image storage/CDN (the separate private Neon Storage bucket is
  provisioned, signed-upload endpoints still need to be wired).
- TURN relay for difficult NAT networks.
- Moderation, block/report and anti-abuse workflows.
- Load-test results on a deployed public Worker.
