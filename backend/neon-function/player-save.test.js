import test from "node:test";
import assert from "node:assert/strict";
import {
  handlePlayerSaveApi,
  applyPlayerEstateAction,
  applyPlayerFriendQuestAction,
  addNexusDailyActivityAction,
  addNexusDailyRewardClaim,
  MAX_PLAYER_SAVE_BYTES,
  validatePlayerSaveDocument
} from "./src/player-save-api.js";

const env = {
  DATABASE_URL: "postgres://restricted-user@db.example/pocket_worlds",
  NEON_AUTH_JWKS_URL: "https://auth.example/jwks",
  NEON_AUTH_ISSUER: "https://auth.example"
};
const signedIn = async () => ({ sub: "verified-user-42", role: "authenticated" });

const defaultWorldSystems = {
  schemaVersion: 1,
  activityProgress: null,
  worldseedGarden: {
    schemaVersion: 1,
    plots: Object.fromEntries(Array.from({ length: 6 }, (_, index) => {
      const id = 'worldseed-bed-' + String(index + 1).padStart(2, '0');
      return [id, { id, speciesId: null, plantedAt: null, lastWateredAt: null, growthMinutesAccrued: 0 }];
    })),
    unlockedSpecies: ['lumen-petal', 'moon-bloom', 'resonance-vine', 'stardust-orchid', 'glass-daisy']
  },
  worldseedJournal: [],
  creatorStudio: { schemaVersion: 1, photos: [], albums: [], clips: [], lookbooks: [] },
  museumGalleryLayouts: []
};

function playerSave(schemaVersion = 7) {
  return {
    schemaVersion,
    updatedAt: "2026-12-23T00:00:00.000Z",
    profile: { displayName: "Mira" },
    friendAdventure: schemaVersion >= 8
      ? {
          schemaVersion: 4,
          seeds: 8,
          activeQuest: null,
          completedQuestIds: [],
          friendship: {},
          repliesUsed: {},
          giftsGiven: 0,
          dailyInteractions: { townDate: null, repliesUsed: {}, giftedFriendIds: [] }
        }
      : { schemaVersion: 1, seeds: 8 },
    storybook: { schemaVersion: 1, storiesHeard: 2 },
    npcChat: { schemaVersion: 1, conversations: {} },
    ...(schemaVersion >= 3
      ? { inventory: { schemaVersion: 1, items: { wood: 3, leaf: 2 }, harvestedNodes: ["meadow/tree-1"] } }
      : {}),
    ...(schemaVersion >= 4
      ? { estate: { schemaVersion: 1, coins: 2400, ownedPlots: [], buildings: [] } }
      : {}),
    ...(schemaVersion >= 5
      ? { farm: { schemaVersion: 1, planters: {} } }
      : {}),
    ...(schemaVersion >= 6
      ? { worldClock: { schemaVersion: 1, worldTimeMs: Date.parse('2026-12-27T14:00:00.000Z'), realMsRemainder: 0, paused: false } }
      : {}),
    ...(schemaVersion >= 7
      ? { playerCharacters: { schemaVersion: 1, characters: [] }, activePlayerCharacterId: null }
      : {}),
    ...(schemaVersion >= 8 ? { worldSystems: structuredClone(defaultWorldSystems) } : {})
  };
}

function setSyncedTownClock(save, townInstant) {
  const at = new Date(townInstant);
  save.worldClock = {
    schemaVersion: 2,
    worldTimeMs: at.getTime(),
    realMsRemainder: 0,
    paused: false,
    serverSyncAt: at.toISOString()
  };
  return save;
}

function starterPlayerSave(townInstant = "2026-12-27T14:00:00.000Z") {
  const save = playerSave(8);
  save.inventory = { schemaVersion: 1, items: {}, harvestedNodes: [] };
  return setSyncedTownClock(save, townInstant);
}

function fakeDatabase(responses) {
  const statements = [];
  const sql = (strings, ...values) => {
    const text = Array.from(strings).join("?");
    statements.push({ text, values });
    return Promise.resolve(responses.shift() ?? []);
  };
  sql.transaction = async (queries) => Promise.all(queries);
  return {
    statements,
    createSql: (url) => {
      assert.equal(url, env.DATABASE_URL);
      return sql;
    }
  };
}

function request(method, body, token = "signed-token", path = "/api/player-save") {
  return new Request("https://worker.example" + path, {
    method,
    headers: {
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

test("server daily-board claims require verified same-day gameplay actions and grant one fixed reward once", () => {
  const at = new Date("2026-12-27T14:00:00.000Z");
  const initial = starterPlayerSave(at.toISOString());
  const action = addNexusDailyActivityAction(
    initial, "daily-board", "greet-resident", "greet-action-001", "npc_mira", "2026-12-27", at
  );
  assert.equal(action.ok, true);
  assert.equal(action.progress, 1);
  assert.equal(action.goal, 1);
  const granted = addNexusDailyRewardClaim(
    action.document, "daily-board", "daily-2026-12-27-greet-resident", new Date("2026-12-27T14:00:02.000Z")
  );
  assert.equal(granted.ok, true);
  assert.deepEqual(granted.reward, { itemId: "petal", amount: 1 });
  assert.equal(granted.document.inventory.items.petal, 1);
  assert.ok(granted.document.inventory.harvestedNodes.includes(
    "nexus-daily-action:2026-12-27:daily-board:greet-resident:npc_mira"
  ));
  assert.ok(granted.document.inventory.harvestedNodes.includes(
    "nexus-daily-reward:2026-12-27:daily-board:greet-resident"
  ));
  const duplicate = addNexusDailyRewardClaim(
    granted.document, "daily-board", "daily-2026-12-27-greet-resident", new Date("2026-12-27T14:00:03.000Z")
  );
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.code, "DAILY_REWARD_ALREADY_CLAIMED");
  assert.equal(granted.document.inventory.items.petal, 1);
});

test("server daily rewards reject incomplete action ledgers, stale dates and invalid claim kinds", () => {
  const at = new Date("2026-12-27T14:00:00.000Z");
  const save = starterPlayerSave(at.toISOString());
  const oneStroll = addNexusDailyActivityAction(
    save, "daily-board", "stroll", "walk-step-001", undefined, "2026-12-27", at
  );
  assert.equal(oneStroll.ok, true);
  const incomplete = addNexusDailyRewardClaim(
    oneStroll.document, "daily-board", "daily-2026-12-27-stroll", new Date("2026-12-27T14:00:02.000Z")
  );
  assert.equal(incomplete.code, "DAILY_MISSION_NOT_COMPLETED");

  const stale = addNexusDailyRewardClaim(
    oneStroll.document, "daily-board", "daily-2026-12-28-stroll", new Date("2026-12-27T14:00:02.000Z")
  );
  assert.equal(stale.code, "INVALID_DAILY_REWARD_CLAIM");

  const invalidKind = addNexusDailyRewardClaim(
    oneStroll.document, "client-supplied", "daily-2026-12-27-greet-resident", at
  );
  assert.equal(invalidKind.code, "INVALID_DAILY_REWARD_CLAIM");
});

test("server World Life rewards require three distinct resident actions and are claimable once", () => {
  const at = new Date("2026-12-27T14:00:00.000Z");
  let save = starterPlayerSave(at.toISOString());
  for (const [index, residentId] of ["npc_mira", "npc_pip", "npc_fern"].entries()) {
    const action = addNexusDailyActivityAction(
      save, "world-life", "greet-resident", "resident-greeting-" + index, residentId,
      "2026-12-27", new Date(at.getTime() + index * 1_000)
    );
    assert.equal(action.ok, true);
    save = action.document;
  }
  const claimed = addNexusDailyRewardClaim(
    save, "world-life", "daily-residents", new Date("2026-12-27T14:00:04.000Z")
  );
  assert.equal(claimed.ok, true);
  assert.deepEqual(claimed.reward, { itemId: "petal", amount: 2 });
  assert.equal(claimed.document.inventory.items.petal, 2);
  const duplicate = addNexusDailyRewardClaim(
    claimed.document, "world-life", "daily-residents", new Date("2026-12-27T14:00:05.000Z")
  );
  assert.equal(duplicate.code, "DAILY_REWARD_ALREADY_CLAIMED");
});

test("server daily claims reject a full inventory without recording a reward marker", () => {
  const at = new Date("2026-12-27T14:00:00.000Z");
  const start = starterPlayerSave(at.toISOString());
  const action = addNexusDailyActivityAction(
    start, "daily-board", "greet-resident", "greet-full-bag", "npc_mira", "2026-12-27", at
  );
  assert.equal(action.ok, true);
  const save = structuredClone(action.document);
  save.inventory.items = { wood: 396, leaf: 396, petal: 396, seed: 396, thread: 396, glass_bead: 396 };
  const result = addNexusDailyRewardClaim(
    save, "daily-board", "daily-2026-12-27-greet-resident", new Date("2026-12-27T14:00:02.000Z")
  );
  assert.equal(result.code, "INVENTORY_FULL");
  assert.equal(save.inventory.harvestedNodes.some((item) => item.startsWith("nexus-daily-reward:")), false);
});

test("server daily action ledger deduplicates targets, caps progress and refuses a forged town date", () => {
  const at = new Date("2026-12-27T14:00:00.000Z");
  const start = starterPlayerSave(at.toISOString());
  const first = addNexusDailyActivityAction(
    start, "daily-board", "visit-districts", "district-visit-001", "market-street", "2026-12-27", at
  );
  assert.equal(first.ok, true);
  assert.equal(first.progress, 1);
  const duplicateTarget = addNexusDailyActivityAction(
    first.document, "daily-board", "visit-districts", "district-visit-002", "market-street",
    "2026-12-27", new Date(at.getTime() + 1_000)
  );
  assert.equal(duplicateTarget.ok, true);
  assert.equal(duplicateTarget.alreadyRecorded, true);
  assert.equal(duplicateTarget.progress, 1);
  const secondDistrict = addNexusDailyActivityAction(
    first.document, "daily-board", "visit-districts", "district-visit-003", "meadow-homes",
    "2026-12-27", new Date(at.getTime() + 2_000)
  );
  assert.equal(secondDistrict.ok, true);
  assert.equal(secondDistrict.progress, 2);
  const capped = addNexusDailyActivityAction(
    secondDistrict.document, "daily-board", "visit-districts", "district-visit-004", "whispering-woods",
    "2026-12-27", new Date(at.getTime() + 3_000)
  );
  assert.equal(capped.alreadyRecorded, true);
  assert.equal(capped.progress, 2);
  const wrongDate = addNexusDailyActivityAction(
    secondDistrict.document, "daily-board", "visit-districts", "district-visit-005", "whispering-woods",
    "2026-12-28", new Date(at.getTime() + 4_000)
  );
  assert.equal(wrongDate.code, "TOWN_DATE_CONFLICT");
  const unknownDistrict = addNexusDailyActivityAction(
    secondDistrict.document, "daily-board", "visit-districts", "district-visit-006", "unknown-place",
    "2026-12-27", new Date(at.getTime() + 4_000)
  );
  assert.equal(unknownDistrict.code, "INVALID_DAILY_ACTIVITY_ACTION");
});

test("daily activity endpoint verifies account, version and the authoritative town date", async () => {
  const at = new Date("2026-12-27T14:00:00.000Z");
  const save = starterPlayerSave(at.toISOString());
  const database = fakeDatabase([
    [{ document: save, version: 4 }],
    [{ version: 5, updated_at: "2026-12-27T14:00:01.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 4,
    progressKind: "daily-board",
    activityId: "greet-resident",
    actionId: "api-greeting-001",
    targetId: "npc_mira",
    townDate: "2026-12-27"
  }, "signed-token", "/api/player-save/daily-activity"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => new Date("2026-12-27T14:00:01.000Z")
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.version, 5);
  assert.equal(payload.progress, 1);
  assert.equal(payload.goal, 1);
  assert.ok(payload.save.inventory.harvestedNodes.includes(
    "nexus-daily-action:2026-12-27:daily-board:greet-resident:npc_mira"
  ));
  assert.match(database.statements[1].text, /WHERE owner_id = \? AND version = \?/);

  const staleDatabase = fakeDatabase([[{ document: payload.save, version: 5 }]]);
  const stale = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 5,
    progressKind: "daily-board",
    activityId: "greet-resident",
    actionId: "api-greeting-002",
    targetId: "npc_pip",
    townDate: "2026-12-28"
  }, "signed-token", "/api/player-save/daily-activity"), env, {
    verifyToken: signedIn,
    createSql: staleDatabase.createSql,
    now: () => new Date("2026-12-27T14:00:02.000Z")
  });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).code, "TOWN_DATE_CONFLICT");
  assert.equal(staleDatabase.statements.length, 1);
});

test("daily activity endpoint rejects unauthenticated and malformed actions before SQL", async () => {
  const unauthenticated = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 4, progressKind: "daily-board", activityId: "greet-resident",
    actionId: "action-001", targetId: "npc_mira", townDate: "2026-12-27"
  }, null, "/api/player-save/daily-activity"), env, {
    createSql: () => { throw new Error("Database must not be opened without a session."); }
  });
  assert.equal(unauthenticated.status, 401);
  const database = fakeDatabase([]);
  const invalid = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 4, progressKind: "daily-board", activityId: "admin-reward",
    actionId: "action-001", targetId: "npc_mira", townDate: "2026-12-27"
  }, "signed-token", "/api/player-save/daily-activity"), env, {
    verifyToken: signedIn, createSql: database.createSql
  });
  assert.equal(invalid.status, 400);
  assert.equal(database.statements.length, 0);
});

