import {
  MUSCLE_GROUP_LABELS,
  type Exercise,
  type MuscleGroup,
  type RoutineExercise,
  type WorkoutExercise,
} from '@/types/workout';

export interface MuscleTargetRow {
  muscle: MuscleGroup;
  label: string;
  primarySets: number;
  secondarySets: number;
  weightedScore: number;
  percentage: number;
}

export interface MuscleHeatmapSummary {
  heatmap: Partial<Record<MuscleGroup, number>>;
  breakdown: MuscleTargetRow[];
  totalPrimarySets: number;
}

const ALL_BODY_MUSCLES: MuscleGroup[] = [
  'chest',
  'back',
  'lats',
  'traps',
  'lower_back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'abdominals',
];

const CARDIO_MUSCLES: MuscleGroup[] = [
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'abdominals',
];

/**
 * Compute a normalized 0..1 Front & Back muscle heatmap + sorted breakdown
 * from either Routine exercises or Workout exercises.
 * Primary muscles get 1.0 credit per working set; secondary synergists get 0.4 credit.
 */
export function computeMuscleHeatmap(
  exercises: Array<RoutineExercise | WorkoutExercise>,
  exerciseById: Map<string, Exercise>
): MuscleHeatmapSummary {
  const primaryCounts = new Map<MuscleGroup, number>();
  const secondaryCounts = new Map<MuscleGroup, number>();
  const scores = new Map<MuscleGroup, number>();

  let totalPrimarySets = 0;

  for (const item of exercises) {
    const meta = exerciseById.get(item.exerciseId);
    if (!meta) continue;

    // Count working sets (fall back to all sets if an exercise only has warmups)
    const nonWarmup = item.sets.filter((s) => s.type !== 'warmup');
    const activeSets = nonWarmup.length > 0 ? nonWarmup : item.sets;
    const setCount = Math.max(1, activeSets.length);

    totalPrimarySets += setCount;

    const primaryTargets =
      meta.primaryMuscle === 'full_body'
        ? ALL_BODY_MUSCLES
        : meta.primaryMuscle === 'cardio'
          ? CARDIO_MUSCLES
          : [meta.primaryMuscle];

    for (const m of primaryTargets) {
      primaryCounts.set(m, (primaryCounts.get(m) ?? 0) + setCount);
      scores.set(m, (scores.get(m) ?? 0) + setCount);
    }

    for (const sec of meta.secondaryMuscles) {
      const secTargets =
        sec === 'full_body'
          ? ALL_BODY_MUSCLES
          : sec === 'cardio'
            ? CARDIO_MUSCLES
            : [sec];
      for (const m of secTargets) {
        if (primaryTargets.includes(m)) continue;
        secondaryCounts.set(m, (secondaryCounts.get(m) ?? 0) + setCount);
        scores.set(m, (scores.get(m) ?? 0) + setCount * 0.4);
      }
    }
  }

  const maxScore = Math.max(0, ...scores.values());
  const totalScore = Array.from(scores.values()).reduce((sum, v) => sum + v, 0);

  const heatmap: Partial<Record<MuscleGroup, number>> = {};
  const breakdown: MuscleTargetRow[] = [];

  for (const [muscle, score] of scores.entries()) {
    heatmap[muscle] = maxScore > 0 ? Math.min(1, score / maxScore) : 0;
    breakdown.push({
      muscle,
      label: MUSCLE_GROUP_LABELS[muscle],
      primarySets: primaryCounts.get(muscle) ?? 0,
      secondarySets: secondaryCounts.get(muscle) ?? 0,
      weightedScore: Math.round(score * 10) / 10,
      percentage: totalScore > 0 ? Math.round((score / totalScore) * 100) : 0,
    });
  }

  breakdown.sort(
    (a, b) =>
      b.primarySets - a.primarySets ||
      b.weightedScore - a.weightedScore
  );

  return { heatmap, breakdown, totalPrimarySets };
}

/** Estimate total workout duration in minutes for a routine template. */
export function estimateRoutineMinutes(exercises: RoutineExercise[]): number {
  if (exercises.length === 0) return 0;
  let totalSec = 0;
  for (const ex of exercises) {
    const sets = ex.sets.length;
    if (sets === 0) continue;
    // ~45s per set execution + rest between sets + ~60s setup/transition
    const rest = ex.restTimerSec > 0 ? ex.restTimerSec : 60;
    totalSec += sets * 45 + Math.max(0, sets - 1) * rest + 60;
  }
  return Math.max(5, Math.round(totalSec / 60));
}
