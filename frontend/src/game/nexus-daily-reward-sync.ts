import { getWorldClockTownDate } from '../core/world-clock';
import { getPlayerSaveCloudClient, isOnlineAccountConfigured } from './auth-client';
import { mergeNexusActivityProgress, type NexusActivityProgressState } from './nexus-activity-progress';
import { retryPlayerSaveVersionConflicts, type PlayerDailyRewardProgressKind } from './player-save-cloud';
import { readPlayerSave, updatePlayerSave, parsePlayerSave, type PlayerSaveDocument } from '../storage/player-save';

export interface NexusDailyRewardClaimResult {
  townDate: string;
  reward: { itemId: 'wood' | 'leaf' | 'petal' | 'seed' | 'thread' | 'glass_bead'; amount: number };
}

/**
 * Sync just the feature-owned progress ledger to the account save, then ask
 * Neon to check the server WorldClock, completed mission and one-time claim.
 * Inventory is only replaced with the server response after the claim succeeds.
 */
let nexusDailyRewardQueue: Promise<void> = Promise.resolve();

export interface NexusDailyActivityActionResult {
  townDate: string;
  progress: number;
  goal: number;
  alreadyRecorded: boolean;
}

/**
 * Send one gameplay action to the versioned Neon endpoint. The server stamps
 * its own UTC+7 date and stores a deduplicated action marker in protected save data.
 */
export async function syncNexusDailyActivityAction(
  progressKind: PlayerDailyRewardProgressKind,
  activityId: string,
  actionId: string,
  townDate: string,
  targetId?: string
): Promise<NexusDailyActivityActionResult> {
  if (!isOnlineAccountConfigured()) throw new Error('Sign in and configure cloud Player Save to sync daily activity.');
  const localSave = readPlayerSave(window.localStorage);
  if (localSave.worldClock.paused || localSave.worldClock.serverSyncAt === null ||
      getWorldClockTownDate(localSave.worldClock) !== townDate) {
    throw new Error('Resume and sync the account town clock before recording daily activity.');
  }

  const cloud = getPlayerSaveCloudClient();
  const result = await retryPlayerSaveVersionConflicts(async () => {
    // A fresh account snapshot is required on every attempt. Never replay an
    // action against a stale version captured before another device saved.
    const snapshot = await cloud.get<PlayerSaveDocument>();
    if (!snapshot.save || snapshot.version < 1) {
      throw new Error('Create or upload your Player Save in the account panel before recording online daily activity.');
    }
    const remoteSave = parsePlayerSave(JSON.stringify(snapshot.save));
    if (remoteSave.worldClock.paused || remoteSave.worldClock.serverSyncAt === null ||
        getWorldClockTownDate(remoteSave.worldClock) !== townDate) {
      throw new Error('The account town date has changed. Sync the town clock and retry this action.');
    }
    return cloud.performDailyActivityAction(
      snapshot.version, progressKind, activityId, actionId, townDate, targetId
    );
  });
  const authoritative = parsePlayerSave(JSON.stringify(result.save));
  // Keep only the server-owned clock heartbeat from the response; unrelated
  // local edits remain untouched and will be synced by their normal workflows.
  updatePlayerSave(window.localStorage, {
    worldClock: authoritative.worldClock
  });
  return {
    townDate: result.townDate,
    progress: result.progress,
    goal: result.goal,
    alreadyRecorded: result.alreadyRecorded
  };
}

/** Serialize both action writes and reward claims across the Daily Board and Daily Life widgets. */
export function enqueueNexusDailyActivityAction(
  progressKind: PlayerDailyRewardProgressKind,
  activityId: string,
  actionId: string,
  townDate: string,
  targetId?: string
): Promise<NexusDailyActivityActionResult> {
  const action = nexusDailyRewardQueue.then(() =>
    syncNexusDailyActivityAction(progressKind, activityId, actionId, townDate, targetId)
  );
  nexusDailyRewardQueue = action.then(() => undefined, () => undefined);
  return action;
}

/** Serialize account writes shared by Daily Board and Daily Life widgets. */
export function enqueueNexusDailyRewardClaim(
  progressKind: PlayerDailyRewardProgressKind,
  missionId: string
): Promise<NexusDailyRewardClaimResult> {
  const claim = nexusDailyRewardQueue.then(() => syncAndClaimNexusDailyReward(progressKind, missionId));
  nexusDailyRewardQueue = claim.then(() => undefined, () => undefined);
  return claim;
}

