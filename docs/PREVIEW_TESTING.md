# Cloudflare Preview testing

Cloudflare Workers Builds supplies `WORKERS_CI_BRANCH` to build commands. The
frontend build uses this value to keep every non-`main` branch Preview
disconnected from production services.

For a branch Preview, `server/cloudflare/build-assets.mjs` emits empty
`VITE_NEON_AUTH_URL`, `VITE_CLOUD_API_URL`,
`VITE_AUTH_SOCIAL_PROVIDERS`, `VITE_MULTIPLAYER_URL` and
`VITE_VOICE_SIGNALING_URL`. The static frontend therefore cannot sign in,
load or change cloud saves, join the production Lobby, or open production
Voice signalling from a Preview. Local/offline editor and Play Mode visuals
remain available.

The Worker Preview itself uses the `[previews.vars]` values in
`server/cloudflare/wrangler.toml` and Cloudflare's branch-isolated Durable
Object namespace. These are runtime settings; they do not replace Vite build
variables. The build-time guard is required because Wrangler runtime variables
and Workers Builds build-time variables are separate configuration scopes.

Production builds on `main` continue to use the verified production Auth,
API and Worker endpoints. Do not use a branch Preview to verify account
sign-in, Player Save sync, cloud assets, multiplayer or voice. Perform those
checks only after a dedicated non-production backend is provisioned, or
against Production using a separately approved test account and test data.

Preview URLs are public by default. Do not put private player files, account
details, access tokens or secrets into Preview builds. The deployment-specific
Preview URL is recorded in the pull request's Cloudflare bot comment.

References:
- [Cloudflare Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Cloudflare Worker Previews](https://developers.cloudflare.com/workers/previews/)


## Open the Preview as a game

Append `?preview=city` to the deployment-specific Preview URL. For example:

`https://<deployment-id>-astrix-pocket-worlds.chillchill1825.workers.dev/?preview=city`

This starts directly in **ASTRIX Nexus City** (48×36) in Play Mode. The Preview hides editor panels so the world fills the viewport. On desktop use **WASD** or the arrow keys to move, **E** to interact and **Esc** or **Back to Build** to return to the editor. On touch devices use the on-screen directional pad and Interact button.

This is a playable local simulation: movement, NPC conversations, local inventory interactions and local player progress work in the browser. It is still isolated from production services, so account sign-in, cross-device cloud sync, shared multiplayer presence and voice are intentionally unavailable. Do not describe this Preview as an online multiplayer test.


## Automated Preview regression coverage

The direct-city startup and movement path is covered by the Playwright test
`opens the direct city Preview as a playable, immersive world on desktop and mobile`.
It checks `/?preview=city`, Play Mode state, the HUD and city, keyboard and
touch movement, Back to Build, and the absence of uncaught page errors.

The feature head `e803759f183b42d93ef74c5589fb46d4229a907e` passed all four
GitHub Actions jobs in run [51488404313](https://github.com/Astrix2815/ASTRIX-Pocket-Worlds/actions/runs/51488404313),
including the desktop/mobile browser suite. That CI result validates the code
in its CI browser build; it does not prove that Cloudflare has deployed that
exact branch head. Always compare the commit SHA in the Cloudflare bot comment
with the current pull-request head before treating a Preview URL as current.