test("daily reward endpoint authenticates, checks version and reads only server-recorded actions", async () => {
  const at = new Date("2026-12-27T14:00:00.000Z");
  const start = starterPlayerSave(at.toISOString());
  const action = addNexusDailyActivityAction(
    start, "daily-board", "greet-resident", "api-greeting-001", "npc_mira", "2026-12-27", at
  );
  assert.equal(action.ok, true);
  const database = fakeDatabase([
    [{ document: action.document, version: 7 }],
    [{ version: 8, updated_at: "2026-12-27T14:00:02.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(
    request("POST", {
      expectedVersion: 7, progressKind: "daily-board", missionId: "daily-2026-12-27-greet-resident"
    }, "signed-token", "/api/player-save/daily-reward"),
    env,
    { verifyToken: signedIn, createSql: database.createSql, now: () => new Date("2026-12-27T14:00:02.000Z") }
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.version, 8);
  assert.deepEqual(body.reward, { itemId: "petal", amount: 1 });
  assert.equal(body.save.inventory.items.petal, 1);
  assert.equal(database.statements.length, 2);
  assert.match(database.statements[1].text, /WHERE owner_id = \? AND version = \?/);
});

test("daily reward endpoint rejects missing sessions and malformed claim bodies", async () => {
  const unauthenticated = await handlePlayerSaveApi(
    request("POST", { expectedVersion: 7, progressKind: "daily-board", missionId: "daily-2026-12-27-greet-resident" }, null, "/api/player-save/daily-reward"),
    env,
    { createSql: () => { throw new Error("Database must not be opened without a session."); } }
  );
  assert.equal(unauthenticated.status, 401);
  const database = fakeDatabase([]);
  const invalid = await handlePlayerSaveApi(
    request("POST", { expectedVersion: 7, progressKind: "other", missionId: "arbitrary" }, "signed-token", "/api/player-save/daily-reward"),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );
  assert.equal(invalid.status, 400);
  assert.equal(database.statements.length, 0);
});

test("v8 Museum layouts allow canonical Curio pedestal placements only", () => {
  const valid = playerSave(8);
  valid.worldSystems.museumGalleryLayouts = [{
    schemaVersion: 1,
    source: "astrix-bot-museum",
    accountLinkId: "abcdef0123456789abcdef01",
    snapshotId: "snapshot-test-0001",
    updatedAt: "2026-12-29T03:00:00.000Z",
    placements: [{
      canonicalId: "ASTRIX:CUR-001",
      galleryId: "starbound-atlas",
      pedestalIndex: 0,
      placedAt: "2026-12-29T03:00:00.000Z",
      snapshotId: "snapshot-test-0001"
    }]
  }];
  assert.equal(validatePlayerSaveDocument(valid).ok, true);

  const forgedItem = structuredClone(valid);
  forgedItem.worldSystems.museumGalleryLayouts[0].placements[0].canonicalId = "HSR:CHAR:robin";
  assert.equal(validatePlayerSaveDocument(forgedItem).ok, false);

  const duplicateSlot = structuredClone(valid);
  duplicateSlot.worldSystems.museumGalleryLayouts[0].placements.push({
    ...duplicateSlot.worldSystems.museumGalleryLayouts[0].placements[0],
    canonicalId: "ASTRIX:CUR-002"
  });
  assert.equal(validatePlayerSaveDocument(duplicateSlot).ok, false);

  const duplicateAccount = structuredClone(valid);
  duplicateAccount.worldSystems.museumGalleryLayouts.push(
    structuredClone(duplicateAccount.worldSystems.museumGalleryLayouts[0])
  );
  assert.equal(validatePlayerSaveDocument(duplicateAccount).ok, false);
});

test("v8 Worldseed accepts only canonical six-plot gardens and authentic hybrid ancestry", () => {
  const valid = playerSave(8);
  const garden = valid.worldSystems.worldseedGarden;

  const missingStarter = structuredClone(valid);
  missingStarter.worldSystems.worldseedGarden.unlockedSpecies = ["lumen-petal"];
  assert.equal(validatePlayerSaveDocument(missingStarter).ok, false);

  const noncanonicalDate = structuredClone(valid);
  noncanonicalDate.worldSystems.worldseedGarden.plots["worldseed-bed-01"] = {
    id: "worldseed-bed-01",
    speciesId: "lumen-petal",
    plantedAt: "2026-12-29T03:00:00Z",
    lastWateredAt: "2026-12-29T03:00:00Z",
    growthMinutesAccrued: 0
  };
  assert.equal(validatePlayerSaveDocument(noncanonicalDate).ok, false);

  const forgedHybrid = structuredClone(valid);
  forgedHybrid.worldSystems.worldseedGarden.unlockedSpecies.push("aurora-bloom");
  forgedHybrid.worldSystems.worldseedGarden.plots["worldseed-bed-01"] = {
    id: "worldseed-bed-01",
    speciesId: "aurora-bloom",
    plantedAt: "2026-12-29T03:00:00.000Z",
    lastWateredAt: "2026-12-29T03:00:00.000Z",
    growthMinutesAccrued: 0,
    hybridParents: ["moon-bloom", "glass-daisy"]
  };
  assert.equal(validatePlayerSaveDocument(forgedHybrid).ok, false);

  const validHybrid = structuredClone(valid);
  validHybrid.worldSystems.worldseedGarden.unlockedSpecies.push("aurora-bloom");
  validHybrid.worldSystems.worldseedGarden.plots["worldseed-bed-01"] = {
    id: "worldseed-bed-01",
    speciesId: "aurora-bloom",
    plantedAt: "2026-12-29T03:00:00.000Z",
    lastWateredAt: "2026-12-29T03:00:00.000Z",
    growthMinutesAccrued: 0,
    hybridParents: ["lumen-petal", "moon-bloom"]
  };
  assert.equal(validatePlayerSaveDocument(validHybrid).ok, true);

  const invalidJournal = structuredClone(valid);
  invalidJournal.worldSystems.worldseedJournal = [{
    speciesId: "moon-bloom", harvestedAt: "2026-12-29T03:00:00Z", count: 1
  }];
  assert.equal(validatePlayerSaveDocument(invalidJournal).ok, false);
  assert.equal(Object.keys(garden.plots).length, 6);
});

test("v8 Player Save requires a bounded, canonical Friend Adventure v4 ledger", () => {
  const valid = playerSave(8);
  assert.equal(validatePlayerSaveDocument(valid).ok, true);

  const oldInnerSchema = structuredClone(valid);
  oldInnerSchema.friendAdventure = {
    schemaVersion: 3, seeds: 8, activeQuest: null, completedQuestIds: [],
    friendship: {}, repliesUsed: {}, giftsGiven: 0
  };
  assert.equal(validatePlayerSaveDocument(oldInnerSchema).ok, false);

  const validTownDate = structuredClone(valid);
  validTownDate.friendAdventure.dailyInteractions.townDate = "2026-12-29";
  validTownDate.friendAdventure.dailyInteractions.repliesUsed = { npc_mira: ["listen"] };
  validTownDate.friendAdventure.dailyInteractions.giftedFriendIds = ["npc_mira"];
  assert.equal(validatePlayerSaveDocument(validTownDate).ok, true);

  const invalidDate = structuredClone(valid);
  invalidDate.friendAdventure.dailyInteractions.townDate = "2026-02-30";
  assert.equal(validatePlayerSaveDocument(invalidDate).ok, false);

  const invalidReply = structuredClone(valid);
  invalidReply.friendAdventure.dailyInteractions.repliesUsed = { npc_mira: ["listen", "admin"] };
  assert.equal(validatePlayerSaveDocument(invalidReply).ok, false);

  const duplicateGift = structuredClone(valid);
  duplicateGift.friendAdventure.dailyInteractions.giftedFriendIds = ["npc_mira", "npc_mira"];
  assert.equal(validatePlayerSaveDocument(duplicateGift).ok, false);

  const invalidBond = structuredClone(valid);
  invalidBond.friendAdventure.friendship = { npc_mira: 21 };
  assert.equal(validatePlayerSaveDocument(invalidBond).ok, false);
});

test("validates legacy v2-v7 and complete v8 Player Save documents", () => {
  assert.equal(validatePlayerSaveDocument(playerSave(2)).ok, true);
  assert.equal(validatePlayerSaveDocument(playerSave(3)).ok, true);
  assert.equal(validatePlayerSaveDocument(playerSave(4)).ok, true);
  assert.equal(validatePlayerSaveDocument(playerSave(5)).ok, true);
  assert.equal(validatePlayerSaveDocument(playerSave(6)).ok, true);
  assert.equal(validatePlayerSaveDocument(playerSave(7)).ok, true);
  assert.equal(validatePlayerSaveDocument(playerSave(8)).ok, true);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(8), worldSystems: undefined }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(8), worldSystems: { ...defaultWorldSystems, worldseedGarden: { ...defaultWorldSystems.worldseedGarden, plots: { 'unknown-bed': { id: 'unknown-bed', speciesId: null, plantedAt: null, lastWateredAt: null, growthMinutesAccrued: 0 } } } } }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(8), worldSystems: { ...defaultWorldSystems, creatorStudio: { schemaVersion: 1, photos: [], albums: [{ id: 'album-001', title: 'Forged', assetIds: ['missing'], createdAt: '2026-12-28T00:00:00.000Z', visibility: 'private' }], clips: [], lookbooks: [] } } }).ok, false);

  const activityMission = (id, activityId, goal, distinctTargets = false) => ({
    id, activityId, goal, ...(distinctTargets ? { distinctTargets: true } : {}),
    progress: 0, completedActionIds: [], countedTargetIds: [], completed: false
  });
  const dailyBoardProgress = {
    schemaVersion: 1, townDate: "2026-12-29",
    missions: [
      { ...activityMission("daily-2026-12-29-greet-resident", "greet-resident", 1), targetId: "npc_mira" },
      { ...activityMission("daily-2026-12-29-festival-bloomlight", "attend-festival", 1), eventId: "bloomlight" }
    ]
  };
  const worldLifeProgress = {
    schemaVersion: 1, townDate: "2026-12-29",
    missions: [
      activityMission("daily-residents", "greet-resident", 3, true),
      activityMission("daily-stroll", "stroll-together", 10),
      activityMission("daily-shops", "browse-shops", 2, true),
      activityMission("daily-discoveries", "hidden-object-hunt", 3, true)
    ]
  };
  const splitLedgers = {
    ...defaultWorldSystems,
    schemaVersion: 2,
    activityProgress: dailyBoardProgress,
    worldLifeProgress,
    legacyActivityProgress: null
  };
  assert.equal(validatePlayerSaveDocument({ ...playerSave(8), worldSystems: splitLedgers }).ok, true);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(8),
    worldSystems: { ...splitLedgers, activityProgress: worldLifeProgress, worldLifeProgress: null }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(8),
    worldSystems: { ...splitLedgers, worldLifeProgress: dailyBoardProgress }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(7), playerCharacters: undefined }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(7), activePlayerCharacterId: 'player_character_ffffffffffffffff' }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(7), playerCharacters: { schemaVersion: 1, characters: [{ id: 'npc_mira' }] } }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(5), farm: undefined }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(5), farm: { schemaVersion: 1, planters: { invalid: {} } } }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(6), worldClock: undefined }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(6), worldClock: { schemaVersion: 1, worldTimeMs: 0, realMsRemainder: 1000, paused: false } }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(6), worldClock: { schemaVersion: 1, worldTimeMs: 0, realMsRemainder: 0, paused: false, inject: true } }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(), estate: undefined }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(),
    estate: { schemaVersion: 1, coins: -1, ownedPlots: [], buildings: [] }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(),
    estate: { schemaVersion: 1, coins: 100, ownedPlots: ["lot-northwest"], buildings: [
      { plotId: "lot-northwest", style: "observatory", builtAt: "2026-12-23T00:00:00.000Z" }
    ] }
  }).ok, true);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(),
    estate: { schemaVersion: 1, coins: 100, ownedPlots: [], buildings: [
      { plotId: "lot-northwest", style: "observatory", builtAt: "2026-12-23T00:00:00.000Z" }
    ] }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(),
    inventory: { schemaVersion: 1, items: { hacked_item: 1 }, harvestedNodes: [] }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(),
    inventory: { schemaVersion: 1, items: { wood: 100 }, harvestedNodes: [] }
  }).ok, true);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(),
    inventory: { schemaVersion: 1, items: { wood: 2377 }, harvestedNodes: [] }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(),
    inventory: { schemaVersion: 1, items: { wood: 2376, leaf: 1 }, harvestedNodes: [] }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...playerSave(),
    inventory: { schemaVersion: 1, items: {}, harvestedNodes: ["duplicate", "duplicate"] }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({ ...playerSave(), updatedAt: "not-a-date" }).ok, false);
});


