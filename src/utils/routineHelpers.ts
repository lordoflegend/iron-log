import { db } from '@/db/database';
import type {
  Routine,
  RoutineExercise,
  RoutineFolder,
  RoutineSetTemplate,
  Workout,
  WorkoutExercise,
} from '@/types/workout';

/**
 * Format a routine set's target reps / rep range into an editable string like "10" or "8-12".
 */
export function formatRepTarget(set: RoutineSetTemplate): string {
  if (
    set.targetRepRangeMin !== undefined &&
    set.targetRepRangeMax !== undefined
  ) {
    return `${set.targetRepRangeMin}-${set.targetRepRangeMax}`;
  }
  if (set.targetReps !== undefined) {
    return String(set.targetReps);
  }
  return '';
}

/**
 * Parse a user-entered target reps string ("10" or "8-12") into RoutineSetTemplate fields.
 */
export function parseRepTarget(raw: string): Pick<
  RoutineSetTemplate,
  'targetReps' | 'targetRepRangeMin' | 'targetRepRangeMax'
> {
  const cleaned = raw.trim();
  if (!cleaned) {
    return {
      targetReps: undefined,
      targetRepRangeMin: undefined,
      targetRepRangeMax: undefined,
    };
  }

  const rangeMatch = cleaned.match(/^(\d+)\s*[-–to]+\s*(\d+)$/i);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (!Number.isNaN(a) && !Number.isNaN(b) && a > 0 && b > 0) {
      return {
        targetReps: undefined,
        targetRepRangeMin: Math.min(a, b),
        targetRepRangeMax: Math.max(a, b),
      };
    }
  }

  const single = Number(cleaned);
  if (!Number.isNaN(single) && single > 0) {
    return {
      targetReps: Math.round(single),
      targetRepRangeMin: undefined,
      targetRepRangeMax: undefined,
    };
  }

  return {
    targetReps: undefined,
    targetRepRangeMin: undefined,
    targetRepRangeMax: undefined,
  };
}

/**
 * Convert a completed workout's exercises into RoutineExercise templates.
 */
export function workoutExercisesToRoutineExercises(
  exercises: WorkoutExercise[]
): RoutineExercise[] {
  return exercises.map((ex, idx) => ({
    id: crypto.randomUUID(),
    exerciseId: ex.exerciseId,
    order: idx,
    restTimerSec: ex.restTimerSec,
    notes: ex.notes,
    supersetId: ex.supersetId,
    sets: ex.sets.map((s) => ({
      id: crypto.randomUUID(),
      type: s.type,
      targetWeight: s.weight,
      targetReps: s.reps,
      targetDurationSec: s.durationSec,
    })),
  }));
}

/**
 * Check if a finished workout differs from its source routine (exercises, set counts, weights, reps, rest, or supersets).
 */
