# Legacy ASTRIX Pocket Worlds realtime prototype

> **Not for public or production deployment.** This standalone Node server is an older unauthenticated prototype retained for local protocol experiments. It does not verify Neon accounts/JWTs and its room codes are not access control. The current authenticated realtime implementation is the Cloudflare Worker in [`server/cloudflare/`](../cloudflare/README.md). Do not point a public frontend at this service.


This small Node service supports two separate WebSocket channels:

- `/lobby`: public Central Lobby presence. It synchronizes display names, tile positions and simple emotes so players can see one another move around the same 48 × 36 atrium. It does **not** share private player worlds or character image uploads.
- `/voice`: signaling only for browser-to-browser WebRTC audio. It does not record, store or relay microphone audio. The browser sends audio peer-to-peer using WebRTC DTLS-SRTP; this service only exchanges room membership, SDP offers/answers and ICE candidates.

The health endpoint is `GET /health`.

## Run locally

From this directory:

```sh
npm install --no-package-lock
VOICE_ALLOWED_ORIGINS=http://localhost:5173 npm start
```

Run the frontend on `http://localhost:5173`. Configure `VITE_VOICE_SIGNALING_URL=ws://localhost:8080/voice` and optionally `VITE_MULTIPLAYER_URL=ws://localhost:8080/voice` in the frontend's Vite environment. The presence client changes the path to `/lobby` automatically.

## Production configuration

Deploy this folder as its own Node 22+ service (the included Dockerfile expects `server/voice` as the build context). Configure:

- `PORT`: supplied by the host.
- `VOICE_ALLOWED_ORIGINS`: comma-separated exact HTTPS origins of the published game, for example `https://pocket-worlds.example`.
- `VOICE_MAX_ROOM_SIZE`: optional voice room capacity, clamped to 2–8 (default 8).
- `VOICE_MAX_LOBBY_SIZE`: optional capacity **per lobby room**, clamped to 2–32 (default 32).

Build the frontend with:

- `VITE_VOICE_SIGNALING_URL=wss://your-realtime-service.example/voice`
- `VITE_MULTIPLAYER_URL=wss://your-realtime-service.example/voice`

The production game must use HTTPS and the service must be exposed over WSS. Browser microphone capture is blocked on insecure non-localhost origins.

## Capacity and network notes

The service supports multiple independent lobby rooms. The first player using a room code creates it; friends using the same code join that room, while a different code opens an isolated room. Each room can hold up to 32 players by default (configurable with `VOICE_MAX_LOBBY_SIZE`). Empty rooms are deleted automatically. The health endpoint reports the number of active lobby rooms and players across all rooms.

Lobby room state is kept in process memory. A restart clears presence, and running multiple service replicas does not yet synchronize rooms between them; keep one realtime instance on a free tier until shared pub/sub is added. The host's CPU, memory and connection quota still bound the total number of players across all rooms. Player movement is sent as small position events; there is no world-save synchronization, cross-world travel, shared inventory, custom avatar image transfer or account system yet. The lobby only supports the built-in public Central Lobby in this milestone.

Voice uses a small peer-to-peer audio mesh, capped at eight participants per room. Each person sends one audio track to every other person, suitable for a small gathering rather than a large public voice channel. Voice is opt-in: entering the shared lobby does not request microphone permission. Players must select the same voice room code (the default is `central-atrium`) and explicitly press Join voice before audio is exchanged. Each listener can mute a specific incoming participant locally; this does not mute that person's microphone for anyone else.

Only public STUN servers are configured in the first client version. Some NAT/firewall combinations require TURN relays and may fail to establish peer-to-peer audio until TURN credentials are configured. Thus two people on some networks may see one another in the lobby but still be unable to hear each other until TURN is added.

## Privacy and safety limitations

This milestone has no account authentication. Lobby display names are user-supplied labels, not verified identities. Lobby and voice room codes are join labels, not secure invitations; anyone who knows a code can join, and the default Central Atrium room is intentionally public. Do not use this prototype for private or sensitive conversations.

Before opening a large public audience, add account-bound signed room tokens, mute/block/report controls, abuse handling, TURN, reconnect behavior and a suitable moderation process. The service has bounded payloads, origin checks, heartbeat cleanup, room caps and per-connection rate limits, but those do not replace authentication or moderation.
