import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ChevronRight,
  Clock,
  Dumbbell,
  Folder,
  Layers,
  Pencil,
  Play,
  Timer,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import {
  EQUIPMENT_LABELS,
  MUSCLE_GROUP_LABELS,
  type Exercise,
  type Routine,
  type SetType,
} from '@/types/workout';
import {
  formatRelativeDate,
  formatRepTarget,
} from '@/utils/routineHelpers';
import { formatRestDuration } from '@/utils/workoutMetrics';
import {
  computeMuscleHeatmap,
  estimateRoutineMinutes,
} from '@/utils/muscleHeatmap';
import { MuscleBodyMap } from '@/components/exercises/MuscleBodyMap';
import { ExerciseLogo } from '@/components/exercises/ExerciseLogo';
import { ExerciseDetailModal } from '@/components/exercises/ExerciseDetailModal';
import { ExerciseModal } from '@/components/exercises/ExerciseModal';

const SET_BADGE_STYLES: Record<SetType, string> = {
  normal: 'bg-slate-800 text-slate-300 border-slate-700',
  warmup: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  failure: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  drop: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
};

const SUPERSET_ACCENTS = [
  { border: 'border-l-violet-500', badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  { border: 'border-l-cyan-500', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  { border: 'border-l-amber-500', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { border: 'border-l-pink-500', badge: 'bg-pink-500/15 text-pink-300 border-pink-500/30' },
];

interface RoutineDetailModalProps {
  routine: Routine;
  folderName?: string;
  onClose: () => void;
  onStart: (routine: Routine) => void;
  onEdit: (routine: Routine) => void;
}

export function RoutineDetailModal({
  routine,
  folderName,
  onClose,
  onStart,
  onEdit,
}: RoutineDetailModalProps) {
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const settings = useLiveQuery(() => db.settings.get('default'));

  const [inspectingExercise, setInspectingExercise] = useState<Exercise | null>(
    null
  );
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);

  const weightUnit = settings?.weightUnit ?? 'kg';

  const exerciseById = useMemo(
    () => new Map((exercises ?? []).map((e) => [e.id, e])),
    [exercises]
  );

  const muscleSummary = useMemo(
    () => computeMuscleHeatmap(routine.exercises, exerciseById),
    [routine.exercises, exerciseById]
  );

  const estimatedMinutes = useMemo(
    () => estimateRoutineMinutes(routine.exercises),
    [routine.exercises]
  );

  const totalWorkingSets = useMemo(
    () =>
      routine.exercises.reduce(
        (sum, ex) => sum + ex.sets.filter((s) => s.type !== 'warmup').length,
        0
      ),
    [routine.exercises]
  );

  const totalWarmupSets = useMemo(
    () =>
      routine.exercises.reduce(
        (sum, ex) => sum + ex.sets.filter((s) => s.type === 'warmup').length,
        0
      ),
    [routine.exercises]
  );

  const supersetColorMap = useMemo(() => {
    const map = new Map<string, number>();
    let idx = 0;
    for (const ex of routine.exercises) {
      if (ex.supersetId && !map.has(ex.supersetId)) {
        map.set(ex.supersetId, idx++);
      }
    }
    return map;
  }, [routine.exercises]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-[#101622] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="px-5 py-4 border-b border-slate-800/80 bg-[#121927] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-white leading-snug">
                {routine.name}
              </h3>
              {folderName && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/25">
                  <Folder className="w-3 h-3" />
                  {folderName}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Last performed: {formatRelativeDate(routine.lastPerformedAt)}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(routine);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close routine preview"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Quick KPI Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#121927] border border-slate-800 p-3 text-center">
              <Dumbbell className="w-4 h-4 text-blue-400 mx-auto mb-1" />
              <p className="text-sm font-bold text-white tabular-nums">
                {routine.exercises.length}
              </p>
              <p className="text-[11px] text-slate-500">Exercises</p>
            </div>
            <div className="rounded-xl bg-[#121927] border border-slate-800 p-3 text-center">
              <Layers className="w-4 h-4 text-indigo-400 mx-auto mb-1" />
              <p className="text-sm font-bold text-white tabular-nums">
                {totalWorkingSets}
                {totalWarmupSets > 0 && (
                  <span className="text-xs font-medium text-amber-300">
                    {' '}
                    +{totalWarmupSets}W
                  </span>
                )}
              </p>
              <p className="text-[11px] text-slate-500">Working Sets</p>
            </div>
            <div className="rounded-xl bg-[#121927] border border-slate-800 p-3 text-center">
              <Clock className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-sm font-bold text-white tabular-nums">
                ~{estimatedMinutes}m
              </p>
              <p className="text-[11px] text-slate-500">Est. Time</p>
            </div>
          </div>

          {routine.notes && (
            <p className="text-xs text-slate-300 bg-[#121927] border border-slate-800/90 rounded-xl px-3.5 py-2.5 leading-relaxed">
              {routine.notes}
            </p>
          )}

          {/* Target Muscle Heatmap */}
          {muscleSummary.breakdown.length > 0 && (
            <section className="space-y-3">
              <MuscleBodyMap heatmap={muscleSummary.heatmap} />

              <div className="flex flex-wrap gap-1.5">
                {muscleSummary.breakdown.map((row) => {
                  const isPrimaryTarget = row.primarySets > 0;
                  return (
                    <span
                      key={row.muscle}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border tabular-nums ${
                        isPrimaryTarget
                          ? 'bg-blue-500/15 border-blue-500/30 text-blue-200 font-semibold'
                          : 'bg-slate-900/80 border-slate-800 text-slate-400 font-medium'
                      }`}
                    >
                      <span>{row.label}</span>
                      <span className="text-[10px] opacity-80">
                        {row.primarySets > 0
                          ? `${row.primarySets} set${row.primarySets === 1 ? '' : 's'}`
                          : 'secondary'}
                      </span>
                    </span>
                  );
                })}
              </div>
            </section>
          )}

          {/* Exercises & Sets Breakdown */}
          <section className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Exercises ({routine.exercises.length})
            </h4>

            <div className="space-y-2.5">
              {routine.exercises.map((rEx) => {
                const meta = exerciseById.get(rEx.exerciseId);
                const ssIdx = rEx.supersetId
                  ? supersetColorMap.get(rEx.supersetId)
                  : undefined;
                const ssAccent =
                  ssIdx !== undefined
                    ? SUPERSET_ACCENTS[ssIdx % SUPERSET_ACCENTS.length]
                    : null;

                let workingNum = 0;

                return (
                  <div
                    key={rEx.id}
                    className={`bg-[#121927] border border-slate-800/90 rounded-2xl p-3.5 space-y-2.5 ${
                      ssAccent ? `border-l-4 ${ssAccent.border}` : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        disabled={!meta}
                        onClick={() => meta && setInspectingExercise(meta)}
                        className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
                      >
                        <ExerciseLogo exercise={meta} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-100 group-hover:text-blue-300 transition-colors truncate">
                              {meta?.name ?? 'Unknown Exercise'}
                            </span>
                            {ssAccent && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${ssAccent.badge}`}
                              >
                                Superset
                              </span>
                            )}
                          </div>
                          {meta && (
                            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                              {MUSCLE_GROUP_LABELS[meta.primaryMuscle]} &bull;{' '}
                              {EQUIPMENT_LABELS[meta.equipment]}
                            </p>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[10px] font-medium text-slate-400">
                          <Timer className="w-3 h-3 text-blue-400/80" />
                          {formatRestDuration(rEx.restTimerSec)}
                        </span>
                        {meta && (
                          <button
                            type="button"
                            onClick={() => setInspectingExercise(meta)}
                            aria-label="Inspect exercise"
                            className="p-1 text-slate-500 hover:text-blue-300 cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {rEx.notes && (
                      <p className="text-[11px] text-slate-400 italic pl-1">
                        {rEx.notes}
                      </p>
                    )}

                    {/* Target Sets Row */}
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {rEx.sets.map((s) => {
                        if (s.type !== 'warmup') workingNum += 1;
                        const badge =
                          s.type === 'warmup'
                            ? 'W'
                            : s.type === 'failure'
                              ? 'F'
                              : s.type === 'drop'
                                ? 'D'
                                : String(workingNum);
                        const repStr = formatRepTarget(s);
                        const detail =
                          s.targetWeight !== undefined && repStr
                            ? `${s.targetWeight}${weightUnit} × ${repStr}`
                            : s.targetWeight !== undefined
                              ? `${s.targetWeight}${weightUnit}`
                              : repStr
                                ? `${repStr} reps`
                                : s.targetDurationSec !== undefined
                                  ? `${s.targetDurationSec}s`
                                  : 'Open';

                        return (
                          <span
                            key={s.id}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px] font-medium text-slate-300 tabular-nums"
                          >
                            <span
                              className={`w-4.5 h-4.5 rounded text-[10px] font-bold flex items-center justify-center border ${SET_BADGE_STYLES[s.type]}`}
                            >
                              {badge}
                            </span>
                            <span>{detail}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky Footer CTA */}
        <div className="px-5 py-3.5 border-t border-slate-800/80 bg-[#121927] flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onStart(routine);
            }}
            className="flex-1 py-3 rounded-xl bg-blue-500 hover:bg-blue-400 active:scale-[0.99] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Routine</span>
          </button>
        </div>
      </div>

      {/* Inspect individual exercise inside the routine */}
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
    </div>
  );
}
