/**
 * Pocket Worlds entry point for the canonical ASTRIX Astral Arcade engines.
 * A run is hosted/validated by the ASTRIX service; clients never calculate or
 * grant Astral Activity Points. The adapter intentionally mirrors the bot's
 * four stable game keys and six canonical difficulty tiers.
 */
export const ASTRIX_ARCADE_SCHEMA = 1 as const;
export const ASTRIX_ARCADE_SOURCE = 'astrix-astral-arcade' as const;
export type AstrixArcadeGame = 'memory' | 'cipher' | 'expedition' | 'raid';
export type AstrixArcadeDifficulty = 'initiate' | 'adept' | 'expert' | 'master' | 'nightmare' | 'impossible';
export type AstrixArcadeSessionState = 'briefing' | 'active' | 'completed' | 'abandoned';

export interface AstrixArcadeGameDefinition {
  id: AstrixArcadeGame;
  title: string;
  description: string;
  questionType: string;
  encounterCounts: Readonly<Record<AstrixArcadeDifficulty, number>>;
  soloEnabled: boolean;
  multiplayerEnabled: boolean;
}
export interface AstrixArcadeLaunch {
  schemaVersion: typeof ASTRIX_ARCADE_SCHEMA;
  source: typeof ASTRIX_ARCADE_SOURCE;
  game: AstrixArcadeGame;
  difficulty: AstrixArcadeDifficulty;
  worldId: string;
  venueId: string;
  idempotencyKey: string;
  locale: 'en' | 'vi' | 'ja' | 'zh-CN' | 'hi' | 'ko';
}
export interface AstrixArcadeSessionReceipt {
  schemaVersion: typeof ASTRIX_ARCADE_SCHEMA;
  source: typeof ASTRIX_ARCADE_SOURCE;
  sessionId: string;
  game: AstrixArcadeGame;
  difficulty: AstrixArcadeDifficulty;
  state: AstrixArcadeSessionState;
  score: number;
  won: boolean;
  completedAt: string;
  resultId: string;
  signature: string;
}
export const ASTRIX_ARCADE_GAMES: readonly AstrixArcadeGameDefinition[] = Object.freeze([
  { id: 'memory', title: 'Astral Paradox', description: 'Investigate causal records and prove the impossible claim.', questionType: 'investigation', encounterCounts: { initiate: 3, adept: 4, expert: 5, master: 6, nightmare: 7, impossible: 8 }, soloEnabled: true, multiplayerEnabled: false },
  { id: 'cipher', title: 'Astral Cipher', description: 'Decode layered signals, keys and transformations.', questionType: 'cryptography', encounterCounts: { initiate: 3, adept: 4, expert: 5, master: 6, nightmare: 7, impossible: 8 }, soloEnabled: true, multiplayerEnabled: false },
  { id: 'expedition', title: 'Geode Fracture Protocol', description: 'Solve resource constraints and stabilize a fractured expedition.', questionType: 'constraint_challenge', encounterCounts: { initiate: 3, adept: 4, expert: 5, master: 6, nightmare: 7, impossible: 8 }, soloEnabled: true, multiplayerEnabled: false },
  { id: 'raid', title: 'Astral Raid', description: 'Coordinate tactical choices across a multi-turn encounter.', questionType: 'strategy', encounterCounts: { initiate: 3, adept: 4, expert: 5, master: 6, nightmare: 7, impossible: 8 }, soloEnabled: true, multiplayerEnabled: false }
]);

export function createAstrixArcadeLaunch(input: AstrixArcadeLaunch): AstrixArcadeLaunch {
  if (input.schemaVersion !== ASTRIX_ARCADE_SCHEMA || input.source !== ASTRIX_ARCADE_SOURCE ||
      !ASTRIX_ARCADE_GAMES.some((game) => game.id === input.game) ||
      !['initiate', 'adept', 'expert', 'master', 'nightmare', 'impossible'].includes(input.difficulty) ||
      !input.idempotencyKey || input.idempotencyKey.length > 128 ||
      !input.worldId || input.worldId.length > 96 || !input.venueId || input.venueId.length > 96 ||
      !['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'].includes(input.locale)) {
    throw new TypeError('Invalid ASTRIX Arcade launch request');
  }
  return { ...input };
}