export function hasRoutineDiverged(routine: Routine, workout: Workout): boolean {
  if (routine.exercises.length !== workout.exercises.length) return true;

  for (let i = 0; i < routine.exercises.length; i++) {
    const rEx = routine.exercises[i];
    const wEx = workout.exercises[i];
    if (
      rEx.exerciseId !== wEx.exerciseId ||
      rEx.restTimerSec !== wEx.restTimerSec ||
      Boolean(rEx.supersetId) !== Boolean(wEx.supersetId) ||
      rEx.sets.length !== wEx.sets.length
    ) {
      return true;
    }

    for (let j = 0; j < rEx.sets.length; j++) {
      const rSet = rEx.sets[j];
      const wSet = wEx.sets[j];
      if (
        rSet.type !== wSet.type ||
        rSet.targetWeight !== wSet.weight ||
        (rSet.targetReps !== undefined && rSet.targetReps !== wSet.reps)
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Update an existing routine template to match the completed workout's structure & values.
 */
export async function updateRoutineFromWorkout(
  routineId: string,
  workout: Workout
): Promise<void> {
  const existing = await db.routines.get(routineId);
  if (!existing) return;

  await db.routines.put({
    ...existing,
    exercises: workoutExercisesToRoutineExercises(workout.exercises),
    updatedAt: Date.now(),
    lastPerformedAt: workout.endedAt,
  });
}

/**
 * Save a finished workout as a brand-new routine template.
 */
export async function saveWorkoutAsNewRoutine(
  workout: Workout,
  name?: string,
  folderId?: string | null
): Promise<Routine> {
  const now = Date.now();
  const routine: Routine = {
    id: crypto.randomUUID(),
    name: name?.trim() || workout.title,
    folderId: folderId ?? null,
    notes: workout.notes,
    exercises: workoutExercisesToRoutineExercises(workout.exercises),
    createdAt: now,
    updatedAt: now,
    lastPerformedAt: workout.endedAt,
  };
  await db.routines.put(routine);
  return routine;
}

/**
 * Duplicate an existing routine.
 */
export async function duplicateRoutine(routine: Routine): Promise<Routine> {
  const now = Date.now();
  // Remap supersetIds cleanly
  const supersetMap = new Map<string, string>();
  const getMappedSuperset = (oldId?: string) => {
    if (!oldId) return undefined;
    const existing = supersetMap.get(oldId);
    if (existing) return existing;
    const next = crypto.randomUUID();
    supersetMap.set(oldId, next);
    return next;
  };

  const copy: Routine = {
    ...routine,
    id: crypto.randomUUID(),
    name: `${routine.name} (Copy)`,
    exercises: routine.exercises.map((ex, idx) => ({
      ...ex,
      id: crypto.randomUUID(),
      order: idx,
      supersetId: getMappedSuperset(ex.supersetId),
      sets: ex.sets.map((s) => ({ ...s, id: crypto.randomUUID() })),
    })),
    createdAt: now,
    updatedAt: now,
    lastPerformedAt: undefined,
  };

  await db.routines.put(copy);
  return copy;
}

export function formatRelativeDate(timestamp?: number): string {
  if (!timestamp) return 'Never performed';
  const diffMs = Date.now() - timestamp;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 14) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function makeSets(
  count: number,
  minReps: number,
  maxReps: number,
  warmupCount = 0
): RoutineSetTemplate[] {
  const sets: RoutineSetTemplate[] = [];
  for (let i = 0; i < warmupCount; i++) {
    sets.push({
      id: crypto.randomUUID(),
      type: 'warmup',
      targetReps: 10,
    });
  }
  for (let i = 0; i < count; i++) {
    sets.push({
      id: crypto.randomUUID(),
      type: 'normal',
      targetRepRangeMin: minReps,
      targetRepRangeMax: maxReps,
    });
  }
  return sets;
}

/**
 * Create a ready-to-use Push / Pull / Legs starter folder & routines using seeded exercise IDs.
 */
export async function createStarterPplPack(): Promise<void> {
  const now = Date.now();
  const folderCount = await db.routineFolders.count();
  const folder: RoutineFolder = {
    id: crypto.randomUUID(),
    name: 'Push / Pull / Legs',
    order: folderCount,
    createdAt: now,
  };
  await db.routineFolders.put(folder);

  const routines: Routine[] = [
    {
      id: crypto.randomUUID(),
      name: 'Push Day (Chest, Shoulders, Triceps)',
      folderId: folder.id,
      notes: 'Focus on controlled eccentrics and progressive overload on compound presses.',
      exercises: [
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-bench-press-barbell',
          order: 0,
          restTimerSec: 150,
          sets: makeSets(3, 6, 8, 1),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-incline-bench-dumbbell',
          order: 1,
          restTimerSec: 120,
          sets: makeSets(3, 8, 12),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-shoulder-press-dumbbell',
          order: 2,
          restTimerSec: 120,
          sets: makeSets(3, 8, 10),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-lateral-raise-dumbbell',
          order: 3,
          restTimerSec: 60,
          sets: makeSets(4, 12, 15),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-tricep-rope-pushdown',
          order: 4,
          restTimerSec: 60,
          sets: makeSets(3, 10, 14),
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      name: 'Pull Day (Back, Rear Delts, Biceps)',
      folderId: folder.id,
      notes: 'Lead with elbows on pulls and control the stretch on curls.',
      exercises: [
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-lat-pulldown-cable',
          order: 0,
          restTimerSec: 120,
          sets: makeSets(3, 8, 12, 1),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-seated-cable-row',
          order: 1,
          restTimerSec: 120,
          sets: makeSets(3, 8, 12),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-chest-supported-row',
          order: 2,
          restTimerSec: 90,
          sets: makeSets(3, 10, 12),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-face-pull',
          order: 3,
          restTimerSec: 60,
          sets: makeSets(3, 12, 15),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-bicep-curl-ez',
          order: 4,
          restTimerSec: 60,
          sets: makeSets(3, 10, 12),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-hammer-curl',
          order: 5,
          restTimerSec: 60,
          sets: makeSets(3, 10, 14),
        },
      ],
      createdAt: now + 1,
      updatedAt: now + 1,
    },
    {
      id: crypto.randomUUID(),
      name: 'Leg Day (Quads, Hamstrings, Calves)',
      folderId: folder.id,
      notes: 'Hit full depth on squats and pause at the bottom of calf raises.',
      exercises: [
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-squat-barbell',
          order: 0,
          restTimerSec: 180,
          sets: makeSets(3, 5, 8, 1),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-rdl-barbell',
          order: 1,
          restTimerSec: 150,
          sets: makeSets(3, 8, 10),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-leg-press',
          order: 2,
          restTimerSec: 120,
          sets: makeSets(3, 10, 12),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-seated-leg-curl',
          order: 3,
          restTimerSec: 90,
          sets: makeSets(3, 10, 14),
        },
        {
          id: crypto.randomUUID(),
          exerciseId: 'ex-standing-calf-raise',
          order: 4,
          restTimerSec: 60,
          sets: makeSets(4, 12, 15),
        },
      ],
      createdAt: now + 2,
      updatedAt: now + 2,
    },
  ];

  await db.routines.bulkPut(routines);
}
