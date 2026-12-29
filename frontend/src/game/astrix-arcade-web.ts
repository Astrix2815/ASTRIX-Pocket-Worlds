import type { AstrixArcadeDifficulty, AstrixArcadeGame } from './astrix-arcade-bridge';

export interface AstrixArcadeControlOption {
  label: string;
  value: string;
  description?: string | null;
  default?: boolean;
}

export interface AstrixArcadeControl {
  id: string;
  type: 'button' | 'select';
  label?: string;
  style?: number;
  disabled: boolean;
  placeholder?: string;
  minValues?: number;
  maxValues?: number;
  options?: readonly AstrixArcadeControlOption[];
}

export interface AstrixArcadeModalField {
  id: 'answer' | 'key' | 'routeCount';
  label: string;
  required: boolean;
  maxLength: number;
}

export interface AstrixArcadePendingModal {
  type: 'answer' | 'cipher-key';
  title: string;
  runId: string;
  encounterIndex: number;
  fields: readonly AstrixArcadeModalField[];
}

export interface AstrixArcadeWebSession {
  runId: string;
  game: AstrixArcadeGame;
  difficulty: AstrixArcadeDifficulty;
  finished: boolean;
  state?: 'completed' | 'abandoned';
  progress?: { completed: number; total: number; index: number };
  title?: string;
  description?: string;
  controls: readonly AstrixArcadeControl[];
  modal?: AstrixArcadePendingModal;
  notices: readonly { content: string; ephemeral: boolean }[];
  summary?: Record<string, unknown>;
  resultTitle?: string;
  resultText?: string;
  rewardEligible: boolean;
  phoneMode?: boolean;
}

export interface AstrixArcadeCreateInput {
  game: AstrixArcadeGame;
  difficulty: AstrixArcadeDifficulty;
}

export interface AstrixArcadeActionInput {
  runId: string;
  type: 'control' | 'modal-submit';
  actionId?: string;
  values?: readonly string[] | Record<string, string>;
}

export class AstrixArcadeWebApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'AstrixArcadeWebApiError';
    this.status = status;
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function boundedText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max;
}
function isGame(value: unknown): value is AstrixArcadeGame {
  return value === 'memory' || value === 'cipher' || value === 'expedition' || value === 'raid';
}
function isDifficulty(value: unknown): value is AstrixArcadeDifficulty {
  return value === 'initiate' || value === 'adept' || value === 'expert' ||
    value === 'master' || value === 'nightmare' || value === 'impossible';
}
function parseControl(value: unknown): AstrixArcadeControl {
  if (!isRecord(value) || !boundedText(value.id, 100) || !value.id ||
      typeof value.disabled !== 'boolean') {
    throw new TypeError('ASTRIX Arcade returned an invalid control.');
  }
  if (value.type === 'button') {
    if (!boundedText(value.label, 100) || !Number.isInteger(value.style) ||
        Number(value.style) < 1 || Number(value.style) > 5) {
      throw new TypeError('ASTRIX Arcade returned an invalid button.');
    }
    return {
      id: value.id, type: 'button', label: value.label,
      style: Number(value.style), disabled: value.disabled
    };
  }
  if (value.type === 'select') {
    if (!boundedText(value.placeholder, 100) ||
        !Number.isInteger(value.minValues) || !Number.isInteger(value.maxValues) ||
        Number(value.minValues) < 1 || Number(value.maxValues) < Number(value.minValues) ||
        Number(value.maxValues) > 25 || !Array.isArray(value.options) ||
        value.options.length < Number(value.minValues) || value.options.length > 25) {
      throw new TypeError('ASTRIX Arcade returned an invalid selection control.');
    }
    const options = value.options.map((raw) => {
      if (!isRecord(raw) || !boundedText(raw.label, 100) || !raw.label ||
          !boundedText(raw.value, 100) || !raw.value ||
          (raw.description !== undefined && raw.description !== null && !boundedText(raw.description, 100)) ||
          (raw.default !== undefined && typeof raw.default !== 'boolean')) {
        throw new TypeError('ASTRIX Arcade returned an invalid option.');
      }
      return {
        label: raw.label, value: raw.value,
        description: raw.description as string | null | undefined,
        default: raw.default as boolean | undefined
      };
    });
    if (new Set(options.map((item) => item.value)).size !== options.length) {
      throw new TypeError('ASTRIX Arcade returned duplicate option values.');
    }
    return {
      id: value.id, type: 'select', placeholder: value.placeholder,
      minValues: Number(value.minValues), maxValues: Number(value.maxValues),
      options, disabled: value.disabled
    };
  }
  throw new TypeError('ASTRIX Arcade returned an unknown control type.');
}
function parseModal(value: unknown, runId: string): AstrixArcadePendingModal | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value) || (value.type !== 'answer' && value.type !== 'cipher-key') ||
      !boundedText(value.title, 100) || value.runId !== runId ||
      !Number.isSafeInteger(value.encounterIndex) || Number(value.encounterIndex) < 0 ||
      !Array.isArray(value.fields) || value.fields.length < 1 || value.fields.length > 2) {
    throw new TypeError('ASTRIX Arcade returned an invalid form.');
  }
  const allowed = new Set(['answer', 'key', 'routeCount']);
  const fields = value.fields.map((field) => {
    if (!isRecord(field) || !allowed.has(String(field.id)) ||
        !boundedText(field.label, 80) || typeof field.required !== 'boolean' ||
        !Number.isInteger(field.maxLength) || Number(field.maxLength) < 1 || Number(field.maxLength) > 200) {
      throw new TypeError('ASTRIX Arcade returned an invalid form field.');
    }
    return {
      id: field.id as AstrixArcadeModalField['id'],
      label: field.label, required: field.required, maxLength: Number(field.maxLength)
    };
  });
  return {
    type: value.type, title: value.title, runId,
    encounterIndex: Number(value.encounterIndex), fields
  };
}