test("validates player-owned characters, strict appearance data and the active character reference", () => {
  const character = {
    schemaVersion: 1,
    id: "player_character_0001020304050607",
    name: "May",
    bio: "A quiet cloud fox.",
    concept: "A gentle cloud fox who likes tea.",
    appearance: {
      bodyBase: "petite",
      palette: { skin: 0xf1c6a5, hair: 0x9a80b4, outfit: 0x77b89a, trim: 0xf3d59a, accent: 0x8b79b5 },
      style: { hair: 12, outfit: 5, accessory: 9, eye: 3, head: 7 }
    },
    personality: { traits: ["gentle"], hobbies: ["tea"], likes: ["gardens"], dislikes: [] },
    background: "",
    greeting: ""
  };
  const save = playerSave(7);
  save.playerCharacters.characters = [character];
  save.activePlayerCharacterId = character.id;
  assert.equal(validatePlayerSaveDocument(save).ok, true);

  assert.equal(validatePlayerSaveDocument({
    ...save,
    playerCharacters: { schemaVersion: 1, characters: [character, character] }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...save,
    playerCharacters: { schemaVersion: 1, characters: [{ ...character, appearance: {
      ...character.appearance, style: { ...character.appearance.style, hair: 16 }
    } }] }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...save,
    playerCharacters: { schemaVersion: 1, characters: [{ ...character, concept: "<script>hi</script>" }] }
  }).ok, false);
  assert.equal(validatePlayerSaveDocument({
    ...save,
    playerCharacters: { schemaVersion: 1, characters: [character, character, character, character] }
  }).ok, false);
});

test("rejects unsupported authentication and missing configuration without accessing the database", async () => {
  const noToken = await handlePlayerSaveApi(request("GET", undefined, null), env);
  assert.equal(noToken.status, 401);
  assert.equal((await noToken.json()).code, "AUTH_REQUIRED");

  const noConfig = await handlePlayerSaveApi(request("GET"), {});
  assert.equal(noConfig.status, 503);
  assert.equal((await noConfig.json()).code, "PLAYER_SAVE_NOT_CONFIGURED");

  const invalidToken = await handlePlayerSaveApi(request("GET"), env, {
    verifyToken: async () => null
  });
  assert.equal(invalidToken.status, 401);
  assert.equal((await invalidToken.json()).code, "INVALID_SESSION");
});

test("returns no save for a new account and only queries with its verified subject", async () => {
  const database = fakeDatabase([[]]);
  const response = await handlePlayerSaveApi(request("GET"), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { save: null, version: 0, updatedAt: null });
  assert.equal(database.statements.length, 1);
  assert.match(database.statements[0].text, /FROM pocket_player_saves WHERE owner_id = \?/);
  assert.deepEqual(database.statements[0].values, ["verified-user-42"]);
});

test("reads an account's private player save without exposing other account rows", async () => {
  const document = playerSave();
  const database = fakeDatabase([[{
    document,
    version: 7,
    updated_at: "2026-12-23T01:00:00.000Z"
  }]]);
  const response = await handlePlayerSaveApi(request("GET"), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    save: document,
    version: 7,
    updatedAt: "2026-12-23T01:00:00.000Z"
  });
  assert.deepEqual(database.statements[0].values, ["verified-user-42"]);
});

test("creates only a server-default first save under the verified user and ignores a spoofed owner id", async () => {
  const initialSave = starterPlayerSave();
  const database = fakeDatabase([[{
    version: 1,
    updated_at: "2026-12-23T01:00:00.000Z"
  }]]);
  const response = await handlePlayerSaveApi(request("PUT", {
    ownerId: "attacker-controlled-account",
    expectedVersion: 0,
    document: initialSave
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });

  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), {
    ok: true,
    version: 1,
    updatedAt: "2026-12-23T01:00:00.000Z"
  });
  assert.equal(database.statements.length, 1);
  const write = database.statements[0];
  assert.ok(write.text.includes("INSERT INTO pocket_player_saves"));
  assert.ok(write.text.includes("ON CONFLICT (owner_id) DO NOTHING"));
  assert.deepEqual(write.values, [
    "verified-user-42",
    JSON.stringify(initialSave)
  ]);
  assert.ok(!write.values.includes("attacker-controlled-account"));
});

test("rejects a first cloud save that tries to mint offline coins, land or inventory", async () => {
  const forged = playerSave();
  forged.estate.coins = 2_000_000_000;
  forged.estate.ownedPlots = ["lot-northwest"];
  const database = fakeDatabase([]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 0,
    document: forged
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "PLAYER_SAVE_INITIAL_ECONOMY_MISMATCH");
  assert.equal(database.statements.length, 0);
});

test("updates with optimistic concurrency and reports stale-device conflicts", async () => {
  const updatedDatabase = fakeDatabase([[
    { document: playerSave(), version: 7 }
  ], [{
    version: 8,
    updated_at: "2026-12-23T02:00:00.000Z"
  }]]);
  const updated = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 7,
    document: playerSave()
  }), env, {
    verifyToken: signedIn,
    createSql: updatedDatabase.createSql
  });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).version, 8);
  assert.equal(updatedDatabase.statements.length, 2);
  assert.ok(updatedDatabase.statements[1].text.includes('UPDATE pocket_player_saves SET document'));
  assert.deepEqual(updatedDatabase.statements[1].values, [
    JSON.stringify(playerSave()),
    "verified-user-42",
    7
  ]);

  const conflictDatabase = fakeDatabase([[
    { document: playerSave(), version: 7 }
  ], [], [{ version: 9, updated_at: "2026-12-23T03:00:00.000Z" }]]);
  const conflict = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 7,
    document: playerSave()
  }), env, {
    verifyToken: signedIn,
    createSql: conflictDatabase.createSql
  });
  assert.equal(conflict.status, 409);
  assert.deepEqual(await conflict.json(), {
    error: "A newer player save already exists. Load it before saving again.",
    code: "VERSION_CONFLICT",
    currentVersion: 9
  });
  assert.equal(conflictDatabase.statements.length, 3);
});

test("first v8 cloud save rejects imported offline NPC rapport before it can mint a bond", async () => {
  const document = starterPlayerSave("2026-12-30T00:00:00.000Z");
  document.npcChat.conversations.npc_mira = {
    rapport: 11,
    messages: [],
    likes: ["mint tea"],
    intents: [],
    hangouts: [],
    sharedMoments: ["tea-date"]
  };
  const database = fakeDatabase([]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 0, document
  }), env, { verifyToken: signedIn, createSql: database.createSql });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "PLAYER_SAVE_INITIAL_SOCIAL_MISMATCH");
  assert.equal(database.statements.length, 0);
  assert.equal(document.friendAdventure.friendship.npc_mira, undefined);
  assert.equal(document.npcChat.conversations.npc_mira.rapport, 11);
});


test("does not overwrite an existing save when two devices race to create version zero", async () => {
  const initialSave = starterPlayerSave();
  const database = fakeDatabase([[], [{
    version: 1,
    updated_at: "2026-12-23T03:30:00.000Z"
  }]]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 0,
    document: initialSave
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });

  assert.equal(response.status, 409);
  assert.equal((await response.json()).currentVersion, 1);
  assert.equal(database.statements.length, 2);
  assert.ok(database.statements[0].text.includes("ON CONFLICT (owner_id) DO NOTHING"));
  assert.deepEqual(database.statements[0].values, ["verified-user-42", JSON.stringify(initialSave)]);
  assert.deepEqual(database.statements[1].values, ["verified-user-42"]);
});

test("does not recreate a cloud save deleted after the client last synchronized", async () => {
  const database = fakeDatabase([[]]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 12,
    document: playerSave()
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });

  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), {
    error: "A newer player save already exists. Load it before saving again.",
    code: "VERSION_CONFLICT",
    currentVersion: 0
  });
  assert.equal(database.statements.length, 1);
  assert.ok(database.statements[0].text.includes("SELECT document, version FROM pocket_player_saves"));
});

test("rejects bad versions, malformed data and oversized save documents before SQL writes", async () => {
  const database = fakeDatabase([]);
  const invalidVersion = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: -1,
    document: playerSave()
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(invalidVersion.status, 400);
  assert.equal((await invalidVersion.json()).code, "INVALID_VERSION");

  const invalidSave = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 0,
    document: { ...playerSave(), inventory: { schemaVersion: 1, items: { wood: 0 }, harvestedNodes: [] } }
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(invalidSave.status, 400);
  assert.equal((await invalidSave.json()).code, "INVALID_PLAYER_SAVE");

  const tooBig = playerSave();
  tooBig.profile = { displayName: "x".repeat(MAX_PLAYER_SAVE_BYTES) };
  assert.equal(validatePlayerSaveDocument(tooBig).ok, false);
  assert.equal(database.statements.length, 0);
});

test("cancels oversized streamed player-save bodies before SQL is reached", async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(MAX_PLAYER_SAVE_BYTES + 8192));
    },
    cancel() { cancelled = true; }
  });
  const oversized = new Request("https://worker.example/api/player-save", {
    method: "PUT",
    headers: { authorization: "Bearer signed-token", "content-type": "application/json" },
    body: stream,
    duplex: "half"
  });
  const database = fakeDatabase([]);
  const response = await handlePlayerSaveApi(oversized, env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 413);
  assert.equal((await response.json()).code, "SAVE_TOO_LARGE");
  assert.equal(cancelled, true);
  assert.equal(database.statements.length, 0);
});

test("limits methods and malformed HTTP request bodies", async () => {
  const database = fakeDatabase([]);
  const method = await handlePlayerSaveApi(request("POST", {}), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(method.status, 405);

  const badJson = new Request("https://worker.example/api/player-save", {
    method: "PUT",
    headers: { authorization: "Bearer signed-token", "content-type": "application/json" },
    body: "{bad-json"
  });
  const malformed = await handlePlayerSaveApi(badJson, env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).code, "INVALID_JSON");
  assert.equal(database.statements.length, 0);
});


test("authorizes online land purchases from the server-owned estate balance", async () => {
  const before = playerSave();
  const database = fakeDatabase([[
    { document: before, version: 1 }
  ], [{
    version: 2,
    updated_at: "2026-12-24T05:00:00.000Z"
  }]]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { action: "buy-plot", plotId: "lot-northwest" },
    coins: 999999999,
    ownerId: "attacker-controlled-account"
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => new Date("2026-12-24T05:00:00.000Z")
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.version, 2);
  assert.equal(payload.save.estate.coins, 1950);
  assert.deepEqual(payload.save.estate.ownedPlots, ["lot-northwest"]);
  assert.equal(payload.save.estate.buildings.length, 0);
  assert.equal(database.statements.length, 2);
  assert.deepEqual(database.statements[0].values, ["verified-user-42"]);
  assert.deepEqual(database.statements[1].values.slice(1), ["verified-user-42", 1]);
  assert.ok(database.statements[1].text.includes("WHERE owner_id = ? AND version = ?"));
});

test("requires owned land and applies material prices and inventory limits on the server", async () => {
  const before = playerSave();
  before.estate.ownedPlots = ["lot-northwest"];
  const database = fakeDatabase([[
    { document: before, version: 4 }
  ], [{
    version: 5,
    updated_at: "2026-12-24T05:01:00.000Z"
  }]]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 4,
    action: { action: "buy-material", plotId: "lot-northwest", materialId: "wood", packs: 2 }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => new Date("2026-12-24T05:01:00.000Z")
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.save.estate.coins, 2384);
  assert.equal(payload.save.inventory.items.wood, 23);
  assert.equal(payload.save.inventory.items.leaf, 2);

  const noLand = playerSave();
  const noLandDatabase = fakeDatabase([[{ document: noLand, version: 1 }]]);
  const denied = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { action: "buy-material", plotId: "lot-northwest", materialId: "wood", packs: 1 }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: noLandDatabase.createSql
  });
  assert.equal(denied.status, 409);
  assert.equal((await denied.json()).code, "LAND_NOT_OWNED");
  assert.equal(noLandDatabase.statements.length, 1);
});

test("builds a house by consuming server-held materials exactly once", async () => {
  const before = playerSave();
  before.estate.ownedPlots = ["lot-southwest"];
  before.inventory.items = { wood: 40, leaf: 10, thread: 5, glass_bead: 5 };
  const database = fakeDatabase([[
    { document: before, version: 9 }
  ], [{
    version: 10,
    updated_at: "2026-12-24T05:02:00.000Z"
  }]]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 9,
    action: { action: "build-house", plotId: "lot-southwest", style: "observatory" }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => new Date("2026-12-24T05:02:00.000Z")
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.save.estate.buildings.length, 1);
  assert.deepEqual(payload.save.estate.buildings[0], {
    plotId: "lot-southwest",
    style: "observatory",
    builtAt: "2026-12-24T05:02:00.000Z"
  });
  assert.deepEqual(payload.save.inventory.items, {});
});

test("rejects v3, missing saves, and stale versions before applying an online estate action", async () => {
  const missingDatabase = fakeDatabase([[]]);
  const missing = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { action: "buy-plot", plotId: "lot-northwest" }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: missingDatabase.createSql
  });
  assert.equal(missing.status, 409);
  assert.equal((await missing.json()).code, "PLAYER_SAVE_NOT_FOUND");

  const legacyDatabase = fakeDatabase([[
    { document: playerSave(3), version: 3 }
  ]]);
  const legacy = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 3,
    action: { action: "buy-plot", plotId: "lot-northwest" }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: legacyDatabase.createSql
  });
  assert.equal(legacy.status, 409);
  assert.equal((await legacy.json()).code, "PLAYER_SAVE_UPGRADE_REQUIRED");

  const staleDatabase = fakeDatabase([[
    { document: playerSave(), version: 8 }
  ]]);
  const stale = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 7,
    action: { action: "buy-plot", plotId: "lot-northwest" }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: staleDatabase.createSql
  });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).currentVersion, 8);
  assert.equal(staleDatabase.statements.length, 1);
});

