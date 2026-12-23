import { db } from '@/db/database';
import { useSyncStore } from '@/store/syncStore';
import type {
  BodyMetric,
  Exercise,
  Routine,
  RoutineFolder,
  UserSettings,
  Workout,
} from '@/types/workout';

type SyncTableName =
  | 'exercises'
  | 'routineFolders'
  | 'routines'
  | 'workouts'
  | 'bodyMetrics';

export interface CloudSyncSnapshot {
  app: 'IronLog';
  version: 1;
  updatedAt: number;
  syncedAt?: number;
  tombstones: Record<string, number>;
  data: {
    customExercises: Exercise[];
    routineFolders: RoutineFolder[];
    routines: Routine[];
    workouts: Workout[];
    bodyMetrics: BodyMetric[];
    settings?: UserSettings;
  };
}

const TOMBSTONES_KEY = 'ironlog-sync-tombstones-v1';
const TOMBSTONE_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000; // 180 days

let isApplyingRemote = false;
let syncInFlight = false;
let pendingResync = false;
let debounceTimer: number | null = null;
let hooksRegistered = false;

function readTombstones(): Record<string, number> {
  try {
    const raw = localStorage.getItem(TOMBSTONES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    const cutoff = Date.now() - TOMBSTONE_MAX_AGE_MS;
    const pruned: Record<string, number> = {};
    for (const [k, ts] of Object.entries(parsed)) {
      if (typeof ts === 'number' && ts >= cutoff) {
        pruned[k] = ts;
      }
    }
    return pruned;
  } catch {
    return {};
  }
}

function writeTombstones(map: Record<string, number>): void {
  try {
    localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function recordTombstone(table: SyncTableName, id: string): void {
  if (isApplyingRemote) return;
  const map = readTombstones();
  map[`${table}:${id}`] = Date.now();
  writeTombstones(map);
}

/**
 * Schedule a debounced background sync after local IndexedDB mutations.
 */
export function scheduleAutoSync(delayMs = 2000): void {
  if (isApplyingRemote) return;
  if (!useSyncStore.getState().autoSyncEnabled) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    useSyncStore.getState().setStatus('offline');
    return;
  }

  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
  }
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    void syncWithCloud({ silent: true });
  }, delayMs);
}

/**
 * Register Dexie hooks once so all local creates, edits, and deletions
 * automatically record tombstones and trigger background cloud sync.
 */
export function registerSyncDbHooks(): void {
  if (hooksRegistered) return;
  hooksRegistered = true;

  const attachTableHooks = (tableName: SyncTableName) => {
    const table = db[tableName];
    table.hook('creating', () => {
      if (!isApplyingRemote) scheduleAutoSync();
    });
    table.hook('updating', () => {
      if (!isApplyingRemote) scheduleAutoSync();
    });
    table.hook('deleting', (primKey) => {
      if (!isApplyingRemote && typeof primKey === 'string') {
        recordTombstone(tableName, primKey);
        scheduleAutoSync();
      }
    });
  };

  attachTableHooks('exercises');
  attachTableHooks('routineFolders');
  attachTableHooks('routines');
  attachTableHooks('workouts');
  attachTableHooks('bodyMetrics');

  db.settings.hook('creating', () => {
    if (!isApplyingRemote) scheduleAutoSync();
  });
  db.settings.hook('updating', () => {
    if (!isApplyingRemote) scheduleAutoSync();
  });
}

async function buildLocalSnapshot(): Promise<CloudSyncSnapshot> {
  const [
    allExercises,
    routineFolders,
    routines,
    workouts,
    bodyMetrics,
    settings,
  ] = await Promise.all([
    db.exercises.toArray(),
    db.routineFolders.toArray(),
    db.routines.toArray(),
    db.workouts.toArray(),
    db.bodyMetrics.toArray(),
    db.settings.get('default'),
  ]);

  return {
    app: 'IronLog',
    version: 1,
    updatedAt: Date.now(),
    tombstones: readTombstones(),
    data: {
      customExercises: allExercises.filter((e) => e.isCustom),
      routineFolders,
      routines,
      workouts,
      bodyMetrics,
      settings,
    },
  };
}

function getRecordTimestamp(
  rec: { updatedAt?: number; createdAt?: number }
): number {
  return rec.updatedAt ?? rec.createdAt ?? 0;
}

function mergeCollection<
  T extends { id: string; updatedAt?: number; createdAt?: number },
