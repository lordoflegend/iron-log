import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Layers,
  RefreshCw,
  Trophy,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import { useActiveWorkoutStore } from '@/store/activeWorkoutStore';
import { formatElapsedTime } from '@/utils/workoutMetrics';
import {
  saveWorkoutAsNewRoutine,
  updateRoutineFromWorkout,
} from '@/utils/routineHelpers';

export function WorkoutSummaryModal() {
  const summary = useActiveWorkoutStore((s) => s.lastCompletedSummary);
  const clearCompletedSummary = useActiveWorkoutStore((s) => s.clearCompletedSummary);
  const settings = useLiveQuery(() => db.settings.get('default'));
  const exercises = useLiveQuery(() => db.exercises.toArray());

  const [routineActionDone, setRoutineActionDone] = useState<
    null | 'updated' | 'saved'
  >(null);

  if (!summary) return null;

  const { workout, prs, sourceRoutineName, routineDiverged } = summary;
  const weightUnit = settings?.weightUnit ?? 'kg';
  const exerciseNameById = new Map((exercises ?? []).map((e) => [e.id, e.name]));

  const handleClose = () => {
    setRoutineActionDone(null);
    clearCompletedSummary();
  };

  const handleUpdateRoutine = async () => {
    if (!workout.routineId) return;
    await updateRoutineFromWorkout(workout.routineId, workout);
    setRoutineActionDone('updated');
  };

  const handleSaveAsRoutine = async () => {
    await saveWorkoutAsNewRoutine(workout);
    setRoutineActionDone('saved');
  };

  const prLabel = (kind: 'weight' | '1rm' | 'volume', value: number) => {
    if (kind === 'weight') return `Best Weight: ${value} ${weightUnit}`;
    if (kind === '1rm') return `Est. 1RM: ${value} ${weightUnit}`;
    return `Best Set Volume: ${value.toLocaleString()} ${weightUnit}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto bg-[#121927] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-4 border-b border-slate-800/80 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Workout Saved
              </p>
              <h3 className="text-lg font-bold text-white leading-snug">
                {workout.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close summary"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Core Stats */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 text-center">
              <Clock className="w-4 h-4 text-blue-400 mx-auto mb-1" />
              <p className="text-sm font-bold text-white tabular-nums">
                {formatElapsedTime(workout.durationSec)}
              </p>
              <p className="text-[11px] text-slate-500">Duration</p>
            </div>
            <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 text-center">
              <Dumbbell className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-sm font-bold text-white tabular-nums">
                {workout.totalVolume.toLocaleString()} {weightUnit}
              </p>
              <p className="text-[11px] text-slate-500">Volume</p>
            </div>
            <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 text-center">
              <Layers className="w-4 h-4 text-indigo-400 mx-auto mb-1" />
              <p className="text-sm font-bold text-white tabular-nums">
                {workout.totalSets}
              </p>
              <p className="text-[11px] text-slate-500">Sets</p>
            </div>
          </div>

          {/* Personal Records */}
          {prs.length > 0 && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-300">
                <Trophy className="w-4.5 h-4.5" />
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  {prs.length} New Personal Record{prs.length > 1 ? 's' : ''}!
                </h4>
              </div>
              <div className="space-y-1.5">
                {prs.map((pr, idx) => (
                  <div
                    key={`${pr.exerciseId}-${pr.kind}-${idx}`}
                    className="flex items-center justify-between gap-2 text-xs bg-slate-950/50 rounded-xl px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="font-semibold text-slate-100 truncate">
                        {pr.exerciseName}
                      </span>
                    </div>
                    <span className="text-amber-300 font-semibold shrink-0 tabular-nums">
                      {prLabel(pr.kind, pr.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Exercise Breakdown */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Exercises Completed ({workout.exercises.length})
            </h4>
            <div className="rounded-xl bg-slate-900/70 border border-slate-800 divide-y divide-slate-800/70">
              {workout.exercises.map((ex) => {
                const bestSet = ex.sets.reduce(
                  (best, curr) => {
                    const currScore = (curr.weight ?? 0) * (curr.reps ?? 1);
                    const bestScore = (best.weight ?? 0) * (best.reps ?? 1);
                    return currScore > bestScore ? curr : best;
                  },
                  ex.sets[0]
                );
                return (
                  <div
                    key={ex.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="font-medium text-slate-200 truncate">
                      {ex.sets.length} &times;{' '}
                      {exerciseNameById.get(ex.exerciseId) ?? 'Exercise'}
                    </span>
                    {bestSet && bestSet.weight !== undefined && bestSet.reps !== undefined && (
                      <span className="text-slate-400 tabular-nums shrink-0">
                        Best: {bestSet.weight} {weightUnit} &times; {bestSet.reps}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Routine Template Sync / Save */}
          {routineActionDone ? (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-emerald-300">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                {routineActionDone === 'updated'
                  ? `Updated "${sourceRoutineName}" with today's exercises and values.`
                  : `Saved "${workout.title}" to your Routines!`}
              </span>
            </div>
          ) : workout.routineId && routineDiverged ? (
            <div className="rounded-2xl bg-blue-500/10 border border-blue-500/30 p-4 space-y-2.5">
              <div>
                <p className="text-xs font-bold text-blue-300">
                  Update &ldquo;{sourceRoutineName}&rdquo;?
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  You changed exercises, sets, or weights compared to your saved routine.
                </p>
              </div>
              <button
                type="button"
                onClick={handleUpdateRoutine}
                className="w-full py-2 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Update Routine Template</span>
              </button>
            </div>
          ) : !workout.routineId ? (
            <button
              type="button"
              onClick={handleSaveAsRoutine}
              className="w-full py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <BookmarkPlus className="w-4 h-4 text-blue-400" />
              <span>Save Workout as Routine</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleClose}
            className="w-full py-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
