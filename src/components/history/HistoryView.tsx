import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  Scale,
  Trophy,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import type { Exercise, MuscleGroup, Workout } from '@/types/workout';
import {
  buildExerciseLeaderboard,
  buildMonthCalendarGrid,
  buildMuscleDistribution,
  buildWeeklyTrend,
  calculateWeeklyStreak,
  countWorkoutsThisWeek,
  filterWorkoutsByRange,
  toLocalDateKey,
} from '@/utils/analyticsHelpers';
import { formatElapsedTime } from '@/utils/workoutMetrics';
import { WorkoutDetailModal } from './WorkoutDetailModal';
import { BodyMetricsPanel } from './BodyMetricsPanel';
import { ExerciseDetailModal } from '@/components/exercises/ExerciseDetailModal';
import { ExerciseModal } from '@/components/exercises/ExerciseModal';
import { MuscleBodyMap } from '@/components/exercises/MuscleBodyMap';
import { ExerciseLogo } from '@/components/exercises/ExerciseLogo';

type SubTab = 'log' | 'analytics' | 'body';
type ChartMetric = 'volume' | 'sets' | 'workouts';
type AnalyticsRange = '30d' | '90d' | 'all';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function HistoryView() {
  const workouts = useLiveQuery(() =>
    db.workouts.orderBy('endedAt').reverse().toArray()
  );
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const settings = useLiveQuery(() => db.settings.get('default'));

  const [subTab, setSubTab] = useState<SubTab>('log');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('volume');
  const [range, setRange] = useState<AnalyticsRange>('30d');

  // Calendar state
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  // Modals
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | null>(null);
  const [inspectingExercise, setInspectingExercise] = useState<Exercise | null>(
    null
  );
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);

  const weightUnit = settings?.weightUnit ?? 'kg';

  const exerciseById = useMemo(
    () => new Map((exercises ?? []).map((e) => [e.id, e])),
    [exercises]
  );

  // Keep selected workout reactive to edits in IndexedDB
  const selectedWorkout: Workout | null = useMemo(() => {
    if (!selectedWorkoutId || !workouts) return null;
    return workouts.find((w) => w.id === selectedWorkoutId) ?? null;
  }, [selectedWorkoutId, workouts]);

  // Group workouts by local YYYY-MM-DD for calendar highlights
  const workoutsByDate = useMemo(() => {
    const map = new Map<string, Workout[]>();
    for (const w of workouts ?? []) {
      const key = toLocalDateKey(new Date(w.endedAt));
      const list = map.get(key) ?? [];
      list.push(w);
      map.set(key, list);
    }
    return map;
  }, [workouts]);

  const calendarCells = useMemo(
    () => buildMonthCalendarGrid(calYear, calMonth),
    [calYear, calMonth]
  );

  const monthTitle = new Date(calYear, calMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  // Summary metrics
  const totalWorkouts = workouts?.length ?? 0;
  const weeklyStreak = useMemo(
    () => calculateWeeklyStreak(workouts ?? []),
    [workouts]
  );
  const thisWeekCount = useMemo(
    () => countWorkoutsThisWeek(workouts ?? []),
    [workouts]
  );
  const totalVolumeAllTime = useMemo(
    () =>
      Math.round(
        (workouts ?? []).reduce((sum, w) => sum + w.totalVolume, 0)
      ),
    [workouts]
  );

  // Filtered workout list when a calendar date is selected
  const displayedWorkouts = useMemo(() => {
    if (!workouts) return [];
    if (!selectedDateKey) return workouts;
    return workoutsByDate.get(selectedDateKey) ?? [];
  }, [workouts, selectedDateKey, workoutsByDate]);

  // Analytics datasets
  const rangedWorkouts = useMemo(
    () => filterWorkoutsByRange(workouts ?? [], range),
    [workouts, range]
  );

  const weeklyTrend = useMemo(
    () => buildWeeklyTrend(workouts ?? [], range === '90d' ? 12 : 8),
    [workouts, range]
  );

  const muscleDistribution = useMemo(
    () => buildMuscleDistribution(rangedWorkouts, exerciseById),
    [rangedWorkouts, exerciseById]
  );

  const muscleHeatmap = useMemo(() => {
    const map: Partial<Record<MuscleGroup, number>> = {};
    const maxSets = muscleDistribution[0]?.sets ?? 0;
    if (maxSets <= 0) return map;
    for (const item of muscleDistribution) {
      map[item.muscle] = item.sets / maxSets;
    }
    return map;
  }, [muscleDistribution]);

  const leaderboard = useMemo(
    () => buildExerciseLeaderboard(rangedWorkouts, exerciseById).slice(0, 8),
    [rangedWorkouts, exerciseById]
  );

  const formatDateLong = (ts: number) =>
    new Date(ts).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

  return (
    <div className="space-y-5">
      {/* Header + Sub-tabs */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            History &amp; Progress
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Track consistency, training volume, muscle splits, and bodyweight.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#121927] border border-slate-800 p-1 self-start sm:self-auto">
          {(
            [
              { id: 'log', label: 'History', icon: CalendarDays },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'body', label: 'Body', icon: Scale },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Top KPI Strip (shown on History & Analytics) */}
      {subTab !== 'body' && (
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#121927] border border-slate-800/90 rounded-2xl p-3.5">
            <p className="text-[11px] text-slate-400 font-medium">Workouts</p>
            <p className="text-xl font-bold text-white mt-1 tabular-nums">
              {totalWorkouts}
            </p>
          </div>
          <div className="bg-[#121927] border border-slate-800/90 rounded-2xl p-3.5">
            <p className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>Week Streak</span>
            </p>
            <p className="text-xl font-bold text-amber-300 mt-1 tabular-nums">
              {weeklyStreak}w
            </p>
          </div>
          <div className="bg-[#121927] border border-slate-800/90 rounded-2xl p-3.5">
            <p className="text-[11px] text-slate-400 font-medium">This Week</p>
            <p className="text-xl font-bold text-blue-400 mt-1 tabular-nums">
              {thisWeekCount}
            </p>
          </div>
          <div className="bg-[#121927] border border-slate-800/90 rounded-2xl p-3.5">
            <p className="text-[11px] text-slate-400 font-medium">All-Time Vol</p>
            <p className="text-xl font-bold text-emerald-400 mt-1 tabular-nums truncate">
              {totalVolumeAllTime >= 1000
                ? `${(totalVolumeAllTime / 1000).toFixed(1)}k`
                : totalVolumeAllTime}{' '}
              <span className="text-xs font-semibold text-slate-400">{weightUnit}</span>
            </p>
          </div>
        </section>
      )}

      {/* SUB-TAB 1: CALENDAR & WORKOUT LOG */}
      {subTab === 'log' && (
        <div className="space-y-5">
          {/* Interactive Monthly Calendar */}
          <section className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">{monthTitle}</h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const today = new Date();
                    setCalYear(today.getFullYear());
                    setCalMonth(today.getMonth());
                    setSelectedDateKey(null);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_HEADERS.map((d) => (
                <span
                  key={d}
                  className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 py-1"
                >
                  {d}
                </span>
              ))}

              {calendarCells.map((cell) => {
                const count = workoutsByDate.get(cell.dateKey)?.length ?? 0;
                const isSelected = selectedDateKey === cell.dateKey;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() =>
                      setSelectedDateKey((curr) =>
                        curr === cell.dateKey ? null : cell.dateKey
                      )
                    }
                    className={`relative h-9 rounded-xl text-xs font-semibold flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-500 text-white shadow-sm shadow-blue-500/30'
                        : count > 0
                          ? 'bg-blue-500/20 text-blue-200 border border-blue-500/35 hover:bg-blue-500/30'
                          : cell.isToday
                            ? 'bg-slate-800/90 text-white border border-slate-600'
                            : cell.inCurrentMonth
                              ? 'text-slate-300 hover:bg-slate-800/50'
                              : 'text-slate-600 hover:bg-slate-800/30'
                    }`}
                  >
                    <span className="tabular-nums leading-none">{cell.dayNumber}</span>
                    {count > 0 && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                          isSelected ? 'bg-white' : 'bg-blue-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Workout Feed */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {selectedDateKey
                  ? `Workouts on ${new Date(
                      `${selectedDateKey}T12:00:00`
                    ).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}`
                  : `All Workouts (${displayedWorkouts.length})`}
              </h3>

              {selectedDateKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>Show All</span>
                </button>
              )}
            </div>

            {displayedWorkouts.length === 0 ? (
              <div className="bg-[#121927] border border-dashed border-slate-800 rounded-2xl p-8 text-center">
                <CalendarDays className="w-7 h-7 text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-200">
                  {selectedDateKey
                    ? 'No workouts logged on this day'
                    : 'No workouts logged yet'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedDateKey
                    ? 'Pick a highlighted day on the calendar or clear the filter.'
                    : 'Complete your first workout to populate your calendar and charts.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {displayedWorkouts.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedWorkoutId(w.id)}
                    className="w-full text-left bg-[#121927] hover:bg-[#151e30] border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 space-y-3 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-white truncate">
                          {w.title}
                        </h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {formatDateLong(w.endedAt)} &middot; {w.totalSets} sets
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-300 tabular-nums shrink-0">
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
                            {exerciseById.get(ex.exerciseId)?.name ?? 'Exercise'}
                          </span>
                        </div>
                      ))}
                      {w.exercises.length > 4 && (
                        <p className="text-[11px] text-slate-500">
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
        </div>
      )}

      {/* SUB-TAB 2: ANALYTICS */}
      {subTab === 'analytics' && (
        <div className="space-y-5">
          {/* Time Range Switcher */}
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Training Overview
            </h3>
            <div className="inline-flex rounded-xl bg-[#121927] border border-slate-800 p-0.5">
              {(
                [
                  { id: '30d', label: '30D' },
                  { id: '90d', label: '90D' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRange(r.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    range === r.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Weekly Bar Chart */}
          <section className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4.5 h-4.5 text-blue-400" />
                <h4 className="text-sm font-bold text-white">Weekly Progress</h4>
              </div>
              <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-0.5 self-start sm:self-auto">
                {(
                  [
                    { id: 'volume', label: `Volume (${weightUnit})` },
                    { id: 'sets', label: 'Sets' },
                    { id: 'workouts', label: 'Workouts' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChartMetric(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      chartMetric === m.id
                        ? 'bg-blue-500 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {totalWorkouts === 0 ? (
              <p className="text-xs text-slate-500 text-center py-10">
                Log workouts to unlock weekly volume, sets, and consistency charts.
              </p>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={weeklyTrend}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="#1e293b"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(59,130,246,0.08)' }}
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f1f5f9',
                      }}
                      formatter={(value: number) => {
                        if (chartMetric === 'volume') {
                          return [`${value.toLocaleString()} ${weightUnit}`, 'Volume'];
                        }
                        if (chartMetric === 'sets') return [value, 'Sets'];
                        return [value, 'Workouts'];
                      }}
                    />
                    <Bar
                      dataKey={chartMetric}
                      fill="#3b82f6"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Muscle Group Breakdown */}
          <section className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3.5">
            <h4 className="text-sm font-bold text-white">
              Muscle Group Breakdown{' '}
              <span className="text-xs font-normal text-slate-500">
                (working sets)
              </span>
            </h4>

            {muscleDistribution.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No sets logged in this time range.
              </p>
            ) : (
              <div className="space-y-4">
                <MuscleBodyMap heatmap={muscleHeatmap} />
                <div className="space-y-2.5">
                  {muscleDistribution.map((item) => (
                    <div key={item.muscle} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-200">
                          {item.label}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          {item.sets} set{item.sets === 1 ? '' : 's'} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
                          style={{ width: `${Math.max(4, item.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Top Exercises & PRs */}
          <section className="bg-[#121927] border border-slate-800/90 rounded-2xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800/80 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <h4 className="text-sm font-bold text-white">
                Top Exercises &amp; Personal Bests
              </h4>
            </div>

            {leaderboard.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Complete exercises to see your strongest lifts and progression graphs.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {leaderboard.map((row) => (
                  <button
                    key={row.exercise.id}
                    type="button"
                    onClick={() => setInspectingExercise(row.exercise)}
                    className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ExerciseLogo exercise={row.exercise} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-100 truncate">
                          {row.exercise.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {row.sessions} session{row.sessions === 1 ? '' : 's'} &middot;{' '}
                          {row.totalSets} sets
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      {row.best1RM > 0 ? (
                        <>
                          <p className="text-xs font-bold text-amber-300">
                            1RM ~{row.best1RM} {weightUnit}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Max {row.bestWeight} {weightUnit}
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-slate-400">View Chart &rarr;</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB 3: BODY METRICS */}
      {subTab === 'body' && <BodyMetricsPanel />}

      {/* Workout Detail / Edit Modal */}
      {selectedWorkout && (
        <WorkoutDetailModal
          workout={selectedWorkout}
          onClose={() => setSelectedWorkoutId(null)}
          onInspectExercise={(ex) => {
            setSelectedWorkoutId(null);
            setInspectingExercise(ex);
          }}
        />
      )}

      {/* Exercise Detail & Progression Chart Modal */}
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
