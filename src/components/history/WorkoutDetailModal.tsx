import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookmarkPlus,
  Calendar,
  Check,
  Clock,
  Dumbbell,
  Layers,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import type {
  Exercise,
  SetType,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '@/types/workout';
import {
  calculateEstimated1RM,
  calculateWorkoutTotals,
  formatElapsedTime,
} from '@/utils/workoutMetrics';
import { saveWorkoutAsNewRoutine } from '@/utils/routineHelpers';
import { computeMuscleHeatmap } from '@/utils/muscleHeatmap';
import { ExerciseLogo } from '@/components/exercises/ExerciseLogo';
import { MuscleBodyMap } from '@/components/exercises/MuscleBodyMap';

const SET_BADGE_COLORS: Record<SetType, string> = {
  normal: 'bg-slate-800 text-slate-300 border-slate-700',
  warmup: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  failure: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  drop: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
};

interface WorkoutDetailModalProps {
  workout: Workout;
  onClose: () => void;
  onInspectExercise?: (exercise: Exercise) => void;
}

export function WorkoutDetailModal({
  workout,
  onClose,
  onInspectExercise,
}: WorkoutDetailModalProps) {
  const settings = useLiveQuery(() => db.settings.get('default'));
  const allExercises = useLiveQuery(() => db.exercises.toArray());

  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(workout.title);
  const [draftNotes, setDraftNotes] = useState(workout.notes ?? '');
  const [draftExercises, setDraftExercises] = useState<WorkoutExercise[]>(() =>
    workout.exercises.map((ex) => ({
      ...ex,
      sets: ex.sets.map((s) => ({ ...s })),
    }))
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savedAsRoutine, setSavedAsRoutine] = useState(false);
  const [saving, setSaving] = useState(false);

  const exerciseById = useMemo(
    () => new Map((allExercises ?? []).map((e) => [e.id, e])),
    [allExercises]
  );

  const sessionHeatmap = useMemo(
    () => computeMuscleHeatmap(workout.exercises, exerciseById),
    [workout.exercises, exerciseById]
  );

  const weightUnit = settings?.weightUnit ?? 'kg';
  const displayedExercises = isEditing ? draftExercises : workout.exercises;
  const liveTotals = isEditing
    ? calculateWorkoutTotals(draftExercises)
    : { totalVolume: workout.totalVolume, totalSets: workout.totalSets };

  const formattedDate = new Date(workout.endedAt).toLocaleString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const parseNum = (raw: string): number | undefined => {
    if (raw.trim() === '') return undefined;
    const n = Number(raw);
    return Number.isNaN(n) || n < 0 ? undefined : n;
  };

  const updateDraftSet = (
    exId: string,
    setId: string,
    patch: Partial<WorkoutSet>
  ) => {
    setDraftExercises((prev) =>
      prev.map((ex) =>
        ex.id === exId
          ? {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
            }
          : ex
      )
    );
  };

  const addDraftSet = (exId: string) => {
    setDraftExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: crypto.randomUUID(),
              type: last?.type === 'warmup' ? 'normal' : (last?.type ?? 'normal'),
              weight: last?.weight,
              reps: last?.reps,
              durationSec: last?.durationSec,
              distanceMeters: last?.distanceMeters,
              completed: true,
              completedAt: workout.endedAt,
            },
          ],
        };
      })
    );
  };

  const removeDraftSet = (exId: string, setId: string) => {
    setDraftExercises((prev) =>
      prev
        .map((ex) =>
          ex.id === exId
            ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) }
            : ex
        )
        .filter((ex) => ex.sets.length > 0)
    );
  };

  const handleSaveEdits = async () => {
    setSaving(true);
    try {
      const cleanedExercises = draftExercises
        .filter((ex) => ex.sets.length > 0)
        .map((ex, i) => ({ ...ex, order: i }));
      const totals = calculateWorkoutTotals(cleanedExercises);

      await db.workouts.put({
        ...workout,
        title: draftTitle.trim() || workout.title,
        notes: draftNotes.trim() || undefined,
        exercises: cleanedExercises,
        totalVolume: totals.totalVolume,
        totalSets: totals.totalSets,
        updatedAt: Date.now(),
      });
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    await db.workouts.delete(workout.id);
    onClose();
  };

  const handleSaveAsRoutine = async () => {
    await saveWorkoutAsNewRoutine(workout);
    setSavedAsRoutine(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col bg-[#101622] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between gap-3 bg-[#121927]">
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full bg-slate-900/90 border border-slate-700 rounded-lg px-2.5 py-1 text-base font-bold text-white focus:outline-none focus:border-blue-500"
              />
            ) : (
              <h3 className="text-base font-bold text-white truncate">
                {workout.title}
              </h3>
            )}
            <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">{formattedDate}</span>
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setDraftTitle(workout.title);
                    setDraftNotes(workout.notes ?? '');
                    setDraftExercises(
                      workout.exercises.map((ex) => ({
                        ...ex,
                        sets: ex.sets.map((s) => ({ ...s })),
                      }))
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveEdits}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-white cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save'}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Stats Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#121927] border border-slate-800 p-3 text-center">
              <Clock className="w-4 h-4 text-blue-400 mx-auto mb-1" />
              <p className="text-sm font-bold text-white tabular-nums">
                {formatElapsedTime(workout.durationSec)}
              </p>
              <p className="text-[11px] text-slate-500">Duration</p>
            </div>
            <div className="rounded-xl bg-[#121927] border border-slate-800 p-3 text-center">
              <Dumbbell className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-sm font-bold text-white tabular-nums">
                {liveTotals.totalVolume.toLocaleString()} {weightUnit}
              </p>
              <p className="text-[11px] text-slate-500">Volume</p>
            </div>
            <div className="rounded-xl bg-[#121927] border border-slate-800 p-3 text-center">
              <Layers className="w-4 h-4 text-indigo-400 mx-auto mb-1" />
              <p className="text-sm font-bold text-white tabular-nums">
                {liveTotals.totalSets}
              </p>
              <p className="text-[11px] text-slate-500">Sets</p>
            </div>
          </div>

          {/* Notes */}
          {isEditing ? (
            <textarea
              rows={2}
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder="Workout notes..."
              className="w-full rounded-xl bg-[#121927] border border-slate-800 px-3.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
            />
          ) : (
            <>
              {workout.notes && (
                <p className="text-xs text-slate-300 bg-[#121927] border border-slate-800/90 rounded-xl px-3.5 py-2.5 leading-relaxed">
                  {workout.notes}
                </p>
              )}
              {sessionHeatmap.breakdown.length > 0 && (
                <div className="space-y-2">
                  <MuscleBodyMap heatmap={sessionHeatmap.heatmap} compact />
                  <div className="flex flex-wrap gap-1.5">
                    {sessionHeatmap.breakdown
                      .filter((r) => r.primarySets > 0)
                      .map((row) => (
                        <span
                          key={row.muscle}
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/15 border border-blue-500/30 text-blue-200 tabular-nums"
                        >
                          {row.label} &middot; {row.primarySets} set
                          {row.primarySets === 1 ? '' : 's'}
                        </span>
                      ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Exercise Breakdown */}
          <div className="space-y-3">
            {displayedExercises.map((ex) => {
              const meta = exerciseById.get(ex.exerciseId);
              let workingNum = 0;

              return (
                <div
                  key={ex.id}
                  className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ExerciseLogo exercise={meta} size="sm" />
                      <button
                        type="button"
                        disabled={!meta || !onInspectExercise}
                        onClick={() => meta && onInspectExercise?.(meta)}
                        className={`text-sm font-bold text-left truncate ${
                          meta && onInspectExercise
                            ? 'text-blue-400 hover:text-blue-300 cursor-pointer'
                            : 'text-white cursor-default'
                        }`}
                      >
                        {meta?.name ?? 'Exercise'}
                      </button>
                    </div>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {ex.sets.length} set{ex.sets.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {ex.notes && (
                    <p className="text-[11px] text-slate-400 italic">{ex.notes}</p>
                  )}

                  <div className="space-y-1.5">
                    {ex.sets.map((s) => {
                      if (s.type !== 'warmup') workingNum += 1;
                      const badge =
                        s.type === 'warmup'
                          ? 'W'
                          : s.type === 'failure'
                            ? 'F'
                            : s.type === 'drop'
                              ? 'D'
                              : String(workingNum);

                      if (isEditing) {
                        return (
                          <div
                            key={s.id}
                            className="flex items-center gap-2 text-xs"
                          >
                            <span
                              className={`w-7 h-7 rounded-lg border text-[11px] font-bold flex items-center justify-center shrink-0 ${SET_BADGE_COLORS[s.type]}`}
                            >
                              {badge}
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="any"
                              value={s.weight ?? ''}
                              placeholder={weightUnit}
                              onChange={(e) =>
                                updateDraftSet(ex.id, s.id, {
                                  weight: parseNum(e.target.value),
                                })
                              }
                              className="w-20 h-8 rounded-lg bg-slate-900 border border-slate-800 text-center text-white font-semibold tabular-nums focus:outline-none focus:border-blue-500"
                            />
                            <span className="text-slate-500">&times;</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              value={s.reps ?? ''}
                              placeholder="reps"
                              onChange={(e) =>
                                updateDraftSet(ex.id, s.id, {
                                  reps: parseNum(e.target.value),
                                })
                              }
                              className="w-16 h-8 rounded-lg bg-slate-900 border border-slate-800 text-center text-white font-semibold tabular-nums focus:outline-none focus:border-blue-500"
                            />
                            <button
                              type="button"
                              onClick={() => removeDraftSet(ex.id, s.id)}
                              aria-label="Remove set"
                              className="ml-auto p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      }

                      const est1rm =
                        s.weight && s.reps
                          ? calculateEstimated1RM(s.weight, s.reps)
                          : 0;

                      return (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-lg bg-slate-900/50"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-6 h-6 rounded-md border text-[10px] font-bold flex items-center justify-center shrink-0 ${SET_BADGE_COLORS[s.type]}`}
                            >
                              {badge}
                            </span>
                            <span className="font-semibold text-slate-100 tabular-nums">
                              {s.weight !== undefined && s.reps !== undefined
                                ? `${s.weight} ${weightUnit} × ${s.reps}`
                                : s.reps !== undefined
                                  ? `${s.reps} reps`
                                  : s.durationSec !== undefined
                                    ? `${s.durationSec}s`
                                    : 'Completed'}
                            </span>
                            {s.rpe !== undefined && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-400 font-medium">
                                RPE {s.rpe}
                              </span>
                            )}
                          </div>

                          {est1rm > 0 && (
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              1RM ~{est1rm} {weightUnit}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => addDraftSet(ex.id)}
                      className="w-full py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-slate-300 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Set</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        {!isEditing && (
          <div className="px-5 py-3.5 border-t border-slate-800/80 bg-[#121927] flex items-center justify-between gap-3">
            {confirmDelete ? (
              <div className="flex items-center justify-between w-full gap-2">
                <span className="text-xs text-rose-400 font-medium">
                  Delete this workout permanently?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500 hover:bg-rose-400 text-white cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>

                {savedAsRoutine ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <Check className="w-4 h-4" />
                    <span>Saved to Routines</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleSaveAsRoutine}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5 text-blue-400" />
                    <span>Save as Routine</span>
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
