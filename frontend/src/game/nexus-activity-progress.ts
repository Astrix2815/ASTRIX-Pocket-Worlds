import { isCanonicalTownDate } from '../core/world-clock';
import { getNexusWorldActivity, type NexusWorldActivityId } from './nexus-world-content';
import type { NexusDailyActivityId } from './nexus-city-daily-board';

export type NexusTrackedActivityId = NexusWorldActivityId | NexusDailyActivityId;

const DAILY_ACTIVITY_IDS = new Set<NexusDailyActivityId>([
  'greet-resident', 'share-hangout', 'kind-reply', 'visit-districts', 'stroll',
  'visit-homes', 'gather-materials', 'picnic', 'tea-date', 'stargazing', 'photo', 'browse-shops',
  'dance', 'tend-garden', 'workshop-production', 'celebrate-birthday', 'attend-festival'
]);

function isKnownActivityId(value: unknown): value is NexusTrackedActivityId {
  if (typeof value !== 'string') return false;
  if (DAILY_ACTIVITY_IDS.has(value as NexusDailyActivityId)) return true;
  try { getNexusWorldActivity(value as NexusWorldActivityId); return true; }
  catch { return false; }
}

export const NEXUS_ACTIVITY_PROGRESS_SCHEMA_VERSION = 1 as const;
export const MAX_NEXUS_ACTIVITY_MISSIONS = 20;
export const MAX_NEXUS_ACTIVITY_ACTIONS_PER_MISSION = 64;
export const MAX_NEXUS_ACTIVITY_PROGRESS_BYTES = 64 * 1024;

export interface NexusActivityMissionDefinition {
  id: string;
  activityId: NexusTrackedActivityId;
  goal: number;
  distinctTargets?: boolean;
  targetId?: string;
  eventId?: string;
}

export interface NexusActivityMissionProgress extends NexusActivityMissionDefinition {
  progress: number;
  completedActionIds: string[];
  countedTargetIds: string[];
  completed: boolean;
}

export interface NexusActivityProgressState {
  schemaVersion: typeof NEXUS_ACTIVITY_PROGRESS_SCHEMA_VERSION;
  townDate: string;
  missions: NexusActivityMissionProgress[];
}

export interface NexusActivityAction {
  actionId: string;
  townDate: string;
  activityId: NexusTrackedActivityId;
  targetId?: string;
  eventId?: string;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStableId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(value);
}

function validateMissionDefinition(mission: NexusActivityMissionDefinition): void {
  if (!isStableId(mission.id) || !Number.isInteger(mission.goal) ||
      mission.goal < 1 || mission.goal > MAX_NEXUS_ACTIVITY_ACTIONS_PER_MISSION ||
      (typeof mission.distinctTargets !== 'undefined' && typeof mission.distinctTargets !== 'boolean') ||
      (typeof mission.targetId !== 'undefined' && !isStableId(mission.targetId)) ||
      (typeof mission.eventId !== 'undefined' && !isStableId(mission.eventId))) {
    throw new Error('Activity mission definition is invalid.');
  }
  if (!isKnownActivityId(mission.activityId)) throw new Error('Activity mission ID is not supported.');
}

export function createNexusActivityProgress(
  townDate: string,
  definitions: readonly NexusActivityMissionDefinition[]
): NexusActivityProgressState {
  if (!isCanonicalTownDate(townDate) || definitions.length < 1 ||
      definitions.length > MAX_NEXUS_ACTIVITY_MISSIONS) {
    throw new Error('Activity progress requires a valid town date and one to twenty missions.');
  }
  const ids = new Set<string>();
  const missions = definitions.map((definition) => {
    validateMissionDefinition(definition);
    if (ids.has(definition.id)) throw new Error('Activity mission IDs must be unique.');
    ids.add(definition.id);
    return {
      id: definition.id,
      activityId: definition.activityId,
      goal: definition.goal,
      ...(definition.distinctTargets ? { distinctTargets: true } : {}),
      ...(definition.targetId ? { targetId: definition.targetId } : {}),
      ...(definition.eventId ? { eventId: definition.eventId } : {}),
      progress: 0,
      completedActionIds: [],
      countedTargetIds: [],
      completed: false
    };
  });
  return { schemaVersion: NEXUS_ACTIVITY_PROGRESS_SCHEMA_VERSION, townDate, missions };
}

