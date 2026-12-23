import type { WeightUnit, WorkoutSet } from '@/types/workout';

export interface WarmupPresetStep {
  label: string;
  weight: number;
  reps: number;
  pct: number;
}

function roundToIncrement(value: number, increment: number): number {
  return Math.round(value / increment) * increment;
}

/**
 * Generate a progressive warm-up ramp leading up to `workingWeight`.
 * Skips redundant steps if the working weight is close to the bar weight.
 */
export function generateWarmupPlan(
  workingWeight: number,
  unit: WeightUnit,
  barWeight = unit === 'kg' ? 20 : 45
): WarmupPresetStep[] {
  if (workingWeight <= 0) return [];
  const increment = unit === 'kg' ? 2.5 : 5;
  const minWeight = barWeight > 0 ? Math.min(barWeight, workingWeight) : increment;

  const rawSteps: { pct: number; reps: number; label: string }[] = [
    { pct: 0, reps: 10, label: barWeight > 0 ? 'Empty Bar' : 'Light Prep' },
    { pct: 0.5, reps: 6, label: '50%' },
    { pct: 0.7, reps: 4, label: '70%' },
    { pct: 0.85, reps: 2, label: '85%' },
  ];

  const steps: WarmupPresetStep[] = [];
  const seenWeights = new Set<number>();

  for (const step of rawSteps) {
    const raw =
      step.pct === 0
        ? barWeight > 0
          ? barWeight
          : workingWeight * 0.35
        : workingWeight * step.pct;
    const rounded = Math.max(minWeight, roundToIncrement(raw, increment));

    // Don't include warmups that equal or exceed the working weight
    if (rounded >= workingWeight) continue;
    if (seenWeights.has(rounded)) continue;

    seenWeights.add(rounded);
    steps.push({
      label: step.label,
      weight: rounded,
      reps: step.reps,
      pct: Math.round((rounded / workingWeight) * 100),
    });
  }

  return steps;
}

export function warmupStepsToSets(steps: WarmupPresetStep[]): WorkoutSet[] {
  return steps.map((step) => ({
    id: crypto.randomUUID(),
    type: 'warmup',
    weight: step.weight,
    reps: step.reps,
    completed: false,
  }));
}
