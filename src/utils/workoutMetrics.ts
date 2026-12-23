import { db } from '@/db/database';
import type { Workout, WorkoutExercise, WorkoutSet } from '@/types/workout';

export interface PreviousSetBenchmark {
  weight?: number;
  reps?: number;
  durationSec?: number;
  distanceMeters?: number;
  type: WorkoutSet['type'];
}

export interface WorkoutPR {
  exerciseId: string;
  exerciseName: string;
  kind: 'weight' | '1rm' | 'volume';
  value: number;
  previousBest?: number;
  weight?: number;
  reps?: number;
}

export interface ExerciseBestStats {
  bestWeight: number;
  best1RM: number;
  bestSetVolume: number;
  totalSessions: number;
  lastPerformedAt?: number;
}

/** Epley estimated 1RM formula */
export function calculateEstimated1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function calculateWorkoutTotals(exercises: WorkoutExercise[]): {
  totalVolume: number;
  totalSets: number;
  totalReps: number;
} {
  let totalVolume = 0;
  let totalSets = 0;
  let totalReps = 0;

  for (const ex of exercises) {
    for (const set of ex.sets) {
      if (!set.completed) continue;
      totalSets += 1;
      const reps = set.reps ?? 0;
      const weight = set.weight ?? 0;
      totalReps += reps;
      if (weight > 0 && reps > 0) {
        totalVolume += weight * reps;
      }
    }
  }

  return {
    totalVolume: Math.round(totalVolume * 10) / 10,
    totalSets,
    totalReps,
  };
}

/**
 * Fetch the most recent completed sets for each exerciseId across past workouts.
 */
export async function getPreviousPerformanceMap(
  exerciseIds: string[]
): Promise<Record<string, PreviousSetBenchmark[]>> {
  const uniqueIds = Array.from(new Set(exerciseIds));
  const result: Record<string, PreviousSetBenchmark[]> = {};
  if (uniqueIds.length === 0) return result;

  const remaining = new Set(uniqueIds);
  const pastWorkouts = await db.workouts.orderBy('endedAt').reverse().toArray();

  for (const workout of pastWorkouts) {
    if (remaining.size === 0) break;
    for (const ex of workout.exercises) {
      if (!remaining.has(ex.exerciseId)) continue;
      const completedSets = ex.sets.filter((s) => s.completed);
      if (completedSets.length === 0) continue;
      result[ex.exerciseId] = completedSets.map((s) => ({
        weight: s.weight,
        reps: s.reps,
        durationSec: s.durationSec,
        distanceMeters: s.distanceMeters,
        type: s.type,
      }));
      remaining.delete(ex.exerciseId);
    }
  }

  return result;
}

/**
 * Compute all-time bests for a single exercise across completed workouts.
 */
export async function getExerciseBestStats(
  exerciseId: string
): Promise<ExerciseBestStats> {
  const workouts = await db.workouts.orderBy('endedAt').reverse().toArray();
  let bestWeight = 0;
  let best1RM = 0;
  let bestSetVolume = 0;
  let totalSessions = 0;
  let lastPerformedAt: number | undefined;

  for (const workout of workouts) {
    const matching = workout.exercises.filter((e) => e.exerciseId === exerciseId);
    if (matching.length === 0) continue;

    let hadCompleted = false;
    for (const ex of matching) {
      for (const s of ex.sets) {
        if (!s.completed) continue;
        hadCompleted = true;
        const w = s.weight ?? 0;
        const r = s.reps ?? 0;
        if (w > bestWeight) bestWeight = w;
        if (w > 0 && r > 0) {
          const est = calculateEstimated1RM(w, r);
          if (est > best1RM) best1RM = est;
          const vol = w * r;
          if (vol > bestSetVolume) bestSetVolume = vol;
        }
      }
    }

    if (hadCompleted) {
      totalSessions += 1;
      if (!lastPerformedAt) lastPerformedAt = workout.endedAt;
    }
  }

  return {
    bestWeight,
    best1RM,
    bestSetVolume,
    totalSessions,
    lastPerformedAt,
  };
}

/**
 * Detect PRs achieved in `savedWorkout` compared to all earlier workouts.
 */
