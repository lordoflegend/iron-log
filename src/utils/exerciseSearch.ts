import {
  EQUIPMENT_LABELS,
  MUSCLE_GROUP_LABELS,
  type Exercise,
} from '@/types/workout';

const TOKEN_ALIASES: Record<string, string[]> = {
  db: ['dumbbell'],
  dumbell: ['dumbbell'],
  dumbel: ['dumbbell'],
  dumbbells: ['dumbbell'],
  bb: ['barbell'],
  barbel: ['barbell'],
  ohp: ['overhead press', 'shoulder press'],
  rdl: ['romanian deadlift'],
  sldl: ['romanian deadlift'],
  bp: ['bench press'],
  quads: ['quadriceps'],
  quad: ['quadriceps'],
  hams: ['hamstrings'],
  hammies: ['hamstrings'],
  abs: ['abdominals'],
  core: ['abdominals'],
  delts: ['shoulders'],
  delt: ['shoulders'],
  pecs: ['chest'],
  pec: ['chest'],
  bis: ['biceps'],
  bicep: ['biceps'],
  tris: ['triceps'],
  tricep: ['triceps'],
  kb: ['kettlebell'],
  bw: ['bodyweight'],
  ez: ['ez bar'],
  pullup: ['pull up'],
  chinup: ['chin up'],
  pushup: ['push up'],
};

/**
 * Smart multi-token exercise search supporting common gym shorthand & typos
 * (e.g. "db ohp", "dumbell press", "rdl", "quads").
 */
export function matchesExerciseQuery(exercise: Exercise, rawQuery: string): boolean {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) return true;

  const secondaryNames = exercise.secondaryMuscles
    .map((m) => MUSCLE_GROUP_LABELS[m])
    .join(' ');
  const haystack = `${exercise.name} ${MUSCLE_GROUP_LABELS[exercise.primaryMuscle]} ${secondaryNames} ${
    EQUIPMENT_LABELS[exercise.equipment]
  }`.toLowerCase();

  const tokens = normalized.split(/\s+/).filter(Boolean);

  return tokens.every((token) => {
    if (haystack.includes(token)) return true;
    const aliases = TOKEN_ALIASES[token];
    if (aliases) {
      return aliases.some((alias) => haystack.includes(alias));
    }
    return false;
  });
}
