import { describe, expect, it, vi } from "vitest";
import { PlayerSaveCloudApiError, PlayerSaveCloudClient } from "./player-save-cloud";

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

  it("claims the daily social reward without trusting a client-supplied resident or amount", async () => {
    const nextSave = { ...save, friendAdventure: { seeds: 10 } };
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save/social");
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 8,
        action: { type: "claim-daily-social" }
      });
      return response({
        ok: true, save: nextSave, version: 9,
        updatedAt: "2026-12-30T02:10:00.000Z",
        message: "Daily social reward claimed: +2 Star Seeds.",
        townDate: "2026-12-30", bondGain: 0
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    const result = await client.performSocialAction<typeof nextSave>(8, { type: "claim-daily-social" });
    expect(result.version).toBe(9);
    expect(result.bondGain).toBe(0);
    expect(result.save.friendAdventure.seeds).toBe(10);
  });

  it("claims server-verified skill rewards using only a fixed skill identifier", async () => {
    const nextSave = { ...save, friendAdventure: { seeds: 10 } };
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body))).toEqual({
        expectedVersion: 10,
        action: { type: "claim-daily-skill", skillId: "foraging" }
      });
      return response({
        ok: true, save: nextSave, version: 11,
        updatedAt: "2026-12-30T02:20:00.000Z",
        message: "Daily foraging reward claimed: +2 Star Seeds.",
        townDate: "2026-12-30", bondGain: 0
      });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "signed-jwt", fetcher);
    const result = await client.performSocialAction<typeof nextSave>(10, {
      type: "claim-daily-skill", skillId: "foraging"
    });
    expect(result.version).toBe(11);
    await expect(client.performSocialAction(10, {
      type: "claim-daily-skill", skillId: "admin" as never
    })).rejects.toThrow(/invalid/i);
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

});
