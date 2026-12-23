import {
  MUSCLE_GROUP_LABELS,
  type Exercise,
  type MuscleGroup,
  type Workout,
  type WorkoutSet,
} from '@/types/workout';
import { calculateEstimated1RM } from './workoutMetrics';

export interface WeeklyTrendPoint {
  weekKey: string;
  label: string;
  volume: number;
  workouts: number;
  sets: number;
  durationMin: number;
}

export interface MuscleDistributionItem {
  muscle: MuscleGroup;
  label: string;
  sets: number;
  percentage: number;
}

export interface ExerciseSessionPoint {
  workoutId: string;
  workoutTitle: string;
  timestamp: number;
  dateLabel: string;
  bestWeight: number;
  best1RM: number;
  totalVolume: number;
  sets: WorkoutSet[];
}

export interface ExerciseLeaderboardItem {
  exercise: Exercise;
  sessions: number;
  bestWeight: number;
  best1RM: number;
  totalSets: number;
}

/** Return Monday 00:00:00 local time for the week containing `date`. */
export function getStartOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Compute consecutive weeks with at least 1 workout (counting current week if active,
 * or ending last week if user hasn't trained yet this week).
 */
export function calculateWeeklyStreak(workouts: Workout[]): number {
  if (workouts.length === 0) return 0;

  const weekKeys = new Set<string>();
  for (const w of workouts) {
    weekKeys.add(toLocalDateKey(getStartOfWeek(new Date(w.endedAt))));
  }

  const cursor = getStartOfWeek(new Date());
  const currentKey = toLocalDateKey(cursor);

  // If no workout yet this week, check if last week started a streak
  if (!weekKeys.has(currentKey)) {
    cursor.setDate(cursor.getDate() - 7);
    if (!weekKeys.has(toLocalDateKey(cursor))) return 0;
  }

  let streak = 0;
  while (weekKeys.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

export function countWorkoutsThisWeek(workouts: Workout[]): number {
  const startOfThisWeek = getStartOfWeek(new Date()).getTime();
  return workouts.filter((w) => w.endedAt >= startOfThisWeek).length;
}

/**
 * Build weekly trend buckets for the last `weekCount` weeks (ending with current week).
 */
export function buildWeeklyTrend(
  workouts: Workout[],
  weekCount = 8
): WeeklyTrendPoint[] {
  const currentMonday = getStartOfWeek(new Date());
  const buckets = new Map<string, WeeklyTrendPoint>();
  const orderedKeys: string[] = [];

  for (let i = weekCount - 1; i >= 0; i--) {
    const monday = new Date(currentMonday);
    monday.setDate(currentMonday.getDate() - i * 7);
    const key = toLocalDateKey(monday);
    const label = monday.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
    orderedKeys.push(key);
    buckets.set(key, {
      weekKey: key,
      label,
      volume: 0,
      workouts: 0,
      sets: 0,
      durationMin: 0,
    });
  }

  for (const w of workouts) {
    const key = toLocalDateKey(getStartOfWeek(new Date(w.endedAt)));
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.workouts += 1;
    bucket.volume = Math.round((bucket.volume + w.totalVolume) * 10) / 10;
    bucket.sets += w.totalSets;
    bucket.durationMin += Math.round(w.durationSec / 60);
  }

  return orderedKeys.map((k) => buckets.get(k)!);
}

/**
 * Filter workouts by range ('30d' | '90d' | 'all').
 */
export function filterWorkoutsByRange(
  workouts: Workout[],
  range: '30d' | '90d' | 'all'
): Workout[] {
  if (range === 'all') return workouts;
  const days = range === '30d' ? 30 : 90;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return workouts.filter((w) => w.endedAt >= cutoff);
}

/**
 * Compute primary muscle group set distribution across a set of workouts.
 */
export function buildMuscleDistribution(
  workouts: Workout[],
  exerciseById: Map<string, Exercise>
): MuscleDistributionItem[] {
  const counts = new Map<MuscleGroup, number>();
  let totalSets = 0;

  for (const w of workouts) {
    for (const ex of w.exercises) {
      const meta = exerciseById.get(ex.exerciseId);
      if (!meta) continue;
      const workingSets = ex.sets.filter((s) => s.completed && s.type !== 'warmup').length;
      const credit = workingSets > 0 ? workingSets : ex.sets.filter((s) => s.completed).length;
      if (credit <= 0) continue;
      counts.set(meta.primaryMuscle, (counts.get(meta.primaryMuscle) ?? 0) + credit);
      totalSets += credit;
    }
  }

  if (totalSets === 0) return [];

  return Array.from(counts.entries())
    .map(([muscle, sets]) => ({
      muscle,
      label: MUSCLE_GROUP_LABELS[muscle],
      sets,
      percentage: Math.round((sets / totalSets) * 100),
    }))
    .sort((a, b) => b.sets - a.sets);
}

/**
 * Build chronological progression series for a single exercise across all workouts.
 */
export function buildExerciseProgression(
  exerciseId: string,
  workouts: Workout[]
): ExerciseSessionPoint[] {
  const sorted = [...workouts].sort((a, b) => a.endedAt - b.endedAt);
  const points: ExerciseSessionPoint[] = [];

  for (const w of sorted) {
    const matching = w.exercises.filter((e) => e.exerciseId === exerciseId);
    if (matching.length === 0) continue;

    const sets = matching.flatMap((e) => e.sets.filter((s) => s.completed));
    if (sets.length === 0) continue;

    let bestWeight = 0;
    let best1RM = 0;
    let totalVolume = 0;

    for (const s of sets) {
      const wt = s.weight ?? 0;
      const reps = s.reps ?? 0;
      if (wt > bestWeight) bestWeight = wt;
      if (wt > 0 && reps > 0) {
        const est = calculateEstimated1RM(wt, reps);
        if (est > best1RM) best1RM = est;
        totalVolume += wt * reps;
      }
    }

    points.push({
      workoutId: w.id,
      workoutTitle: w.title,
      timestamp: w.endedAt,
      dateLabel: new Date(w.endedAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      }),
      bestWeight,
      best1RM,
      totalVolume: Math.round(totalVolume * 10) / 10,
      sets,
    });
  }

  return points;
}

/**
 * Build top trained exercises leaderboard with best weight & est. 1RM.
 */
export function buildExerciseLeaderboard(
  workouts: Workout[],
  exerciseById: Map<string, Exercise>
): ExerciseLeaderboardItem[] {
  const stats = new Map<
    string,
    { sessions: number; bestWeight: number; best1RM: number; totalSets: number }
  >();

  for (const w of workouts) {
    const seenInWorkout = new Set<string>();
    for (const ex of w.exercises) {
      const completed = ex.sets.filter((s) => s.completed);
      if (completed.length === 0) continue;
      const curr = stats.get(ex.exerciseId) ?? {
        sessions: 0,
        bestWeight: 0,
        best1RM: 0,
        totalSets: 0,
      };
      if (!seenInWorkout.has(ex.exerciseId)) {
        curr.sessions += 1;
        seenInWorkout.add(ex.exerciseId);
      }
      curr.totalSets += completed.length;
      for (const s of completed) {
        const wt = s.weight ?? 0;
        const reps = s.reps ?? 0;
        if (wt > curr.bestWeight) curr.bestWeight = wt;
        if (wt > 0 && reps > 0) {
          const est = calculateEstimated1RM(wt, reps);
          if (est > curr.best1RM) curr.best1RM = est;
        }
      }
      stats.set(ex.exerciseId, curr);
    }
  }

  const items: ExerciseLeaderboardItem[] = [];
  for (const [exerciseId, data] of stats.entries()) {
    const exercise = exerciseById.get(exerciseId);
    if (!exercise) continue;
    items.push({ exercise, ...data });
  }

  return items.sort((a, b) => b.sessions - a.sessions || b.totalSets - a.totalSets);
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

/**
 * Build a 6-row (or 5-row) Monday-first calendar grid for a given year & month (0-indexed).
 */
export function buildMonthCalendarGrid(year: number, month: number): CalendarCell[] {
  const todayKey = toLocalDateKey(new Date());
  const firstOfMonth = new Date(year, month, 1);
  const firstWeekday = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const offset = firstWeekday === 0 ? 6 : firstWeekday - 1; // Mon=0..Sun=6

  const startDate = new Date(year, month, 1 - offset);
  const lastOfMonth = new Date(year, month + 1, 0);
  const totalDays = offset + lastOfMonth.getDate();
  const totalCells = Math.ceil(totalDays / 7) * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + i
    );
    const key = toLocalDateKey(d);
    cells.push({
      dateKey: key,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === month,
      isToday: key === todayKey,
    });
  }
  return cells;
}
