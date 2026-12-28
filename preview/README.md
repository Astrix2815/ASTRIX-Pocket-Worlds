# ASTRIX Pocket Worlds — Experimental Nexus City build

This is a browser-only test package generated from a validated feature snapshot.

- Snapshot: PR #142 and its integration base.
- Source commit: 1bad58ee01b4c7acee7c31e2d38bdb7b4a0f6ecd.
- This is a Draft feature build, not a Production release.
- It uses a separate local origin at http://127.0.0.1:4173; browser-local test saves are isolated from the production website's origin.

## Start on Windows

1. Extract the entire ZIP file to a normal folder.
2. Open the extracted folder in File Explorer.
3. Right-click Start-NexusCity-Test.ps1 and choose Run with PowerShell, or open PowerShell in that folder and run:

~~~powershell
.\Start-NexusCity-Test.ps1
~~~

4. The browser opens the Nexus City preview. Keep the PowerShell window open; press Enter there to stop the local server.

Requirements: Node.js 22.12 or newer. The preview server listens on loopback only (127.0.0.1); it is not exposed to the LAN.

To use another local port:

~~~powershell
.\Start-NexusCity-Test.ps1 -Port 4174
~~~

## What this snapshot contains

- The Nexus City expanded world and resident schedule foundations from the existing feature stack.
- Simulated town clock and UTC+7 calendar, plus seasonal atmosphere and town events.
- Cozy NPC interaction, relationship memory and the player-initiated special-date milestone included by the integration branch.
- Resident birthdays and birthday greetings.
- The deterministic Daily Activity Board and its Play HUD.
- The upcoming 14-day Town Calendar for birthdays and seasonal festivals.
- Six production UI languages: English, Vietnamese, Japanese, Simplified Chinese, Hindi and Korean.
- Responsive desktop/mobile Play HUD work covered by the green CI browser tests.
- Player Save v7 / Character Studio, including appearance-sensitive interior texture caching, custom-avatar name-tag/emote placement, and six-language cloud-save copy.

## Deliberately not enabled in this package

This artifact is a static frontend build with the CI cloud-auth variables blank. Neon sign-in, account cloud saves, online Lobby/Voice and backend mutations are not configured as a live environment here. Do not use it as a production multiplayer test.

The package does not claim to include every open PR in the repository. In particular, these are separate or newer workstreams and are not silently mixed into this snapshot:

- PR #120's additional social hangout-request quest branch.
- PR #127's Gemini quota to local Qwen/Gemma fallback work.
- Other parallel Draft branches that have not been integrated and revalidated on this exact snapshot.

The current snapshot also predates 17 newer commits on main. Those include the separate Nexus AI task-service/API foundation and related changes. This preview is therefore a playable Nexus City feature snapshot, not a full integration of every current repository branch.

## Test suggestions

- Open the Multiverse Central Lobby and enter the Nexus City preview.
- Walk around the districts and talk to residents; try different topics and shared activities.
- Change language to Vietnamese, Japanese, Simplified Chinese, Hindi or Korean and check the same HUD.
- Open Daily ideas and Town calendar; check birthday/festival cards and their dates.
- Try the special-date invitation after building sufficient rapport and sharing a tea date.
- Test the clock, sleep-to-morning action, indoor/outdoor routines and seasonal atmosphere.

## Data and safety

- Local browser saves belong to this localhost origin and browser profile. Clearing site data for this localhost origin removes those local test saves.
- Do not import a valuable production save into a Draft test build.
- This package does not run a database migration, write Neon data, deploy Cloudflare Workers, change GitHub branches, or alter the Production website.
