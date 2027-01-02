import { describe, expect, it, vi } from "vitest";
import { PlayerSaveCloudApiError, PlayerSaveCloudClient, retryPlayerSaveVersionConflicts } from "./player-save-cloud";

const save = {
  schemaVersion: 3,
  updatedAt: "2026-12-23T10:00:00.000Z",
  profile: { displayName: "Mira" },
  friendAdventure: {},
  storybook: {},
  npcChat: {},
  inventory: { schemaVersion: 1, items: { wood: 3 }, harvestedNodes: [] }
};

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}

describe("PlayerSaveCloudClient", () => {
  it("requires HTTPS and a valid cloud URL outside localhost", () => {
    expect(() => new PlayerSaveCloudClient("", async () => "token")).toThrow(/not configured/);
    expect(() => new PlayerSaveCloudClient("not a URL", async () => "token")).toThrow(/invalid/);
    expect(() => new PlayerSaveCloudClient("http://cloud.example", async () => "token")).toThrow(/HTTPS/);
    expect(() => new PlayerSaveCloudClient("http://localhost:8787", async () => "token")).not.toThrow();
  });

  it("never sends requests without a signed-in JWT", async () => {
    const fetcher = vi.fn<(...args: Parameters<typeof fetch>) => Promise<Response>>();
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => null, fetcher);
    await expect(client.get()).rejects.toMatchObject({ status: 401, code: "AUTH_REQUIRED" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("records a daily activity action with server date, optional target and version", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/daily-activity");
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 7,
        progressKind: "daily-board",
        activityId: "greet-resident",
        actionId: "greet-action-001",
        townDate: "2027-01-02",
        targetId: "npc_mira"
      });
      return response({
        ok: true,
        alreadyRecorded: false,
        save,
        version: 8,
        updatedAt: "2027-01-02T03:00:00.000Z",
        townDate: "2027-01-02",
        progress: 1,
        goal: 1,
        message: "Daily activity action recorded."
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    await expect(client.performDailyActivityAction(
      7, "daily-board", "greet-resident", "greet-action-001", "2027-01-02", "npc_mira"
    )).resolves.toMatchObject({ version: 8, progress: 1, goal: 1, alreadyRecorded: false });
  });

  it("accepts a server duplicate without a version bump and rejects unsupported targets", async () => {
    const fetcher = vi.fn(async () => response({
      ok: true,
      alreadyRecorded: true,
      save,
      version: 7,
      townDate: "2027-01-02",
      progress: 1,
      goal: 1,
      message: "Daily activity action was already recorded."
    }));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    await expect(client.performDailyActivityAction(
      7, "daily-board", "greet-resident", "greet-action-002", "2027-01-02", "npc_mira"
    )).resolves.toMatchObject({ alreadyRecorded: true, version: 7 });
    await expect(client.performDailyActivityAction(
      7, "daily-board", "admin-reward", "action-1", "2027-01-02"
    )).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("claims a completed daily reward through the versioned account endpoint", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/daily-reward");
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 12,
        progressKind: "daily-board",
        missionId: "daily-2027-01-02-greet-resident"
      });
      return response({
        ok: true,
        save,
        version: 13,
        updatedAt: "2027-01-02T03:00:00.000Z",
        townDate: "2027-01-02",
        reward: { itemId: "petal", amount: 1 },
        message: "Daily activity reward claimed."
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    await expect(client.performDailyRewardClaim(12, "daily-board", "daily-2027-01-02-greet-resident"))
      .resolves.toMatchObject({ version: 13, townDate: "2027-01-02", reward: { itemId: "petal", amount: 1 } });
  });

  it("rejects invalid daily reward identities before making a request", async () => {
    const fetcher = vi.fn(async () => response({}));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    await expect(client.performDailyRewardClaim(12, "daily-board", "daily-2027-01-02-birthday-npc_mira")).rejects.toThrow();
    await expect(client.performDailyRewardClaim(12, "world-life", "daily-2027-01-02-unknown")).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("reads an empty cloud account without inventing a local save", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save");
      expect(init?.method).toBe("GET");
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer signed-jwt");
      expect(init?.cache).toBe("no-store");
      return response({ save: null, version: 0, updatedAt: null });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example/", async () => "signed-jwt", fetcher);
    await expect(client.get()).resolves.toEqual({ save: null, version: 0, updatedAt: null });
  });

  it("reads a versioned account save and validates its metadata", async () => {
    const fetcher = vi.fn(async () => response({
      save, version: 4, updatedAt: "2026-12-23T10:00:00.000Z"
    }));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    const result = await client.get<typeof save>();
    expect(result.version).toBe(4);
    expect(result.save?.inventory.items.wood).toBe(3);
  });

  it("uploads a complete player-save document with an explicit expected version", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe("PUT");
      expect(JSON.parse(String(init?.body))).toEqual({ expectedVersion: 4, document: save });
      return response({ ok: true, version: 5, updatedAt: "2026-12-23T11:00:00.000Z" });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.put(4, save)).resolves.toEqual({
      ok: true, version: 5, updatedAt: "2026-12-23T11:00:00.000Z"
    });
  });

  it("surfaces version conflicts without silently retrying", async () => {
    const fetcher = vi.fn(async () => response({
      error: "A newer player save already exists.",
      code: "VERSION_CONFLICT",
      currentVersion: 8
    }, 409));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.put(6, save)).rejects.toMatchObject({
      status: 409, code: "VERSION_CONFLICT", currentVersion: 8
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed server version responses and invalid local versions", async () => {
    const invalid = new PlayerSaveCloudClient("https://cloud.example", async () => "token",
      async () => response({ save: null, version: 2, updatedAt: null }));
    await expect(invalid.get()).rejects.toBeInstanceOf(PlayerSaveCloudApiError);
    await expect(invalid.put(-1, save)).rejects.toThrow(/version/);
  });

  it("executes an online estate transaction with the authenticated version and action only", async () => {
    const nextSave = {
      ...save,
      schemaVersion: 5,
      estate: { schemaVersion: 1, coins: 1950, ownedPlots: ["lot-northwest"], buildings: [] },
      farm: { schemaVersion: 1, planters: {} }
    };
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/estate");
      expect(init?.method).toBe("POST");
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer signed-jwt");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 6,
        action: { action: "buy-plot", plotId: "lot-northwest" }
      });
      return response({
        ok: true,
        save: nextSave,
        version: 7,
        updatedAt: "2026-12-24T05:00:00.000Z",
        message: "Land purchased. This plot is now yours."
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    const result = await client.performEstateAction<typeof nextSave>(6, {
      action: "buy-plot",
      plotId: "lot-northwest"
    });
    expect(result.version).toBe(7);
    expect(result.save.estate.coins).toBe(1950);
  });


  it("sends server-authored city-gather actions through the versioned economy endpoint", async () => {
    const nextSave={...save,schemaVersion:5,inventory:{schemaVersion:1,items:{leaf:1,petal:1},harvestedNodes:[
      "nexus-city:gather:2026-12-27:city-building-greenhouse-02:seedling"
    ]},estate:{schemaVersion:1,coins:2400,ownedPlots:[],buildings:[]},farm:{schemaVersion:1,planters:{}}};
    const fetcher=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/estate");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion:3,
        action:{action:"city-gather",buildingId:"city-building-greenhouse-02",interactionId:"seedling"}
      });
      return response({ok:true,save:nextSave,version:4,updatedAt:"2026-12-27T09:00:00.000Z",message:"Gathering complete."});
    });
    const client=new PlayerSaveCloudClient("https://cloud.example",async()=>"token",fetcher);
    const result=await client.performEstateAction<typeof nextSave>(3,{
      action:"city-gather",buildingId:"city-building-greenhouse-02",interactionId:"seedling"
    });
    expect(result.version).toBe(4);
    expect(result.save.inventory.items).toEqual({leaf:1,petal:1});
  });

  it("supports fixed city orders without allowing a client-supplied reward", async () => {
    const fetcher=vi.fn(async(_input:RequestInfo|URL,init?:RequestInit)=>{
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion:4,
        action:{action:"city-order",buildingId:"city-building-artisan-guild-08",interactionId:"guild-board",orderId:"guildhall-supply-delivery"}
      });
      return response({ok:true,save:{...save,schemaVersion:5,estate:{schemaVersion:1,coins:2490,ownedPlots:[],buildings:[]},farm:{schemaVersion:1,planters:{}}},version:5,updatedAt:"2026-12-27T09:00:00.000Z",message:"Town order fulfilled."});
    });
    const client=new PlayerSaveCloudClient("https://cloud.example",async()=>"token",fetcher);
    await client.performEstateAction(4,{
      action:"city-order",buildingId:"city-building-artisan-guild-08",interactionId:"guild-board",orderId:"guildhall-supply-delivery"
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("sends a typed seasonal festival claim without allowing client rewards", async () => {
    const nextSave={...save,schemaVersion:5,inventory:{schemaVersion:1,items:{petal:2,seed:1},harvestedNodes:[
      "nexus-city:festival:2026-03-20:bloomlight"
    ]},estate:{schemaVersion:1,coins:2400,ownedPlots:[],buildings:[]},farm:{schemaVersion:1,planters:{}}};
    const fetcher=vi.fn(async(_input:RequestInfo|URL,init?:RequestInit)=>{
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion:5,
        action:{
          action:"city-festival",
          buildingId:"city-building-greenhouse-02",
          interactionId:"seed-box",
          festivalId:"bloomlight"
        }
      });
      return response({
        ok:true,save:nextSave,version:6,
        updatedAt:"2026-03-20T03:00:00.000Z",
        message:"Festival gift collected."
      });
    });
    const client=new PlayerSaveCloudClient("https://cloud.example",async()=>"token",fetcher);
    const result=await client.performEstateAction<typeof nextSave>(5,{
      action:"city-festival",buildingId:"city-building-greenhouse-02",
      interactionId:"seed-box",festivalId:"bloomlight"
    });
    expect(result.version).toBe(6);
    expect(result.save.inventory.items).toEqual({petal:2,seed:1});
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("surfaces stale online estate versions without retrying or changing the save", async () => {
    const fetcher = vi.fn(async () => response({
      error: "A newer Player Save already exists.",
      code: "VERSION_CONFLICT",
      currentVersion: 8
    }, 409));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.performEstateAction(7, {
      action: "buy-plot",
      plotId: "lot-northwest"
    })).rejects.toMatchObject({ status: 409, code: "VERSION_CONFLICT", currentVersion: 8 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('sends only a typed WorldClock action and accepts a server-stamped save response', async () => {
    const payloadSave = {
      schemaVersion: 8,
      worldClock: {
        schemaVersion: 2,
        worldTimeMs: 1_798_600_000_000,
        realMsRemainder: 0,
        paused: false,
        serverSyncAt: "2026-12-30T01:00:00.000Z"
      }
    };
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/world-clock");
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 7,
        action: { type: "tick" }
      });
      return response({
        ok: true, save: payloadSave, version: 8,
        updatedAt: "2026-12-30T01:00:00.000Z", message: "Town clock synchronized."
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    const result = await client.syncWorldClock(7, "tick");
    expect(result.version).toBe(8);
    expect(result.save).toEqual(payloadSave);
  });

  it('rejects invalid client WorldClock actions and malformed server confirmations', async () => {
    const fetcher = vi.fn(async () => response({
      ok: true, save: {}, version: 3,
      updatedAt: "2026-12-30T01:00:00.000Z", message: "ok"
    }));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.syncWorldClock(2, 'warp' as never)).rejects.toThrow(/invalid/i);
    expect(fetcher).not.toHaveBeenCalled();
    await expect(client.syncWorldClock(2, "tick")).resolves.toMatchObject({ version: 3 });
  });

  it("sends a typed online gift transaction and validates its UTC+7 result", async () => {
    const saveWithSocial = {
      schemaVersion: 8,
      friendAdventure: { seeds: 6, friendship: { npc_mira: 2 } },
      worldClock: {
        schemaVersion: 2,
        worldTimeMs: Date.parse("2026-12-30T02:00:00.000Z"),
        realMsRemainder: 0,
        paused: false,
        serverSyncAt: "2026-12-30T02:00:00.000Z"
      }
    };
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/social");
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 4,
        action: { type: "gift", residentId: "npc_mira", giftId: "pressed-flower" }
      });
      return response({
        ok: true,
        save: saveWithSocial,
        version: 5,
        updatedAt: "2026-12-30T02:00:01.000Z",
        message: "Gift given.",
        townDate: "2026-12-30",
        bondGain: 2
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    const result = await client.performSocialAction(4, {
      type: "gift", residentId: "npc_mira", giftId: "pressed-flower"
    });
    expect(result.version).toBe(5);
    expect(result.townDate).toBe("2026-12-30");
    expect(result.bondGain).toBe(2);
    expect(result.save).toEqual(saveWithSocial);
  });

  it("sends a typed online one-to-one hangout and validates the authoritative bond", async () => {
    const saveWithMemory = {
      schemaVersion: 8,
      friendAdventure: { friendship: { npc_mira: 2 } },
      npcChat: {
        conversations: {
          npc_mira: { rapport: 2, dailyHangouts: { townDate: "2026-12-30", kinds: ["tea-date"] } }
        }
      }
    };
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/social");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 5,
        action: { type: "hangout", residentId: "npc_mira", kind: "tea-date", language: "vi" }
      });
      return response({
        ok: true, save: saveWithMemory, version: 6,
        updatedAt: "2026-12-30T02:00:01.000Z", message: "Resident hangout memory saved.",
        townDate: "2026-12-30", bondGain: 2
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.performSocialAction(5, {
      type: "hangout", residentId: "npc_mira", kind: "tea-date", language: "vi"
    })).resolves.toMatchObject({ version: 6, bondGain: 2, save: saveWithMemory });
  });

  it("starts a Friend Adventure quest through a versioned server transaction", async () => {
    const questSave = {
      schemaVersion: 8,
      friendAdventure: {
        seeds: 5,
        friendship: {},
        activeQuest: { questId: "quest-npc_mira", friendId: "npc_mira", progress: 0, visitedTargetIds: [] },
        completedQuestIds: []
      }
    };
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/friend-quest");
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 10,
        operation: "start",
        friendId: "npc_mira"
      });
      return response({
        ok: true, alreadyApplied: false, save: questSave, version: 11,
        updatedAt: "2027-01-02T03:00:00.000Z",
        message: "Friend Adventure request started.",
        progress: 0, goal: 2, rewardSeeds: 0, bondGain: 0
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.performFriendQuestAction(10, {
      operation: "start", friendId: "npc_mira"
    })).resolves.toMatchObject({
      version: 11, progress: 0, goal: 2, rewardSeeds: 0, bondGain: 0
    });
  });

  it("rejects forged Friend Adventure givers, progress actions and target identities before request", async () => {
    const fetcher = vi.fn(async () => response({}));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.performFriendQuestAction(10, {
      operation: "start", friendId: "npc_unknown"
    })).rejects.toThrow();
    await expect(client.performFriendQuestAction(10, {
      operation: "progress", friendId: "npc_mira", action: "flower",
      actionId: "quest-action-001", targetId: "astrix-multiverse-lobby:flower-bed-01"
    })).rejects.toThrow();
    await expect(client.performFriendQuestAction(10, {
      operation: "progress", friendId: "npc_mira", action: "admin-reward" as never,
      actionId: "quest-action-001"
    })).rejects.toThrow();
    await expect(client.performFriendQuestAction(10, {
      operation: "progress", friendId: "npc_mira", action: "tree",
      actionId: "quest-action-001", targetId: "not a valid target!"
    })).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sends an online group hangout for distinct residents and validates the account result", async () => {
    const saveWithGroupMemories = {
      schemaVersion: 8,
      friendAdventure: { seeds: 6, friendship: { npc_mira: 2, npc_pip: 2 } },
      npcChat: {
        conversations: {
          npc_mira: { rapport: 2, dailyHangouts: { townDate: "2026-12-30", kinds: ["picnic"] } },
          npc_pip: { rapport: 2, dailyHangouts: { townDate: "2026-12-30", kinds: ["picnic"] } }
        }
      },
      worldClock: {
        schemaVersion: 2,
        worldTimeMs: Date.parse("2026-12-30T02:00:00.000Z"),
        realMsRemainder: 0,
        paused: false,
        serverSyncAt: "2026-12-30T02:00:00.000Z"
      }
    };
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/social");
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 9,
        action: {
          type: "group-hangout",
          residentIds: ["npc_mira", "npc_pip"],
          kind: "picnic",
          language: "vi"
        }
      });
      return response({
        ok: true,
        save: saveWithGroupMemories,
        version: 10,
        updatedAt: "2026-12-30T02:00:01.000Z",
        message: "Group hangout memories saved for your residents.",
        townDate: "2026-12-30",
        bondGain: 2
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    const result = await client.performSocialAction(9, {
      type: "group-hangout",
      residentIds: ["npc_mira", "npc_pip"],
      kind: "picnic",
      language: "vi"
    });
    expect(result.version).toBe(10);
    expect(result.townDate).toBe("2026-12-30");
    expect(result.bondGain).toBe(2);
    expect(result.save).toEqual(saveWithGroupMemories);
  });

  it("rejects duplicate residents, unsupported hangouts and oversized group rosters before request", async () => {
    const fetcher = vi.fn(async () => response({}));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    await expect(client.performSocialAction(3, {
      type: "group-hangout", residentIds: ["npc_mira", "npc_mira"], kind: "picnic", language: "en"
    })).rejects.toThrow(/invalid/i);
    await expect(client.performSocialAction(3, {
      type: "group-hangout", residentIds: ["npc_mira", "npc_pip"], kind: "admin-party" as never, language: "en"
    })).rejects.toThrow(/invalid/i);
    await expect(client.performSocialAction(3, {
      type: "group-hangout",
      residentIds: ["npc_mira", "npc_pip", "npc_fern", "npc_bram", "npc_mochi", "npc_lumi"],
      kind: "picnic", language: "en"
    })).rejects.toThrow(/invalid/i);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects forged online social action IDs and malformed confirmations", async () => {
    const fetcher = vi.fn(async () => response({
      ok: true, save: {}, version: 3,
      updatedAt: "2026-12-30T02:00:00.000Z", message: "ok",
      townDate: "2026-12-30", bondGain: 1
    }));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.performSocialAction(2, {
      type: "gift", residentId: "npc_admin", giftId: "pressed-flower"
    })).rejects.toThrow(/invalid/i);
    await expect(client.performSocialAction(2, {
      type: "reply", residentId: "npc_mira", replyId: "admin" as never
    })).rejects.toThrow(/invalid/i);
    expect(fetcher).not.toHaveBeenCalled();
    await expect(client.performSocialAction(2, {
      type: "reply", residentId: "npc_mira", replyId: "listen"
    })).resolves.toMatchObject({ version: 3, townDate: "2026-12-30", bondGain: 1 });
  });


  it("retries only version conflicts and succeeds after fetching a fresh snapshot", async () => {
    const conflict = new PlayerSaveCloudApiError("Version changed.", 409, "VERSION_CONFLICT", 8);
    const operation = vi.fn()
      .mockRejectedValueOnce(conflict)
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce({ version: 9 });
    await expect(retryPlayerSaveVersionConflicts(operation)).resolves.toEqual({ version: 9 });
    expect(operation).toHaveBeenCalledTimes(3);
    expect(operation.mock.calls.map(([attempt]) => attempt)).toEqual([0, 1, 2]);
  });

  it("does not retry authentication, network, date, or validation failures", async () => {
    const failures = [
      new PlayerSaveCloudApiError("Sign in.", 401, "AUTH_REQUIRED"),
      new PlayerSaveCloudApiError("Offline.", 0, "NETWORK_ERROR"),
      new PlayerSaveCloudApiError("Town day changed.", 409, "TOWN_DATE_CONFLICT"),
      new PlayerSaveCloudApiError("Bad response.", 502, "INVALID_RESPONSE")
    ];
    for (const failure of failures) {
      const operation = vi.fn().mockRejectedValue(failure);
      await expect(retryPlayerSaveVersionConflicts(operation)).rejects.toBe(failure);
      expect(operation).toHaveBeenCalledTimes(1);
    }
  });

  it("stops after the configured retry budget and validates the retry limit", async () => {
    const conflict = new PlayerSaveCloudApiError("Version changed.", 409, "VERSION_CONFLICT", 12);
    const operation = vi.fn().mockRejectedValue(conflict);
    await expect(retryPlayerSaveVersionConflicts(operation, 2)).rejects.toBe(conflict);
    expect(operation).toHaveBeenCalledTimes(2);
    await expect(retryPlayerSaveVersionConflicts(operation, 0)).rejects.toThrow(/between one and five/);
    expect(operation).toHaveBeenCalledTimes(2);
  });

});
