# Cloudflare Durable Objects — realtime rooms only

This Worker owns the multiplayer realtime plane. It does not connect to Neon
Postgres, does not hold database credentials, and does not serve cloud-world
save/load APIs.

## Architecture

- `GET /health`: Worker health.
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

## Deploy Cloudflare realtime

1. Create a Cloudflare account and enable the `workers.dev` subdomain.
2. Run `npm install` and `npx wrangler login` in this directory.
3. Set the Worker variable `ALLOWED_ORIGINS` to exact frontend origins, comma
   separated. For production, use HTTPS origins only.
4. Run `npm test`, `npm run dry-run`, then `npm run deploy`.
5. Verify `/health`, then connect two browsers to one Lobby room and check
   that a second room code is isolated.
6. Test Voice on two independent networks; some NAT/firewall combinations will
   still require TURN. Do not announce Voice as universally available until
   that has been measured.

The Cloudflare account is not connected to this session. The source, tests and
Wrangler bundle are prepared, but the Worker itself must be deployed from an
authorized Cloudflare session. Do not place API tokens in this repository.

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
