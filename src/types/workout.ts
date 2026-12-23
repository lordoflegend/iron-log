export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'lats'
  | 'traps'
  | 'lower_back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quadriceps'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abdominals'
  | 'cardio'
  | 'full_body';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'
  | 'kettlebell'
  | 'ez_bar'
  | 'smith_machine'
  | 'bands'
  | 'other';

export type ExerciseType =
  | 'weight_reps'
  | 'bodyweight_reps'
  | 'weighted_bodyweight'
  | 'assisted_bodyweight'
  | 'duration'
  | 'distance_duration';

export type SetType = 'normal' | 'warmup' | 'failure' | 'drop';

export type WeightUnit = 'kg' | 'lb';

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment;
  type: ExerciseType;
  instructions?: string;
  isCustom: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RoutineFolder {
  id: string;
  name: string;
  order: number;
  createdAt: number;
}

export interface RoutineSetTemplate {
  id: string;
  type: SetType;
  targetWeight?: number;
  targetReps?: number;
  targetRepRangeMin?: number;
  targetRepRangeMax?: number;
  targetDurationSec?: number;
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  order: number;
  restTimerSec: number;
  notes?: string;
  supersetId?: string;
  sets: RoutineSetTemplate[];
}

export interface Routine {
  id: string;
  name: string;
  folderId?: string | null;
  notes?: string;
  exercises: RoutineExercise[];
  createdAt: number;
  updatedAt: number;
  lastPerformedAt?: number;
}

export interface WorkoutSet {
  id: string;
  type: SetType;
  weight?: number;
  reps?: number;
  targetRepHint?: string;
  rpe?: number;
  durationSec?: number;
  distanceMeters?: number;
  completed: boolean;
  completedAt?: number;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  order: number;
  restTimerSec: number;
  notes?: string;
  supersetId?: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  title: string;
  routineId?: string | null;
  notes?: string;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  exercises: WorkoutExercise[];
  totalVolume: number;
  totalSets: number;
  createdAt: number;
  updatedAt: number;
}

export interface BodyMetric {
  id: string;
  date: string; // YYYY-MM-DD
  bodyweight?: number;
  bodyFatPct?: number;
  notes?: string;
  createdAt: number;
}

export interface UserSettings {
  id: 'default';
  weightUnit: WeightUnit;
  defaultRestTimerSec: number;
  keepScreenAwake: boolean;
  showRpe: boolean;
  updatedAt?: number;
}

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Upper Back',
  lats: 'Lats',
  traps: 'Traps',
  lower_back: 'Lower Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  quadriceps: 'Quadriceps',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  abdominals: 'Abdominals',
  cardio: 'Cardio',
  full_body: 'Full Body',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
  ez_bar: 'EZ Bar',
  smith_machine: 'Smith Machine',
  bands: 'Resistance Band',
  other: 'Other',
};

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  weight_reps: 'Weight & Reps',
  bodyweight_reps: 'Bodyweight Reps',
  weighted_bodyweight: 'Weighted Bodyweight',
  assisted_bodyweight: 'Assisted Bodyweight',
  duration: 'Duration',
  distance_duration: 'Distance & Duration',
};
