import { isWorldCharacterId } from "./world-characters";

export interface CloudPlayerSaveSnapshot<TSave = unknown> {
  save: TSave | null;
  version: number;
  updatedAt: string | null;
}

export interface CloudPlayerSaveWriteResult {
  ok: true;
  version: number;
  updatedAt: string;
}

export type PlayerEstateCloudAction =
  | { action: "buy-plot"; plotId: string }
  | { action: "buy-material"; plotId: string; materialId: "wood" | "leaf" | "petal" | "seed" | "thread" | "glass_bead"; packs?: number }
  | { action: "build-house"; plotId: string; style: "cottage" | "townhouse" | "observatory" | "forest-cabin" | "garden-house" }
  | { action: "city-gather"; buildingId: string; interactionId: string }
  | { action: "city-buy-stock"; buildingId: string; interactionId: string; materialId: "wood" | "leaf" | "petal" | "seed" | "thread" | "glass_bead"; packs?: number }
  | { action: "city-sell-stock"; buildingId: string; interactionId: string; materialId: "wood" | "leaf" | "petal" | "seed" | "thread" | "glass_bead" }
  | { action: "city-order"; buildingId: string; interactionId: string; orderId: string }
  | { action: "city-festival"; buildingId: string; interactionId: string; festivalId: "bloomlight" | "starfall" | "harvest" | "snowglow" }
  | { action: "city-crop"; buildingId: string; interactionId: string; step: "plant" | "water" | "harvest" }
  | { action: "city-craft"; buildingId: string; interactionId: string; recipeId: string }
  | { action: "city-sell-crafted"; buildingId: string; interactionId: string; itemId: "petal_bookmark" | "woven_lantern" | "garden_stool" | "starwind_chime" };

export interface CloudPlayerEstateResult<TSave = unknown> {
  ok: true;
  save: TSave;
  version: number;
  updatedAt: string;
  message: string;
}

export type PlayerWorldClockAction = 'resume' | 'tick' | 'pause' | 'sleep';
export type PlayerFriendQuestCloudAction =
  | { operation: 'start'; friendId: string }
  | { operation: 'progress'; friendId: string; action: 'tree' | 'flower' | 'house' | 'walk' | 'friend' | 'hangout'; actionId: string; targetId?: string }
  | { operation: 'turn-in'; friendId: string };

export interface CloudPlayerFriendQuestResult<TSave = unknown> {
  ok: true;
  alreadyApplied: boolean;
  save: TSave;
  version: number;
  updatedAt?: string;
  message: string;
  progress: number;
  goal: number;
  rewardSeeds: number;
  bondGain: number;
}

export type PlayerSocialCloudAction =
  | { type: 'gift'; residentId: string; giftId: 'pressed-flower' | 'berry-tart' | 'polished-stone' | 'star-charm' | 'clockwork-toy' | 'warm-tea' | 'sea-shell' | 'soft-plush' }
  | { type: 'reply'; residentId: string; replyId: 'listen' | 'cheer' | 'joke' }
  | { type: 'group-hangout'; residentIds: string[]; kind: 'picnic' | 'stargazing' | 'photo' | 'stroll' | 'tea-date' | 'dance'; language: 'en' | 'vi' | 'ja' | 'zh-CN' | 'hi' | 'ko' }
  | { type: 'hangout'; residentId: string; kind: 'picnic' | 'stargazing' | 'photo' | 'stroll' | 'tea-date' | 'dance'; language: 'en' | 'vi' | 'ja' | 'zh-CN' | 'hi' | 'ko' };

export type PlayerDailyRewardProgressKind = 'daily-board' | 'world-life';
export interface CloudPlayerDailyRewardResult<TSave = unknown> extends CloudPlayerEstateResult<TSave> {
  townDate: string;
  reward: { itemId: 'wood' | 'leaf' | 'petal' | 'seed' | 'thread' | 'glass_bead'; amount: number };
}
export interface CloudPlayerDailyActivityResult<TSave = unknown> {
  ok: true;
  alreadyRecorded: boolean;
  save: TSave;
  version: number;
  updatedAt?: string;
  townDate: string;
  progress: number;
  goal: number;
  message: string;
}