export function isValidNexusActivityProgress(value: unknown): value is NexusActivityProgressState {
  if (!isPlainRecord(value) || value.schemaVersion !== NEXUS_ACTIVITY_PROGRESS_SCHEMA_VERSION ||
      !isCanonicalTownDate(value.townDate) || !Array.isArray(value.missions) ||
      value.missions.length < 1 || value.missions.length > MAX_NEXUS_ACTIVITY_MISSIONS ||
      Object.keys(value).some((key) => !['schemaVersion', 'townDate', 'missions'].includes(key))) {
    return false;
  }
  const missionIds = new Set<string>();
  for (const raw of value.missions) {
    if (!isPlainRecord(raw) || !isStableId(raw.id) || missionIds.has(raw.id) ||
        !Number.isInteger(raw.goal) || (raw.goal as number) < 1 ||
        (raw.goal as number) > MAX_NEXUS_ACTIVITY_ACTIONS_PER_MISSION ||
        !Number.isInteger(raw.progress) || (raw.progress as number) < 0 ||
        (raw.progress as number) > (raw.goal as number) ||
        typeof raw.completed !== 'boolean' ||
        raw.completed !== ((raw.progress as number) >= (raw.goal as number)) ||
        (typeof raw.distinctTargets !== 'undefined' && typeof raw.distinctTargets !== 'boolean') ||
        (typeof raw.targetId !== 'undefined' && !isStableId(raw.targetId)) ||
        (typeof raw.eventId !== 'undefined' && !isStableId(raw.eventId)) ||
        !Array.isArray(raw.completedActionIds) ||
        raw.completedActionIds.length > MAX_NEXUS_ACTIVITY_ACTIONS_PER_MISSION ||
        !raw.completedActionIds.every(isStableId) ||
        new Set(raw.completedActionIds).size !== raw.completedActionIds.length ||
        !Array.isArray(raw.countedTargetIds) ||
        raw.countedTargetIds.length > MAX_NEXUS_ACTIVITY_ACTIONS_PER_MISSION ||
        !raw.countedTargetIds.every(isStableId) ||
        new Set(raw.countedTargetIds).size !== raw.countedTargetIds.length ||
        raw.progress !== raw.completedActionIds.length ||
        (raw.distinctTargets === true && raw.progress !== raw.countedTargetIds.length) ||
        (raw.distinctTargets !== true && raw.countedTargetIds.length !== 0) ||
        Object.keys(raw).some((key) => ![
          'id', 'activityId', 'goal', 'distinctTargets', 'targetId', 'eventId', 'progress',
          'completedActionIds', 'countedTargetIds', 'completed'
        ].includes(key))) {
      return false;
    }
    try {
      if (!isKnownActivityId(raw.activityId)) return false;
    } catch {
      return false;
    }
    missionIds.add(raw.id);
  }
  return true;
}