export function parseAstrixArcadeWebSession(value: unknown): AstrixArcadeWebSession {
  if (!isRecord(value) || !boundedText(value.runId, 32) ||
      !/^[a-f0-9]{8,32}$/i.test(value.runId) ||
      !isGame(value.game) || !isDifficulty(value.difficulty) ||
      typeof value.finished !== 'boolean' || typeof value.rewardEligible !== 'boolean') {
    throw new TypeError('ASTRIX Arcade returned an invalid session.');
  }
  const controls = value.controls === undefined ? [] : value.controls;
  if (!Array.isArray(controls) || controls.length > 40) {
    throw new TypeError('ASTRIX Arcade returned too many controls.');
  }
  const notices = value.notices === undefined ? [] : value.notices;
  if (!Array.isArray(notices) || notices.length > 6) {
    throw new TypeError('ASTRIX Arcade returned invalid notices.');
  }
  const parsedNotices = notices.map((notice) => {
    if (!isRecord(notice) || !boundedText(notice.content, 1500) ||
        typeof notice.ephemeral !== 'boolean') {
      throw new TypeError('ASTRIX Arcade returned an invalid notice.');
    }
    return { content: notice.content, ephemeral: notice.ephemeral };
  });
  const result: AstrixArcadeWebSession = {
    runId: value.runId, game: value.game, difficulty: value.difficulty,
    finished: value.finished, controls: controls.map(parseControl),
    notices: parsedNotices, rewardEligible: value.rewardEligible
  };
  if (value.finished) {
    if (value.state !== 'completed' && value.state !== 'abandoned') {
      throw new TypeError('ASTRIX Arcade returned an invalid final state.');
    }
    if (!isRecord(value.summary)) throw new TypeError('ASTRIX Arcade returned no final summary.');
    result.state = value.state;
    result.summary = value.summary;
    if (value.resultTitle !== undefined) {
      if (!boundedText(value.resultTitle, 180)) throw new TypeError('Invalid Arcade result title.');
      result.resultTitle = value.resultTitle;
    }
    if (value.resultText !== undefined) {
      if (!boundedText(value.resultText, 12000)) throw new TypeError('Invalid Arcade result text.');
      result.resultText = value.resultText;
    }
  } else {
    if (!isRecord(value.progress) ||
        !Number.isSafeInteger(value.progress.completed) ||
        !Number.isSafeInteger(value.progress.total) ||
        !Number.isSafeInteger(value.progress.index) ||
        Number(value.progress.completed) < 0 || Number(value.progress.total) < 1 ||
        Number(value.progress.completed) > Number(value.progress.total) ||
        Number(value.progress.index) < 0 || Number(value.progress.index) >= Number(value.progress.total) ||
        !boundedText(value.title, 180) || !boundedText(value.description, 12000)) {
      throw new TypeError('ASTRIX Arcade returned invalid encounter progress.');
    }
    result.progress = {
      completed: Number(value.progress.completed),
      total: Number(value.progress.total), index: Number(value.progress.index)
    };
    result.title = value.title;
    result.description = value.description;
    result.modal = parseModal(value.modal, value.runId);
    if (value.phoneMode !== undefined) {
      if (typeof value.phoneMode !== 'boolean') throw new TypeError('Invalid Arcade phone mode.');
      result.phoneMode = value.phoneMode;
    }
  }
  return result;
}

