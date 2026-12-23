import Dexie, { type EntityTable } from 'dexie';
import { buildSeedExercises } from '@/data/seedExercises';
import type {
  BodyMetric,
  Exercise,
  Routine,
  RoutineFolder,
  UserSettings,
  Workout,
} from '@/types/workout';

class IronLogDatabase extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  routineFolders!: EntityTable<RoutineFolder, 'id'>;
  routines!: EntityTable<Routine, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  bodyMetrics!: EntityTable<BodyMetric, 'id'>;
  settings!: EntityTable<UserSettings, 'id'>;

  constructor() {
    super('IronLogDB');
    this.version(1).stores({
      exercises: 'id, name, primaryMuscle, equipment, type, isCustom, createdAt',
      routineFolders: 'id, order, name',
      routines: 'id, name, folderId, updatedAt, lastPerformedAt',
      workouts: 'id, startedAt, endedAt, routineId',
      bodyMetrics: 'id, &date, createdAt',
      settings: 'id',
    });
  }
}

export const db = new IronLogDatabase();

let seedPromise: Promise<void> | null = null;

export function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const seedExercises = buildSeedExercises();
      const existingIds = new Set(
        (await db.exercises.toCollection().primaryKeys()) as string[]
      );
      const missingSeeds = seedExercises.filter((ex) => !existingIds.has(ex.id));
      if (missingSeeds.length > 0) {
        await db.exercises.bulkPut(missingSeeds);
      }

      const existingSettings = await db.settings.get('default');
      if (!existingSettings) {
        await db.settings.put({
          id: 'default',
          weightUnit: 'kg',
          defaultRestTimerSec: 90,
          keepScreenAwake: true,
          showRpe: false,
        });
      }
    })();
  }
  return seedPromise;
}