export async function detectNewWorkoutPRs(
  savedWorkout: Workout
): Promise<WorkoutPR[]> {
  const [earlierWorkouts, allExercises] = await Promise.all([
    db.workouts.filter((w) => w.id !== savedWorkout.id && w.endedAt < savedWorkout.endedAt).toArray(),
    db.exercises.toArray(),
  ]);

  const exerciseNameById = new Map(allExercises.map((e) => [e.id, e.name]));

  // Build historical bests per exercise
  const historyBest = new Map<
    string,
    { weight: number; est1rm: number; volume: number }
  >();

  for (const w of earlierWorkouts) {
    for (const ex of w.exercises) {
      const current = historyBest.get(ex.exerciseId) ?? {
        weight: 0,
        est1rm: 0,
        volume: 0,
      };
      for (const s of ex.sets) {
        if (!s.completed) continue;
        const wt = s.weight ?? 0;
        const reps = s.reps ?? 0;
        if (wt > current.weight) current.weight = wt;
        if (wt > 0 && reps > 0) {
          const est = calculateEstimated1RM(wt, reps);
          if (est > current.est1rm) current.est1rm = est;
          if (wt * reps > current.volume) current.volume = wt * reps;
        }
      }
      historyBest.set(ex.exerciseId, current);
    }
  }

  const prs: WorkoutPR[] = [];
  const seenExercise = new Set<string>();

  for (const ex of savedWorkout.exercises) {
    if (seenExercise.has(ex.exerciseId)) continue;
    seenExercise.add(ex.exerciseId);

    const prev = historyBest.get(ex.exerciseId);
    // Only celebrate PRs if the user has logged this exercise at least once before,
    // OR celebrate weight PR on first valid weighted set? In Hevy, even a first-time best
    // shows as a PR only when previous history exists (or best weight > 0). Let's celebrate
    // strictly when beating a previous positive record so first workouts don't spam 15 badges,
    // while still tracking bests on the exercise card.
    if (!prev || (prev.weight === 0 && prev.est1rm === 0)) continue;

    let sessionBestWeight = 0;
    let sessionBestWeightReps = 0;
    let sessionBest1RM = 0;
    let sessionBest1RMWeight = 0;
    let sessionBest1RMReps = 0;
    let sessionBestVolume = 0;
    let sessionBestVolWeight = 0;
    let sessionBestVolReps = 0;

    for (const s of ex.sets) {
      if (!s.completed) continue;
      const wt = s.weight ?? 0;
      const reps = s.reps ?? 0;
      if (wt > sessionBestWeight) {
        sessionBestWeight = wt;
        sessionBestWeightReps = reps;
      }
      if (wt > 0 && reps > 0) {
        const est = calculateEstimated1RM(wt, reps);
        if (est > sessionBest1RM) {
          sessionBest1RM = est;
          sessionBest1RMWeight = wt;
          sessionBest1RMReps = reps;
        }
        const vol = wt * reps;
        if (vol > sessionBestVolume) {
          sessionBestVolume = vol;
          sessionBestVolWeight = wt;
          sessionBestVolReps = reps;
        }
      }
    }

    const name = exerciseNameById.get(ex.exerciseId) ?? 'Exercise';

    if (sessionBestWeight > prev.weight) {
      prs.push({
        exerciseId: ex.exerciseId,
        exerciseName: name,
        kind: 'weight',
        value: sessionBestWeight,
        previousBest: prev.weight,
        weight: sessionBestWeight,
        reps: sessionBestWeightReps,
      });
    }
    if (sessionBest1RM > prev.est1rm) {
      prs.push({
        exerciseId: ex.exerciseId,
        exerciseName: name,
        kind: '1rm',
        value: sessionBest1RM,
        previousBest: prev.est1rm,
        weight: sessionBest1RMWeight,
        reps: sessionBest1RMReps,
      });
    }
    if (sessionBestVolume > prev.volume) {
      prs.push({
        exerciseId: ex.exerciseId,
        exerciseName: name,
        kind: 'volume',
        value: sessionBestVolume,
        previousBest: prev.volume,
        weight: sessionBestVolWeight,
        reps: sessionBestVolReps,
      });
    }
  }

  return prs;
}

export function formatElapsedTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatRestDuration(seconds: number): string {
  if (seconds <= 0) return 'Off';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}

export function getDefaultWorkoutTitle(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Morning Workout';
  if (hour < 17) return 'Afternoon Workout';
  if (hour < 21) return 'Evening Workout';
  return 'Late Night Workout';
}

export function playRestTimerChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.18, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(880, 0, 0.16);
    playTone(1174.66, 0.18, 0.28);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore audio errors if browser blocks autoplay before interaction
  }
}