export class PlayerSaveCloudApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly currentVersion?: number;

  constructor(message: string, status: number, code?: string, currentVersion?: number) {
    super(message);
    this.name = "PlayerSaveCloudApiError";
    this.status = status;
    this.code = code;
    this.currentVersion = currentVersion;
  }
}

export type PlayerSaveCloudFetch = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

export class PlayerSaveCloudClient {
  private readonly baseUrl: string;
  private readonly getAccessToken: () => Promise<string | null>;
  private readonly fetcher: PlayerSaveCloudFetch;

  constructor(
    baseUrl: string,
    getAccessToken: () => Promise<string | null>,
    fetcher: PlayerSaveCloudFetch = fetch
  ) {
    const raw = String(baseUrl ?? "").trim();
    if (!raw) throw new Error("Cloud Player Save is not configured.");
    let parsed: URL;
    try { parsed = new URL(raw); }
    catch { throw new Error("Cloud Player Save URL is invalid."); }
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
      throw new Error("Cloud Player Save API must use HTTPS outside localhost.");
    }
    this.baseUrl = parsed.toString().replace(/\/+$/, "");
    this.getAccessToken = getAccessToken;
    this.fetcher = fetcher;
  }

  async get<TSave = unknown>(): Promise<CloudPlayerSaveSnapshot<TSave>> {
    const payload = await this.request<CloudPlayerSaveSnapshot<TSave>>("GET");
    if (!payload || !Number.isSafeInteger(payload.version) || payload.version < 0 ||
        !(payload.save === null || (typeof payload.save === "object" && !Array.isArray(payload.save))) ||
        !(payload.updatedAt === null || (typeof payload.updatedAt === "string" && Number.isFinite(Date.parse(payload.updatedAt))))) {
      throw new PlayerSaveCloudApiError("Cloud Player Save returned an invalid response.", 502, "INVALID_RESPONSE");
    }
    if ((payload.version === 0) !== (payload.save === null) ||
        (payload.version === 0) !== (payload.updatedAt === null)) {
      throw new PlayerSaveCloudApiError("Cloud Player Save returned an inconsistent version.", 502, "INVALID_RESPONSE");
    }
    return payload;
  }

  async put<TSave>(expectedVersion: number, document: TSave): Promise<CloudPlayerSaveWriteResult> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0 || expectedVersion > 2_147_483_646) {
      throw new RangeError("Player save version is invalid.");
    }
    const payload = await this.request<CloudPlayerSaveWriteResult>("PUT", { expectedVersion, document });
    if (!payload || payload.ok !== true || !Number.isSafeInteger(payload.version) ||
        payload.version !== expectedVersion + 1 || typeof payload.updatedAt !== "string" ||
        !Number.isFinite(Date.parse(payload.updatedAt))) {
      throw new PlayerSaveCloudApiError("Cloud Player Save returned an invalid write confirmation.", 502, "INVALID_RESPONSE");
    }
    return payload;
  }

  async performEstateAction<TSave = unknown>(
    expectedVersion: number,
    action: PlayerEstateCloudAction
  ): Promise<CloudPlayerEstateResult<TSave>> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1 || expectedVersion > 2_147_483_646) {
      throw new RangeError("Player save version is invalid for an online estate action.");
    }
    if (!action || typeof action !== "object" ||
        !["buy-plot", "buy-material", "build-house", "city-gather", "city-buy-stock", "city-sell-stock", "city-order", "city-festival", "city-crop", "city-craft", "city-sell-crafted"].includes(action.action)) {
      throw new RangeError("Online estate action is invalid.");
    }
    const payload = await this.request<CloudPlayerEstateResult<TSave>>(
      "POST",
      { expectedVersion, action },
      "/api/v1/player-save/estate"
    );
    if (!payload || payload.ok !== true ||
        !payload.save || typeof payload.save !== "object" || Array.isArray(payload.save) ||
        !Number.isSafeInteger(payload.version) || payload.version !== expectedVersion + 1 ||
        typeof payload.updatedAt !== "string" || !Number.isFinite(Date.parse(payload.updatedAt)) ||
        typeof payload.message !== "string" || payload.message.length > 500) {
      throw new PlayerSaveCloudApiError("Online estate service returned an invalid transaction result.", 502, "INVALID_RESPONSE");
    }
    return payload;
  }

  async syncWorldClock<TSave = unknown>(
    expectedVersion: number,
    action: PlayerWorldClockAction
  ): Promise<CloudPlayerEstateResult<TSave>> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1 || expectedVersion > 2_147_483_646) {
      throw new RangeError("Player save version is invalid for a WorldClock action.");
    }
    if (!['resume', 'tick', 'pause', 'sleep'].includes(action)) {
      throw new RangeError("Online WorldClock action is invalid.");
    }
    const payload = await this.request<CloudPlayerEstateResult<TSave>>(
      "POST",
      { expectedVersion, action: { type: action } },
      "/api/v1/player-save/world-clock"
    );
    if (!payload || payload.ok !== true ||
        !payload.save || typeof payload.save !== "object" || Array.isArray(payload.save) ||
        !Number.isSafeInteger(payload.version) || payload.version !== expectedVersion + 1 ||
        typeof payload.updatedAt !== "string" || !Number.isFinite(Date.parse(payload.updatedAt)) ||
        typeof payload.message !== "string" || payload.message.length > 500) {
      throw new PlayerSaveCloudApiError("Online WorldClock service returned an invalid result.", 502, "INVALID_RESPONSE");
    }
    return payload;
  }

  async performFriendQuestAction<TSave = unknown>(
    expectedVersion: number,
    action: PlayerFriendQuestCloudAction
  ): Promise<CloudPlayerFriendQuestResult<TSave>> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1 || expectedVersion > 2_147_483_646) {
      throw new RangeError("Player save version is invalid for a Friend Adventure quest action.");
    }
    if (!action || typeof action !== "object" ||
        !/^(start|progress|turn-in)$/.test(action.operation) ||
        !/^npc_[a-z0-9_-]{2,64}$/i.test(action.friendId) ||
        (action.operation === 'progress' && (
          !['tree','flower','house','walk','friend','hangout'].includes(action.action) ||
          !/^[a-zA-Z0-9][a-zA-Z0-9:_-]{2,127}$/.test(action.actionId) ||
          (action.targetId !== undefined && !/^[a-zA-Z0-9][a-zA-Z0-9:_-]{2,159}$/.test(action.targetId))
        ))) {
      throw new RangeError("Friend Adventure quest action is invalid.");
    }
    const payload = await this.request<CloudPlayerFriendQuestResult<TSave>>(
      "POST",
      { expectedVersion, ...action },
      "/api/v1/player-save/friend-quest"
    );
    if (!payload || payload.ok !== true ||
        !payload.save || typeof payload.save !== "object" || Array.isArray(payload.save) ||
        !Number.isSafeInteger(payload.version) ||
        (payload.version !== expectedVersion + 1 && !(payload.alreadyApplied && payload.version === expectedVersion)) ||
        typeof payload.alreadyApplied !== "boolean" ||
        typeof payload.message !== "string" || payload.message.length > 500 ||
        !Number.isInteger(payload.progress) || payload.progress < 0 ||
        !Number.isInteger(payload.goal) || payload.goal < 1 || payload.progress > payload.goal ||
        !Number.isInteger(payload.rewardSeeds) || payload.rewardSeeds < 0 || payload.rewardSeeds > 9 ||
        !Number.isInteger(payload.bondGain) || payload.bondGain < 0 || payload.bondGain > 2 ||
        (!payload.alreadyApplied && (typeof payload.updatedAt !== "string" || !Number.isFinite(Date.parse(payload.updatedAt))))) {
      throw new PlayerSaveCloudApiError("Online Friend Adventure service returned an invalid result.", 502, "INVALID_RESPONSE");
    }
    return payload;
  }

  async performFriendQuestAction<TSave = unknown>(
    expectedVersion: number,
    action: PlayerFriendQuestCloudAction
  ): Promise<CloudPlayerFriendQuestResult<TSave>> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1 || expectedVersion > 2_147_483_646) {
      throw new RangeError("Player save version is invalid for a Friend Adventure quest action.");
    }
    const validFriendId = typeof action?.friendId === 'string' && /^npc_[a-z0-9_-]{2,64}$/i.test(action.friendId);
    const validOperation = action?.operation === 'start' || action?.operation === 'turn-in' ||
      (action?.operation === 'progress' &&
        ['tree','flower','house','walk','friend','hangout'].includes(action.action) &&
        typeof action.actionId === 'string' &&
        /^[a-zA-Z0-9][a-zA-Z0-9:_-]{2,127}$/.test(action.actionId) &&
        (action.targetId === undefined ||
          (typeof action.targetId === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9:_-]{2,159}$/.test(action.targetId))));
    if (!validFriendId || !validOperation) throw new RangeError("Friend Adventure quest action is invalid.");

    const payload = await this.request<CloudPlayerFriendQuestResult<TSave>>(
      "POST",
      { expectedVersion, ...action },
      "/api/v1/player-save/friend-quest"
    );
    if (!payload || payload.ok !== true ||
        !payload.save || typeof payload.save !== "object" || Array.isArray(payload.save) ||
        !Number.isSafeInteger(payload.version) ||
        (payload.version !== expectedVersion + 1 && !(payload.alreadyApplied && payload.version === expectedVersion)) ||
        typeof payload.alreadyApplied !== "boolean" ||
        typeof payload.message !== "string" || payload.message.length > 500 ||
        !Number.isInteger(payload.progress) || payload.progress < 0 ||
        !Number.isInteger(payload.goal) || payload.goal < 1 || payload.progress > payload.goal ||
        !Number.isInteger(payload.rewardSeeds) || payload.rewardSeeds < 0 || payload.rewardSeeds > 9 ||
        !Number.isInteger(payload.bondGain) || payload.bondGain < 0 || payload.bondGain > 2 ||
        (!payload.alreadyApplied && (typeof payload.updatedAt !== "string" || !Number.isFinite(Date.parse(payload.updatedAt))))) {
      throw new PlayerSaveCloudApiError("Online Friend Adventure service returned an invalid result.", 502, "INVALID_RESPONSE");
    }
    return payload;
  }

  async performSocialAction<TSave = unknown>(
    expectedVersion: number,
    action: PlayerSocialCloudAction
  ): Promise<CloudPlayerEstateResult<TSave> & { townDate: string; bondGain: number }> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1 || expectedVersion > 2_147_483_646) {
      throw new RangeError("Player save version is invalid for a resident interaction.");
    }
    const validAction = action?.type === "group-hangout"
      ? Array.isArray(action.residentIds) && action.residentIds.length >= 2 && action.residentIds.length <= 5 &&
        action.residentIds.every((id) => isWorldCharacterId(id)) &&
        new Set(action.residentIds).size === action.residentIds.length &&
        ["picnic", "stargazing", "photo", "stroll", "tea-date", "dance"].includes(action.kind) &&
        ["en", "vi", "ja", "zh-CN", "hi", "ko"].includes(action.language)
      : action?.type === "hangout"
        ? isWorldCharacterId(action.residentId) &&
          ["picnic", "stargazing", "photo", "stroll", "tea-date", "dance"].includes(action.kind) &&
          ["en", "vi", "ja", "zh-CN", "hi", "ko"].includes(action.language)
        : action?.type === "gift"
        ? ["pressed-flower", "berry-tart", "polished-stone", "star-charm", "clockwork-toy", "warm-tea", "sea-shell", "soft-plush"].includes(action.giftId) &&
          isWorldCharacterId(action.residentId)
        : action?.type === "reply"
          ? ["listen", "cheer", "joke"].includes(action.replyId) && isWorldCharacterId(action.residentId)
          : false;
    if (!validAction) throw new RangeError("Online resident action is invalid.");
    const payload = await this.request<CloudPlayerEstateResult<TSave> & { townDate: string; bondGain: number }>(
      "POST",
      { expectedVersion, action },
      "/api/v1/player-save/social"
    );
    if (!payload || payload.ok !== true ||
        !payload.save || typeof payload.save !== "object" || Array.isArray(payload.save) ||
        !Number.isSafeInteger(payload.version) || payload.version !== expectedVersion + 1 ||
        typeof payload.updatedAt !== "string" || !Number.isFinite(Date.parse(payload.updatedAt)) ||
        typeof payload.message !== "string" || payload.message.length > 500 ||
        typeof payload.townDate !== "string" || payload.townDate.length !== 10 ||
        !Number.isFinite(Date.parse(payload.townDate + "T00:00:00.000Z")) ||
        !Number.isSafeInteger(payload.bondGain) || payload.bondGain < 0 || payload.bondGain > 2) {
      throw new PlayerSaveCloudApiError("Online resident service returned an invalid result.", 502, "INVALID_RESPONSE");
    }
    return payload;
  }

  async performDailyActivityAction<TSave = unknown>(
    expectedVersion: number,
    progressKind: PlayerDailyRewardProgressKind,
    activityId: string,
    actionId: string,
    townDate: string,
    targetId?: string
  ): Promise<CloudPlayerDailyActivityResult<TSave>> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1 || expectedVersion > 2_147_483_646) {
      throw new RangeError("Player save version is invalid for a daily activity action.");
    }
    const dailyBoardActivities = [
      'greet-resident','share-hangout','kind-reply','visit-districts','stroll','visit-homes',
      'gather-materials','picnic','tea-date','stargazing','browse-shops','dance','tend-garden','workshop-production'
    ];
    const worldLifeActivities = ['greet-resident','stroll-together','browse-shops','hidden-object-hunt'];
    const allowed = progressKind === 'daily-board' ? dailyBoardActivities
      : progressKind === 'world-life' ? worldLifeActivities : [];
    if (!allowed.includes(activityId) ||
        !/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,79}$/.test(actionId) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(townDate) ||
        (targetId !== undefined && !/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,95}$/.test(targetId))) {
      throw new RangeError("Daily activity identity is invalid.");
    }
    const payload = await this.request<CloudPlayerDailyActivityResult<TSave>>(
      "POST",
      { expectedVersion, progressKind, activityId, actionId, townDate, ...(targetId ? { targetId } : {}) },
      "/api/v1/player-save/daily-activity"
    );
    if (!payload || payload.ok !== true ||
        !payload.save || typeof payload.save !== "object" || Array.isArray(payload.save) ||
        !Number.isSafeInteger(payload.version) ||
        (payload.version !== expectedVersion + 1 && !(payload.alreadyRecorded && payload.version === expectedVersion)) ||
        typeof payload.alreadyRecorded !== "boolean" ||
        typeof payload.townDate !== "string" || payload.townDate !== townDate ||
        !Number.isInteger(payload.progress) || payload.progress < 0 ||
        !Number.isInteger(payload.goal) || payload.goal < 1 || payload.progress > payload.goal ||
        typeof payload.message !== "string" || payload.message.length > 500 ||
        (!payload.alreadyRecorded && (typeof payload.updatedAt !== "string" || !Number.isFinite(Date.parse(payload.updatedAt))))) {
      throw new PlayerSaveCloudApiError("Online daily activity service returned an invalid result.", 502, "INVALID_RESPONSE");
    }
    return payload;
  }

  async performDailyRewardClaim<TSave = unknown>(
    expectedVersion: number,
    progressKind: PlayerDailyRewardProgressKind,
    missionId: string
  ): Promise<CloudPlayerDailyRewardResult<TSave>> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1 || expectedVersion > 2_147_483_646) {
      throw new RangeError("Player save version is invalid for a daily reward claim.");
    }
    const validMissionId = progressKind === 'daily-board'
      ? /^daily-\d{4}-\d{2}-\d{2}-[a-z0-9-]{1,64}$/.test(missionId)
      : progressKind === 'world-life' && ['daily-residents','daily-stroll','daily-shops','daily-discoveries'].includes(missionId);
    if (!validMissionId) throw new RangeError("Daily reward mission identity is invalid.");

    const payload = await this.request<CloudPlayerDailyRewardResult<TSave>>(
      "POST",
      { expectedVersion, progressKind, missionId },
      "/api/v1/player-save/daily-reward"
    );
    const validItems = ['wood','leaf','petal','seed','thread','glass_bead'];
    if (!payload || payload.ok !== true ||
        !payload.save || typeof payload.save !== "object" || Array.isArray(payload.save) ||
        !Number.isSafeInteger(payload.version) || payload.version !== expectedVersion + 1 ||
        typeof payload.updatedAt !== "string" || !Number.isFinite(Date.parse(payload.updatedAt)) ||
        typeof payload.message !== "string" || payload.message.length > 500 ||
        typeof payload.townDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(payload.townDate) ||
        !Number.isFinite(Date.parse(payload.townDate + "T00:00:00.000Z")) ||
        !payload.reward || !validItems.includes(payload.reward.itemId) ||
        !Number.isInteger(payload.reward.amount) || payload.reward.amount < 1 || payload.reward.amount > 2) {
      throw new PlayerSaveCloudApiError("Online daily reward service returned an invalid result.", 502, "INVALID_RESPONSE");
    }
    return payload;
  }

  private async request<T>(
    method: "GET" | "PUT" | "POST",
    body?: unknown,
    path = "/api/v1/player-save"
  ): Promise<T> {
    let token: string | null;
    try { token = await this.getAccessToken(); }
    catch {
      throw new PlayerSaveCloudApiError("Could not verify your ASTRIX account session.", 401, "AUTH_REQUIRED");
    }
    if (!token || !token.trim()) {
      throw new PlayerSaveCloudApiError("Sign in to your ASTRIX account before syncing your player save.", 401, "AUTH_REQUIRED");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const headers = new Headers({
        authorization: "Bearer " + token,
        accept: "application/json"
      });
      if (body !== undefined) headers.set("content-type", "application/json");
      const response = await this.fetcher(this.baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store"
      });

      let payload: Record<string, unknown> = {};
      try {
        const value = await response.json();
        if (value && typeof value === "object" && !Array.isArray(value)) payload = value as Record<string, unknown>;
      } catch {
        // Report the HTTP status even if an upstream proxy returns non-JSON.
      }

      if (!response.ok) {
        throw new PlayerSaveCloudApiError(
          typeof payload.error === "string" ? payload.error : "Cloud Player Save request failed.",
          response.status,
          typeof payload.code === "string" ? payload.code : undefined,
          Number.isSafeInteger(payload.currentVersion) ? payload.currentVersion as number : undefined
        );
      }
      return payload as T;
    } catch (error) {
      if (error instanceof PlayerSaveCloudApiError) throw error;
      if (controller.signal.aborted) {
        throw new PlayerSaveCloudApiError("Cloud Player Save request timed out. Your local save is still safe.", 408, "REQUEST_TIMEOUT");
      }
      throw new PlayerSaveCloudApiError(
        "Could not reach cloud Player Save. Your local save is still safe.",
        0,
        "NETWORK_ERROR"
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}
