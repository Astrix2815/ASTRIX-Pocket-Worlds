# Cloudflare Durable Objects realtime service

This Worker is the scale-out replacement for the process-local WebSocket maps in
`server/voice`. It preserves the existing browser message protocol while moving
each lobby/voice room into its own SQLite-backed Durable Object.

## Architecture

- `GET /health`: lightweight service health.
- `WSS /lobby?roomId=<code>`: public Central Lobby presence.
- `WSS /voice?roomId=<code>`: WebRTC signaling only; audio remains peer-to-peer.
- Room keys are namespaced as `lobby:<code>` and `voice:<code>`, so voice and
  lobby traffic cannot cross into one another.
- WebSocket attachments store bounded player metadata and rate-limit counters.
  The Durable Object Hibernation API keeps idle WebSocket connections without
  keeping the Worker process continuously active.
- Default caps remain 32 players per lobby room and 8 participants per voice
  room. These are safety limits, not a load-test result or a promise of unlimited
  total users.

The worker validates the Origin header, room ID, payload size, per-socket message
rate, player coordinates, emote allowlist and WebRTC signaling shape. It does not
yet authenticate room membership. Current room codes remain public join labels,
not secure invitations.

## Local checks

Requires Node.js 22.12+.

```sh
npm install
npm test
npm run dev
```

The local dev command accepts `http://localhost:5173` as the only allowed origin.
The browser connects with the selected room code in the WebSocket URL.

## Deploy to Cloudflare

1. Sign in to Cloudflare and create/choose a Workers account.
2. Enable the Workers development subdomain (`workers.dev`) if no custom domain
   is ready. A custom domain is optional for initial testing.
3. From this directory run `npm install`, then `npx wrangler login`.
4. Add the exact frontend HTTPS origin:
   `npx wrangler secret put ALLOWED_ORIGINS`.
   For multiple origins, use comma-separated exact origins with no trailing slash.
5. Review the Durable Object migration in `wrangler.toml`, then run
   `npm run dry-run` and `npm run deploy`.
6. Configure the frontend build with both variables:
   - `VITE_MULTIPLAYER_URL=wss://<worker-subdomain>.workers.dev/voice`
   - `VITE_VOICE_SIGNALING_URL=wss://<worker-subdomain>.workers.dev/voice`
7. Verify `https://<worker-subdomain>.workers.dev/health`, then test lobby
   presence from two separate browsers/devices and confirm that different room
   codes remain isolated. Verify WebRTC on at least two distinct networks before
   treating voice as available; TURN is not included in this first deployment.

The Worker and Durable Object binding are not deployed by this repository change.
Cloudflare account authorization, the production frontend origin and the two
frontend build variables are still required.

## Free-tier and capacity notes

Cloudflare Durable Objects Free currently include 100,000 billed requests/day
and 13,000 GB-s/day. Incoming WebSocket messages are billed at a 20:1 ratio;
outgoing WebSocket messages and protocol ping/pong frames are not billed as
requests. A busy 32-player room can therefore consume the request allowance
quickly if everyone sends frequent movement updates. Throttle/batch movement,
measure actual usage and load-test before inviting a large audience. Durable
Objects are independently addressable and horizontally scalable by room, but
free quotas still apply.

The free plan requires SQLite-backed Durable Objects; this Worker uses the
SQLite class migration. It does not use process-local Maps for room membership.

## Not implemented by this service

- Account authentication, verified identity, signed room invitations, block,
  report or moderator tools.
- Persistent world documents, ownership, revision history or inventory.
- Asset uploads, player image sync or CDN delivery.
- TURN relay credentials for difficult NAT/firewall combinations.
- NPC-generated TTS/broadcast voice.
- Automated load testing or a verified maximum total population.

Use Neon Postgres + Managed Auth for account identity and persistent world
documents in a separate Pocket Worlds project. Keep database credentials out of
the browser; the trusted API that connects Neon to this Worker/client still
needs to be implemented and configured as a separate step.