test("uses a compare-and-swap version guard when two devices purchase at once", async () => {
  const database = fakeDatabase([
    [{ document: playerSave(), version: 1 }],
    [],
    [{ version: 2 }]
  ]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { action: "buy-plot", plotId: "lot-northwest" }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 409);
  const conflictPayload = await response.json();
  assert.equal(conflictPayload.code, "VERSION_CONFLICT");
  assert.equal(conflictPayload.currentVersion, 2);
  assert.equal(database.statements.length, 3);
  assert.deepEqual(database.statements[1].values.slice(1), ["verified-user-42", 1]);
  assert.deepEqual(database.statements[2].values, ["verified-user-42"]);
});


test("generic v7 uploads cannot change server-managed estate, inventory or farm", async () => {
  const current = playerSave();
  const forged = playerSave();
  forged.estate.coins = 2_000_000_000;
  forged.estate.ownedPlots = ["lot-northwest"];
  forged.inventory.items.wood = 99;
  const database = fakeDatabase([[
    { document: current, version: 5 }
  ]]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 5,
    document: forged
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "PLAYER_SAVE_ECONOMY_SERVER_MANAGED");
  assert.equal(database.statements.length, 1);
});



test("allows v7-to-v8 world-life migration while preserving all server-managed fields", async () => {
  const legacy = playerSave(7);
  legacy.inventory.items.wood = 27;
  legacy.estate.coins = 1780;
  const migrated = {
    ...legacy,
    schemaVersion: 8,
    friendAdventure: {
      schemaVersion: 4,
      seeds: legacy.friendAdventure.seeds,
      activeQuest: null,
      completedQuestIds: [],
      friendship: {},
      repliesUsed: {},
      giftsGiven: 0,
      dailyInteractions: { townDate: null, repliesUsed: {}, giftedFriendIds: [] }
    },
    worldSystems: structuredClone(defaultWorldSystems)
  };
  migrated.worldSystems.activityProgress = {
    schemaVersion: 1,
    townDate: "2026-12-29",
    missions: [{
      id: "daily-residents",
      activityId: "greet-resident",
      goal: 3,
      distinctTargets: true,
      progress: 1,
      completedActionIds: ["greet:2026-12-29:npc-pip"],
      countedTargetIds: ["npc-pip"],
      completed: false
    }]
  };
  const database = fakeDatabase([
    [{ document: legacy, version: 14 }],
    [{ version: 15, updated_at: "2026-12-29T00:00:00.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 14, document: migrated
  }), env, { verifyToken: signedIn, createSql: database.createSql });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).version, 15);
  assert.equal(database.statements.length, 2);
});

test("v8 generic writes cannot alter economy or the authoritative WorldClock", async () => {
  const current = playerSave(8);
  const forgedEconomy = playerSave(8);
  forgedEconomy.estate.coins += 1000;
  const forgedClock = playerSave(8);
  forgedClock.worldClock.worldTimeMs += 60_000;
  const forgedSkills = playerSave(8);
  forgedSkills.worldSystems = {
    schemaVersion: 3,
    activityProgress: null,
    worldLifeProgress: null,
    legacyActivityProgress: null,
    worldseedGarden: structuredClone(current.worldSystems.worldseedGarden),
    worldseedJournal: [],
    creatorStudio: structuredClone(current.worldSystems.creatorStudio),
    museumGalleryLayouts: [],
    skillProgress: {
      schemaVersion: 1,
      xp: { gardening: 0, foraging: 100, crafting: 0, community: 0 },
      awardedActionIds: ["foraging:gather:2026-12-30:city-building-greenhouse-02:seedling"]
    }
  };
  for (const document of [forgedEconomy, forgedClock, forgedSkills]) {
    const database = fakeDatabase([[{ document: current, version: 9 }]]);
    const response = await handlePlayerSaveApi(request("PUT", {
      expectedVersion: 9, document
    }), env, { verifyToken: signedIn, createSql: database.createSql });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, "PLAYER_SAVE_ECONOMY_SERVER_MANAGED");
  }
});

test("allows a v6-to-v7 character-save migration while preserving economy, farm and WorldClock", async () => {
  const legacy = playerSave(6);
  legacy.inventory.items.wood = 27;
  legacy.estate.coins = 1780;
  const migrated = {
    ...legacy,
    schemaVersion: 7,
    playerCharacters: {
      schemaVersion: 1,
      characters: [{
        schemaVersion: 1,
        id: "player_character_0001020304050607",
        name: "May",
        bio: "",
        concept: "A gentle cloud fox.",
        appearance: {
          bodyBase: "petite",
          palette: { skin: 0xf1c6a5, hair: 0x9a80b4, outfit: 0x77b89a, trim: 0xf3d59a, accent: 0x8b79b5 },
          style: { hair: 12, outfit: 5, accessory: 9, eye: 3, head: 7 }
        },
        personality: { traits: [], hobbies: [], likes: [], dislikes: [] },
        background: "",
        greeting: ""
      }]
    },
    activePlayerCharacterId: "player_character_0001020304050607"
  };
  const database = fakeDatabase([
    [{ document: legacy, version: 14 }],
    [{ version: 15, updated_at: "2026-12-28T00:00:00.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 14, document: migrated
  }), env, { verifyToken: signedIn, createSql: database.createSql });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).version, 15);
  assert.equal(database.statements.length, 2);
});

