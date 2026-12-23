import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Folder,
  Link2,
  MoreVertical,
  Plus,
  RefreshCw,
  StickyNote,
  Timer,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import type {
  Exercise,
  Routine,
  RoutineExercise,
  RoutineSetTemplate,
  SetType,
} from '@/types/workout';
import { formatRestDuration } from '@/utils/workoutMetrics';
import { formatRepTarget, parseRepTarget } from '@/utils/routineHelpers';
import { computeMuscleHeatmap } from '@/utils/muscleHeatmap';
import { ExercisePickerModal } from '@/components/workout/ExercisePickerModal';
import { ExerciseLogo } from '@/components/exercises/ExerciseLogo';
import { MuscleBodyMap } from '@/components/exercises/MuscleBodyMap';

const REST_PRESETS = [0, 30, 60, 90, 120, 180, 300];

const SET_TYPE_STYLES: Record<SetType, { badge: string; label: string }> = {
  normal: { badge: 'bg-slate-800 text-slate-200 border-slate-700', label: 'Normal Set' },
  warmup: { badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40', label: 'Warm-up' },
  failure: { badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40', label: 'Failure' },
  drop: { badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40', label: 'Drop Set' },
};

const SUPERSET_ACCENTS = [
  { border: 'border-l-violet-500', badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  { border: 'border-l-cyan-500', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  { border: 'border-l-amber-500', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { border: 'border-l-pink-500', badge: 'bg-pink-500/15 text-pink-300 border-pink-500/30' },
];

interface RoutineEditorModalProps {
  existing?: Routine | null;
  initialFolderId?: string | null;
  onClose: () => void;
  onSaved?: (routine: Routine) => void;
}

export function RoutineEditorModal({
  existing,
  initialFolderId = null,
  onClose,
  onSaved,
}: RoutineEditorModalProps) {
  const settings = useLiveQuery(() => db.settings.get('default'));
  const folders = useLiveQuery(() => db.routineFolders.orderBy('order').toArray());
  const allExercises = useLiveQuery(() => db.exercises.toArray());

  const [name, setName] = useState(existing?.name ?? '');
  const [folderId, setFolderId] = useState<string>(
    existing?.folderId ?? initialFolderId ?? ''
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [exercises, setExercises] = useState<RoutineExercise[]>(
    () => existing?.exercises.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s })) })) ?? []
  );
  // Keep raw rep-target strings per set id so typing "8-12" feels natural
  const [repInputs, setRepInputs] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const ex of existing?.exercises ?? []) {
      for (const s of ex.sets) {
        initial[s.id] = formatRepTarget(s);
      }
    }
    return initial;
  });

  const [showPicker, setShowPicker] = useState(false);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [supersetSourceId, setSupersetSourceId] = useState<string | null>(null);
  const [openMenuExId, setOpenMenuExId] = useState<string | null>(null);
  const [openRestExId, setOpenRestExId] = useState<string | null>(null);
  const [openNoteIds, setOpenNoteIds] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const ex of existing?.exercises ?? []) {
      if (ex.notes?.trim()) map[ex.id] = true;
    }
    return map;
  });
  const [openSetTypeId, setOpenSetTypeId] = useState<string | null>(null);
  const [showMusclePreview, setShowMusclePreview] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const exerciseById = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of allExercises ?? []) map.set(ex.id, ex);
    return map;
  }, [allExercises]);

  const musclePreview = useMemo(
    () => computeMuscleHeatmap(exercises, exerciseById),
    [exercises, exerciseById]
  );

  const supersetColorMap = useMemo(() => {
    const map = new Map<string, number>();
    let idx = 0;
    for (const ex of exercises) {
      if (ex.supersetId && !map.has(ex.supersetId)) {
        map.set(ex.supersetId, idx++);
      }
    }
    return map;
  }, [exercises]);

  const weightUnit = settings?.weightUnit ?? 'kg';
  const defaultRestSec = settings?.defaultRestTimerSec ?? 90;

  const handleAddExercises = (ids: string[]) => {
    const newRepInputs: Record<string, string> = {};
    const added: RoutineExercise[] = ids.map((exerciseId, idx) => {
      const sets: RoutineSetTemplate[] = [0, 1, 2].map(() => {
        const id = crypto.randomUUID();
        newRepInputs[id] = '8-12';
        return {
          id,
          type: 'normal',
          targetRepRangeMin: 8,
          targetRepRangeMax: 12,
        };
      });
      return {
        id: crypto.randomUUID(),
        exerciseId,
        order: exercises.length + idx,
        restTimerSec: defaultRestSec,
        sets,
      };
    });

    setExercises((prev) => [...prev, ...added]);
    setRepInputs((prev) => ({ ...prev, ...newRepInputs }));
  };

  const handleRemoveExercise = (exId: string) => {
    setExercises((prev) => {
      const target = prev.find((e) => e.id === exId);
      let next = prev.filter((e) => e.id !== exId);
      if (target?.supersetId) {
        const remaining = next.filter((e) => e.supersetId === target.supersetId);
        if (remaining.length <= 1) {
          next = next.map((e) =>
            e.supersetId === target.supersetId ? { ...e, supersetId: undefined } : e
          );
        }
      }
      return next.map((e, i) => ({ ...e, order: i }));
    });
  };

  const handleMoveExercise = (exId: string, dir: 'up' | 'down') => {
    setExercises((prev) => {
      const list = [...prev];
      const idx = list.findIndex((e) => e.id === exId);
      const target = dir === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || target < 0 || target >= list.length) return prev;
      const [moved] = list.splice(idx, 1);
      list.splice(target, 0, moved);
      return list.map((e, i) => ({ ...e, order: i }));
    });
  };

  const handleLinkSuperset = (sourceId: string, targetId: string) => {
    setExercises((prev) => {
      const source = prev.find((e) => e.id === sourceId);
      const target = prev.find((e) => e.id === targetId);
      if (!source || !target) return prev;
      const groupId = source.supersetId || target.supersetId || crypto.randomUUID();
      return prev.map((e) =>
        e.id === sourceId || e.id === targetId ? { ...e, supersetId: groupId } : e
      );
    });
  };

  const handleUnlinkSuperset = (exId: string) => {
    setExercises((prev) => {
      const target = prev.find((e) => e.id === exId);
      if (!target?.supersetId) return prev;
      const groupId = target.supersetId;
      let next = prev.map((e) =>
        e.id === exId ? { ...e, supersetId: undefined } : e
      );
      if (next.filter((e) => e.supersetId === groupId).length <= 1) {
        next = next.map((e) =>
          e.supersetId === groupId ? { ...e, supersetId: undefined } : e
        );
      }
      return next;
    });
  };

  const handleAddSet = (exId: string) => {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const newId = crypto.randomUUID();
        const newSet: RoutineSetTemplate = {
          id: newId,
          type: last?.type === 'warmup' ? 'normal' : (last?.type ?? 'normal'),
          targetWeight: last?.targetWeight,
          targetReps: last?.targetReps,
          targetRepRangeMin: last?.targetRepRangeMin,
          targetRepRangeMax: last?.targetRepRangeMax,
          targetDurationSec: last?.targetDurationSec,
        };
        setRepInputs((curr) => ({ ...curr, [newId]: formatRepTarget(newSet) }));
        return { ...ex, sets: [...ex.sets, newSet] };
      })
    );
  };

  const handleUpdateSet = (
    exId: string,
    setId: string,
    patch: Partial<RoutineSetTemplate>
  ) => {
    setExercises((prev) =>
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

  const handleRemoveSet = (exId: string, setId: string) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exId ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) } : ex
      )
    );
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a routine title.');
      return;
    }
    if (exercises.length === 0) {
      setError('Add at least one exercise to save this routine.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const now = Date.now();
      const routine: Routine = existing
        ? {
            ...existing,
            name: trimmed,
            folderId: folderId || null,
            notes: notes.trim() || undefined,
            exercises: exercises.map((ex, i) => ({
              ...ex,
              order: i,
              notes: ex.notes?.trim() || undefined,
            })),
            updatedAt: now,
          }
        : {
            id: crypto.randomUUID(),
            name: trimmed,
            folderId: folderId || null,
            notes: notes.trim() || undefined,
            exercises: exercises.map((ex, i) => ({
              ...ex,
              order: i,
              notes: ex.notes?.trim() || undefined,
            })),
            createdAt: now,
            updatedAt: now,
          };

      await db.routines.put(routine);
      onSaved?.(routine);
      onClose();
    } catch {
      setError('Could not save routine. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const parseNum = (raw: string): number | undefined => {
    if (raw.trim() === '') return undefined;
    const n = Number(raw);
    return Number.isNaN(n) || n < 0 ? undefined : n;
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0f17] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-[#101622]/95 backdrop-blur-md border-b border-slate-800/90">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 -ml-2 rounded-lg text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>

          <h2 className="text-sm font-bold text-white">
            {existing ? 'Edit Routine' : 'Create Routine'}
          </h2>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-5 pb-24 space-y-5">
          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs font-medium text-rose-300">
              {error}
            </div>
          )}

          {/* Routine Title, Folder & Notes */}
          <div className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 space-y-3.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Routine title (e.g. Push Day A, Upper Strength)"
              autoFocus
              className="w-full bg-transparent text-lg font-bold text-white placeholder:text-slate-600 focus:outline-none border-b border-slate-800 focus:border-blue-500 pb-2"
            />

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  <Folder className="w-3.5 h-3.5" />
                  <span>Folder</span>
                </label>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="" className="bg-slate-900">
                    My Routines (No Folder)
                  </option>
                  {(folders ?? []).map((f) => (
                    <option key={f.id} value={f.id} className="bg-slate-900">
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Notes <span className="normal-case font-normal">(optional)</span>
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Goals, progression cues, warmup focus..."
                className="w-full rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>
          </div>

          {/* Live Collapsible Muscle Target Preview */}
          {exercises.length > 0 && (
            <div className="bg-[#121927] border border-slate-800/90 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowMusclePreview((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-800/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Activity className="w-4 h-4 text-blue-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-200">
                    Targeted Muscles Preview
                  </span>
                  <span className="text-[11px] text-slate-500 truncate">
                    ({musclePreview.breakdown
                      .filter((b) => b.primarySets > 0)
                      .slice(0, 3)
                      .map((b) => b.label)
                      .join(', ')})
                  </span>
                </div>
                {showMusclePreview ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>
              {showMusclePreview && (
                <div className="px-4 pb-4 space-y-2.5">
                  <MuscleBodyMap heatmap={musclePreview.heatmap} compact />
                  <div className="flex flex-wrap gap-1.5">
                    {musclePreview.breakdown.map((row) => (
                      <span
                        key={row.muscle}
                        className={`px-2 py-0.5 rounded-md text-[11px] border tabular-nums ${
                          row.primarySets > 0
                            ? 'bg-blue-500/15 border-blue-500/30 text-blue-200 font-semibold'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        {row.label}
                        {row.primarySets > 0 ? ` · ${row.primarySets}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Exercise Cards */}
          {exercises.length === 0 ? (
            <div className="bg-[#121927] border border-dashed border-slate-800 rounded-2xl p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-500/25 text-blue-400 flex items-center justify-center mx-auto mb-3">
                <Dumbbell className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-white">No exercises yet</p>
              <p className="text-xs text-slate-400 mt-1">
                Add exercises and configure target sets, rep ranges, and rest timers.
              </p>
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Add Exercise</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {exercises.map((rEx, exIdx) => {
                const exMeta = exerciseById.get(rEx.exerciseId);
                const exType = exMeta?.type ?? 'weight_reps';
                const showsWeight =
                  exType === 'weight_reps' ||
                  exType === 'weighted_bodyweight' ||
                  exType === 'assisted_bodyweight';
                const showsDuration =
                  exType === 'duration' || exType === 'distance_duration';
                const supersetIdx = rEx.supersetId
                  ? supersetColorMap.get(rEx.supersetId)
                  : undefined;
                const supersetAccent =
                  supersetIdx !== undefined
                    ? SUPERSET_ACCENTS[supersetIdx % SUPERSET_ACCENTS.length]
                    : null;

                let workingCount = 0;

                return (
                  <section
                    key={rEx.id}
                    className={`bg-[#121927] border border-slate-800/90 rounded-2xl ${
                      supersetAccent ? `border-l-4 ${supersetAccent.border}` : ''
                    }`}
                  >
                    <div className="px-4 pt-3.5 pb-2 flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <ExerciseLogo exercise={exMeta} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-[15px] font-bold text-blue-400 truncate">
                              {exMeta?.name ?? 'Unknown Exercise'}
                            </h3>
                            {supersetAccent && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${supersetAccent.badge}`}
                              >
                                Superset
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenRestExId((curr) => (curr === rEx.id ? null : rEx.id))
                            }
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-blue-300 cursor-pointer"
                          >
                            <Timer className="w-3.5 h-3.5 text-blue-400/80" />
                            <span>Rest: {formatRestDuration(rEx.restTimerSec)}</span>
                          </button>
                        </div>
                      </div>

                      {/* Overflow menu */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuExId((curr) => (curr === rEx.id ? null : rEx.id))
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                        >
                          <MoreVertical className="w-4.5 h-4.5" />
                        </button>

                        {openMenuExId === rEx.id && (
                          <>
                            <div
                              className="fixed inset-0 z-20"
                              onClick={() => setOpenMenuExId(null)}
                            />
                            <div className="absolute right-0 mt-1 w-48 z-30 rounded-xl bg-[#182235] border border-slate-700/80 shadow-xl py-1.5 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenNoteIds((p) => ({
                                    ...p,
                                    [rEx.id]: !p[rEx.id],
                                  }));
                                  setOpenMenuExId(null);
                                }}
                                className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                              >
                                <StickyNote className="w-3.5 h-3.5 text-slate-400" />
                                <span>{openNoteIds[rEx.id] ? 'Hide Note' : 'Add Note'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReplacingId(rEx.id);
                                  setOpenMenuExId(null);
                                }}
                                className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                                <span>Replace Exercise</span>
                              </button>
                              {exercises.length > 1 &&
                                (rEx.supersetId ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleUnlinkSuperset(rEx.id);
                                      setOpenMenuExId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Unlink className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Remove Superset</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSupersetSourceId(rEx.id);
                                      setOpenMenuExId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Link2 className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Link Superset</span>
                                  </button>
                                ))}
                              {exIdx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleMoveExercise(rEx.id, 'up');
                                    setOpenMenuExId(null);
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Move Up</span>
                                </button>
                              )}
                              {exIdx < exercises.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleMoveExercise(rEx.id, 'down');
                                    setOpenMenuExId(null);
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Move Down</span>
                                </button>
                              )}
                              <div className="my-1 border-t border-slate-700/70" />
                              <button
                                type="button"
                                onClick={() => {
                                  handleRemoveExercise(rEx.id);
                                  setOpenMenuExId(null);
                                }}
                                className="w-full px-3.5 py-2 text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Inline Rest Picker */}
                    {openRestExId === rEx.id && (
                      <div className="px-4 pb-2.5 flex flex-wrap gap-1.5">
                        {REST_PRESETS.map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => {
                              setExercises((prev) =>
                                prev.map((e) =>
                                  e.id === rEx.id ? { ...e, restTimerSec: sec } : e
                                )
                              );
                              setOpenRestExId(null);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                              rEx.restTimerSec === sec
                                ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {formatRestDuration(sec)}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Optional Note */}
                    {openNoteIds[rEx.id] && (
                      <div className="px-4 pb-2.5">
                        <input
                          type="text"
                          value={rEx.notes ?? ''}
                          onChange={(e) =>
                            setExercises((prev) =>
                              prev.map((item) =>
                                item.id === rEx.id
                                  ? { ...item, notes: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="Routine note for this exercise..."
                          className="w-full rounded-lg bg-slate-900/70 border border-slate-800 px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    )}

                    {/* Template Set Table */}
                    <div className="px-4 pt-1 pb-1.5 grid grid-cols-[44px_1fr_1fr] gap-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <span className="text-center">Set</span>
                      {showsWeight ? (
                        <span className="text-center">Target {weightUnit.toUpperCase()}</span>
                      ) : (
                        <span className="text-center">Type</span>
                      )}
                      <span className="text-center">
                        {showsDuration ? 'Target Sec' : 'Target Reps / Range'}
                      </span>
                    </div>

                    <div className="px-3 pb-2 space-y-1.5">
                      {rEx.sets.map((s) => {
                        if (s.type !== 'warmup') workingCount += 1;
                        const badge =
                          s.type === 'warmup'
                            ? 'W'
                            : s.type === 'failure'
                              ? 'F'
                              : s.type === 'drop'
                                ? 'D'
                                : String(workingCount);

                        return (
                          <div
                            key={s.id}
                            className="grid grid-cols-[44px_1fr_1fr] gap-2.5 items-center"
                          >
                            {/* Set type menu */}
                            <div className="relative flex justify-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenSetTypeId((c) => (c === s.id ? null : s.id))
                                }
                                className={`w-8 h-8 rounded-lg border text-xs font-bold flex items-center justify-center cursor-pointer ${
                                  SET_TYPE_STYLES[s.type].badge
                                }`}
                              >
                                {badge}
                              </button>

                              {openSetTypeId === s.id && (
                                <>
                                  <div
                                    className="fixed inset-0 z-20"
                                    onClick={() => setOpenSetTypeId(null)}
                                  />
                                  <div className="absolute left-0 top-10 z-30 w-44 rounded-xl bg-[#182235] border border-slate-700 shadow-2xl py-1.5 text-xs">
                                    {(['normal', 'warmup', 'failure', 'drop'] as const).map(
                                      (t) => (
                                        <button
                                          key={t}
                                          type="button"
                                          onClick={() => {
                                            handleUpdateSet(rEx.id, s.id, { type: t });
                                            setOpenSetTypeId(null);
                                          }}
                                          className="w-full px-3 py-2 text-left text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                                        >
                                          <span>{SET_TYPE_STYLES[t].label}</span>
                                          <span
                                            className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center border ${SET_TYPE_STYLES[t].badge}`}
                                          >
                                            {t === 'normal' ? 'N' : t[0].toUpperCase()}
                                          </span>
                                        </button>
                                      )
                                    )}
                                    {rEx.sets.length > 1 && (
                                      <>
                                        <div className="my-1 border-t border-slate-700/70" />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            handleRemoveSet(rEx.id, s.id);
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

                            {showsWeight ? (
                              <input
                                type="number"
                                inputMode="decimal"
                                step="any"
                                min={0}
                                value={s.targetWeight ?? ''}
                                placeholder="Optional"
                                onChange={(e) =>
                                  handleUpdateSet(rEx.id, s.id, {
                                    targetWeight: parseNum(e.target.value),
                                  })
                                }
                                className="w-full h-9 rounded-lg bg-slate-900/90 border border-slate-800 text-center text-sm font-semibold text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500 tabular-nums"
                              />
                            ) : (
                              <div className="h-9 rounded-lg bg-slate-900/50 border border-slate-800/70 flex items-center justify-center text-xs text-slate-400">
                                Bodyweight
                              </div>
                            )}

                            {showsDuration ? (
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                value={s.targetDurationSec ?? ''}
                                placeholder="60"
                                onChange={(e) =>
                                  handleUpdateSet(rEx.id, s.id, {
                                    targetDurationSec: parseNum(e.target.value),
                                  })
                                }
                                className="w-full h-9 rounded-lg bg-slate-900/90 border border-slate-800 text-center text-sm font-semibold text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500 tabular-nums"
                              />
                            ) : (
                              <input
                                type="text"
                                value={repInputs[s.id] ?? formatRepTarget(s)}
                                placeholder="e.g. 8-12"
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setRepInputs((curr) => ({ ...curr, [s.id]: raw }));
                                  handleUpdateSet(rEx.id, s.id, parseRepTarget(raw));
                                }}
                                className="w-full h-9 rounded-lg bg-slate-900/90 border border-slate-800 text-center text-sm font-semibold text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500 tabular-nums"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="px-3 pb-3 pt-1">
                      <button
                        type="button"
                        onClick={() => handleAddSet(rEx.id)}
                        className="w-full py-2 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Set</span>
                      </button>
                    </div>
                  </section>
                );
              })}

              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="w-full py-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Add Exercise</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Add Exercises Picker */}
      {showPicker && (
        <ExercisePickerModal
          mode="multi"
          onSelect={handleAddExercises}
          onClose={() => setShowPicker(false)}
        />
      )}

      {/* Replace Exercise Picker */}
      {replacingId && (
        <ExercisePickerModal
          mode="single"
          title="Replace Exercise"
          onSelect={([newId]) => {
            if (!newId) return;
            setExercises((prev) =>
              prev.map((e) => (e.id === replacingId ? { ...e, exerciseId: newId } : e))
            );
          }}
          onClose={() => setReplacingId(null)}
        />
      )}

      {/* Superset Link Modal */}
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
                <h3 className="text-base font-bold text-white">Link Superset With...</h3>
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
              {exercises
                .filter((e) => e.id !== supersetSourceId)
                .map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => {
                      handleLinkSuperset(supersetSourceId, e.id);
                      setSupersetSourceId(null);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-left text-sm font-medium text-slate-200 cursor-pointer"
                  >
                    {exerciseById.get(e.exerciseId)?.name ?? 'Exercise'}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
