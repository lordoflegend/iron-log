import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Calendar,
  Clock,
  Dumbbell,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import { db } from '@/db/database';
import { useActiveWorkoutStore } from '@/store/activeWorkoutStore';
import { useUiStore } from '@/store/uiStore';
import type { Routine } from '@/types/workout';
import { formatElapsedTime } from '@/utils/workoutMetrics';
import {
  createStarterPplPack,
  duplicateRoutine,
} from '@/utils/routineHelpers';
import { RoutineCard } from '@/components/routines/RoutineCard';
import { RoutineEditorModal } from '@/components/routines/RoutineEditorModal';
import { RoutineDetailModal } from '@/components/routines/RoutineDetailModal';
import { WorkoutDetailModal } from '@/components/history/WorkoutDetailModal';

export function WorkoutView() {
  const activeWorkout = useActiveWorkoutStore((s) => s.activeWorkout);
  const startEmptyWorkout = useActiveWorkoutStore((s) => s.startEmptyWorkout);
  const startWorkoutFromRoutine = useActiveWorkoutStore(
    (s) => s.startWorkoutFromRoutine
  );
  const setExpanded = useActiveWorkoutStore((s) => s.setExpanded);
  const setActiveTab = useUiStore((s) => s.setActiveTab);

  const settings = useLiveQuery(() => db.settings.get('default'));
  const recentWorkouts = useLiveQuery(() =>
    db.workouts.orderBy('endedAt').reverse().limit(5).toArray()
  );
  const routines = useLiveQuery(() =>
    db.routines.orderBy('updatedAt').reverse().toArray()
  );
  const folders = useLiveQuery(() => db.routineFolders.orderBy('order').toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());

  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [showCreateRoutine, setShowCreateRoutine] = useState(false);
  const [pendingStartRoutine, setPendingStartRoutine] = useState<Routine | null>(
    null
  );
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | null>(null);
  const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(null);

  const selectedWorkout = useMemo(
    () => (recentWorkouts ?? []).find((w) => w.id === selectedWorkoutId) ?? null,
    [recentWorkouts, selectedWorkoutId]
  );

  const selectedRoutine = useMemo(
    () => (routines ?? []).find((r) => r.id === selectedRoutineId) ?? null,
    [routines, selectedRoutineId]
  );

  const folderNameById = useMemo(
    () => new Map((folders ?? []).map((f) => [f.id, f.name])),
    [folders]
  );

  const exerciseNameById = useMemo(
    () => new Map((exercises ?? []).map((e) => [e.id, e.name])),
    [exercises]
  );

  const weightUnit = settings?.weightUnit ?? 'kg';

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

  const handleStartRoutine = (routine: Routine) => {
    const started = startWorkoutFromRoutine(routine);
    if (!started) {
      setPendingStartRoutine(routine);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold tracking-tight text-white">Workout</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Quick-start an empty session or launch a saved routine.
        </p>
      </header>

      {/* Quick Start Card */}
      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Quick Start
        </h3>

        {activeWorkout ? (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="w-full p-4 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5 text-left min-w-0">
              <div className="w-11 h-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                <Play className="w-5 h-5 fill-current" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  Resume &ldquo;{activeWorkout.title}&rdquo;
                </p>
                <p className="text-xs text-emerald-300 mt-0.5">
                  {activeWorkout.exercises.length} exercise
                  {activeWorkout.exercises.length === 1 ? '' : 's'} &middot; Session in
                  progress
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-xs font-semibold shrink-0">
              Open
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => startEmptyWorkout()}
            className="w-full py-3.5 px-4 rounded-2xl bg-blue-500 hover:bg-blue-400 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition cursor-pointer"
          >
            <Plus className="w-4.5 h-4.5 stroke-[2.5]" />
            <span>Start Empty Workout</span>
          </button>
        )}
      </section>

      {/* Routines Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Routines {routines && routines.length > 0 ? `(${routines.length})` : ''}
          </h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setEditingRoutine(null);
                setShowCreateRoutine(true);
              }}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              + New Routine
            </button>
            {routines && routines.length > 4 && (
              <button
                type="button"
                onClick={() => setActiveTab('routines')}
                className="text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                See All
              </button>
            )}
          </div>
        </div>

        {!routines ? (
          <div className="h-24 rounded-2xl bg-[#121927] border border-slate-800 animate-pulse" />
        ) : routines.length === 0 ? (
          <div className="bg-[#121927] border border-slate-800/90 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-200">
                No routines created yet
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Create your own split or load a ready-to-go Push / Pull / Legs pack.
              </p>
            </div>
            <button
              type="button"
              onClick={() => createStarterPplPack()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Load Sample PPL</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {routines.slice(0, 4).map((routine) => (
              <RoutineCard
                key={routine.id}
                routine={routine}
                exerciseNameById={exerciseNameById}
                folders={folders ?? []}
                onOpen={(r) => setSelectedRoutineId(r.id)}
                onStart={handleStartRoutine}
                onEdit={(r) => {
                  setEditingRoutine(r);
                  setShowCreateRoutine(true);
                }}
                onDuplicate={(r) => duplicateRoutine(r)}
                onMoveToFolder={async (r, folderId) => {
                  await db.routines.update(r.id, {
                    folderId,
                    updatedAt: Date.now(),
                  });
                }}
                onDelete={(r) => db.routines.delete(r.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recent Workouts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Recent Workouts
          </h3>
          {recentWorkouts && recentWorkouts.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              View History &amp; Analytics
            </button>
          )}
        </div>

        {!recentWorkouts ? (
          <div className="h-24 rounded-2xl bg-[#121927] border border-slate-800 animate-pulse" />
        ) : recentWorkouts.length === 0 ? (
          <div className="bg-[#121927] border border-dashed border-slate-800 rounded-2xl p-6 text-center">
            <Sparkles className="w-6 h-6 text-slate-500 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-200">
              No workouts logged yet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Start an empty workout or routine above to log your first session.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentWorkouts.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedWorkoutId(w.id)}
                className="w-full text-left bg-[#121927] hover:bg-[#151e30] border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 space-y-3 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-white">{w.title}</h4>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>{formatDate(w.endedAt)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-300 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-blue-400" />
                      {formatElapsedTime(w.durationSec)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Dumbbell className="w-3.5 h-3.5 text-emerald-400" />
                      {w.totalVolume.toLocaleString()} {weightUnit}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 pt-2 border-t border-slate-800/70">
                  {w.exercises.slice(0, 4).map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between text-xs text-slate-400"
                    >
                      <span className="truncate">
                        <span className="text-slate-200 font-semibold">
                          {ex.sets.length}&times;
                        </span>{' '}
                        {exerciseNameById.get(ex.exerciseId) ?? 'Exercise'}
                      </span>
                      <span className="text-slate-500 shrink-0 ml-2">
                        {ex.sets.length} set{ex.sets.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  ))}
                  {w.exercises.length > 4 && (
                    <p className="text-[11px] text-slate-500 pt-0.5">
                      +{w.exercises.length - 4} more exercise
                      {w.exercises.length - 4 === 1 ? '' : 's'}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Routine Detail Preview Modal */}
      {selectedRoutine && (
        <RoutineDetailModal
          routine={selectedRoutine}
          folderName={
            selectedRoutine.folderId
              ? folderNameById.get(selectedRoutine.folderId)
              : undefined
          }
          onClose={() => setSelectedRoutineId(null)}
          onStart={handleStartRoutine}
          onEdit={(r) => {
            setEditingRoutine(r);
            setShowCreateRoutine(true);
          }}
        />
      )}

      {/* Routine Editor */}
      {showCreateRoutine && (
        <RoutineEditorModal
          existing={editingRoutine}
          onClose={() => {
            setShowCreateRoutine(false);
            setEditingRoutine(null);
          }}
        />
      )}

      {/* Workout Detail Modal */}
      {selectedWorkout && (
        <WorkoutDetailModal
          workout={selectedWorkout}
          onClose={() => setSelectedWorkoutId(null)}
        />
      )}

      {/* Active Workout Conflict Dialog */}
      {pendingStartRoutine && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingStartRoutine(null)}
        >
          <div
            className="w-full max-w-sm bg-[#121927] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-base font-bold text-white">Workout In Progress</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                You already have &ldquo;{activeWorkout?.title}&rdquo; running. Starting{' '}
                &ldquo;{pendingStartRoutine.name}&rdquo; will discard your current
                session.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setPendingStartRoutine(null);
                  setExpanded(true);
                }}
                className="w-full py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold cursor-pointer"
              >
                Resume Current Workout
              </button>
              <button
                type="button"
                onClick={() => {
                  startWorkoutFromRoutine(pendingStartRoutine, {
                    replaceCurrent: true,
                  });
                  setPendingStartRoutine(null);
                }}
                className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-sm font-semibold cursor-pointer"
              >
                Discard &amp; Start Routine
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