test("allows a v3-to-v5 cloud migration only when inventory is preserved and estate and farm start at defaults", async () => {
  const legacy = playerSave(3);
  const migrated = playerSave(5);
  const database = fakeDatabase([
    [{ document: legacy, version: 5 }],
    [{ version: 6, updated_at: "2026-12-24T06:00:00.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 5,
    document: migrated
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).version, 6);
  assert.equal(database.statements.length, 2);
  assert.deepEqual(database.statements[1].values.slice(1), ["verified-user-42", 5]);
});

test("allows a v4-to-v5 migration only when all surviving planter progress is moved into Farm v1", async () => {
  const legacy = playerSave(4);
  legacy.inventory.items = { seed: 2, wood: 9 };
  legacy.inventory.harvestedNodes = [
    "nexus-city:gather:2027-01-10:city-building-greenhouse-02:seedling",
    "nexus-city:crop:planted:garden-planter",
    "nexus-city:crop:watered:2027-01-10:garden-planter",
    "nexus-city:gather:2027-01-11:city-building-forest-cabin-17:herbs"
  ];
  const migrated = {
    ...legacy,
    schemaVersion: 5,
    inventory: {
      ...legacy.inventory,
      harvestedNodes: [
        "nexus-city:gather:2027-01-10:city-building-greenhouse-02:seedling",
        "nexus-city:gather:2027-01-11:city-building-forest-cabin-17:herbs"
      ]
    },
    farm: {
      schemaVersion: 1,
      planters: {
        "garden-planter": {
          cropId: "sunroom-petal",
          plantedDay: "2027-01-10",
          wateredDays: ["2027-01-10"]
        }
      }
    }
  };
  const database = fakeDatabase([
    [{ document: legacy, version: 12 }],
    [{ version: 13, updated_at: "2027-01-12T00:00:00.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 12, document: migrated
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).version, 13);
  assert.equal(database.statements.length, 2);
});

test("rejects a v4-to-v5 migration that drops or invents crop progress or inventory", async () => {
  const legacy = playerSave(4);
  legacy.inventory.harvestedNodes = [
    "nexus-city:crop:planted:garden-planter",
    "nexus-city:crop:watered:2027-01-10:garden-planter"
  ];
  const forged = {
    ...legacy,
    schemaVersion: 5,
    farm: {
      schemaVersion: 1,
      planters: {
        "garden-planter": {
          cropId: "sunroom-petal",
          plantedDay: "2027-01-10",
          wateredDays: []
        }
      }
    },
    inventory: { ...legacy.inventory, harvestedNodes: [] }
  };
  forged.inventory.items = { petal: 99 };
  const database = fakeDatabase([[{ document: legacy, version: 4 }]]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 4, document: forged
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "PLAYER_SAVE_MIGRATION_ECONOMY_MISMATCH");
  assert.equal(database.statements.length, 1);
});

test("rejects economy changes during a v3-to-v5 migration", async () => {
  const legacy = playerSave(3);
  const forged = playerSave(5);
  forged.estate.coins = 2_000_000_000;
  forged.inventory.items.wood = 99;
  const database = fakeDatabase([[
    { document: legacy, version: 5 }
  ]]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 5,
    document: forged
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "PLAYER_SAVE_MIGRATION_ECONOMY_MISMATCH");
  assert.equal(database.statements.length, 1);
});

test("rejects schema downgrade from a v5 cloud save", async () => {
  const database = fakeDatabase([[
    { document: playerSave(5), version: 10 }
  ]]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 10,
    document: playerSave(4)
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "PLAYER_SAVE_SCHEMA_DOWNGRADE_FORBIDDEN");
  assert.equal(database.statements.length, 1);
});

test("allows a v2-to-v5 migration only with server-defined default inventory, estate and farm", async () => {
  const legacy = playerSave(2);
  const migrated = {
    ...legacy,
    schemaVersion: 5,
    inventory: { schemaVersion: 1, items: {}, harvestedNodes: [] },
    estate: { schemaVersion: 1, coins: 2400, ownedPlots: [], buildings: [] },
    farm: { schemaVersion: 1, planters: {} }
  };
  const database = fakeDatabase([
    [{ document: legacy, version: 2 }],
    [{ version: 3, updated_at: "2026-12-24T06:01:00.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 2,
    document: migrated
  }), env, {
    verifyToken: signedIn,
    createSql: database.createSql
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).version, 3);
  assert.equal(database.statements.length, 2);
});


test("server authorizes daily Nexus City gathering and rejects a second harvest that town day", async () => {
  const database = fakeDatabase([
    [{ document: starterPlayerSave(), version: 1 }],
    [{ version: 2, updated_at: "2026-12-27T09:00:00.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { action: "city-gather", buildingId: "city-building-greenhouse-02", interactionId: "seedling" },
    reward: { coins: 999999999, items: { glass_bead: 99 } }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => new Date("2026-12-27T09:00:00.000Z")
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.save.inventory.items.leaf, 1);
  assert.equal(payload.save.inventory.items.petal, 1);
  assert.equal(payload.save.inventory.items.glass_bead, undefined);
  assert.deepEqual(payload.save.inventory.harvestedNodes, [
    "nexus-city:gather:2026-12-27:city-building-greenhouse-02:seedling",
    "nexus-daily-action:2026-12-27:world-life:hidden-object-hunt:city-building-greenhouse-02:seedling"
  ]);
  assert.equal(payload.save.estate.coins, 2400);
  assert.equal(payload.save.worldSystems.schemaVersion, 3);
  assert.equal(payload.save.worldSystems.skillProgress.xp.foraging, 20);
  assert.ok(payload.save.worldSystems.skillProgress.awardedActionIds.includes(
    "foraging:gather:2026-12-27:city-building-greenhouse-02:seedling"
  ));
  assert.equal(database.statements.length, 2);

  const duplicateDatabase = fakeDatabase([[{ document: payload.save, version: 2 }]]);
  const duplicate = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 2,
    action: { action: "city-gather", buildingId: "city-building-greenhouse-02", interactionId: "seedling" }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: duplicateDatabase.createSql,
    now: () => new Date("2026-12-27T16:30:00.000Z")
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).code, "CITY_GATHER_ALREADY_COLLECTED");
  assert.equal(duplicateDatabase.statements.length, 1);
});

test("World Life discoveries require three distinct server-authorized town gathering transactions", () => {
  const at = new Date("2026-12-27T14:00:00.000Z");
  let save = starterPlayerSave(at.toISOString());
  const spots = [
    ["city-building-greenhouse-02", "seedling"],
    ["city-building-forest-cabin-17", "herbs"],
    ["city-building-forest-cabin-18", "herbal-shelf"]
  ];
  for (const [index, [buildingId, interactionId]] of spots.entries()) {
    const gathered = applyPlayerEstateAction(save, {
      action: "city-gather", buildingId, interactionId
    }, new Date(at.getTime() + index * 1_000));
    assert.equal(gathered.ok, true, buildingId + ":" + interactionId);
    save = gathered.document;
  }

  const prefix = "nexus-daily-action:2026-12-27:world-life:hidden-object-hunt:";
  const discoveries = save.inventory.harvestedNodes.filter((marker) => marker.startsWith(prefix));
  assert.deepEqual(discoveries, spots.map(([buildingId, interactionId]) =>
    prefix + buildingId + ":" + interactionId
  ));

  const forged = addNexusDailyActivityAction(
    save, "world-life", "hidden-object-hunt", "forged-ui-event", "fake-find",
    "2026-12-27", new Date(at.getTime() + 4_000)
  );
  assert.equal(forged.ok, false);
  assert.equal(forged.status, 403);
  assert.equal(forged.code, "SERVER_VERIFIED_ACTION_REQUIRED");

  const claimed = addNexusDailyRewardClaim(
    save, "world-life", "daily-discoveries", new Date(at.getTime() + 5_000)
  );
  assert.equal(claimed.ok, true);
  assert.deepEqual(claimed.reward, { itemId: "seed", amount: 2 });
  assert.equal(claimed.document.inventory.items.seed, 2);
});

test("online Nexus City market purchases use server prices and require the exact market counter", async () => {
  const database = fakeDatabase([
    [{ document: starterPlayerSave(), version: 4 }],
    [{ version: 5, updated_at: "2026-12-27T09:01:00.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 4,
    action: {
      action: "city-buy-stock", buildingId: "city-building-market-workshop-05",
      interactionId: "counter", materialId: "wood", packs: 1, price: 0
    },
    coins: 2000000000
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => new Date("2026-12-27T09:01:00.000Z")
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.save.estate.coins, 2392);
  assert.equal(payload.save.inventory.items.wood, 10);

  const forgedDatabase = fakeDatabase([[{ document: starterPlayerSave(), version: 1 }]]);
  const forged = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: {
      action: "city-buy-stock", buildingId: "city-building-observatory-09",
      interactionId: "telescope", materialId: "wood", packs: 1
    }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: forgedDatabase.createSql
  });
  assert.equal(forged.status, 400);
  assert.equal((await forged.json()).code, "INVALID_CITY_PURCHASE");
  assert.equal(forgedDatabase.statements.length, 1);
});

test("online Nexus City sales and daily orders consume exact server-held inventory", async () => {
  const saleSave = starterPlayerSave();
  saleSave.inventory.items.wood = 10;
  const saleDatabase = fakeDatabase([
    [{ document: saleSave, version: 7 }],
    [{ version: 8, updated_at: "2026-12-27T09:02:00.000Z" }]
  ]);
  const sale = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 7,
    action: {
      action: "city-sell-stock", buildingId: "city-building-market-workshop-05",
      interactionId: "ledger", materialId: "wood"
    }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: saleDatabase.createSql,
    now: () => new Date("2026-12-27T09:02:00.000Z")
  });
  const salePayload = await sale.json();
  assert.equal(sale.status, 200);
  assert.equal(salePayload.save.estate.coins, 2404);
  assert.equal(salePayload.save.inventory.items.wood, undefined);

  const orderSave = starterPlayerSave();
  orderSave.inventory.items = { wood: 8, thread: 2 };
  const orderDatabase = fakeDatabase([
    [{ document: orderSave, version: 10 }],
    [{ version: 11, updated_at: "2026-12-27T09:03:00.000Z" }]
  ]);
  const order = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 10,
    action: {
      action: "city-order", buildingId: "city-building-artisan-guild-08",
      interactionId: "guild-board", orderId: "guildhall-supply-delivery",
      reward: 1000000, requirements: {}
    }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: orderDatabase.createSql,
    now: () => new Date("2026-12-27T09:03:00.000Z")
  });
  const orderPayload = await order.json();
  assert.equal(order.status, 200);
  assert.equal(orderPayload.save.estate.coins, 2490);
  assert.deepEqual(orderPayload.save.inventory.items, {});
  assert.equal(orderPayload.save.worldSystems.skillProgress.xp.crafting, 30);
  assert.ok(orderPayload.save.inventory.harvestedNodes.includes(
    "nexus-city:order:2026-12-27:guildhall-supply-delivery"
  ));
});


test("server validates all twelve Nexus City festival stations and grants each fixed gift once", async () => {
  const events = [
    { id: "bloomlight", at: "2026-03-20T03:00:00.000Z", buildingId: "city-building-greenhouse-02", interactionId: "seed-box", drops: { petal: 2, seed: 1 } },
    { id: "bloomlight", at: "2026-03-20T03:00:00.000Z", buildingId: "city-building-greenhouse-02", interactionId: "seedling", drops: { petal: 2 } },
    { id: "bloomlight", at: "2026-03-20T03:00:00.000Z", buildingId: "city-building-greenhouse-02", interactionId: "watering", drops: { leaf: 2 } },
    { id: "starfall", at: "2026-06-21T11:00:00.000Z", buildingId: "city-building-observatory-09", interactionId: "star-chart", drops: { glass_bead: 1, seed: 1 } },
    { id: "starfall", at: "2026-06-21T11:00:00.000Z", buildingId: "city-building-observatory-09", interactionId: "orrery", drops: { thread: 2 } },
    { id: "starfall", at: "2026-06-21T11:00:00.000Z", buildingId: "city-building-observatory-09", interactionId: "telescope", drops: { glass_bead: 2 } },
    { id: "harvest", at: "2026-09-22T03:00:00.000Z", buildingId: "city-building-market-workshop-05", interactionId: "counter", drops: { seed: 2, leaf: 2 } },
    { id: "harvest", at: "2026-09-22T03:00:00.000Z", buildingId: "city-building-market-workshop-07", interactionId: "dough-table", drops: { petal: 2, thread: 1 } },
    { id: "harvest", at: "2026-09-22T03:00:00.000Z", buildingId: "city-building-market-workshop-05", interactionId: "shelf", drops: { wood: 2 } },
    { id: "snowglow", at: "2026-12-20T10:00:00.000Z", buildingId: "city-building-artisan-guild-08", interactionId: "craft-table", drops: { thread: 2, glass_bead: 1 } },
    { id: "snowglow", at: "2026-12-20T10:00:00.000Z", buildingId: "city-building-riverside-inn-13", interactionId: "hearth", drops: { petal: 1, glass_bead: 1 } },
    { id: "snowglow", at: "2026-12-20T10:00:00.000Z", buildingId: "city-building-forest-cabin-17", interactionId: "hearth", drops: { leaf: 1, seed: 1 } }
  ];
  for (const event of events) {
    const database = fakeDatabase([
      [{ document: starterPlayerSave(event.at), version: 1 }],
      [{ version: 2, updated_at: event.at }]
    ]);
    const response = await handlePlayerSaveApi(request("POST", {
      expectedVersion: 1,
      action: {
        action: "city-festival", festivalId: event.id,
        buildingId: event.buildingId, interactionId: event.interactionId,
        reward: { coins: 999999, items: { wood: 99 } }
      }
    }, "signed-token", "/api/player-save/estate"), env, {
      verifyToken: signedIn,
      createSql: database.createSql,
      now: () => new Date(event.at)
    });
    const payload = await response.json();
    assert.equal(response.status, 200, event.id);
    assert.deepEqual(payload.save.inventory.items, event.drops, event.id);
    assert.deepEqual(payload.save.inventory.harvestedNodes, [
      "nexus-city:festival:" + event.at.slice(0, 10) + ":" + event.id + ":" +
      event.buildingId + ":" + event.interactionId
    ]);
    assert.equal(payload.save.estate.coins, 2400);
    assert.equal(payload.save.worldSystems.skillProgress.xp.community, 35);
  }
});

test("server preserves legacy festival-wide claims for original stations while allowing added stations", async () => {
  const at = "2026-03-20T03:00:00.000Z";
  const legacyMarker = "nexus-city:festival:2026-03-20:bloomlight";
  const legacySave = starterPlayerSave(at);
  legacySave.inventory.harvestedNodes = [legacyMarker];
  setSyncedTownClock(legacySave, at);

  const originalDatabase = fakeDatabase([[{ document: legacySave, version: 1 }]]);
  const original = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: {
      action: "city-festival", festivalId: "bloomlight",
      buildingId: "city-building-greenhouse-02", interactionId: "seed-box"
    }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn, createSql: originalDatabase.createSql, now: () => new Date(at)
  });
  assert.equal(original.status, 409);
  assert.equal((await original.json()).code, "CITY_FESTIVAL_ALREADY_CLAIMED");

  const addedDatabase = fakeDatabase([
    [{ document: legacySave, version: 1 }],
    [{ version: 2, updated_at: at }]
  ]);
  const added = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: {
      action: "city-festival", festivalId: "bloomlight",
      buildingId: "city-building-greenhouse-02", interactionId: "seedling"
    }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn, createSql: addedDatabase.createSql, now: () => new Date(at)
  });
  const payload = await added.json();
  assert.equal(added.status, 200);
  assert.deepEqual(payload.save.inventory.items, { petal: 2 });
  assert.ok(payload.save.inventory.harvestedNodes.includes(legacyMarker));
  assert.ok(payload.save.inventory.harvestedNodes.includes(
    legacyMarker + ":city-building-greenhouse-02:seedling"
  ));
  assert.equal(payload.save.worldSystems.skillProgress.xp.community, 35);

  const duplicateDatabase = fakeDatabase([[{ document: payload.save, version: 2 }]]);
  const duplicate = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 2,
    action: {
      action: "city-festival", festivalId: "bloomlight",
      buildingId: "city-building-greenhouse-02", interactionId: "seedling"
    }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn, createSql: duplicateDatabase.createSql, now: () => new Date(at)
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).code, "CITY_FESTIVAL_ALREADY_CLAIMED");
});

test("server rejects festival gifts outside the event window, at wrong stations and after claiming", async () => {
  const baseAction = {
    action: "city-festival",
    festivalId: "bloomlight",
    buildingId: "city-building-greenhouse-02",
    interactionId: "seed-box"
  };
  const closedDatabase = fakeDatabase([[{ document: starterPlayerSave("2026-03-20T02:59:59.000Z"), version: 1 }]]);
  const closed = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1, action: baseAction
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: closedDatabase.createSql,
    now: () => new Date("2026-03-20T02:59:59.000Z")
  });
  assert.equal(closed.status, 409);
  assert.equal((await closed.json()).code, "CITY_FESTIVAL_CLOSED");
  assert.equal(closedDatabase.statements.length, 1);

  const wrongStationDatabase = fakeDatabase([[{ document: starterPlayerSave("2026-03-20T03:00:00.000Z"), version: 1 }]]);
  const wrongStation = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { ...baseAction, buildingId: "city-building-observatory-09", interactionId: "telescope" }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: wrongStationDatabase.createSql,
    now: () => new Date("2026-03-20T03:00:00.000Z")
  });
  assert.equal(wrongStation.status, 400);
  assert.equal((await wrongStation.json()).code, "CITY_FESTIVAL_NOT_FOUND");

  const save = starterPlayerSave("2026-03-20T03:00:00.000Z");
  save.inventory.harvestedNodes = ["nexus-city:festival:2026-03-20:bloomlight"];
  setSyncedTownClock(save, "2026-03-20T03:00:00.000Z");
  const duplicateDatabase = fakeDatabase([[{ document: save, version: 2 }]]);
  const duplicate = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 2, action: baseAction
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: duplicateDatabase.createSql,
    now: () => new Date("2026-03-20T03:00:00.000Z")
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).code, "CITY_FESTIVAL_ALREADY_CLAIMED");
});


test("server grants all twelve seasonal festival gifts using only each station's fixed window and resources", async () => {
  const events = [
    { id: "bloomlight", at: "2026-03-20T03:00:00.000Z", buildingId: "city-building-greenhouse-02", interactionId: "seed-box", drops: { petal: 2, seed: 1 } },
    { id: "bloomlight", at: "2026-03-20T03:00:00.000Z", buildingId: "city-building-greenhouse-02", interactionId: "seedling", drops: { petal: 2 } },
    { id: "bloomlight", at: "2026-03-20T03:00:00.000Z", buildingId: "city-building-greenhouse-02", interactionId: "watering", drops: { leaf: 2 } },
    { id: "starfall", at: "2026-06-21T11:00:00.000Z", buildingId: "city-building-observatory-09", interactionId: "star-chart", drops: { glass_bead: 1, seed: 1 } },
    { id: "starfall", at: "2026-06-21T11:00:00.000Z", buildingId: "city-building-observatory-09", interactionId: "orrery", drops: { thread: 2 } },
    { id: "starfall", at: "2026-06-21T11:00:00.000Z", buildingId: "city-building-observatory-09", interactionId: "telescope", drops: { glass_bead: 2 } },
    { id: "harvest", at: "2026-09-22T03:00:00.000Z", buildingId: "city-building-market-workshop-05", interactionId: "counter", drops: { seed: 2, leaf: 2 } },
    { id: "harvest", at: "2026-09-22T03:00:00.000Z", buildingId: "city-building-market-workshop-07", interactionId: "dough-table", drops: { petal: 2, thread: 1 } },
    { id: "harvest", at: "2026-09-22T03:00:00.000Z", buildingId: "city-building-market-workshop-05", interactionId: "shelf", drops: { wood: 2 } },
    { id: "snowglow", at: "2026-12-20T10:00:00.000Z", buildingId: "city-building-artisan-guild-08", interactionId: "craft-table", drops: { thread: 2, glass_bead: 1 } },
    { id: "snowglow", at: "2026-12-20T10:00:00.000Z", buildingId: "city-building-riverside-inn-13", interactionId: "hearth", drops: { petal: 1, glass_bead: 1 } },
    { id: "snowglow", at: "2026-12-20T10:00:00.000Z", buildingId: "city-building-forest-cabin-17", interactionId: "hearth", drops: { leaf: 1, seed: 1 } }
  ];
  for (const event of events) {
    const database = fakeDatabase([
      [{ document: starterPlayerSave(event.at), version: 1 }],
      [{ version: 2, updated_at: event.at }]
    ]);
    const response = await handlePlayerSaveApi(request("POST", {
      expectedVersion: 1,
      action: {
        action: "city-festival", festivalId: event.id,
        buildingId: event.buildingId, interactionId: event.interactionId,
        reward: { coins: 999999, items: { wood: 99 } }
      }
    }, "signed-token", "/api/player-save/estate"), env, {
      verifyToken: signedIn,
      createSql: database.createSql,
      now: () => new Date(event.at)
    });
    const payload = await response.json();
    assert.equal(response.status, 200, event.id);
    assert.deepEqual(payload.save.inventory.items, event.drops, event.id);
    assert.deepEqual(payload.save.inventory.harvestedNodes, [
      "nexus-city:festival:" + event.at.slice(0, 10) + ":" + event.id + ":" +
      event.buildingId + ":" + event.interactionId
    ]);
    assert.equal(payload.save.estate.coins, 2400);
  }
});

