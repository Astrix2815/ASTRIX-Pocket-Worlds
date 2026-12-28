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

  it("uploads and downloads the selected player-owned character as part of schema v7", async () => {
    const character = {
      schemaVersion: 1,
      id: "player_character_0001020304050607",
      name: "Mây",
      bio: "",
      concept: "A gentle cloud fox.",
      appearance: {
        bodyBase: "petite",
        palette: { skin: 0xf1c6a5, hair: 0x9a80b4, outfit: 0x77b89a, trim: 0xf3d59a, accent: 0x8b79b5 },
        style: { hair: 12, outfit: 5, accessory: 9, eye: 3, head: 7 }
      },
      personality: { traits: ["gentle"], hobbies: ["sketching"], likes: ["mint tea"], dislikes: [] },
      background: "",
      greeting: "Hello!"
    };
    const playerSaveV7 = {
      ...save,
      schemaVersion: 7,
      estate: { schemaVersion: 1, coins: 1_875, ownedPlots: [], buildings: [] },
      farm: { schemaVersion: 1, planters: {} },
      worldClock: { schemaVersion: 1, worldTimeMs: Date.parse("2026-12-27T14:00:00.000Z"), realMsRemainder: 0, paused: false },
      playerCharacters: { schemaVersion: 1, characters: [character], selectedCharacterId: character.id }
    };
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body)) as {
        expectedVersion: number;
        document: typeof playerSaveV7;
      };
      expect(payload.expectedVersion).toBe(4);
      expect(payload.document.schemaVersion).toBe(7);
      expect(payload.document.playerCharacters.selectedCharacterId).toBe(character.id);
      expect(payload.document.playerCharacters.characters).toEqual([character]);
      return response({ ok: true, version: 5, updatedAt: "2026-12-23T11:00:00.000Z" });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.put(4, playerSaveV7)).resolves.toMatchObject({ ok: true, version: 5 });
    expect(fetcher).toHaveBeenCalledTimes(1);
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

});
