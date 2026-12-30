# Nexus City Skill Progression v1

Status: implemented on the feature branch; not yet merged or deployed.

## Design intent

Skills are a long-term record of activities that already belong in the cozy town loop. They are optional progression, not a combat gate or a requirement for speaking with residents. The level curve follows a gradual life-sim model: actions add activity-specific XP, levels rise from 0 to 10, and the final threshold is 15,000 XP per skill.

The four tracks are:

| Skill | Activity represented | Verified actions and XP |
|---|---|---|
| Gardening | Caring for crops and planters | Plant +5, water +8, harvest +35 |
| Foraging | Finding town resources | Successful daily gathering spot +20 |
| Crafting | Building and fulfilling town requests | Complete a town order +30, build a house +60 |
| Community | Taking part in town celebrations | Claim a valid festival gift +35 |

The current implementation intentionally does not attach coin, item, AP, stat or recipe rewards to a level-up. This first version records mastery and exposes progress in the Play HUD. Perks and unlocks need a separate balance and server-authority pass so the new progression does not duplicate the existing economy or Worldseed Garden.

## Progression curve

| Level | Total XP required |
|---:|---:|
| 0 | 0 |
| 1 | 100 |
| 2 | 380 |
| 3 | 770 |
| 4 | 1,300 |
| 5 | 2,150 |
| 6 | 3,300 |
| 7 | 4,800 |
| 8 | 6,900 |
| 9 | 10,000 |
| 10 | 15,000 |

Each skill is capped at 15,000 XP. A bounded 512-entry action ledger records awarded action IDs so the same server transaction cannot award XP twice. Town-day keys use UTC+7, matching Nexus City's WorldClock and daily economy.

## Save and authority

- Player Save remains schema v8. Its nested Nexus World Systems envelope advances to schema v3.
- World Systems v1 and v2 migrate to v3 without dropping Daily Board, World Life, Worldseed Garden, Journal, Creator Studio or Museum gallery layouts.
- Online awards are calculated after a successful server-side estate/city transaction. Client-provided XP, amounts, rewards and resulting inventory are ignored.
- Generic Player Save uploads cannot change the cloud skill XP or award ledger. New cloud accounts start with default verified skill XP; unverified offline XP is not imported into an account.
- Offline mode uses the same action-to-XP table and stores its progression locally. It is explicitly local-only because the server cannot verify offline event history. Once the account is used online, the cloud progression is authoritative; the existing Player Save recovery backup protects the pre-transaction local snapshot.
- The feature is not yet a cross-device skill sync contract for offline sessions.

## Current scope and follow-up

The HUD shows all four tracks, level, XP-to-next-level and the mastery cap in EN, VI, JA, ZH-CN, HI and KO. The next design pass should define optional recipes, quality tiers or cosmetic milestones only after checking material sinks, item provenance, world unlock pacing and accessibility. Ordinary social interaction and exploration must remain available at every skill level.