test("server rejects festival claims outside their window, at the wrong station and after a prior claim", async () => {
  const baseAction = {
    action: "city-festival",
    festivalId: "bloomlight",
    buildingId: "city-building-greenhouse-02",
    interactionId: "seed-box"
  };
  const closedDatabase = fakeDatabase([[{ document: starterPlayerSave("2026-03-20T02:59:59.000Z"), version: 1 }]]);
  const closed = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1, action: baseAction
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: closedDatabase.createSql,
    now: () => new Date("2026-03-20T02:59:59.000Z")
  });
  assert.equal(closed.status, 409);
  assert.equal((await closed.json()).code, "CITY_FESTIVAL_CLOSED");
  assert.equal(closedDatabase.statements.length, 1);

  const wrongStationDatabase = fakeDatabase([[{ document: starterPlayerSave("2026-03-20T03:00:00.000Z"), version: 1 }]]);
  const wrongStation = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { ...baseAction, buildingId: "city-building-observatory-09", interactionId: "telescope" }
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: wrongStationDatabase.createSql,
    now: () => new Date("2026-03-20T03:00:00.000Z")
  });
  assert.equal(wrongStation.status, 400);
  assert.equal((await wrongStation.json()).code, "CITY_FESTIVAL_NOT_FOUND");

  const save = starterPlayerSave("2026-03-20T03:00:00.000Z");
  save.inventory.harvestedNodes = ["nexus-city:festival:2026-03-20:bloomlight"];
  const duplicateDatabase = fakeDatabase([[{ document: save, version: 2 }]]);
  const duplicate = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 2, action: baseAction
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: duplicateDatabase.createSql,
    now: () => new Date("2026-03-20T03:00:00.000Z")
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).code, "CITY_FESTIVAL_ALREADY_CLAIMED");
});

const planterAction = (step) => ({
  action: "city-crop", step,
  buildingId: "city-building-garden-house-19", interactionId: "potting"
});

async function runPlanterStep(document, step, at) {
  setSyncedTownClock(document, at);
  const database = fakeDatabase([
    [{ document, version: 1 }],
    [{ version: 2, updated_at: at }]
  ]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1, action: planterAction(step)
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => new Date(at)
  });
  return { status: response.status, payload: await response.json() };
}

test("server grows the garden planter in Farm v1 over two UTC+7 town days", async () => {
  let save = starterPlayerSave();
  save.inventory.items = { seed: 1 };
  const steps = [
    ["plant", "2027-01-10T02:00:00.000Z"],
    ["water", "2027-01-10T02:00:00.000Z"],
    ["water", "2027-01-10T17:00:00.000Z"],
    ["harvest", "2027-01-10T17:00:00.000Z"]
  ];
  for (const [step, at] of steps) {
    const { status, payload } = await runPlanterStep(save, step, at);
    assert.equal(status, 200, step);
    save = payload.save;
  }
  assert.deepEqual(save.inventory.items, { petal: 3, leaf: 2, seed: 1 });
  assert.equal(save.worldSystems.schemaVersion, 3);
  assert.equal(save.worldSystems.skillProgress.xp.gardening, 56);
  assert.deepEqual(save.inventory.harvestedNodes, []);
  assert.deepEqual(save.farm.planters, {});
});

test("server crop transitions remain intact after more than 512 unrelated daily claims", () => {
  let save = starterPlayerSave("2027-01-10T02:00:00.000Z");
  save.inventory.items = { seed: 1 };
  const start = new Date("2027-01-10T02:00:00.000Z");
  const plant = applyPlayerEstateAction(save, planterAction("plant"), start);
  assert.equal(plant.ok, true);
  save = plant.document;
  const firstWater = applyPlayerEstateAction(save, planterAction("water"), start);
  assert.equal(firstWater.ok, true);
  save = firstWater.document;

  for (let index = 0; index < 600; index += 1) {
    const at = new Date(start.getTime() + (index + 1) * 86_400_000);
    setSyncedTownClock(save, at);
    const gather = applyPlayerEstateAction(save, {
      action: "city-gather",
      buildingId: "city-building-greenhouse-02",
      interactionId: "seedling"
    }, at);
    assert.equal(gather.ok, true, "gather event " + index);
    save = gather.document;
    // The test models the player spending the drops so inventory capacity is
    // not what limits the history-overflow regression.
    save.inventory.items = {};
  }
  assert.equal(save.inventory.harvestedNodes.length, 512);
  assert.equal(save.farm.planters["garden-planter"].wateredDays.length, 1);

  const secondWaterAt = new Date(start.getTime() + 601 * 86_400_000);
  setSyncedTownClock(save, secondWaterAt);
  const secondWater = applyPlayerEstateAction(save, planterAction("water"), secondWaterAt);
  assert.equal(secondWater.ok, true);
  save = secondWater.document;

  for (let index = 0; index < 600; index += 1) {
    const at = new Date(secondWaterAt.getTime() + (index + 1) * 86_400_000);
    setSyncedTownClock(save, at);
    const gather = applyPlayerEstateAction(save, {
      action: "city-gather",
      buildingId: "city-building-greenhouse-02",
      interactionId: "seedling"
    }, at);
    assert.equal(gather.ok, true, "ready crop gather event " + index);
    save = gather.document;
    save.inventory.items = {};
  }
  assert.equal(save.inventory.harvestedNodes.length, 512);
  assert.equal(save.farm.planters["garden-planter"].wateredDays.length, 2);

  const harvestAt = new Date(secondWaterAt.getTime() + 601 * 86_400_000);
  setSyncedTownClock(save, harvestAt);
  const harvest = applyPlayerEstateAction(save, planterAction("harvest"), harvestAt);
  assert.equal(harvest.ok, true);
  assert.deepEqual(harvest.document.inventory.items, { petal: 3, leaf: 2, seed: 1 });
  assert.deepEqual(harvest.document.farm.planters, {});
  assert.equal(harvest.document.inventory.harvestedNodes.length, 512);
});

test("server rejects planter shortcuts and stale-device duplicate actions", async () => {
  const empty = await runPlanterStep(starterPlayerSave("2027-01-10T02:00:00.000Z"), "plant", "2027-01-10T02:00:00.000Z");
  assert.equal(empty.payload.code, "NOT_ENOUGH_MATERIALS");

  const save = starterPlayerSave();
  save.farm.planters["garden-planter"] = {
    cropId: "sunroom-petal",
    plantedDay: "2027-01-10",
    wateredDays: ["2027-01-10"]
  };
  const again = await runPlanterStep(save, "water", "2027-01-10T16:59:00.000Z");
  assert.equal(again.payload.code, "CITY_CROP_ALREADY_WATERED");
  const early = await runPlanterStep(save, "harvest", "2027-01-10T16:59:00.000Z");
  assert.equal(early.payload.code, "CITY_CROP_NOT_READY");
  const unknown = await runPlanterStep(save, "fertilise", "2027-01-10T16:59:00.000Z");
  assert.equal(unknown.status, 400);
  assert.equal(unknown.payload.code, "CITY_PLANTER_NOT_FOUND");

  const staleDatabase = fakeDatabase([[{ document: save, version: 9 }]]);
  const stale = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 8, action: planterAction("water")
  }, "signed-token", "/api/player-save/estate"), env, {
    verifyToken: signedIn,
    createSql: staleDatabase.createSql
  });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).code, "VERSION_CONFLICT");
  assert.equal(staleDatabase.statements.length, 1);
});

test("server-authoritative Workshop recipes consume fixed materials and unlock by Crafting level", () => {
  const at = new Date("2026-12-30T09:00:00.000Z");
  const starter = starterPlayerSave(at);
  starter.inventory.items = { petal: 2, thread: 1 };
  const crafted = applyPlayerEstateAction(starter, {
    action: "city-craft",
    buildingId: "city-building-artisan-guild-08",
    interactionId: "craft-table",
    recipeId: "petal-bookmark",
    // These untrusted fields must never override the server recipe.
    requirements: {},
    outputItemId: "starwind_chime",
    xp: 999999
  }, at);
  assert.equal(crafted.ok, true);
  assert.deepEqual(crafted.document.inventory.items, { petal_bookmark: 1 });
  assert.equal(crafted.document.worldSystems.schemaVersion, 3);
  assert.equal(crafted.document.worldSystems.skillProgress.xp.crafting, 20);
  assert.deepEqual(crafted.document.worldSystems.skillProgress.awardedActionIds, [
    "crafting:recipe:2026-12-30:petal-bookmark"
  ]);

  const repeat = structuredClone(crafted.document);
  repeat.inventory.items = { petal: 2, thread: 1, petal_bookmark: 1 };
  const secondCraft = applyPlayerEstateAction(repeat, {
    action: "city-craft",
    buildingId: "city-building-artisan-guild-08",
    interactionId: "craft-table",
    recipeId: "petal-bookmark"
  }, at);
  assert.equal(secondCraft.ok, true);
  assert.equal(secondCraft.document.inventory.items.petal_bookmark, 2);
  // Crafting remains repeatable, but the same recipe earns XP only once per town day.
  assert.equal(secondCraft.document.worldSystems.skillProgress.xp.crafting, 20);
  assert.equal(secondCraft.document.worldSystems.skillProgress.awardedActionIds.length, 1);

  const locked = starterPlayerSave(at);
  locked.inventory.items = { wood: 2, thread: 2, glass_bead: 1 };
  const denied = applyPlayerEstateAction(locked, {
    action: "city-craft",
    buildingId: "city-building-artisan-guild-08",
    interactionId: "craft-table",
    recipeId: "woven-lantern"
  }, at);
  assert.equal(denied.ok, false);
  assert.equal(denied.code, "CRAFTING_LEVEL_REQUIRED");
  assert.deepEqual(locked.inventory.items, { wood: 2, thread: 2, glass_bead: 1 });

  const skilled = starterPlayerSave(at);
  skilled.inventory.items = { wood: 2, thread: 2, glass_bead: 1 };
  skilled.worldSystems = {
    ...skilled.worldSystems,
    schemaVersion: 3,
    worldLifeProgress: null,
    legacyActivityProgress: null,
    skillProgress: {
      schemaVersion: 1,
      xp: { gardening: 0, foraging: 0, crafting: 380, community: 0 },
      awardedActionIds: []
    }
  };
  assert.equal(validatePlayerSaveDocument(skilled).ok, true);
  const unlocked = applyPlayerEstateAction(skilled, {
    action: "city-craft",
    buildingId: "city-building-artisan-guild-08",
    interactionId: "craft-table",
    recipeId: "woven-lantern"
  }, at);
  assert.equal(unlocked.ok, true);
  assert.equal(unlocked.document.inventory.items.woven_lantern, 1);
  assert.equal(unlocked.document.worldSystems.skillProgress.xp.crafting, 410);

  const wrongStation = applyPlayerEstateAction(skilled, {
    action: "city-craft",
    buildingId: "city-building-artisan-guild-08",
    interactionId: "guild-board",
    recipeId: "woven-lantern"
  }, at);
  assert.equal(wrongStation.ok, false);
  assert.equal(wrongStation.code, "CITY_CRAFT_RECIPE_NOT_FOUND");
});