export async function syncAndClaimNexusDailyReward(
  progressKind: PlayerDailyRewardProgressKind,
  missionId: string
): Promise<NexusDailyRewardClaimResult> {
  if (!isOnlineAccountConfigured()) throw new Error('Sign in and configure cloud Player Save to claim this reward online.');

  const localSave = readPlayerSave(window.localStorage);
  const localProgress = (progressKind === 'daily-board'
    ? localSave.worldSystems.activityProgress
    : localSave.worldSystems.worldLifeProgress) as NexusActivityProgressState | null;
  if (!localProgress || localProgress.missions.length < 1) throw new Error('The completed activity progress is not available locally.');
  let completedMission = localProgress.missions.find((mission) => mission.id === missionId);
  if (!completedMission?.completed) throw new Error('Complete the daily activity before claiming its reward.');
  if (progressKind === 'daily-board' &&
      missionId !== 'daily-' + localProgress.townDate + '-' + completedMission.activityId) {
    throw new Error('Birthday and festival suggestions do not use the rotating daily reward claim.');
  }

  const cloud = getPlayerSaveCloudClient();
  // Merge only the feature-owned progress section into the latest cloud
  // document. On a CAS conflict, re-read and merge again rather than pushing
  // an older copy of other devices' inventory, estate or relationships.
  const synchronized = await retryPlayerSaveVersionConflicts(async () => {
    const snapshot = await cloud.get<PlayerSaveDocument>();
    if (!snapshot.save || snapshot.version < 1) {
      throw new Error('Upload or create your Player Save in the account panel before claiming online daily rewards.');
    }
    const remoteSave = parsePlayerSave(JSON.stringify(snapshot.save));
    if (remoteSave.worldClock.paused || remoteSave.worldClock.serverSyncAt === null) {
      throw new Error('Resume and sync the account WorldClock before claiming daily rewards.');
    }
    const serverTownDate = getWorldClockTownDate(remoteSave.worldClock);
    if (localProgress.townDate !== serverTownDate) {
      throw new Error('Your local activity day differs from the account town clock. Sync the town clock and try again.');
    }

    const remoteProgress = progressKind === 'daily-board'
      ? remoteSave.worldSystems.activityProgress
      : remoteSave.worldSystems.worldLifeProgress;
    const merged = remoteProgress && remoteProgress.townDate === localProgress.townDate
      ? mergeNexusActivityProgress(remoteProgress, localProgress)
      : localProgress;
    const mission = merged.missions.find((item) => item.id === missionId);
    if (!mission?.completed) throw new Error('The merged account activity is not complete yet.');
    const syncedWorldSystems = progressKind === 'daily-board'
      ? { ...remoteSave.worldSystems, activityProgress: merged }
      : { ...remoteSave.worldSystems, worldLifeProgress: merged };
    const syncedSave: PlayerSaveDocument = { ...remoteSave, worldSystems: syncedWorldSystems };
    const written = await cloud.put(snapshot.version, syncedSave);
    return { version: written.version, completedMission: mission };
  });

  let currentVersion = synchronized.version;
  completedMission = synchronized.completedMission;

  // Replay verified action IDs into the server ledger. Each retry refreshes
  // the version first; server-side markers make a repeated action idempotent.
  const verifiedActions = completedMission.distinctTargets
    ? completedMission.countedTargetIds.slice(0, completedMission.goal).map((targetId, index) => ({
        targetId,
        actionId: completedMission.completedActionIds[index] ?? ('retry:' + completedMission.id.slice(-36) + ':' + index)
      }))
    : completedMission.completedActionIds.slice(0, completedMission.goal).map((actionId) => ({
        actionId,
        ...(completedMission.targetId ? { targetId: completedMission.targetId } : {})
      }));
  for (const action of verifiedActions) {
    const recorded = await retryPlayerSaveVersionConflicts(async () => {
      const latest = await cloud.get<PlayerSaveDocument>();
      if (!latest.save || latest.version < 1) {
        throw new Error('The account Player Save is no longer available. Sync and retry the reward claim.');
      }
      const latestSave = parsePlayerSave(JSON.stringify(latest.save));
      if (latestSave.worldClock.paused || latestSave.worldClock.serverSyncAt === null ||
          getWorldClockTownDate(latestSave.worldClock) !== localProgress.townDate) {
        throw new Error('The account town date changed while syncing this reward. Sync the town clock and retry.');
      }
      return cloud.performDailyActivityAction(
        latest.version,
        progressKind,
        completedMission!.activityId,
        action.actionId,
        localProgress.townDate,
        action.targetId
      );
    });
    currentVersion = recorded.version;
  }

  const claimed = await retryPlayerSaveVersionConflicts(async () => {
    const latest = await cloud.get<PlayerSaveDocument>();
    if (!latest.save || latest.version < 1) {
      throw new Error('The account Player Save is no longer available. Sync and retry the reward claim.');
    }
    const latestSave = parsePlayerSave(JSON.stringify(latest.save));
    if (latestSave.worldClock.paused || latestSave.worldClock.serverSyncAt === null ||
        getWorldClockTownDate(latestSave.worldClock) !== localProgress.townDate) {
      throw new Error('The account town date changed before the reward was claimed. Sync the town clock and retry.');
    }
    return cloud.performDailyRewardClaim(latest.version, progressKind, missionId);
  });
  const authoritativeSave = parsePlayerSave(JSON.stringify(claimed.save));
  const currentLocal = readPlayerSave(window.localStorage);
  const authoritativeWorldSystems = progressKind === 'daily-board'
    ? { ...currentLocal.worldSystems, activityProgress: authoritativeSave.worldSystems.activityProgress }
    : { ...currentLocal.worldSystems, worldLifeProgress: authoritativeSave.worldSystems.worldLifeProgress };
  updatePlayerSave(window.localStorage, {
    inventory: authoritativeSave.inventory,
    worldClock: authoritativeSave.worldClock,
    worldSystems: authoritativeWorldSystems
  });
  return { townDate: claimed.townDate, reward: claimed.reward };
}
