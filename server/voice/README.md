# ASTRIX Pocket Worlds voice signaling

This service provides **signaling only** for browser-to-browser WebRTC audio. It does not record, store or relay microphone audio. Media is sent peer-to-peer using WebRTC DTLS-SRTP; the service only exchanges room presence, SDP offers/answers and ICE candidates.

## Run locally

```sh
npm install --no-package-lock
VOICE_ALLOWED_ORIGINS=http://localhost:5173 npm start
```

Health check: `GET /health`. WebSocket endpoint: `/voice`.

## Production configuration

Run this folder as its own Node 22+ service and set:

- `PORT`: supplied automatically by the hosting platform.
- `VOICE_ALLOWED_ORIGINS`: comma-separated exact HTTPS origins of the published game, for example `https://your-game.example`.
- `VOICE_MAX_ROOM_SIZE`: optional room capacity from 2 to 8 (default 8). Values outside the range are clamped.

The game client is configured at build time with `VITE_VOICE_SIGNALING_URL=wss://your-voice-service.example/voice`. Set the voice service's `VOICE_ALLOWED_ORIGINS` to the exact published game origin, for example `https://pocket-worlds.example`.

The service requires an HTTPS game origin and WSS in production. Browser microphone capture is blocked on insecure non-localhost origins.

## Capacity and network notes

The first version uses a small peer-to-peer audio mesh, capped at eight people per room. Each participant sends one audio track to each other participant; this is suitable for a small gathering, not a large public voice channel. The signaling server does not carry the audio bandwidth.

Only public STUN servers are configured in the first client version. Some NAT/firewall combinations require TURN relays and may fail to establish peer-to-peer audio until TURN credentials are configured. The server must be deployed and its URL set in the frontend build before anyone can hear anyone else.

There is no account authentication in this milestone. Room codes are join labels, not secure invitations; do not use them for private or sensitive calls. Add account-bound signed room tokens, report/block controls and TURN before opening voice to a large public audience.
