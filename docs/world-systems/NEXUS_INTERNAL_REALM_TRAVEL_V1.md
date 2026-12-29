# Nexus internal realm travel v1

This code-only feature adds six playable internal realm spaces behind the Central Atrium realm gate. It is separate from the five external game-world preview gateways and does not touch any artwork/map source files.

## Destinations

- Astral Garden
- Urban Anomaly
- Resonance Wilds
- Industrial Enclave
- Celestial Archive
- Dreaming Frontier

Nexus City remains the shared home world. Each realm gets a stable world document ID:
`astrix-nexus-realm-<realm-id>`.

## Runtime behavior

- The travel selector is accessible from Nexus City independently of the online Central Lobby/voice panel.
- Each realm is generated as a 48×36 world document with a distinct terrain/path arrangement, native house/tree/flower decorations, four resident characters and a return portal.
- The shared WorldClock is projected through that realm's `NEXUS_WORLD_TIME_PROFILES`. The local date/time/season is shown in the selector and realm-local time is used by PlayScene's NPC schedule and atmosphere inputs.
- The realm's existing `activityIds`, progression pillars and resource/event metadata remain the data source for its daily activity selection.
- Player positions use the existing profile `worldPositions` dictionary keyed by stable world ID, so Nexus City and each realm have independent saved positions.
- The return portal creates the Central Lobby world again without deleting the destination position.

## Boundaries

- This first playable slice does not claim fully bespoke quest chains, realm-specific recipes/economy, synchronized co-op objectives, public world instances or new inventory rewards.
- NPCs use the existing resident character catalogue and native runtime renderer. No new art assets, map images or generated artwork are added.
- Online Central Lobby and optional voice remain available in Nexus City; the initial internal realm instances are local/offline spaces.
- The external game preview gateways remain unchanged.

## Validation

Tests validate the six generated WorldDocuments, spawn walkability, return portal placement, stable world IDs, per-realm local clock/activity selection and separate saved player positions. The Playwright smoke test enters Astral Garden from Nexus City and checks that the realm position is persisted independently.
