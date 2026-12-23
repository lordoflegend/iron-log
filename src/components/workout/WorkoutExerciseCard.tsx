import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Disc,
  Flame,
  Link2,
  MoreVertical,
  Plus,
  RefreshCw,
  StickyNote,
  Timer,
  Trash2,
  Unlink,
} from 'lucide-react';
import { useActiveWorkoutStore } from '@/store/activeWorkoutStore';
import type {
  Exercise,
  SetType,
  WeightUnit,
  WorkoutExercise,
  WorkoutSet,
} from '@/types/workout';
import {
  formatRestDuration,
  type PreviousSetBenchmark,
} from '@/utils/workoutMetrics';
import { ExerciseLogo } from '@/components/exercises/ExerciseLogo';

const REST_PRESETS = [0, 30, 60, 90, 120, 180, 300];

const SET_TYPE_STYLES: Record<
  SetType,
  { badge: string; label: string; description: string }
> = {
  normal: {
    badge: 'bg-slate-800 text-slate-200 border-slate-700',
    label: 'Normal Set',
    description: 'Standard working set',
  },
  warmup: {
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    label: 'Warm-up',
    description: 'Lighter prep set',
  },
  failure: {
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    label: 'Failure',
    description: 'Taken to muscular failure',
  },
  drop: {
    badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    label: 'Drop Set',
    description: 'Reduced load immediately after',
  },
};