export class AstrixArcadeWebClient {
  private readonly baseUrl: string;
  private readonly getAccessToken: () => Promise<string | null>;
  private readonly fetcher: typeof fetch;

  constructor(baseUrl: string, getAccessToken: () => Promise<string | null>, fetcher: typeof fetch = fetch) {
    const raw = String(baseUrl ?? '').trim();
    if (!raw) throw new Error('ASTRIX Arcade bridge is not configured.');
    let parsed: URL;
    try { parsed = new URL(raw); }
    catch { throw new Error('ASTRIX Arcade bridge URL is invalid.'); }
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      throw new Error('ASTRIX Arcade bridge must use HTTPS outside localhost.');
    }
    this.baseUrl = parsed.toString().replace(/\/+$/, '');
    this.getAccessToken = getAccessToken;
    this.fetcher = fetcher;
  }

  async getSession(): Promise<AstrixArcadeWebSession | null> {
    try {
      return await this.request('GET');
    } catch (error) {
      if (error instanceof AstrixArcadeWebApiError && error.status === 404 && error.code === 'NO_ACTIVE_SESSION') return null;
      throw error;
    }
  }

  createSession(input: AstrixArcadeCreateInput): Promise<AstrixArcadeWebSession> {
    if (!isGame(input.game) || !isDifficulty(input.difficulty)) {
      throw new TypeError('Choose a valid ASTRIX Arcade game and difficulty.');
    }
    return this.request('POST', input);
  }

  act(input: AstrixArcadeActionInput): Promise<AstrixArcadeWebSession> {
    if (!input || !/^[a-f0-9]{8,32}$/i.test(input.runId) ||
        (input.type !== 'control' && input.type !== 'modal-submit')) {
      throw new TypeError('Invalid ASTRIX Arcade action.');
    }
    if (input.type === 'control' && (!input.actionId || input.actionId.length > 100)) {
      throw new TypeError('Invalid ASTRIX Arcade control.');
    }
    return this.request('POST', {
      runId: input.runId, type: input.type,
      ...(input.actionId ? { actionId: input.actionId } : {}),
      ...(input.values !== undefined ? { values: input.values } : {})
    }, '/api/pocket-worlds/arcade/action');
  }

  private async request(
    method: 'GET' | 'POST',
    body?: unknown,
    path = '/api/pocket-worlds/arcade/session'
  ): Promise<AstrixArcadeWebSession> {
    let token: string | null;
    try { token = await this.getAccessToken(); }
    catch { throw new AstrixArcadeWebApiError('Your Pocket Worlds sign-in could not be verified.', 401, 'AUTH_REQUIRED'); }
    if (!token?.trim()) throw new AstrixArcadeWebApiError('Sign in to Pocket Worlds before playing Astral Arcade.', 401, 'AUTH_REQUIRED');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const headers = new Headers({ authorization: 'Bearer ' + token, accept: 'application/json' });
      if (body !== undefined) headers.set('content-type', 'application/json');
      const response = await this.fetcher(this.baseUrl + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal, cache: 'no-store', credentials: 'omit'
      });
      let payload: unknown;
      try { payload = await response.json(); } catch { payload = undefined; }
      if (!response.ok) {
        const record = isRecord(payload) ? payload : {};
        throw new AstrixArcadeWebApiError(
          typeof record.error === 'string' ? record.error : 'ASTRIX Arcade request failed.',
          response.status,
          typeof record.code === 'string' ? record.code : undefined
        );
      }
      return parseAstrixArcadeWebSession(payload);
    } catch (error) {
      if (error instanceof AstrixArcadeWebApiError || error instanceof TypeError) throw error;
      if (controller.signal.aborted) {
        throw new AstrixArcadeWebApiError('ASTRIX Arcade timed out. Your Bot checkpoint remains authoritative.', 408, 'REQUEST_TIMEOUT');
      }
      throw new AstrixArcadeWebApiError('Could not reach ASTRIX Arcade. Your Bot checkpoint remains authoritative.', 0, 'NETWORK_ERROR');
    } finally {
      clearTimeout(timeout);
    }
  }
}
