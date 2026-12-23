import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ChevronDown,
  Disc,
  Dumbbell,
  Link2,
  Plus,
  StickyNote,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import { useActiveWorkoutStore } from '@/store/activeWorkoutStore';
import { useWakeLock } from '@/hooks/useWakeLock';
import type { Equipment, Exercise } from '@/types/workout';
import {
  calculateWorkoutTotals,
  formatElapsedTime,
  getPreviousPerformanceMap,
  type PreviousSetBenchmark,
} from '@/utils/workoutMetrics';
import { RestTimerBanner } from './RestTimerBanner';
import { WorkoutExerciseCard } from './WorkoutExerciseCard';
import { ExercisePickerModal } from './ExercisePickerModal';
import { ExerciseDetailModal } from '@/components/exercises/ExerciseDetailModal';
import { ExerciseModal } from '@/components/exercises/ExerciseModal';
import { PlateCalculatorModal } from '@/components/tools/PlateCalculatorModal';
import { WarmupGeneratorModal } from '@/components/tools/WarmupGeneratorModal';

export function ActiveWorkoutSheet() {
  const {
    activeWorkout,
    isExpanded,
    setExpanded,
    updateTitle,
    updateNotes,
    addExercises,
    prependSets,
    replaceExercise,
    linkSuperset,
    discardWorkout,
    finishWorkout,
    startRestTimer,
  } = useActiveWorkoutStore();

  const settings = useLiveQuery(() => db.settings.get('default'));
  const allExercises = useLiveQuery(() => db.exercises.toArray());

  const [elapsedSec, setElapsedSec] = useState(0);
  const [showPicker, setShowPicker] = useState(false);
  const [replacingWorkoutExId, setReplacingWorkoutExId] = useState<string | null>(
    null
  );
  const [supersetSourceId, setSupersetSourceId] = useState<string | null>(null);
  const [plateCalcState, setPlateCalcState] = useState<{
    open: boolean;
    initialWeight?: number;
    barWeight?: number;
  }>({ open: false });
  const [warmupState, setWarmupState] = useState<{
    workoutExerciseId: string;
    exerciseName: string;
    initialWorkingWeight?: number;
    defaultBarWeight: number;
  } | null>(null);
  const [showWorkoutNotes, setShowWorkoutNotes] = useState(false);
  const [showFinishDialog, setShowFinishDialog] = useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);
  const [finishError, setFinishError] = useState('');
  const [inspectingExercise, setInspectingExercise] = useState<Exercise | null>(
    null
  );
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [previousMap, setPreviousMap] = useState<
    Record<string, PreviousSetBenchmark[]>
  >({});

  const keepAwake = Boolean(
    activeWorkout && isExpanded && (settings?.keepScreenAwake ?? true)
  );
  useWakeLock(keepAwake);

  // Live workout duration ticker
  useEffect(() => {
    if (!activeWorkout) return;
    const tick = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - activeWorkout.startedAt) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeWorkout?.id, activeWorkout?.startedAt]);

  // Fetch previous performance whenever exercise IDs in the workout change
  const exerciseIdKey = useMemo(
    () => activeWorkout?.exercises.map((e) => e.exerciseId).join(',') ?? '',
    [activeWorkout?.exercises]
  );

  useEffect(() => {
    if (!activeWorkout || activeWorkout.exercises.length === 0) {
      setPreviousMap({});
      return;
    }
    let cancelled = false;
    const ids = activeWorkout.exercises.map((e) => e.exerciseId);
    getPreviousPerformanceMap(ids).then((map) => {
      if (!cancelled) setPreviousMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [exerciseIdKey]);

  const exerciseById = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of allExercises ?? []) {
      map.set(ex.id, ex);
    }
    return map;
  }, [allExercises]);

  // Assign stable color index per superset group
  const supersetColorMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!activeWorkout) return map;
    let counter = 0;
    for (const ex of activeWorkout.exercises) {
      if (ex.supersetId && !map.has(ex.supersetId)) {
        map.set(ex.supersetId, counter++);
      }
    }
    return map;
  }, [activeWorkout?.exercises]);

  if (!activeWorkout || !isExpanded) return null;

  const weightUnit = settings?.weightUnit ?? 'kg';
  const showRpe = settings?.showRpe ?? false;
  const defaultRestSec = settings?.defaultRestTimerSec ?? 90;

  const { totalVolume, totalSets } = calculateWorkoutTotals(
    activeWorkout.exercises
  );

  const unfinishedSetsCount = activeWorkout.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => !s.completed).length,
    0
  );

  const handleFinishClick = async () => {
    setFinishError('');
    if (totalSets === 0 && unfinishedSetsCount === 0) {
      setFinishError('Add at least one exercise and complete a set before finishing.');
      setShowFinishDialog(true);
      return;
    }
    if (unfinishedSetsCount > 0 || totalSets === 0) {
      setShowFinishDialog(true);
      return;
    }
    await finishWorkout('completed_only');
  };

  const handleConfirmFinish = async (mode: 'completed_only' | 'complete_all') => {
    const result = await finishWorkout(mode);
    if (!result) {
      setFinishError(
        'No completed sets found. Log at least one set with weight/reps or check off a set first.'
      );
      return;
    }
    setShowFinishDialog(false);
    setFinishError('');
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#0b0f17] flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 bg-[#101622]/95 backdrop-blur-md border-b border-slate-800/90">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Minimize workout"
              className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => startRestTimer(defaultRestSec)}
              title={`Start ${defaultRestSec}s rest timer`}
              className="p-2 rounded-xl text-slate-400 hover:text-blue-400 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Timer className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setPlateCalcState({ open: true })}
              title="Plate Calculator"
              className="p-2 rounded-xl text-slate-400 hover:text-blue-400 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Disc className="w-5 h-5" />
            </button>
          </div>

          {/* Live Metrics Strip */}
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                Duration
              </p>
              <p className="text-sm font-bold text-blue-400 tabular-nums">
                {formatElapsedTime(elapsedSec)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                Volume
              </p>
              <p className="text-sm font-bold text-white tabular-nums">
                {totalVolume.toLocaleString()} {weightUnit}
              </p>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                Sets
              </p>
              <p className="text-sm font-bold text-white tabular-nums">
                {totalSets}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleFinishClick}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-white text-sm font-semibold shadow-sm shadow-emerald-500/20 transition cursor-pointer"
          >
            Finish
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-4 pb-24 space-y-4">
          {/* Rest Timer Banner */}
          <RestTimerBanner />

          {/* Workout Title & Notes */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={activeWorkout.title}
                onChange={(e) => updateTitle(e.target.value)}
                placeholder="Workout Title"
                className="flex-1 bg-transparent text-xl font-bold text-white placeholder:text-slate-600 focus:outline-none border-b border-transparent focus:border-slate-700 pb-0.5"
              />
              <button
                type="button"
                onClick={() => setShowWorkoutNotes((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  showWorkoutNotes || activeWorkout.notes
                    ? 'bg-blue-500/15 text-blue-300'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                }`}
              >
                <StickyNote className="w-3.5 h-3.5" />
                <span>Note</span>
              </button>
            </div>

            {(showWorkoutNotes || activeWorkout.notes) && (
              <textarea
                rows={2}
                value={activeWorkout.notes}
                onChange={(e) => updateNotes(e.target.value)}
                placeholder="How are you feeling today? Energy, sleep, cues..."
                className="w-full rounded-xl bg-[#121927] border border-slate-800 px-3.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
              />
            )}
          </div>

          {/* Exercise Cards or Empty State */}
          {activeWorkout.exercises.length === 0 ? (
            <div className="bg-[#121927] border border-dashed border-slate-800 rounded-2xl p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-500/25 text-blue-400 flex items-center justify-center mx-auto mb-3">
                <Dumbbell className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">Get Started</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                Add exercises to start logging sets. Your progress is auto-saved after
                every tap.
              </p>
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Add Exercise</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {activeWorkout.exercises.map((wEx, index) => (
                <WorkoutExerciseCard
                  key={wEx.id}
                  workoutExercise={wEx}
                  exercise={exerciseById.get(wEx.exerciseId)}
                  index={index}
                  totalExercises={activeWorkout.exercises.length}
                  weightUnit={weightUnit}
                  showRpe={showRpe}
                  previousSets={previousMap[wEx.exerciseId]}
                  supersetColorIndex={
                    wEx.supersetId
                      ? supersetColorMap.get(wEx.supersetId)
                      : undefined
                  }
                  onInspectExercise={(ex) => setInspectingExercise(ex)}
                  onRequestReplace={(id) => setReplacingWorkoutExId(id)}
                  onRequestSuperset={(id) => setSupersetSourceId(id)}
                  onRequestWarmup={(id, suggestedWeight) => {
                    const meta = exerciseById.get(wEx.exerciseId);
                    const isBar =
                      meta?.equipment === 'barbell' ||
                      meta?.equipment === 'smith_machine';
                    const isEz = meta?.equipment === 'ez_bar';
                    const defaultBarWeight = isBar
                      ? weightUnit === 'kg'
                        ? 20
                        : 45
                      : isEz
                        ? weightUnit === 'kg'
                          ? 10
                          : 25
                        : 0;
                    setWarmupState({
                      workoutExerciseId: id,
                      exerciseName: meta?.name ?? 'Exercise',
                      initialWorkingWeight: suggestedWeight,
                      defaultBarWeight,
                    });
                  }}
                  onRequestPlates={(suggestedWeight, equipment?: Equipment) => {
                    const barWeight =
                      equipment === 'ez_bar'
                        ? weightUnit === 'kg'
                          ? 10
                          : 25
                        : equipment === 'barbell' || equipment === 'smith_machine'
                          ? weightUnit === 'kg'
                            ? 20
                            : 45
                          : 0;
                    setPlateCalcState({
                      open: true,
                      initialWeight: suggestedWeight,
                      barWeight,
                    });
                  }}
                />
              ))}
            </div>
          )}

          {/* Bottom Actions */}
          <div className="pt-2 space-y-2.5">
            {activeWorkout.exercises.length > 0 && (
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="w-full py-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Add Exercise</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDiscardDialog(true)}
              className="w-full py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Discard Workout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Add Exercises Picker */}
      {showPicker && (
        <ExercisePickerModal
          mode="multi"
          onSelect={(ids) => addExercises(ids, defaultRestSec)}
          onClose={() => setShowPicker(false)}
        />
      )}

      {/* Replace Exercise Picker */}
      {replacingWorkoutExId && (
        <ExercisePickerModal
          mode="single"
          title="Replace Exercise"
          onSelect={([newId]) => {
            if (newId) replaceExercise(replacingWorkoutExId, newId);
          }}
          onClose={() => setReplacingWorkoutExId(null)}
        />
      )}

      {/* Superset Link Picker */}
      {supersetSourceId && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSupersetSourceId(null)}
        >
          <div
            className="w-full sm:max-w-md bg-[#121927] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-2xl p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link2 className="w-4.5 h-4.5 text-violet-400" />
                <h3 className="text-base font-bold text-white">
                  Link Superset With...
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSupersetSourceId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {activeWorkout.exercises
                .filter((e) => e.id !== supersetSourceId)
                .map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => {
                      linkSuperset(supersetSourceId, e.id);
                      setSupersetSourceId(null);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-left text-sm font-medium text-slate-200 transition-colors cursor-pointer"
                  >
                    {exerciseById.get(e.exerciseId)?.name ?? 'Exercise'}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Finish Workout Dialog */}
      {showFinishDialog && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowFinishDialog(false)}
        >
          <div
            className="w-full max-w-sm bg-[#121927] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-base font-bold text-white">Finish Workout?</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {totalSets === 0
                  ? 'You have not checked off any sets yet.'
                  : `You have ${unfinishedSetsCount} unchecked set${
                      unfinishedSetsCount === 1 ? '' : 's'
                    }. How would you like to save?`}
              </p>
            </div>

            {finishError && (
              <p className="text-xs text-rose-400 font-medium bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
                {finishError}
              </p>
            )}

            <div className="space-y-2">
              {unfinishedSetsCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleConfirmFinish('complete_all')}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold cursor-pointer"
                >
                  Complete Filled Sets &amp; Finish
                </button>
              )}
              {totalSets > 0 && (
                <button
                  type="button"
                  onClick={() => handleConfirmFinish('completed_only')}
                  className="w-full py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold cursor-pointer"
                >
                  Discard Unchecked Sets &amp; Save ({totalSets} sets)
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowFinishDialog(false)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium cursor-pointer"
              >
                Keep Editing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Discard Workout Dialog */}
      {showDiscardDialog && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowDiscardDialog(false)}
        >
          <div
            className="w-full max-w-sm bg-[#121927] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-base font-bold text-white">Discard Workout?</h3>
              <p className="text-xs text-slate-400 mt-1">
                All logged sets in this session will be permanently lost.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDiscardDialog(false)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  discardWorkout();
                  setShowDiscardDialog(false);
                }}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-rose-500 hover:bg-rose-400 text-white cursor-pointer"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Exercise Detail mid-workout */}
      {inspectingExercise && !editingExercise && (
        <ExerciseDetailModal
          exercise={inspectingExercise}
          onClose={() => setInspectingExercise(null)}
          onEdit={(ex) => setEditingExercise(ex)}
        />
      )}

      {editingExercise && (
        <ExerciseModal
          existing={editingExercise}
          onClose={() => setEditingExercise(null)}
          onSaved={(saved) => setInspectingExercise(saved)}
        />
      )}

      {plateCalcState.open && (
        <PlateCalculatorModal
          unit={weightUnit}
          initialWeight={plateCalcState.initialWeight}
          initialBarWeight={plateCalcState.barWeight}
          onClose={() => setPlateCalcState({ open: false })}
        />
      )}

      {warmupState && (
        <WarmupGeneratorModal
          exerciseName={warmupState.exerciseName}
          unit={weightUnit}
          initialWorkingWeight={warmupState.initialWorkingWeight}
          defaultBarWeight={warmupState.defaultBarWeight}
          onApply={(sets) => prependSets(warmupState.workoutExerciseId, sets)}
          onClose={() => setWarmupState(null)}
        />
      )}
    </div>
  );
}