>(
  tableName: SyncTableName,
  localItems: T[],
  remoteItems: T[],
  mergedTombstones: Record<string, number>
): {
  merged: T[];
  idsToDeleteLocally: string[];
  toPutLocally: T[];
  differsFromRemote: boolean;
} {
  const localMap = new Map(localItems.map((item) => [item.id, item]));
  const remoteMap = new Map(remoteItems.map((item) => [item.id, item]));
  const allIds = new Set([...localMap.keys(), ...remoteMap.keys()]);

  const merged: T[] = [];
  const idsToDeleteLocally: string[] = [];
  const toPutLocally: T[] = [];
  let differsFromRemote = false;

  for (const id of allIds) {
    const localItem = localMap.get(id);
    const remoteItem = remoteMap.get(id);
    const deletedAt = mergedTombstones[`${tableName}:${id}`] ?? 0;

    const localTs = localItem ? getRecordTimestamp(localItem) : -1;
    const remoteTs = remoteItem ? getRecordTimestamp(remoteItem) : -1;
    const bestTs = Math.max(localTs, remoteTs);

    if (deletedAt > 0 && deletedAt >= bestTs) {
      if (localItem) idsToDeleteLocally.push(id);
      if (remoteItem) differsFromRemote = true;
      continue;
    }

    if (localItem && remoteItem) {
      if (remoteTs > localTs) {
        merged.push(remoteItem);
        toPutLocally.push(remoteItem);
      } else {
        merged.push(localItem);
        if (
          localTs > remoteTs ||
          JSON.stringify(localItem) !== JSON.stringify(remoteItem)
        ) {
          differsFromRemote = true;
        }
      }
    } else if (remoteItem) {
      merged.push(remoteItem);
      toPutLocally.push(remoteItem);
    } else if (localItem) {
      merged.push(localItem);
      differsFromRemote = true;
    }
  }

  return { merged, idsToDeleteLocally, toPutLocally, differsFromRemote };
}

function mergeTombstoneMaps(
  local: Record<string, number>,
  remote: Record<string, number>
): { merged: Record<string, number>; differsFromRemote: boolean } {
  const merged: Record<string, number> = { ...remote };
  let differsFromRemote = false;

  for (const [k, ts] of Object.entries(local)) {
    const prev = merged[k] ?? 0;
    if (ts > prev) {
      merged[k] = ts;
      differsFromRemote = true;
    }
  }
  return { merged, differsFromRemote };
}

/**
 * Perform a two-way offline-first sync with Vercel Blob via `/api/sync`.
 */