test("server-authoritative crafted item buyback consumes one exact item at a fixed low price", () => {
  const save = starterPlayerSave("2026-12-30T09:00:00.000Z");
  save.inventory.items = { petal_bookmark: 2 };
  const sold = applyPlayerEstateAction(save, {
    action: "city-sell-crafted", buildingId: "city-building-market-workshop-05",
    interactionId: "ledger", itemId: "petal_bookmark", resalePrice: 999999, coins: 999999
  }, new Date("2026-12-30T09:00:00.000Z"));
  assert.equal(sold.ok, true);
  assert.equal(sold.document.estate.coins, 2402);
  assert.equal(sold.document.inventory.items.petal_bookmark, 1);
  const wrongStation = applyPlayerEstateAction(save, {
    action: "city-sell-crafted", buildingId: "city-building-artisan-guild-08",
    interactionId: "craft-table", itemId: "petal_bookmark"
  });
  assert.equal(wrongStation.ok, false);
  assert.equal(wrongStation.code, "INVALID_CRAFTED_SALE");
  const missing = applyPlayerEstateAction(starterPlayerSave(), {
    action: "city-sell-crafted", buildingId: "city-building-market-workshop-05",
    interactionId: "ledger", itemId: "petal_bookmark"
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.code, "NOT_ENOUGH_CRAFTED_GOODS");
});

test("server WorldClock resume migrates v1 losslessly and stamps the trusted heartbeat", async () => {
  const save = starterPlayerSave("2026-12-27T14:00:00.000Z");
  save.worldClock = {
    schemaVersion: 1,
    worldTimeMs: Date.parse("2026-12-27T14:00:00.000Z"),
    realMsRemainder: 375,
    paused: true
  };
  const database = fakeDatabase([
    [{ document: save, version: 4 }],
    [{ version: 5, updated_at: "2026-12-30T01:00:00.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 4,
    action: { type: "resume" }
  }, "signed-token", "/api/player-save/world-clock"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => new Date("2026-12-30T01:00:00.000Z")
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(payload.save.worldClock, {
    schemaVersion: 2,
    worldTimeMs: Date.parse("2026-12-27T14:00:00.000Z"),
    realMsRemainder: 375,
    paused: false,
    serverSyncAt: "2026-12-30T01:00:00.000Z"
  });
  assert.equal(payload.version, 5);
  assert.equal(database.statements.length, 2);
});

test("server WorldClock ticks from its own timestamp and caps a long heartbeat gap", async () => {
  const start = Date.parse("2026-12-30T01:00:00.000Z");
  const makeSave = () => {
    const save = starterPlayerSave(new Date(start).toISOString());
    save.worldClock.serverSyncAt = new Date(start).toISOString();
    return save;
  };
  const normalDatabase = fakeDatabase([
    [{ document: makeSave(), version: 1 }],
    [{ version: 2, updated_at: "2026-12-30T01:00:02.000Z" }]
  ]);
  const normal = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1, action: { type: "tick" }
  }, "signed-token", "/api/player-save/world-clock"), env, {
    verifyToken: signedIn, createSql: normalDatabase.createSql,
    now: () => new Date(start + 2_000)
  });
  const normalPayload = await normal.json();
  assert.equal(normal.status, 200);
  assert.equal(normalPayload.save.worldClock.worldTimeMs, start + 120_000);
  assert.equal(normalPayload.save.worldClock.realMsRemainder, 0);
  assert.equal(normalPayload.save.worldClock.serverSyncAt, new Date(start + 2_000).toISOString());

  const longGapDatabase = fakeDatabase([
    [{ document: makeSave(), version: 1 }],
    [{ version: 2, updated_at: "2026-12-30T01:01:00.000Z" }]
  ]);
  const longGap = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1, action: { type: "tick" }
  }, "signed-token", "/api/player-save/world-clock"), env, {
    verifyToken: signedIn, createSql: longGapDatabase.createSql,
    now: () => new Date(start + 60_000)
  });
  const longGapPayload = await longGap.json();
  assert.equal(longGap.status, 200);
  assert.equal(longGapPayload.save.worldClock.worldTimeMs, start + 600_000);
  assert.equal(longGapPayload.save.worldClock.serverSyncAt, new Date(start + 60_000).toISOString());
});

test("server WorldClock pause, resume and sleep are versioned and use UTC+7", async () => {
  const start = Date.parse("2026-12-30T08:42:00.000Z");
  const save = starterPlayerSave(new Date(start).toISOString());
  save.worldClock.serverSyncAt = new Date(start).toISOString();
  const pauseDatabase = fakeDatabase([
    [{ document: save, version: 8 }],
    [{ version: 9, updated_at: "2026-12-30T08:42:05.000Z" }]
  ]);
  const pause = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 8, action: { type: "pause" }
  }, "signed-token", "/api/player-save/world-clock"), env, {
    verifyToken: signedIn, createSql: pauseDatabase.createSql,
    now: () => new Date(start + 5_000)
  });
  const paused = await pause.json();
  assert.equal(pause.status, 200);
  assert.equal(paused.save.worldClock.paused, true);
  assert.equal(paused.save.worldClock.worldTimeMs, start + 300_000);

  const tickDatabase = fakeDatabase([[{ document: paused.save, version: 9 }]]);
  const rejectedTick = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 9, action: { type: "tick" }
  }, "signed-token", "/api/player-save/world-clock"), env, {
    verifyToken: signedIn, createSql: tickDatabase.createSql,
    now: () => new Date(start + 10_000)
  });
  assert.equal(rejectedTick.status, 409);
  assert.equal((await rejectedTick.json()).code, "WORLD_CLOCK_PAUSED");

  const sleepSave = starterPlayerSave("2026-12-30T10:42:00.000Z");
  sleepSave.worldClock.serverSyncAt = "2026-12-30T10:42:00.000Z";
  const sleepDatabase = fakeDatabase([
    [{ document: sleepSave, version: 1 }],
    [{ version: 2, updated_at: "2026-12-30T10:42:00.000Z" }]
  ]);
  const sleep = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1, action: { type: "sleep" }
  }, "signed-token", "/api/player-save/world-clock"), env, {
    verifyToken: signedIn, createSql: sleepDatabase.createSql,
    now: () => new Date("2026-12-30T10:42:00.000Z")
  });
  const slept = await sleep.json();
  assert.equal(sleep.status, 200);
  assert.equal(slept.save.worldClock.worldTimeMs, Date.parse("2026-12-30T23:00:00.000Z"));
  assert.equal(slept.save.worldClock.paused, false);
  assert.equal(slept.save.worldClock.realMsRemainder, 0);
});

test("WorldClock endpoint rejects client time injection and malformed action fields", async () => {
  const database = fakeDatabase([[{ document: starterPlayerSave(), version: 1 }]]);
  const forged = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { type: "tick", worldTimeMs: 9_999_999_999, elapsedMs: 9_999_999 }
  }, "signed-token", "/api/player-save/world-clock"), env, {
    verifyToken: signedIn, createSql: database.createSql,
    now: () => new Date("2026-12-30T01:00:00.000Z")
  });
  assert.equal(forged.status, 400);
  assert.equal((await forged.json()).code, "INVALID_WORLD_CLOCK_REQUEST");
  assert.equal(database.statements.length, 0);
});

test("server-authoritative resident gifts spend fixed seeds, apply favourite rules and enforce the town-day gift cap", async () => {
  const at = new Date("2026-12-30T02:00:00.000Z");
  const save = starterPlayerSave(at.toISOString());
  // Legacy NPC Chat rapport must be retained as the starting canonical bond.
  save.npcChat.conversations.npc_mira = { rapport: 3 };
  const database = fakeDatabase([
    [{ document: save, version: 1 }],
    [{ version: 2, updated_at: at.toISOString() }]
  ]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: {
      type: "gift",
      residentId: "npc_mira",
      giftId: "pressed-flower"
    }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => at
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.townDate, "2026-12-30");
  assert.equal(payload.save.friendAdventure.seeds, 6);
  assert.equal(payload.save.friendAdventure.giftsGiven, 1);
  assert.equal(payload.save.friendAdventure.friendship.npc_mira, 5);
  assert.equal(payload.save.npcChat.conversations.npc_mira.rapport, 5);
  assert.deepEqual(payload.save.friendAdventure.dailyInteractions, {
    townDate: "2026-12-30",
    repliesUsed: {},
    giftedFriendIds: ["npc_mira"]
  });

  const duplicateDatabase = fakeDatabase([[{ document: payload.save, version: 2 }]]);
  const duplicate = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 2,
    action: { type: "gift", residentId: "npc_mira", giftId: "berry-tart" }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn,
    createSql: duplicateDatabase.createSql,
    now: () => at
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).code, "FRIEND_GIFT_ALREADY_GIVEN");
});

test("server group hangouts save bounded memories and grant rapport only once per resident and activity", async () => {
  const at = new Date("2026-12-30T02:00:00.000Z");
  const save = starterPlayerSave(at.toISOString());
  const firstDatabase = fakeDatabase([
    [{ document: save, version: 1 }],
    [{ version: 2, updated_at: at.toISOString() }]
  ]);
  const first = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: {
      type: "group-hangout",
      residentIds: ["npc_mira", "npc_pip", "npc_fern"],
      kind: "picnic",
      language: "vi"
    }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: firstDatabase.createSql, now: () => at
  });
  const firstPayload = await first.json();
  assert.equal(first.status, 200);
  assert.equal(firstPayload.bondGain, 2);
  assert.equal(firstPayload.save.friendAdventure.friendship.npc_mira, 2);
  assert.equal(firstPayload.save.friendAdventure.friendship.npc_pip, 2);
  assert.equal(firstPayload.save.friendAdventure.friendship.npc_fern, 2);
  assert.equal(firstPayload.save.npcChat.conversations.npc_mira.rapport, 2);
  assert.deepEqual(firstPayload.save.npcChat.conversations.npc_mira.dailyHangouts, {
    townDate: "2026-12-30", kinds: ["picnic"]
  });
  assert.ok(firstPayload.save.inventory.harvestedNodes.includes(
    "nexus-social-hangout:2026-12-30:picnic:npc_mira"
  ));
  assert.equal(firstPayload.save.npcChat.conversations.npc_mira.recentMessages.length, 2);
  assert.deepEqual(
    firstPayload.save.npcChat.conversations.npc_mira.residentMemories.map((memory) => memory.partnerId).sort(),
    ["npc_fern", "npc_pip"]
  );
  assert.equal(firstPayload.save.npcChat.conversations.npc_mira.residentMemories[0].townDate, "2026-12-30");
  assert.equal(firstPayload.save.npcChat.conversations.npc_mira.residentMemories[0].summary.length > 0, true);

  const duplicateDatabase = fakeDatabase([
    [{ document: firstPayload.save, version: 2 }],
    [{ version: 3, updated_at: at.toISOString() }]
  ]);
  const duplicate = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 2,
    action: {
      type: "group-hangout",
      residentIds: ["npc_mira", "npc_pip", "npc_fern"],
      kind: "picnic",
      language: "vi"
    }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: duplicateDatabase.createSql, now: () => at
  });
  const duplicatePayload = await duplicate.json();
  assert.equal(duplicate.status, 200);
  assert.equal(duplicatePayload.bondGain, 0);
  assert.equal(duplicatePayload.save.friendAdventure.friendship.npc_mira, 2);
  assert.equal(duplicatePayload.save.npcChat.conversations.npc_mira.recentMessages.length, 2);
  assert.deepEqual(duplicatePayload.save.npcChat.conversations.npc_mira.dailyHangouts.kinds, ["picnic"]);

  const secondKindDatabase = fakeDatabase([
    [{ document: duplicatePayload.save, version: 3 }],
    [{ version: 4, updated_at: at.toISOString() }]
  ]);
  const secondKind = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 3,
    action: {
      type: "group-hangout",
      residentIds: ["npc_mira", "npc_pip"],
      kind: "stargazing",
      language: "en"
    }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: secondKindDatabase.createSql, now: () => at
  });
  const secondPayload = await secondKind.json();
  assert.equal(secondKind.status, 200);
  assert.equal(secondPayload.save.friendAdventure.friendship.npc_mira, 4);
  assert.deepEqual(secondPayload.save.npcChat.conversations.npc_mira.dailyHangouts.kinds, ["picnic", "stargazing"]);
  assert.equal(new Set(secondPayload.save.npcChat.conversations.npc_mira.residentMemories.map((memory) => memory.townDate + ":" + memory.partnerId)).size,
    secondPayload.save.npcChat.conversations.npc_mira.residentMemories.length);
  assert.equal(secondPayload.save.npcChat.conversations.npc_mira.residentMemories.length, 2);
});

test("server one-to-one hangouts store a daily memory and grant bond only once per activity", async () => {
  const at = new Date("2026-12-30T02:00:00.000Z");
  const save = starterPlayerSave(at.toISOString());
  const firstDatabase = fakeDatabase([
    [{ document: save, version: 1 }],
    [{ version: 2, updated_at: at.toISOString() }]
  ]);
  const first = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { type: "hangout", residentId: "npc_mira", kind: "tea-date", language: "vi" }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: firstDatabase.createSql, now: () => at
  });
  const firstPayload = await first.json();
  assert.equal(first.status, 200);
  assert.equal(firstPayload.bondGain, 2);
  assert.equal(firstPayload.save.friendAdventure.friendship.npc_mira, 2);
  assert.equal(firstPayload.save.npcChat.conversations.npc_mira.rapport, 2);
  assert.deepEqual(firstPayload.save.npcChat.conversations.npc_mira.dailyHangouts, {
    townDate: "2026-12-30", kinds: ["tea-date"]
  });
  assert.equal(firstPayload.save.npcChat.conversations.npc_mira.recentMessages.length, 2);

  const duplicateDatabase = fakeDatabase([
    [{ document: firstPayload.save, version: 2 }],
    [{ version: 3, updated_at: at.toISOString() }]
  ]);
  const duplicate = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 2,
    action: { type: "hangout", residentId: "npc_mira", kind: "tea-date", language: "vi" }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: duplicateDatabase.createSql, now: () => at
  });
  const duplicatePayload = await duplicate.json();
  assert.equal(duplicate.status, 200);
  assert.equal(duplicatePayload.bondGain, 0);
  assert.equal(duplicatePayload.save.friendAdventure.friendship.npc_mira, 2);
  assert.equal(duplicatePayload.save.npcChat.conversations.npc_mira.recentMessages.length, 2);
});

test("server social endpoint rejects forged and malformed group hangouts before SQL", async () => {
  const database = fakeDatabase([]);
  const invalid = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: {
      type: "group-hangout",
      residentIds: ["npc_mira", "npc_mira"],
      kind: "picnic",
      language: "vi",
      seeds: 999999
    }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: database.createSql
  });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).code, "INVALID_SOCIAL_REQUEST");
  assert.equal(database.statements.length, 0);
});

