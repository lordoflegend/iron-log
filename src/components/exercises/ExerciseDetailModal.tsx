import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Pencil, Trash2, TrendingUp, Trophy, X } from 'lucide-react';
import { db } from '@/db/database';
import {
  EQUIPMENT_LABELS,
  EXERCISE_TYPE_LABELS,
  MUSCLE_GROUP_LABELS,
  type Exercise,
} from '@/types/workout';
import { buildExerciseProgression } from '@/utils/analyticsHelpers';
import { MuscleBodyMap } from './MuscleBodyMap';
import { ExerciseLogo } from './ExerciseLogo';

type DetailTab = 'overview' | 'charts';
type ProgressionMetric = 'best1RM' | 'bestWeight' | 'totalVolume';

interface ExerciseDetailModalProps {
  exercise: Exercise;
  onClose: () => void;
  onEdit: (exercise: Exercise) => void;
}

export function ExerciseDetailModal({
  exercise,
  onClose,
  onEdit,
}: ExerciseDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tab, setTab] = useState<DetailTab>('overview');
  const [metric, setMetric] = useState<ProgressionMetric>('best1RM');

  const settings = useLiveQuery(() => db.settings.get('default'));
  const workouts = useLiveQuery(() => db.workouts.toArray());
  const weightUnit = settings?.weightUnit ?? 'kg';

  const progression = useMemo(
    () => buildExerciseProgression(exercise.id, workouts ?? []),
    [exercise.id, workouts]
  );

  const bestStats = useMemo(() => {
    let bestWeight = 0;
    let best1RM = 0;
    let bestSetVolume = 0;
    for (const session of progression) {
      if (session.bestWeight > bestWeight) bestWeight = session.bestWeight;
      if (session.best1RM > best1RM) best1RM = session.best1RM;
      for (const s of session.sets) {
        const vol = (s.weight ?? 0) * (s.reps ?? 0);
        if (vol > bestSetVolume) bestSetVolume = vol;
      }
    }
    return {
      bestWeight,
      best1RM,
      bestSetVolume,
      totalSessions: progression.length,
    };
  }, [progression]);

  const handleDelete = async () => {
    await db.exercises.delete(exercise.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] flex flex-col overflow-hidden bg-[#121927] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#121927]/95 border-b border-slate-800/80 px-5 pt-4 pb-3 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <ExerciseLogo exercise={exercise} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-white leading-snug">
                    {exercise.name}
                  </h3>
                  {exercise.isCustom && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-blue-500/20 text-blue-300 border border-blue-500/30">
                      Custom
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {MUSCLE_GROUP_LABELS[exercise.primaryMuscle]} &middot;{' '}
                  {EQUIPMENT_LABELS[exercise.equipment]}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Sub-tabs */}
          <div className="grid grid-cols-2 rounded-xl bg-slate-900/90 border border-slate-800 p-1">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'overview'
                  ? 'bg-blue-500 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Overview &amp; PRs
            </button>
            <button
              type="button"
              onClick={() => setTab('charts')}
              className={`py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'charts'
                  ? 'bg-blue-500 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Charts &amp; History ({progression.length})</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'overview' ? (
            <>
              {/* Visual Front & Back Muscle Diagram */}
              <MuscleBodyMap
                primaryMuscle={exercise.primaryMuscle}
                secondaryMuscles={exercise.secondaryMuscles}
              />

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900/70 border border-slate-800/80 p-3">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    Primary Muscle
                  </p>
                  <p className="text-sm font-semibold text-slate-100 mt-1">
                    {MUSCLE_GROUP_LABELS[exercise.primaryMuscle]}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-900/70 border border-slate-800/80 p-3">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    Tracking Type
                  </p>
                  <p className="text-sm font-semibold text-slate-100 mt-1">
                    {EXERCISE_TYPE_LABELS[exercise.type]}
                  </p>
                </div>
              </div>

              {exercise.secondaryMuscles.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Secondary Muscles
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {exercise.secondaryMuscles.map((m) => (
                      <span
                        key={m}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800/80 text-slate-300 border border-slate-700/60"
                      >
                        {MUSCLE_GROUP_LABELS[m]}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {exercise.instructions && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Form Cues &amp; Notes
                  </p>
                  <p className="text-sm text-slate-300 leading-relaxed bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5">
                    {exercise.instructions}
                  </p>
                </div>
              )}

              {/* Personal Records */}
              <div className="rounded-xl bg-slate-900/60 border border-slate-800/90 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Personal Records
                    </p>
                  </div>
                  {bestStats.totalSessions > 0 && (
                    <span className="text-[11px] text-slate-400">
                      {bestStats.totalSessions} session
                      {bestStats.totalSessions === 1 ? '' : 's'}
                    </span>
                  )}
                </div>

                {bestStats.totalSessions === 0 ? (
                  <p className="text-xs text-slate-500">
                    Complete a set of this exercise in a workout to record your
                    personal bests.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg bg-slate-950/60 border border-slate-800/80 p-2.5 text-center">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">
                        Heaviest
                      </p>
                      <p className="text-sm font-bold text-white mt-0.5 tabular-nums">
                        {bestStats.bestWeight > 0
                          ? `${bestStats.bestWeight} ${weightUnit}`
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 border border-slate-800/80 p-2.5 text-center">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">
                        Est. 1RM
                      </p>
                      <p className="text-sm font-bold text-amber-300 mt-0.5 tabular-nums">
                        {bestStats.best1RM > 0
                          ? `${bestStats.best1RM} ${weightUnit}`
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 border border-slate-800/80 p-2.5 text-center">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">
                        Best Set Vol
                      </p>
                      <p className="text-sm font-bold text-emerald-300 mt-0.5 tabular-nums">
                        {bestStats.bestSetVolume > 0
                          ? `${bestStats.bestSetVolume.toLocaleString()}`
                          : '—'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Actions for custom exercises */}
              {exercise.isCustom && (
                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-3">
                  {confirmDelete ? (
                    <div className="flex items-center gap-2 w-full justify-between">
                      <span className="text-xs text-rose-400 font-medium">
                        Delete this custom exercise?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleDelete}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500 hover:bg-rose-400 text-white cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Delete</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(exercise)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit Exercise</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {/* Metric selector */}
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Progression
                </p>
                <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-0.5">
                  {(
                    [
                      { id: 'best1RM', label: 'Est. 1RM' },
                      { id: 'bestWeight', label: 'Max Weight' },
                      { id: 'totalVolume', label: 'Volume' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMetric(m.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        metric === m.id
                          ? 'bg-blue-500 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Line Chart */}
              <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
                {progression.length < 2 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    {progression.length === 0
                      ? 'No sessions logged yet for this exercise.'
                      : 'Log one more session to plot your progression trend.'}
                  </p>
                ) : (
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={progression}
                        margin={{ top: 8, right: 10, left: -14, bottom: 0 }}
                      >
                        <CartesianGrid
                          stroke="#1e293b"
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="dateLabel"
                          stroke="#64748b"
                          fontSize={10}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#64748b"
                          fontSize={10}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: '10px',
                            fontSize: '12px',
                            color: '#f1f5f9',
                          }}
                          formatter={(val: number) => [
                            `${val.toLocaleString()} ${weightUnit}`,
                            metric === 'best1RM'
                              ? 'Est. 1RM'
                              : metric === 'bestWeight'
                                ? 'Max Weight'
                                : 'Session Volume',
                          ]}
                        />
                        <Line
                          type="monotone"
                          dataKey={metric}
                          stroke="#3b82f6"
                          strokeWidth={2.5}
                          dot={{ r: 3.5, fill: '#60a5fa', strokeWidth: 0 }}
                          activeDot={{ r: 5, fill: '#93c5fd' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Past Sessions Set History */}
              {progression.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Session History
                  </p>
                  {[...progression].reverse().map((session) => (
                    <div
                      key={session.workoutId}
                      className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-100 truncate">
                          {session.workoutTitle}
                        </span>
                        <span className="text-slate-400 shrink-0">
                          {session.dateLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {session.sets.map((s, idx) => (
                          <span
                            key={s.id}
                            className="px-2 py-1 rounded-lg bg-slate-950/70 border border-slate-800 text-[11px] font-medium text-slate-300 tabular-nums"
                          >
                            {s.type === 'warmup'
                              ? 'W: '
                              : s.type === 'failure'
                                ? 'F: '
                                : s.type === 'drop'
                                  ? 'D: '
                                  : `#${idx + 1} `}
                            {s.weight !== undefined && s.reps !== undefined
                              ? `${s.weight}${weightUnit} × ${s.reps}`
                              : s.reps !== undefined
                                ? `${s.reps} reps`
                                : s.durationSec !== undefined
                                  ? `${s.durationSec}s`
                                  : 'Done'}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
