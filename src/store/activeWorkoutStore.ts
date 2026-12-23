import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { db } from '@/db/database';
import type {
  Routine,
  SetType,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '@/types/workout';
import {
  calculateWorkoutTotals,
  detectNewWorkoutPRs,
  getDefaultWorkoutTitle,
  type PreviousSetBenchmark,
  type WorkoutPR,
} from '@/utils/workoutMetrics';
import { formatRepTarget, hasRoutineDiverged } from '@/utils/routineHelpers';

export interface ActiveWorkoutDraft {
  id: string;
  title: string;
  routineId?: string | null;
  notes: string;
  startedAt: number;
  exercises: WorkoutExercise[];
}

export interface RestTimerState {
  endsAt: number;
  totalSec: number;
  exerciseName?: string;
}

export interface CompletedWorkoutSummary {
  workout: Workout;
  prs: WorkoutPR[];
  sourceRoutineName?: string;
  routineDiverged?: boolean;
}

interface ActiveWorkoutStore {
  activeWorkout: ActiveWorkoutDraft | null;
  isExpanded: boolean;
  restTimer: RestTimerState | null;
  lastCompletedSummary: CompletedWorkoutSummary | null;

  // Session lifecycle
  startEmptyWorkout: (title?: string) => void;
  startWorkoutFromRoutine: (
    routine: Routine,
    options?: { replaceCurrent?: boolean }
  ) => boolean;
  setExpanded: (expanded: boolean) => void;
  updateTitle: (title: string) => void;
  updateNotes: (notes: string) => void;
  discardWorkout: () => void;
  finishWorkout: (
    mode: 'completed_only' | 'complete_all'
  ) => Promise<CompletedWorkoutSummary | null>;
  clearCompletedSummary: () => void;

  // Exercises
  addExercises: (exerciseIds: string[], defaultRestTimerSec: number) => void;
  removeExercise: (workoutExerciseId: string) => void;
  moveExercise: (workoutExerciseId: string, direction: 'up' | 'down') => void;
  replaceExercise: (workoutExerciseId: string, newExerciseId: string) => void;
  updateExerciseNotes: (workoutExerciseId: string, notes: string) => void;
  updateExerciseRestTimer: (workoutExerciseId: string, restTimerSec: number) => void;
  linkSuperset: (workoutExerciseId: string, targetExerciseId: string) => void;
  unlinkSuperset: (workoutExerciseId: string) => void;

  // Sets
  addSet: (workoutExerciseId: string) => void;
  prependSets: (workoutExerciseId: string, sets: WorkoutSet[]) => void;
  removeSet: (workoutExerciseId: string, setId: string) => void;
  updateSet: (
    workoutExerciseId: string,
    setId: string,
    patch: Partial<WorkoutSet>
  ) => void;
  setSetType: (workoutExerciseId: string, setId: string, type: SetType) => void;
  toggleSetComplete: (
    workoutExerciseId: string,
    setId: string,
    options?: {
      exerciseName?: string;
      previousBenchmark?: PreviousSetBenchmark;
    }
  ) => void;

  // Rest timer
  startRestTimer: (seconds: number, exerciseName?: string) => void;
  adjustRestTimer: (deltaSeconds: number) => void;
  skipRestTimer: () => void;
}

function createEmptySet(type: SetType = 'normal'): WorkoutSet {
  return {
    id: crypto.randomUUID(),
    type,
    completed: false,
  };
}

export const useActiveWorkoutStore = create<ActiveWorkoutStore>()(
  persist(
    (set, get) => ({
      activeWorkout: null,
      isExpanded: false,
      restTimer: null,
      lastCompletedSummary: null,

      startEmptyWorkout: (title) => {
        const existing = get().activeWorkout;
        if (existing) {
          set({ isExpanded: true });
          return;
        }
        set({
          activeWorkout: {
            id: crypto.randomUUID(),
            title: title?.trim() || getDefaultWorkoutTitle(),
            routineId: null,
            notes: '',
            startedAt: Date.now(),
            exercises: [],
          },
          isExpanded: true,
          restTimer: null,
        });
      },

      startWorkoutFromRoutine: (routine, options) => {
        const existing = get().activeWorkout;
        if (existing && !options?.replaceCurrent) {
          return false;
        }

        const exercises: WorkoutExercise[] = routine.exercises.map((rEx, idx) => ({
          id: crypto.randomUUID(),
          exerciseId: rEx.exerciseId,
          order: idx,
          restTimerSec: rEx.restTimerSec,
          notes: rEx.notes,
          supersetId: rEx.supersetId,
          sets:
            rEx.sets.length > 0
              ? rEx.sets.map((rSet) => ({
                  id: crypto.randomUUID(),
                  type: rSet.type,
                  weight: rSet.targetWeight,
                  reps: rSet.targetReps,
                  targetRepHint: formatRepTarget(rSet) || undefined,
                  durationSec: rSet.targetDurationSec,
                  completed: false,
                }))
              : [createEmptySet()],
        }));

        set({
          activeWorkout: {
            id: crypto.randomUUID(),
            title: routine.name,
            routineId: routine.id,
            notes: routine.notes ?? '',
            startedAt: Date.now(),
            exercises,
          },
          isExpanded: true,
          restTimer: null,
        });
        return true;
      },

      setExpanded: (isExpanded) => set({ isExpanded }),

      updateTitle: (title) =>
        set((state) =>
          state.activeWorkout
            ? { activeWorkout: { ...state.activeWorkout, title } }
            : state
        ),

      updateNotes: (notes) =>
        set((state) =>
          state.activeWorkout
            ? { activeWorkout: { ...state.activeWorkout, notes } }
            : state
        ),

      discardWorkout: () =>
        set({
          activeWorkout: null,
          isExpanded: false,
          restTimer: null,
        }),

      clearCompletedSummary: () => set({ lastCompletedSummary: null }),

      finishWorkout: async (mode) => {
        const draft = get().activeWorkout;
        if (!draft) return null;

        const now = Date.now();
        const normalizedExercises: WorkoutExercise[] = draft.exercises
          .map((ex, index) => {
            const processedSets = ex.sets
              .map((s) => {
                if (mode === 'complete_all' && !s.completed) {
                  const hasInput =
                    s.weight !== undefined ||
                    s.reps !== undefined ||
                    s.durationSec !== undefined ||
                    s.distanceMeters !== undefined;
                  if (hasInput) {
                    return { ...s, completed: true, completedAt: now };
                  }
                }
                return s;
              })
              .filter((s) => s.completed);

            return {
              ...ex,
              order: index,
              sets: processedSets,
            };
          })
          .filter((ex) => ex.sets.length > 0);

        if (normalizedExercises.length === 0) {
          return null;
        }

        const { totalVolume, totalSets } = calculateWorkoutTotals(normalizedExercises);
        const durationSec = Math.max(1, Math.round((now - draft.startedAt) / 1000));

        const savedWorkout: Workout = {
          id: draft.id,
          title: draft.title.trim() || getDefaultWorkoutTitle(new Date(draft.startedAt)),
          routineId: draft.routineId ?? null,
          notes: draft.notes.trim() || undefined,
          startedAt: draft.startedAt,
          endedAt: now,
          durationSec,
          exercises: normalizedExercises,
          totalVolume,
          totalSets,
          createdAt: now,
          updatedAt: now,
        };

        await db.workouts.put(savedWorkout);

        let sourceRoutineName: string | undefined;
        let routineDiverged = false;
        if (savedWorkout.routineId) {
          const sourceRoutine = await db.routines.get(savedWorkout.routineId);
          if (sourceRoutine) {
            sourceRoutineName = sourceRoutine.name;
            routineDiverged = hasRoutineDiverged(sourceRoutine, savedWorkout);
            await db.routines.update(sourceRoutine.id, {
              lastPerformedAt: savedWorkout.endedAt,
            });
          }
        }

        const prs = await detectNewWorkoutPRs(savedWorkout);
        const summary: CompletedWorkoutSummary = {
          workout: savedWorkout,
          prs,
          sourceRoutineName,
          routineDiverged,
        };

        set({
          activeWorkout: null,
          isExpanded: false,
          restTimer: null,
          lastCompletedSummary: summary,
        });

        return summary;
      },

      addExercises: (exerciseIds, defaultRestTimerSec) =>
        set((state) => {
          if (!state.activeWorkout || exerciseIds.length === 0) return state;
          const startOrder = state.activeWorkout.exercises.length;
          const newItems: WorkoutExercise[] = exerciseIds.map((exerciseId, idx) => ({
            id: crypto.randomUUID(),
            exerciseId,
            order: startOrder + idx,
            restTimerSec: defaultRestTimerSec,
            sets: [createEmptySet(), createEmptySet(), createEmptySet()],
          }));
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: [...state.activeWorkout.exercises, ...newItems],
            },
          };
        }),

      removeExercise: (workoutExerciseId) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          const target = state.activeWorkout.exercises.find(
            (e) => e.id === workoutExerciseId
          );
          let next = state.activeWorkout.exercises.filter(
            (e) => e.id !== workoutExerciseId
          );
          // If only 1 exercise remains in that superset group, clear its supersetId
          if (target?.supersetId) {
            const remainingInGroup = next.filter(
              (e) => e.supersetId === target.supersetId
            );
            if (remainingInGroup.length <= 1) {
              next = next.map((e) =>
                e.supersetId === target.supersetId
                  ? { ...e, supersetId: undefined }
                  : e
              );
            }
          }
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: next.map((e, i) => ({ ...e, order: i })),
            },
          };
        }),

      moveExercise: (workoutExerciseId, direction) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          const list = [...state.activeWorkout.exercises];
          const idx = list.findIndex((e) => e.id === workoutExerciseId);
          if (idx === -1) return state;
          const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= list.length) return state;
          const [moved] = list.splice(idx, 1);
          list.splice(targetIdx, 0, moved);
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: list.map((e, i) => ({ ...e, order: i })),
            },
          };
        }),

      replaceExercise: (workoutExerciseId, newExerciseId) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((e) =>
                e.id === workoutExerciseId ? { ...e, exerciseId: newExerciseId } : e
              ),
            },
          };
        }),

      updateExerciseNotes: (workoutExerciseId, notes) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((e) =>
                e.id === workoutExerciseId ? { ...e, notes } : e
              ),
            },
          };
        }),

      updateExerciseRestTimer: (workoutExerciseId, restTimerSec) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((e) =>
                e.id === workoutExerciseId ? { ...e, restTimerSec } : e
              ),
            },
          };
        }),

      linkSuperset: (workoutExerciseId, targetExerciseId) =>
        set((state) => {
          if (!state.activeWorkout || workoutExerciseId === targetExerciseId) {
            return state;
          }
          const source = state.activeWorkout.exercises.find(
            (e) => e.id === workoutExerciseId
          );
          const target = state.activeWorkout.exercises.find(
            (e) => e.id === targetExerciseId
          );
          if (!source || !target) return state;

          const groupId = source.supersetId || target.supersetId || crypto.randomUUID();
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((e) =>
                e.id === workoutExerciseId || e.id === targetExerciseId
                  ? { ...e, supersetId: groupId }
                  : e
              ),
            },
          };
        }),

      unlinkSuperset: (workoutExerciseId) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          const target = state.activeWorkout.exercises.find(
            (e) => e.id === workoutExerciseId
          );
          if (!target?.supersetId) return state;
          const groupId = target.supersetId;

          let next = state.activeWorkout.exercises.map((e) =>
            e.id === workoutExerciseId ? { ...e, supersetId: undefined } : e
          );
          const remaining = next.filter((e) => e.supersetId === groupId);
          if (remaining.length <= 1) {
            next = next.map((e) =>
              e.supersetId === groupId ? { ...e, supersetId: undefined } : e
            );
          }

          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: next,
            },
          };
        }),

      addSet: (workoutExerciseId) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((ex) => {
                if (ex.id !== workoutExerciseId) return ex;
                const last = ex.sets[ex.sets.length - 1];
                const newSet: WorkoutSet = {
                  id: crypto.randomUUID(),
                  type: last?.type === 'warmup' ? 'normal' : (last?.type ?? 'normal'),
                  weight: last?.weight,
                  reps: last?.reps,
                  durationSec: last?.durationSec,
                  distanceMeters: last?.distanceMeters,
                  completed: false,
                };
                return { ...ex, sets: [...ex.sets, newSet] };
              }),
            },
          };
        }),

      prependSets: (workoutExerciseId, sets) =>
        set((state) => {
          if (!state.activeWorkout || sets.length === 0) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((ex) =>
                ex.id === workoutExerciseId
                  ? { ...ex, sets: [...sets, ...ex.sets] }
                  : ex
              ),
            },
          };
        }),

      removeSet: (workoutExerciseId, setId) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((ex) => {
                if (ex.id !== workoutExerciseId) return ex;
                return { ...ex, sets: ex.sets.filter((s) => s.id !== setId) };
              }),
            },
          };
        }),

      updateSet: (workoutExerciseId, setId, patch) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((ex) => {
                if (ex.id !== workoutExerciseId) return ex;
                return {
                  ...ex,
                  sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
                };
              }),
            },
          };
        }),

      setSetType: (workoutExerciseId, setId, type) =>
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((ex) => {
                if (ex.id !== workoutExerciseId) return ex;
                return {
                  ...ex,
                  sets: ex.sets.map((s) => (s.id === setId ? { ...s, type } : s)),
                };
              }),
            },
          };
        }),

      toggleSetComplete: (workoutExerciseId, setId, options) => {
        const state = get();
        if (!state.activeWorkout) return;

        const targetEx = state.activeWorkout.exercises.find(
          (e) => e.id === workoutExerciseId
        );
        const targetSet = targetEx?.sets.find((s) => s.id === setId);
        if (!targetEx || !targetSet) return;

        const nextCompleted = !targetSet.completed;
        const now = Date.now();
        const prev = options?.previousBenchmark;

        const updatedSet: WorkoutSet = {
          ...targetSet,
          // If completing a blank set and a previous benchmark exists, auto-fill smoothly
          weight:
            nextCompleted && targetSet.weight === undefined && prev?.weight !== undefined
              ? prev.weight
              : targetSet.weight,
          reps:
            nextCompleted && targetSet.reps === undefined && prev?.reps !== undefined
              ? prev.reps
              : targetSet.reps,
          durationSec:
            nextCompleted &&
            targetSet.durationSec === undefined &&
            prev?.durationSec !== undefined
              ? prev.durationSec
              : targetSet.durationSec,
          distanceMeters:
            nextCompleted &&
            targetSet.distanceMeters === undefined &&
            prev?.distanceMeters !== undefined
              ? prev.distanceMeters
              : targetSet.distanceMeters,
          completed: nextCompleted,
          completedAt: nextCompleted ? now : undefined,
        };

        let nextRestTimer = state.restTimer;
        if (nextCompleted && targetEx.restTimerSec > 0) {
          nextRestTimer = {
            endsAt: now + targetEx.restTimerSec * 1000,
            totalSec: targetEx.restTimerSec,
            exerciseName: options?.exerciseName,
          };
        }

        set({
          activeWorkout: {
            ...state.activeWorkout,
            exercises: state.activeWorkout.exercises.map((ex) =>
              ex.id === workoutExerciseId
                ? {
                    ...ex,
                    sets: ex.sets.map((s) => (s.id === setId ? updatedSet : s)),
                  }
                : ex
            ),
          },
          restTimer: nextRestTimer,
        });
      },

      startRestTimer: (seconds, exerciseName) => {
        if (seconds <= 0) {
          set({ restTimer: null });
          return;
        }
        set({
          restTimer: {
            endsAt: Date.now() + seconds * 1000,
            totalSec: seconds,
            exerciseName,
          },
        });
      },

      adjustRestTimer: (deltaSeconds) =>
        set((state) => {
          if (!state.restTimer) return state;
          const now = Date.now();
          const newEndsAt = state.restTimer.endsAt + deltaSeconds * 1000;
          if (newEndsAt <= now) {
            return { restTimer: null };
          }
          const newTotal = Math.max(
            state.restTimer.totalSec + deltaSeconds,
            Math.ceil((newEndsAt - now) / 1000)
          );
          return {
            restTimer: {
              ...state.restTimer,
              endsAt: newEndsAt,
              totalSec: Math.max(1, newTotal),
            },
          };
        }),

      skipRestTimer: () => set({ restTimer: null }),
    }),
    {
      name: 'ironlog-active-workout-v1',
      partialize: (state) => ({
        activeWorkout: state.activeWorkout,
        isExpanded: state.isExpanded,
        restTimer: state.restTimer,
      }),
    }
  )
);