export function parseAstrixArcadeReceipt(value: unknown): AstrixArcadeSessionReceipt {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Invalid ASTRIX Arcade receipt');
  const receipt = value as Record<string, unknown>;
  if (receipt.schemaVersion !== ASTRIX_ARCADE_SCHEMA || receipt.source !== ASTRIX_ARCADE_SOURCE ||
      typeof receipt.sessionId !== 'string' || !receipt.sessionId ||
      !ASTRIX_ARCADE_GAMES.some((game) => game.id === receipt.game) ||
      !['initiate', 'adept', 'expert', 'master', 'nightmare', 'impossible'].includes(String(receipt.difficulty)) ||
      !['completed', 'abandoned'].includes(String(receipt.state)) ||
      !Number.isSafeInteger(receipt.score) || Number(receipt.score) < 0 ||
      typeof receipt.won !== 'boolean' || typeof receipt.completedAt !== 'string' ||
      !Number.isFinite(Date.parse(receipt.completedAt)) ||
      typeof receipt.resultId !== 'string' || !receipt.resultId ||
      typeof receipt.signature !== 'string' || !receipt.signature) {
    throw new TypeError('Invalid ASTRIX Arcade receipt');
  }
  return receipt as unknown as AstrixArcadeSessionReceipt;
}

/** Idempotency key is stable for a player intent; server enforces one result claim. */
export function createArcadeIdempotencyKey(playerId: string, intentId: string): string {
  if (!playerId || playerId.length > 128 || !intentId || intentId.length > 128) {
    throw new TypeError('Invalid Arcade idempotency identity');
  }
  return 'pw:' + playerId + ':' + intentId;
}

export interface AstrixArcadeWebControlOption {
  label: string;
  value: string;
  description?: string | null;
  default?: boolean;
}

export interface AstrixArcadeWebControl {
  id: string;
  type: "button" | "select";
  label?: string;
  style?: number;
  placeholder?: string;
  disabled: boolean;
  minValues?: number;
  maxValues?: number;
  options?: readonly AstrixArcadeWebControlOption[];
}

export interface AstrixArcadeWebModalField {
  id: "answer" | "key" | "routeCount";
  label: string;
  required: boolean;
  maxLength: number;
}

export interface AstrixArcadeWebModal {
  type: "answer" | "cipher-key";
  title: string;
  runId: string;
  encounterIndex: number;
  fields: readonly AstrixArcadeWebModalField[];
}

export interface AstrixArcadeWebSession {
  runId: string;
  game: AstrixArcadeGame;
  difficulty: AstrixArcadeDifficulty;
  finished: boolean;
  state?: "completed" | "abandoned";
  progress?: { completed: number; total: number; index: number };
  title?: string;
  description?: string;
  controls?: readonly AstrixArcadeWebControl[];
  modal?: AstrixArcadeWebModal | null;
  notices?: readonly { content: string; ephemeral: boolean }[];
  summary?: {
    encounters_total?: number;
    encounters_completed?: number;
    attempts?: number;
    wrong_answers?: number;
    correct_answers?: number;
    hints_used?: number;
    hint_penalty?: number;
    performance_score?: number;
    accuracy?: number;
  };
  rewardEligible?: boolean;
  resultTitle?: string;
  resultText?: string;
}

export type AstrixArcadeFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export class AstrixArcadeWebApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "AstrixArcadeWebApiError";
    this.status = status;
    this.code = code;
  }
}

function parseAstrixArcadeWebSession(value: unknown): AstrixArcadeWebSession {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("ASTRIX Arcade returned an invalid session.");
  }
  const session = value as Record<string, unknown>;
  if (typeof session.runId !== "string" || !/^[a-f0-9]{8,32}$/.test(session.runId) ||
      !ASTRIX_ARCADE_GAMES.some((game) => game.id === session.game) ||
      !["initiate", "adept", "expert", "master", "nightmare", "impossible"].includes(String(session.difficulty)) ||
      typeof session.finished !== "boolean") {
    throw new TypeError("ASTRIX Arcade returned an invalid session.");
  }
  if (!session.finished) {
    if (!session.progress || typeof session.progress !== "object" ||
        !Number.isSafeInteger((session.progress as Record<string, unknown>).completed) ||
        !Number.isSafeInteger((session.progress as Record<string, unknown>).total) ||
        !Array.isArray(session.controls) || session.controls.length > 32) {
      throw new TypeError("ASTRIX Arcade session state is incomplete.");
    }
    for (const raw of session.controls) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new TypeError("Invalid Arcade control.");
      const control = raw as Record<string, unknown>;
      if (typeof control.id !== "string" || control.id.length < 1 || control.id.length > 128 ||
          !["button", "select"].includes(String(control.type)) || typeof control.disabled !== "boolean") {
        throw new TypeError("Invalid Arcade control.");
      }
      if (control.type === "button" && (typeof control.label !== "string" || control.label.length > 100)) {
        throw new TypeError("Invalid Arcade button.");
      }
      if (control.type === "select") {
        if (!Array.isArray(control.options) || control.options.length < 1 || control.options.length > 25 ||
            !control.options.every((option) => option && typeof option === "object" &&
              typeof (option as Record<string, unknown>).label === "string" &&
              typeof (option as Record<string, unknown>).value === "string")) {
          throw new TypeError("Invalid Arcade selection.");
        }
      }
    }
  }
  if (session.modal !== undefined && session.modal !== null) {
    const modal = session.modal as Record<string, unknown>;
    if (!modal || !["answer", "cipher-key"].includes(String(modal.type)) ||
        modal.runId !== session.runId || !Number.isSafeInteger(modal.encounterIndex) ||
        !Array.isArray(modal.fields) || modal.fields.length < 1 || modal.fields.length > 3) {
      throw new TypeError("Invalid Arcade answer form.");
    }
    for (const field of modal.fields) {
      if (!field || typeof field !== "object" ||
          !["answer", "key", "routeCount"].includes(String((field as Record<string, unknown>).id)) ||
          typeof (field as Record<string, unknown>).label !== "string" ||
          !Number.isSafeInteger((field as Record<string, unknown>).maxLength)) {
        throw new TypeError("Invalid Arcade answer form field.");
      }
    }
  }
  return session as unknown as AstrixArcadeWebSession;
}