/** Records a real gameplay action only; reward granting is intentionally a separate server-side concern. */
export function recordNexusActivityAction(
  state: NexusActivityProgressState,
  action: NexusActivityAction
): NexusActivityProgressState {
  if (!isValidNexusActivityProgress(state)) throw new Error('Activity progress state is invalid.');
  if (!action || typeof action !== 'object' || !isStableId(action.actionId) ||
      !isCanonicalTownDate(action.townDate) ||
      (typeof action.targetId !== 'undefined' && !isStableId(action.targetId)) ||
      (typeof action.eventId !== 'undefined' && !isStableId(action.eventId))) {
    throw new Error('Activity action identity or town date is invalid.');
  }
  if (!isKnownActivityId(action.activityId)) throw new Error('Activity action ID is not supported.');
  if (action.townDate !== state.townDate) return state;

  let changed = false;
  const missions = state.missions.map((mission) => {
    if (mission.activityId !== action.activityId || mission.completed ||
        (mission.targetId && mission.targetId !== action.targetId) ||
        (mission.eventId && mission.eventId !== action.eventId) ||
        mission.completedActionIds.includes(action.actionId)) return mission;
    if (mission.distinctTargets) {
      if (!isStableId(action.targetId) || mission.countedTargetIds.includes(action.targetId)) return mission;
    }

    changed = true;
    const completedActionIds = [...mission.completedActionIds, action.actionId];
    const countedTargetIds = mission.distinctTargets
      ? [...mission.countedTargetIds, action.targetId!]
      : mission.countedTargetIds;
    const progress = Math.min(mission.goal, completedActionIds.length);
    return {
      ...mission,
      completedActionIds,
      countedTargetIds,
      progress,
      completed: progress >= mission.goal
    };
  });

  return changed ? { ...state, missions } : state;
}

/**
 * Merge same-day progress from two devices without losing distinct actions.
 * Mission definitions must match; callers must never merge progress across town days.
 */
export function mergeNexusActivityProgress(
  left: NexusActivityProgressState,
  right: NexusActivityProgressState
): NexusActivityProgressState {
  if (!isValidNexusActivityProgress(left) || !isValidNexusActivityProgress(right) ||
      left.townDate !== right.townDate || left.missions.length !== right.missions.length) {
    throw new TypeError('Daily activity progress cannot be merged across different town days or board definitions.');
  }
  const rightById = new Map(right.missions.map((mission) => [mission.id, mission]));
  const missions = left.missions.map((mission) => {
    const other = rightById.get(mission.id);
    if (!other || mission.activityId !== other.activityId || mission.goal !== other.goal ||
        mission.distinctTargets !== other.distinctTargets ||
        mission.targetId !== other.targetId || mission.eventId !== other.eventId) {
      throw new TypeError('Daily activity progress mission definitions do not match.');
    }
    const countedTargetIds = [...new Set([...mission.countedTargetIds, ...other.countedTargetIds])].slice(0, mission.goal);
    const completedActionIds = mission.distinctTargets
      ? countedTargetIds.map((targetId) => 'target:' + targetId)
      : [...new Set([...mission.completedActionIds, ...other.completedActionIds])].slice(0, mission.goal);
    const progress = Math.min(mission.goal, completedActionIds.length);
    return {
      ...mission,
      completedActionIds,
      countedTargetIds,
      progress,
      completed: progress >= mission.goal
    };
  });
  return { schemaVersion: left.schemaVersion, townDate: left.townDate, missions };
}

export function serializeNexusActivityProgress(state: NexusActivityProgressState): string {
  if (!isValidNexusActivityProgress(state)) throw new Error('Cannot serialize invalid activity progress.');
  const serialized = JSON.stringify(state);
  if (new TextEncoder().encode(serialized).byteLength > MAX_NEXUS_ACTIVITY_PROGRESS_BYTES) {
    throw new RangeError('Activity progress exceeds the 64 KB safety limit.');
  }
  return serialized;
}

export function parseNexusActivityProgress(serialized: string): NexusActivityProgressState {
  if (new TextEncoder().encode(serialized).byteLength > MAX_NEXUS_ACTIVITY_PROGRESS_BYTES) {
    throw new RangeError('Activity progress exceeds the 64 KB safety limit.');
  }
  let parsed: unknown;
  try { parsed = JSON.parse(serialized); }
  catch { throw new Error('Activity progress contains invalid JSON.'); }
  if (!isValidNexusActivityProgress(parsed)) throw new Error('Activity progress is invalid or unsupported.');
  return {
    schemaVersion: NEXUS_ACTIVITY_PROGRESS_SCHEMA_VERSION,
    townDate: parsed.townDate,
    missions: parsed.missions.map((mission) => ({
      ...mission,
      completedActionIds: [...mission.completedActionIds],
      countedTargetIds: [...mission.countedTargetIds]
    }))
  };
}