export async function syncWithCloud(options?: {
  silent?: boolean;
}): Promise<{ ok: boolean; message?: string }> {
  const store = useSyncStore.getState();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    store.setStatus('offline');
    return { ok: false, message: 'Device is offline.' };
  }

  if (syncInFlight) {
    pendingResync = true;
    return { ok: true };
  }

  syncInFlight = true;
  store.setStatus('syncing');

  try {
    // 1. Pull remote snapshot
    const getRes = await fetch('/api/sync', {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    });

    const contentType = getRes.headers.get('content-type') ?? '';
    // On local Vite dev server (`localhost:5173`), `/api/sync` returns HTML or 404
    if (getRes.status === 404 || !contentType.includes('application/json')) {
      store.setStatus(
        'local-only',
        'Cloud sync is active on your deployed Vercel URL.'
      );
      return {
        ok: false,
        message: 'Cloud sync is only available on the deployed Vercel app.',
      };
    }

    if (!getRes.ok) {
      throw new Error(`Sync pull failed (${getRes.status})`);
    }

    const pullJson = (await getRes.json()) as {
      snapshot: CloudSyncSnapshot | null;
      exists: boolean;
    };

    const local = await buildLocalSnapshot();
    const remote = pullJson.snapshot;

    // 2. Merge local + remote snapshots
    const remoteData = remote?.data ?? {
      customExercises: [],
      routineFolders: [],
      routines: [],
      workouts: [],
      bodyMetrics: [],
      settings: undefined,
    };

    const tombstonesMerge = mergeTombstoneMaps(
      local.tombstones,
      remote?.tombstones ?? {}
    );

    const exercisesMerge = mergeCollection(
      'exercises',
      local.data.customExercises,
      remoteData.customExercises ?? [],
      tombstonesMerge.merged
    );
    const foldersMerge = mergeCollection(
      'routineFolders',
      local.data.routineFolders,
      remoteData.routineFolders ?? [],
      tombstonesMerge.merged
    );
    const routinesMerge = mergeCollection(
      'routines',
      local.data.routines,
      remoteData.routines ?? [],
      tombstonesMerge.merged
    );
    const workoutsMerge = mergeCollection(
      'workouts',
      local.data.workouts,
      remoteData.workouts ?? [],
      tombstonesMerge.merged
    );
    const metricsMerge = mergeCollection(
      'bodyMetrics',
      local.data.bodyMetrics,
      remoteData.bodyMetrics ?? [],
      tombstonesMerge.merged
    );

    // Settings LWW
    const localSettings = local.data.settings;
    const remoteSettings = remoteData.settings;
    let mergedSettings = localSettings;
    let putSettingsLocally = false;
    let settingsDifferFromRemote = false;

    if (remoteSettings && localSettings) {
      const localTs = localSettings.updatedAt ?? 0;
      const remoteTs = remoteSettings.updatedAt ?? 0;
      if (remoteTs > localTs) {
        mergedSettings = remoteSettings;
        putSettingsLocally = true;
      } else if (
        localTs > remoteTs ||
        JSON.stringify(localSettings) !== JSON.stringify(remoteSettings)
      ) {
        settingsDifferFromRemote = true;
      }
    } else if (remoteSettings && !localSettings) {
      mergedSettings = remoteSettings;
      putSettingsLocally = true;
    } else if (localSettings && !remoteSettings) {
      settingsDifferFromRemote = true;
    }

    // 3. Apply remote changes to local IndexedDB
    const hasLocalUpdates =
      exercisesMerge.toPutLocally.length > 0 ||
      exercisesMerge.idsToDeleteLocally.length > 0 ||
      foldersMerge.toPutLocally.length > 0 ||
      foldersMerge.idsToDeleteLocally.length > 0 ||
      routinesMerge.toPutLocally.length > 0 ||
      routinesMerge.idsToDeleteLocally.length > 0 ||
      workoutsMerge.toPutLocally.length > 0 ||
      workoutsMerge.idsToDeleteLocally.length > 0 ||
      metricsMerge.toPutLocally.length > 0 ||
      metricsMerge.idsToDeleteLocally.length > 0 ||
      putSettingsLocally;

    writeTombstones(tombstonesMerge.merged);

    if (hasLocalUpdates) {
      isApplyingRemote = true;
      try {
        await db.transaction(
          'rw',
          [
            db.exercises,
            db.routineFolders,
            db.routines,
            db.workouts,
            db.bodyMetrics,
            db.settings,
          ],
          async () => {
            if (exercisesMerge.toPutLocally.length > 0) {
              await db.exercises.bulkPut(exercisesMerge.toPutLocally);
            }
            if (exercisesMerge.idsToDeleteLocally.length > 0) {
              await db.exercises.bulkDelete(exercisesMerge.idsToDeleteLocally);
            }
            if (foldersMerge.toPutLocally.length > 0) {
              await db.routineFolders.bulkPut(foldersMerge.toPutLocally);
            }
            if (foldersMerge.idsToDeleteLocally.length > 0) {
              await db.routineFolders.bulkDelete(foldersMerge.idsToDeleteLocally);
            }
            if (routinesMerge.toPutLocally.length > 0) {
              await db.routines.bulkPut(routinesMerge.toPutLocally);
            }
            if (routinesMerge.idsToDeleteLocally.length > 0) {
              await db.routines.bulkDelete(routinesMerge.idsToDeleteLocally);
            }
            if (workoutsMerge.toPutLocally.length > 0) {
              await db.workouts.bulkPut(workoutsMerge.toPutLocally);
            }
            if (workoutsMerge.idsToDeleteLocally.length > 0) {
              await db.workouts.bulkDelete(workoutsMerge.idsToDeleteLocally);
            }
            if (metricsMerge.toPutLocally.length > 0) {
              await db.bodyMetrics.bulkPut(metricsMerge.toPutLocally);
            }
            if (metricsMerge.idsToDeleteLocally.length > 0) {
              await db.bodyMetrics.bulkDelete(metricsMerge.idsToDeleteLocally);
            }
            if (putSettingsLocally && mergedSettings) {
              await db.settings.put(mergedSettings);
            }
          }
        );
      } finally {
        isApplyingRemote = false;
      }
    }

    // 4. Push merged snapshot to cloud if remote was empty or behind
    const needsPush =
      !pullJson.exists ||
      tombstonesMerge.differsFromRemote ||
      exercisesMerge.differsFromRemote ||
      foldersMerge.differsFromRemote ||
      routinesMerge.differsFromRemote ||
      workoutsMerge.differsFromRemote ||
      metricsMerge.differsFromRemote ||
      settingsDifferFromRemote;

    const mergedSnapshot: CloudSyncSnapshot = {
      app: 'IronLog',
      version: 1,
      updatedAt: Date.now(),
      tombstones: tombstonesMerge.merged,
      data: {
        customExercises: exercisesMerge.merged,
        routineFolders: foldersMerge.merged,
        routines: routinesMerge.merged,
        workouts: workoutsMerge.merged,
        bodyMetrics: metricsMerge.merged,
        settings: mergedSettings,
      },
    };

    if (needsPush) {
      const postRes = await fetch('/api/sync', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mergedSnapshot),
      });

      if (!postRes.ok) {
        throw new Error(`Sync push failed (${postRes.status})`);
      }
    }

    const now = Date.now();
    store.setLastSyncedAt(now);
    store.setStatus('synced');
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Cloud sync failed.';
    if (!options?.silent) {
      console.error('[cloudSync]', err);
    }
    store.setStatus('error', message);
    return { ok: false, message };
  } finally {
    syncInFlight = false;
    if (pendingResync) {
      pendingResync = false;
      scheduleAutoSync(1000);
    }
  }
}