export class AstrixArcadeWebClient {
  private readonly baseUrl: string;
  private readonly getAccessToken: () => Promise<string | null>;
  private readonly fetcher: AstrixArcadeFetch;

  constructor(
    baseUrl: string,
    getAccessToken: () => Promise<string | null>,
    fetcher: AstrixArcadeFetch = fetch
  ) {
    const raw = String(baseUrl ?? "").trim();
    if (!raw) throw new Error("ASTRIX Arcade is not configured.");
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
      throw new Error("ASTRIX Arcade API must use HTTPS outside localhost.");
    }
    this.baseUrl = parsed.toString().replace(/\/+$/, "");
    this.getAccessToken = getAccessToken;
    this.fetcher = fetcher;
  }

  async start(game: AstrixArcadeGame, difficulty: AstrixArcadeDifficulty): Promise<AstrixArcadeWebSession> {
    return this.request("/api/v1/pocket-worlds/arcade/session", "POST", { game, difficulty });
  }

  async resume(): Promise<AstrixArcadeWebSession> {
    return this.request("/api/v1/pocket-worlds/arcade/session", "GET");
  }

  async control(
    runId: string,
    actionId: string,
    values: readonly string[] = []
  ): Promise<AstrixArcadeWebSession> {
    return this.request("/api/v1/pocket-worlds/arcade/action", "POST", {
      runId, type: "control", actionId, values: [...values]
    });
  }

  async submitModal(
    runId: string,
    values: Readonly<{ answer?: string; key?: string; routeCount?: string }>
  ): Promise<AstrixArcadeWebSession> {
    return this.request("/api/v1/pocket-worlds/arcade/action", "POST", {
      runId, type: "modal-submit", values: { ...values }
    });
  }

  private async request(path: string, method: "GET" | "POST", body?: unknown): Promise<AstrixArcadeWebSession> {
    let token: string | null;
    try { token = await this.getAccessToken(); }
    catch {
      throw new AstrixArcadeWebApiError("Sign in to Pocket Worlds before playing the ASTRIX Arcade.", 401, "AUTH_REQUIRED");
    }
    if (!token || !token.trim()) {
      throw new AstrixArcadeWebApiError("Sign in to Pocket Worlds before playing the ASTRIX Arcade.", 401, "AUTH_REQUIRED");
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      const headers = new Headers({ authorization: "Bearer " + token, accept: "application/json" });
      if (body !== undefined) headers.set("content-type", "application/json");
      const response = await this.fetcher(this.baseUrl + path, {
        method, headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        credentials: "omit",
        cache: "no-store",
        signal: controller.signal
      });
      let payload: Record<string, unknown> = {};
      try {
        const raw = await response.json();
        if (raw && typeof raw === "object" && !Array.isArray(raw)) payload = raw as Record<string, unknown>;
      } catch { /* Use the bounded generic API error below. */ }
      if (!response.ok) {
        if (response.status === 409 && payload.code === "ACTIVE_SESSION" &&
            payload.session && typeof payload.session === "object") {
          return parseAstrixArcadeWebSession(payload.session);
        }
        throw new AstrixArcadeWebApiError(
          typeof payload.error === "string" ? payload.error.slice(0, 500) : "ASTRIX Arcade request failed.",
          response.status,
          typeof payload.code === "string" ? payload.code.slice(0, 80) : undefined
        );
      }
      return parseAstrixArcadeWebSession(payload);
    } catch (error) {
      if (error instanceof AstrixArcadeWebApiError || error instanceof TypeError) throw error;
      if (controller.signal.aborted) {
        throw new AstrixArcadeWebApiError("ASTRIX Arcade request timed out. Your current run remains saved on the Bot.", 408, "REQUEST_TIMEOUT");
      }
      throw new AstrixArcadeWebApiError("Could not reach the ASTRIX Arcade service.", 0, "NETWORK_ERROR");
    } finally {
      clearTimeout(timeout);
    }
  }
}