test("server Friend Adventure start, progress, turn-in and retry use fixed quest rewards", () => {
  const initial = starterPlayerSave("2027-01-02T04:00:00.000Z");
  const originalSeeds = initial.friendAdventure.seeds;
  const started = applyPlayerFriendQuestAction(initial, "start", "npc_mira");
  assert.equal(started.ok, true);
  assert.deepEqual(started.document.friendAdventure.activeQuest, {
    questId: "quest-npc_mira",
    friendId: "npc_mira",
    progress: 0,
    visitedTargetIds: []
  });

  const one = applyPlayerFriendQuestAction(
    started.document, "progress", "npc_mira", "quest-action-quest-npc_mira-1",
    "tree", "astrix-multiverse-lobby:tree-meadow-01"
  );
  assert.equal(one.ok, true);
  assert.equal(one.progress, 1);
  assert.deepEqual(one.document.friendAdventure.activeQuest.visitedTargetIds, [
    "astrix-multiverse-lobby:tree-meadow-01"
  ]);
  const duplicateTarget = applyPlayerFriendQuestAction(
    one.document, "progress", "npc_mira", "quest-action-quest-npc_mira-2",
    "tree", "astrix-multiverse-lobby:tree-meadow-01"
  );
  assert.equal(duplicateTarget.alreadyApplied, true);
  assert.equal(duplicateTarget.document.friendAdventure.activeQuest.progress, 1);

  const two = applyPlayerFriendQuestAction(
    duplicateTarget.document, "progress", "npc_mira", "quest-action-quest-npc_mira-2",
    "tree", "astrix-multiverse-lobby:tree-park-02"
  );
  assert.equal(two.ok, true);
  assert.equal(two.progress, 2);
  const beforeTurnInSeeds = two.document.friendAdventure.seeds;
  const turnedIn = applyPlayerFriendQuestAction(two.document, "turn-in", "npc_mira");
  assert.equal(turnedIn.ok, true);
  assert.equal(turnedIn.rewardSeeds, 5);
  assert.equal(turnedIn.bondGain, 2);
  assert.equal(turnedIn.document.friendAdventure.seeds, Math.min(10_000, beforeTurnInSeeds + 5));
  assert.equal(turnedIn.document.friendAdventure.friendship.npc_mira, 2);
  assert.equal(turnedIn.document.friendAdventure.activeQuest, null);
  assert.ok(turnedIn.document.friendAdventure.completedQuestIds.includes("quest-npc_mira"));

  const retry = applyPlayerFriendQuestAction(turnedIn.document, "turn-in", "npc_mira");
  assert.equal(retry.alreadyApplied, true);
  assert.equal(retry.rewardSeeds, 0);
  assert.equal(retry.document.friendAdventure.seeds, turnedIn.document.friendAdventure.seeds);
  assert.equal(originalSeeds >= 0, true);
});

test("server Friend Adventure rejects wrong quest targets and forged quest givers", () => {
  const save = starterPlayerSave("2027-01-02T04:00:00.000Z");
  const started = applyPlayerFriendQuestAction(save, "start", "npc_mira");
  const wrongTarget = applyPlayerFriendQuestAction(
    started.document, "progress", "npc_mira", "quest-action-1", "tree",
    "astrix-multiverse-lobby:flower-bed-01"
  );
  assert.equal(wrongTarget.code, "INVALID_FRIEND_QUEST_PROGRESS");
  const forgedGiver = applyPlayerFriendQuestAction(save, "start", "npc_not-a-giver");
  assert.equal(forgedGiver.code, "INVALID_FRIEND_QUEST_GIVER");
  const wrongFriend = applyPlayerFriendQuestAction(
    started.document, "progress", "npc_pip", "quest-action-2", "flower",
    "astrix-multiverse-lobby:flower-bed-01"
  );
  assert.equal(wrongFriend.code, "FRIEND_QUEST_NOT_ACTIVE");
});

test("server Friend Adventure validates each quest target family against the assigned resident", () => {
  const cases = [
    {
      friendId: "npc_pip",
      action: "flower",
      targetId: "astrix-multiverse-lobby:flower-bed-meadow-01"
    },
    {
      friendId: "npc_fern",
      action: "house",
      targetId: "astrix-multiverse-lobby:city-building-cottage-01"
    },
    {
      friendId: "npc_mochi",
      action: "friend",
      targetId: "npc_pip"
    },
    {
      friendId: "npc_aster",
      action: "hangout",
      targetId: "npc_velvet"
    }
  ];
  for (const item of cases) {
    const save = starterPlayerSave("2027-01-02T04:00:00.000Z");
    const started = applyPlayerFriendQuestAction(save, "start", item.friendId);
    assert.equal(started.ok, true, item.friendId + " should offer a quest");
    const progress = applyPlayerFriendQuestAction(
      started.document,
      "progress",
      item.friendId,
      "quest-action-" + item.friendId,
      item.action,
      item.targetId
    );
    assert.equal(progress.ok, true, item.friendId + " should accept its canonical target");
    assert.equal(progress.progress, 1);
  }
});

test("server Friend Adventure rejects an object from the wrong target category", () => {
  const save = starterPlayerSave("2027-01-02T04:00:00.000Z");
  const started = applyPlayerFriendQuestAction(save, "start", "npc_pip");
  const wrongCategory = applyPlayerFriendQuestAction(
    started.document,
    "progress",
    "npc_pip",
    "quest-action-wrong-category",
    "flower",
    "astrix-multiverse-lobby:tree-meadow-01"
  );
  assert.equal(wrongCategory.code, "INVALID_FRIEND_QUEST_PROGRESS");
});

test("server walk quest actions count each distinct step and deduplicate retries", () => {
  const save = starterPlayerSave("2027-01-02T04:00:00.000Z");
  const started = applyPlayerFriendQuestAction(save, "start", "npc_biscuit");
  let current = started.document;
  for (let step = 1; step <= 4; step += 1) {
    const actionId = "quest-walk-npc_biscuit-" + step;
    const result = applyPlayerFriendQuestAction(
      current, "progress", "npc_biscuit", actionId, "walk"
    );
    assert.equal(result.ok, true);
    assert.equal(result.progress, step);
    assert.deepEqual(
      result.document.friendAdventure.activeQuest.visitedTargetIds,
      Array.from({ length: step }, (_, index) => "walk-action:quest-walk-npc_biscuit-" + (index + 1))
    );
    const duplicate = applyPlayerFriendQuestAction(
      result.document, "progress", "npc_biscuit", actionId, "walk"
    );
    assert.equal(duplicate.alreadyApplied, true);
    assert.equal(duplicate.progress, step);
    current = result.document;
  }
  assert.equal(current.friendAdventure.activeQuest.progress, 4);
});

test("server Friend Adventure endpoint applies a versioned start transaction", async () => {
  const save = starterPlayerSave("2027-01-02T04:00:00.000Z");
  const database = fakeDatabase([
    [{ document: save, version: 8 }],
    [{ version: 9, updated_at: "2027-01-02T04:00:01.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 8,
    operation: "start",
    friendId: "npc_mira"
  }, "signed-token", "/api/player-save/friend-quest"), env, {
    verifyToken: signedIn,
    createSql: database.createSql,
    now: () => new Date("2027-01-02T04:00:01.000Z")
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.version, 9);
  assert.equal(payload.save.friendAdventure.activeQuest.questId, "quest-npc_mira");
  assert.equal(payload.rewardSeeds, 0);
  assert.equal(database.statements.length, 2);
});

test("server resident gift rules include disliked gifts and reject forged resident or gift IDs", async () => {
  const at = new Date("2026-12-30T02:00:00.000Z");
  const save = starterPlayerSave(at.toISOString());
  const dislikedDatabase = fakeDatabase([
    [{ document: save, version: 1 }],
    [{ version: 2, updated_at: at.toISOString() }]
  ]);
  const disliked = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { type: "gift", residentId: "npc_mira", giftId: "clockwork-toy" }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: dislikedDatabase.createSql, now: () => at
  });
  const payload = await disliked.json();
  assert.equal(disliked.status, 200);
  assert.equal(payload.save.friendAdventure.seeds, 6);
  assert.equal(payload.save.friendAdventure.friendship.npc_mira, undefined);
  assert.equal(payload.bondGain, 0);

  const forgedDatabase = fakeDatabase([]);
  const forged = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { type: "gift", residentId: "npc_admin", giftId: "gold-bars", seeds: 999999 }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: forgedDatabase.createSql, now: () => at
  });
  assert.equal(forged.status, 400);
  assert.equal((await forged.json()).code, "INVALID_SOCIAL_REQUEST");
  assert.equal(forgedDatabase.statements.length, 0);
});

test("server resident replies can be reused on the next UTC+7 town day but not repeated on the same day", async () => {
  const firstAt = new Date("2026-12-30T02:00:00.000Z");
  const save = starterPlayerSave(firstAt.toISOString());
  save.npcChat.conversations.npc_mira = { rapport: 2 };
  const firstDatabase = fakeDatabase([
    [{ document: save, version: 1 }],
    [{ version: 2, updated_at: firstAt.toISOString() }]
  ]);
  const first = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 1,
    action: { type: "reply", residentId: "npc_mira", replyId: "listen" }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: firstDatabase.createSql, now: () => firstAt
  });
  const firstPayload = await first.json();
  assert.equal(first.status, 200);
  assert.equal(firstPayload.save.friendAdventure.friendship.npc_mira, 3);
  assert.equal(firstPayload.save.npcChat.conversations.npc_mira.rapport, 3);
  assert.deepEqual(firstPayload.save.friendAdventure.dailyInteractions.repliesUsed.npc_mira, ["listen"]);
  assert.deepEqual(firstPayload.save.friendAdventure.repliesUsed.npc_mira, ["listen"]);

  const duplicateDatabase = fakeDatabase([[{ document: firstPayload.save, version: 2 }]]);
  const duplicate = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 2,
    action: { type: "reply", residentId: "npc_mira", replyId: "listen" }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: duplicateDatabase.createSql, now: () => firstAt
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).code, "FRIEND_REPLY_ALREADY_USED");

  const nextDay = new Date("2026-12-30T17:00:00.000Z");
  const nextDaySave = structuredClone(firstPayload.save);
  nextDaySave.worldClock = {
    schemaVersion: 2,
    worldTimeMs: nextDay.getTime(),
    realMsRemainder: 0,
    paused: false,
    serverSyncAt: nextDay.toISOString()
  };
  const nextDayDatabase = fakeDatabase([
    [{ document: nextDaySave, version: 3 }],
    [{ version: 4, updated_at: nextDay.toISOString() }]
  ]);
  const reused = await handlePlayerSaveApi(request("POST", {
    expectedVersion: 3,
    action: { type: "reply", residentId: "npc_mira", replyId: "listen" }
  }, "signed-token", "/api/player-save/social"), env, {
    verifyToken: signedIn, createSql: nextDayDatabase.createSql, now: () => nextDay
  });
  const reusedPayload = await reused.json();
  assert.equal(reused.status, 200);
  assert.equal(reusedPayload.townDate, "2026-12-31");
  assert.equal(reusedPayload.save.friendAdventure.friendship.npc_mira, 4);
  assert.equal(reusedPayload.save.npcChat.conversations.npc_mira.rapport, 4);
});

test("generic cloud uploads cannot mint online Star Seeds, gifts or canonical friendship", async () => {
  const current = starterPlayerSave("2026-12-30T02:00:00.000Z");
  current.friendAdventure.seeds = 4;
  current.friendAdventure.giftsGiven = 1;
  current.friendAdventure.friendship = { npc_mira: 3 };
  current.friendAdventure.dailyInteractions = {
    townDate: "2026-12-30", repliesUsed: {}, giftedFriendIds: ["npc_mira"]
  };
  current.npcChat.conversations.npc_mira = {
    rapport: 3,
    messages: [],
    likes: [],
    intents: [],
    hangouts: [],
    sharedMoments: []
  };
  const forged = structuredClone(current);
  forged.friendAdventure.seeds = 9999;
  forged.friendAdventure.giftsGiven = 0;
  forged.friendAdventure.friendship.npc_mira = 20;
  forged.friendAdventure.dailyInteractions.giftedFriendIds = [];
  forged.npcChat.conversations.npc_mira.rapport = 20;

  const database = fakeDatabase([
    [{ document: current, version: 5 }],
    [{ version: 6, updated_at: "2026-12-30T02:00:01.000Z" }]
  ]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 5, document: forged
  }), env, { verifyToken: signedIn, createSql: database.createSql });
  const payload = await response.json();
  assert.equal(response.status, 200);
  const saved = JSON.parse(database.statements[1].values[0]);
  assert.equal(saved.friendAdventure.seeds, 4);
  assert.equal(saved.friendAdventure.giftsGiven, 1);
  assert.equal(saved.friendAdventure.friendship.npc_mira, 3);
  assert.deepEqual(saved.friendAdventure.dailyInteractions.giftedFriendIds, ["npc_mira"]);
  assert.equal(saved.npcChat.conversations.npc_mira.rapport, 3);
  assert.equal(payload.version, 6);
});

test("a new cloud Player Save cannot import offline social reward balances", async () => {
  const forged = starterPlayerSave("2026-12-30T02:00:00.000Z");
  forged.friendAdventure.seeds = 99;
  const database = fakeDatabase([]);
  const response = await handlePlayerSaveApi(request("PUT", {
    expectedVersion: 0, document: forged
  }), env, { verifyToken: signedIn, createSql: database.createSql });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "PLAYER_SAVE_INITIAL_SOCIAL_MISMATCH");
  assert.equal(database.statements.length, 0);
});
