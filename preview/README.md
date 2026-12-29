# ASTRIX Pocket Worlds — Nexus City experimental build

This browser-only test package is built from the **Draft visual pass in PR #144**.

- Pull request: [#144 — Nexus City visual readability pass](https://github.com/Astrix2815/ASTRIX-Pocket-Worlds/pull/144)
- Feature branch: `feat/nexus-city-ai-art-overhaul-20261228`
- Integration base: `feat/nexus-city-experimental-build-20261228`
- Exact source commit and GitHub Actions run: see `BUILD.txt` in this ZIP.
- This is an experimental preview, **not a Production release**.
- It uses the separate local origin `http://127.0.0.1:4173`; browser-local test saves are isolated from the production website's origin.

## Start on Windows

1. Extract the entire ZIP file to a normal folder.
2. Make sure Node.js **22.12 or newer** is installed.
3. Open PowerShell in the extracted folder and run:

~~~powershell
.\Start-NexusCity-Test.ps1
~~~

The browser opens the Nexus City preview. Keep the PowerShell window open; press Enter there to stop the local server.

You can also right-click `Start-NexusCity-Test.ps1` in File Explorer and choose **Run with PowerShell**.

To use another local port:

~~~powershell
.\Start-NexusCity-Test.ps1 -Port 4174
~~~

The preview server listens on loopback only (`127.0.0.1`); it is not exposed to the LAN.

## What this snapshot contains

- The 120×120 Nexus City map, six districts, 64×32 isometric visual grid and existing 32px movement/collision grid.
- Twenty stable building IDs, nine distinct destination gateway silhouettes and eighteen visual-only tree fixtures using eight code-drawn tree silhouettes.
- Narrower pedestrian paths, a smaller Riverside courtyard, a compact two-tier Observatory rise, and softer seasonal ambience (small summer nature accents and winter snowflakes).
- All 80 canonical resident IDs and positions. Thirty-five reviewed source-art rigs are enabled; the remaining 45 residents retain the identity-safe native renderer rather than being assigned provisional source art.
- The simulated town clock, UTC+7 calendar, seasonal atmosphere, town events, resident routines, dialogue and relationship memory.
- Resident birthdays and greetings, the Daily Activity Board, and the 14-day Town Calendar.
- Six production UI languages: English, Vietnamese, Japanese, Simplified Chinese, Hindi and Korean.
- Responsive desktop/mobile Play HUD and the existing Player Save v7 / Character Studio frontend.

## Deliberately not enabled in this package

This is a static frontend build with the CI cloud-auth variables blank. Neon sign-in, account cloud saves, online Lobby/Voice and backend mutations are not configured as a live environment here. Do not use it as a production multiplayer test.

The package contains the integration base plus PR #144's feature-branch changes. It does not silently include every other open Draft branch or unmerged parallel workstream.

## Test suggestions

- Open the Multiverse Central Lobby and enter Nexus City.
- Visit all six districts; inspect gateways, buildings, trees, bridges and paths at normal gameplay zoom.
- Walk around and talk to residents; try different topics and shared activities.
- Change language to Vietnamese, Japanese, Simplified Chinese, Hindi or Korean and check the same HUD.
- Open Daily ideas and Town calendar; check birthday/festival cards and their dates.
- Test the clock, sleep-to-morning action, indoor/outdoor routines and seasonal atmosphere.
- Check both desktop and phone-sized viewports.

## Data and safety

- Local browser saves belong to this localhost origin and browser profile. Clearing site data for this localhost origin removes those local test saves.
- Do not import a valuable production save into a Draft test build.
- This package does not run a database migration, write Neon data, deploy Cloudflare Workers, change GitHub branches, or alter the Production website.