const SUPERSET_ACCENTS = [
  { border: 'border-l-violet-500', badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  { border: 'border-l-cyan-500', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  { border: 'border-l-amber-500', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { border: 'border-l-pink-500', badge: 'bg-pink-500/15 text-pink-300 border-pink-500/30' },
];

interface WorkoutExerciseCardProps {
  workoutExercise: WorkoutExercise;
  exercise?: Exercise;
  index: number;
  totalExercises: number;
  weightUnit: WeightUnit;
  showRpe: boolean;
  previousSets?: PreviousSetBenchmark[];
  supersetColorIndex?: number;
  onInspectExercise: (exercise: Exercise) => void;
  onRequestReplace: (workoutExerciseId: string) => void;
  onRequestSuperset: (workoutExerciseId: string) => void;
  onRequestWarmup: (workoutExerciseId: string, suggestedWeight?: number) => void;
  onRequestPlates: (suggestedWeight?: number, equipment?: Exercise['equipment']) => void;
}

export function WorkoutExerciseCard({
  workoutExercise,
  exercise,
  index,
  totalExercises,
  weightUnit,
  showRpe,
  previousSets,
  supersetColorIndex,
  onInspectExercise,
  onRequestReplace,
  onRequestSuperset,
  onRequestWarmup,
  onRequestPlates,
}: WorkoutExerciseCardProps) {
  const {
    addSet,
    removeSet,
    updateSet,
    setSetType,
    toggleSetComplete,
    removeExercise,
    moveExercise,
    updateExerciseNotes,
    updateExerciseRestTimer,
    unlinkSuperset,
  } = useActiveWorkoutStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [showRestPicker, setShowRestPicker] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(
    Boolean(workoutExercise.notes?.trim())
  );
  const [openSetTypeId, setOpenSetTypeId] = useState<string | null>(null);

  const exerciseType = exercise?.type ?? 'weight_reps';
  const showsWeight =
    exerciseType === 'weight_reps' ||
    exerciseType === 'weighted_bodyweight' ||
    exerciseType === 'assisted_bodyweight';
  const showsReps =
    exerciseType === 'weight_reps' ||
    exerciseType === 'bodyweight_reps' ||
    exerciseType === 'weighted_bodyweight' ||
    exerciseType === 'assisted_bodyweight';
  const showsDuration =
    exerciseType === 'duration' || exerciseType === 'distance_duration';
  const showsDistance = exerciseType === 'distance_duration';

  const weightColLabel =
    exerciseType === 'weighted_bodyweight'
      ? `+${weightUnit.toUpperCase()}`
      : exerciseType === 'assisted_bodyweight'
        ? `-${weightUnit.toUpperCase()}`
        : weightUnit.toUpperCase();

  const supersetAccent =
    supersetColorIndex !== undefined
      ? SUPERSET_ACCENTS[supersetColorIndex % SUPERSET_ACCENTS.length]
      : null;

  let workingSetCounter = 0;

  const formatPrevious = (prev?: PreviousSetBenchmark): string => {
    if (!prev) return '—';
    if (showsDistance && showsDuration) {
      const dist = prev.distanceMeters ? `${(prev.distanceMeters / 1000).toFixed(1)}km` : '0km';
      const dur = prev.durationSec ? `${prev.durationSec}s` : '0s';
      return `${dist} · ${dur}`;
    }
    if (showsDuration) {
      return prev.durationSec ? `${prev.durationSec}s` : '—';
    }
    if (!showsWeight && showsReps) {
      return prev.reps !== undefined ? `${prev.reps} reps` : '—';
    }
    if (prev.weight !== undefined && prev.reps !== undefined) {
      return `${prev.weight} × ${prev.reps}`;
    }
    if (prev.reps !== undefined) return `${prev.reps} reps`;
    return '—';
  };

  const applyPreviousToSet = (setId: string, prev?: PreviousSetBenchmark) => {
    if (!prev) return;
    const patch: Partial<WorkoutSet> = {};
    if (prev.weight !== undefined) patch.weight = prev.weight;
    if (prev.reps !== undefined) patch.reps = prev.reps;
    if (prev.durationSec !== undefined) patch.durationSec = prev.durationSec;
    if (prev.distanceMeters !== undefined) patch.distanceMeters = prev.distanceMeters;
    updateSet(workoutExercise.id, setId, patch);
  };

  const parseNumInput = (raw: string): number | undefined => {
    if (raw.trim() === '') return undefined;
    const num = Number(raw);
    if (Number.isNaN(num) || num < 0) return undefined;
    return num;
  };

  return (
    <section
      className={`bg-[#121927] border border-slate-800/90 rounded-2xl overflow-visible ${
        supersetAccent ? `border-l-4 ${supersetAccent.border}` : ''
      }`}
    >
      {/* Card Header */}
      <div className="px-4 pt-3.5 pb-2 flex items-start justify-between gap-2">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <ExerciseLogo exercise={exercise} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => exercise && onInspectExercise(exercise)}
                className="text-left text-[15px] font-bold text-blue-400 hover:text-blue-300 transition-colors truncate cursor-pointer"
              >
                {exercise?.name ?? 'Unknown Exercise'}
              </button>
              {supersetAccent && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide border ${supersetAccent.badge}`}
                >
                  Superset
                </span>
              )}
            </div>

            {/* Rest timer quick pill */}
            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowRestPicker((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-blue-300 transition-colors cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5 text-blue-400/80" />
                <span>Rest: {formatRestDuration(workoutExercise.restTimerSec)}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Overflow menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Exercise options"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <MoreVertical className="w-4.5 h-4.5" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 mt-1 w-52 z-30 rounded-xl bg-[#182235] border border-slate-700/80 shadow-xl py-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowNoteInput((v) => !v);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                >
                  <StickyNote className="w-3.5 h-3.5 text-slate-400" />
                  <span>{showNoteInput ? 'Hide Note' : 'Add Note'}</span>
                </button>

                {showsWeight && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const working =
                          workoutExercise.sets.find(
                            (s) => s.type !== 'warmup' && (s.weight ?? 0) > 0
                          )?.weight ??
                          previousSets?.find((p) => (p.weight ?? 0) > 0)?.weight;
                        onRequestWarmup(workoutExercise.id, working);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      <span>Generate Warm-ups</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const working =
                          workoutExercise.sets.find(
                            (s) => s.type !== 'warmup' && (s.weight ?? 0) > 0
                          )?.weight ??
                          previousSets?.find((p) => (p.weight ?? 0) > 0)?.weight;
                        onRequestPlates(working, exercise?.equipment);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Disc className="w-3.5 h-3.5 text-blue-400" />
                      <span>Plate Calculator</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onRequestReplace(workoutExercise.id);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                  <span>Replace Exercise</span>
                </button>

                {totalExercises > 1 && (
                  workoutExercise.supersetId ? (
                    <button
                      type="button"
                      onClick={() => {
                        unlinkSuperset(workoutExercise.id);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5 text-slate-400" />
                      <span>Remove from Superset</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onRequestSuperset(workoutExercise.id);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>Add to Superset</span>
                    </button>
                  )
                )}

                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      moveExercise(workoutExercise.id, 'up');
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5 text-slate-400" />
                    <span>Move Up</span>
                  </button>
                )}

                {index < totalExercises - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      moveExercise(workoutExercise.id, 'down');
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5 text-slate-400" />
                    <span>Move Down</span>
                  </button>
                )}

                <div className="my-1 border-t border-slate-700/70" />

                <button
                  type="button"
                  onClick={() => {
                    removeExercise(workoutExercise.id);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Exercise</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Inline Rest Timer Selector */}
      {showRestPicker && (
        <div className="px-4 pb-2.5 flex items-center gap-1.5 flex-wrap">
          {REST_PRESETS.map((sec) => {
            const active = workoutExercise.restTimerSec === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  updateExerciseRestTimer(workoutExercise.id, sec);
                  setShowRestPicker(false);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                  active
                    ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {formatRestDuration(sec)}
              </button>
            );
          })}
        </div>
      )}

      {/* Optional Exercise Note */}
      {showNoteInput && (
        <div className="px-4 pb-2.5">
          <input
            type="text"
            value={workoutExercise.notes ?? ''}
            onChange={(e) =>
              updateExerciseNotes(workoutExercise.id, e.target.value)
            }
            placeholder="Add exercise notes (e.g. seat pin 4, pause at bottom)..."
            className="w-full rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>
      )}

      {/* Set Table Header */}
      <div className="px-3 sm:px-4 pt-1 pb-1.5 grid grid-cols-[44px_minmax(64px,1fr)_repeat(auto-fit,minmax(56px,1fr))_40px] gap-2 items-center text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        <span className="text-center">Set</span>
        <span className="text-center">Previous</span>
        {showsWeight && <span className="text-center">{weightColLabel}</span>}
        {showsReps && <span className="text-center">Reps</span>}
        {showsDistance && <span className="text-center">KM</span>}
        {showsDuration && <span className="text-center">Sec</span>}
        {showRpe && <span className="text-center">RPE</span>}
        <span className="text-center">
          <Check className="w-3.5 h-3.5 mx-auto" />
        </span>
      </div>

      {/* Set Rows */}
      <div className="space-y-1 px-2 sm:px-3 pb-2">
        {workoutExercise.sets.map((s, setIdx) => {
          if (s.type !== 'warmup') workingSetCounter += 1;
          const setBadgeLabel =
            s.type === 'warmup'
              ? 'W'
              : s.type === 'failure'
                ? 'F'
                : s.type === 'drop'
                  ? 'D'
                  : String(workingSetCounter);
          const prev = previousSets?.[setIdx];

          return (
            <div
              key={s.id}
              className={`relative px-1 py-1.5 rounded-xl grid grid-cols-[44px_minmax(64px,1fr)_repeat(auto-fit,minmax(56px,1fr))_40px] gap-2 items-center transition-colors ${
                s.completed ? 'bg-emerald-500/12' : 'bg-transparent'
              }`}
            >
              {/* Set Type / Number Button */}
              <div className="relative flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    setOpenSetTypeId((curr) => (curr === s.id ? null : s.id))
                  }
                  className={`w-8 h-8 rounded-lg border text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                    SET_TYPE_STYLES[s.type].badge
                  }`}
                >
                  {setBadgeLabel}
                </button>

                {openSetTypeId === s.id && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setOpenSetTypeId(null)}
                    />
                    <div className="absolute left-0 top-10 z-30 w-48 rounded-xl bg-[#182235] border border-slate-700 shadow-2xl py-1.5 text-xs">
                      {(['normal', 'warmup', 'failure', 'drop'] as const).map(
                        (typeKey) => (
                          <button
                            key={typeKey}
                            type="button"
                            onClick={() => {
                              setSetType(workoutExercise.id, s.id, typeKey);
                              setOpenSetTypeId(null);
                            }}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-slate-800 cursor-pointer ${
                              s.type === typeKey ? 'text-blue-300 font-semibold' : 'text-slate-200'
                            }`}
                          >
                            <span>{SET_TYPE_STYLES[typeKey].label}</span>
                            <span
                              className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center border ${SET_TYPE_STYLES[typeKey].badge}`}
                            >
                              {typeKey === 'normal'
                                ? 'N'
                                : typeKey[0].toUpperCase()}
                            </span>
                          </button>
                        )
                      )}
                      {workoutExercise.sets.length > 1 && (
                        <>
                          <div className="my-1 border-t border-slate-700/70" />
                          <button
                            type="button"
                            onClick={() => {
                              removeSet(workoutExercise.id, s.id);
                              setOpenSetTypeId(null);
                            }}
                            className="w-full px-3 py-2 text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Set</span>
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Previous Benchmark (tap to copy) */}
              <button
                type="button"
                disabled={!prev}
                onClick={() => applyPreviousToSet(s.id, prev)}
                title={prev ? 'Tap to fill from previous workout' : undefined}
                className={`text-xs font-medium tabular-nums truncate px-1 py-1.5 rounded-lg transition-colors ${
                  prev
                    ? 'text-slate-400 hover:text-blue-300 hover:bg-slate-800/70 cursor-pointer'
                    : 'text-slate-600 cursor-default'
                }`}
              >
                {formatPrevious(prev)}
              </button>

              {/* Weight Input */}
              {showsWeight && (
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  value={s.weight ?? ''}
                  placeholder={prev?.weight !== undefined ? String(prev.weight) : '0'}
                  onChange={(e) =>
                    updateSet(workoutExercise.id, s.id, {
                      weight: parseNumInput(e.target.value),
                    })
                  }
                  className={`w-full h-9 rounded-lg text-center text-sm font-semibold tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                    s.completed
                      ? 'bg-emerald-950/50 text-emerald-100 border border-emerald-500/30 placeholder:text-emerald-400/40'
                      : 'bg-slate-900/90 text-white border border-slate-800 placeholder:text-slate-600'
                  }`}
                />
              )}

              {/* Reps Input */}
              {showsReps && (
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={s.reps ?? ''}
                  placeholder={
                    s.targetRepHint
                      ? s.targetRepHint
                      : prev?.reps !== undefined
                        ? String(prev.reps)
                        : '0'
                  }
                  onChange={(e) =>
                    updateSet(workoutExercise.id, s.id, {
                      reps: parseNumInput(e.target.value),
                    })
                  }
                  className={`w-full h-9 rounded-lg text-center text-sm font-semibold tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                    s.completed
                      ? 'bg-emerald-950/50 text-emerald-100 border border-emerald-500/30 placeholder:text-emerald-400/40'
                      : 'bg-slate-900/90 text-white border border-slate-800 placeholder:text-slate-500'
                  }`}
                />
              )}

              {/* Distance Input (km stored as meters) */}
              {showsDistance && (
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  value={
                    s.distanceMeters !== undefined
                      ? Math.round((s.distanceMeters / 1000) * 100) / 100
                      : ''
                  }
                  placeholder={
                    prev?.distanceMeters !== undefined
                      ? String(Math.round((prev.distanceMeters / 1000) * 100) / 100)
                      : '0'
                  }
                  onChange={(e) => {
                    const km = parseNumInput(e.target.value);
                    updateSet(workoutExercise.id, s.id, {
                      distanceMeters: km !== undefined ? Math.round(km * 1000) : undefined,
                    });
                  }}
                  className={`w-full h-9 rounded-lg text-center text-sm font-semibold tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                    s.completed
                      ? 'bg-emerald-950/50 text-emerald-100 border border-emerald-500/30'
                      : 'bg-slate-900/90 text-white border border-slate-800 placeholder:text-slate-600'
                  }`}
                />
              )}

              {/* Duration Input (seconds) */}
              {showsDuration && (
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={s.durationSec ?? ''}
                  placeholder={
                    prev?.durationSec !== undefined ? String(prev.durationSec) : '60'
                  }
                  onChange={(e) =>
                    updateSet(workoutExercise.id, s.id, {
                      durationSec: parseNumInput(e.target.value),
                    })
                  }
                  className={`w-full h-9 rounded-lg text-center text-sm font-semibold tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                    s.completed
                      ? 'bg-emerald-950/50 text-emerald-100 border border-emerald-500/30'
                      : 'bg-slate-900/90 text-white border border-slate-800 placeholder:text-slate-600'
                  }`}
                />
              )}

              {/* Optional RPE Input */}
              {showRpe && (
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min={5}
                  max={10}
                  value={s.rpe ?? ''}
                  placeholder="—"
                  onChange={(e) => {
                    const val = parseNumInput(e.target.value);
                    updateSet(workoutExercise.id, s.id, {
                      rpe: val !== undefined ? Math.min(10, val) : undefined,
                    });
                  }}
                  className={`w-full h-9 rounded-lg text-center text-xs font-semibold tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                    s.completed
                      ? 'bg-emerald-950/50 text-emerald-100 border border-emerald-500/30'
                      : 'bg-slate-900/90 text-white border border-slate-800 placeholder:text-slate-600'
                  }`}
                />
              )}

              {/* Complete Set Toggle */}
              <div className="flex justify-center">
                <button
                  type="button"
                  aria-label={s.completed ? 'Mark set incomplete' : 'Complete set'}
                  onClick={() =>
                    toggleSetComplete(workoutExercise.id, s.id, {
                      exerciseName: exercise?.name,
                      previousBenchmark: prev,
                    })
                  }
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                    s.completed
                      ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                      : 'bg-slate-800/90 hover:bg-slate-700 text-slate-400'
                  }`}
                >
                  <Check className="w-4.5 h-4.5 stroke-[2.75]" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Set Footer */}
      <div className="px-3 sm:px-4 pb-3 pt-1">
        <button
          type="button"
          onClick={() => addSet(workoutExercise.id)}
          className="w-full py-2 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Set</span>
        </button>
      </div>
    </section>
  );
}
