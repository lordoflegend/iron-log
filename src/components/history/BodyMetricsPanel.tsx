import { useMemo, useState, type FormEvent } from 'react';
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
import { Plus, Scale, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { db } from '@/db/database';
import { toLocalDateKey } from '@/utils/analyticsHelpers';

export function BodyMetricsPanel() {
  const settings = useLiveQuery(() => db.settings.get('default'));
  const metrics = useLiveQuery(() =>
    db.bodyMetrics.orderBy('date').reverse().toArray()
  );

  const [date, setDate] = useState(() => toLocalDateKey(new Date()));
  const [bodyweight, setBodyweight] = useState('');
  const [bodyFatPct, setBodyFatPct] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const weightUnit = settings?.weightUnit ?? 'kg';

  const chartData = useMemo(() => {
    if (!metrics) return [];
    return [...metrics]
      .filter((m) => m.bodyweight !== undefined)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => ({
        date: m.date,
        label: new Date(`${m.date}T12:00:00`).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        weight: m.bodyweight!,
        bodyFat: m.bodyFatPct,
      }));
  }, [metrics]);

  const latestWeight = chartData[chartData.length - 1]?.weight;
  const previousWeight =
    chartData.length >= 2 ? chartData[chartData.length - 2].weight : undefined;
  const delta =
    latestWeight !== undefined && previousWeight !== undefined
      ? Math.round((latestWeight - previousWeight) * 10) / 10
      : undefined;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const bw = bodyweight.trim() ? Number(bodyweight) : undefined;
    const bf = bodyFatPct.trim() ? Number(bodyFatPct) : undefined;

    if (
      (bw === undefined || Number.isNaN(bw) || bw <= 0) &&
      (bf === undefined || Number.isNaN(bf) || bf <= 0)
    ) {
      setError('Enter a valid bodyweight or body fat percentage.');
      return;
    }

    setError('');
    const existingForDate = await db.bodyMetrics.where('date').equals(date).first();
    await db.bodyMetrics.put({
      id: existingForDate?.id ?? crypto.randomUUID(),
      date,
      bodyweight: bw,
      bodyFatPct: bf,
      notes: notes.trim() || undefined,
      createdAt: existingForDate?.createdAt ?? Date.now(),
    });

    setBodyweight('');
    setBodyFatPct('');
    setNotes('');
  };

  return (
    <div className="space-y-5">
      {/* Quick Log Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="w-4.5 h-4.5 text-blue-400" />
            <h3 className="text-sm font-bold text-white">Log Measurement</h3>
          </div>
          {latestWeight !== undefined && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-400">Latest:</span>
              <span className="font-bold text-white tabular-nums">
                {latestWeight} {weightUnit}
              </span>
              {delta !== undefined && delta !== 0 && (
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                    delta > 0 ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {delta > 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {delta > 0 ? `+${delta}` : delta}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Bodyweight ({weightUnit})
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min={0}
              value={bodyweight}
              onChange={(e) => setBodyweight(e.target.value)}
              placeholder={`e.g. ${weightUnit === 'kg' ? '78.5' : '173.0'}`}
              className="w-full rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500 tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Body Fat % <span className="normal-case font-normal">(opt.)</span>
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min={1}
              max={70}
              value={bodyFatPct}
              onChange={(e) => setBodyFatPct(e.target.value)}
              placeholder="e.g. 15.5"
              className="w-full rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500 tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional note (e.g. morning fasted)"
            className="flex-1 rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Save Entry</span>
          </button>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}
      </form>

      {/* Trend Chart */}
      <section className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">
          Bodyweight Trend ({weightUnit})
        </h3>

        {chartData.length < 2 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            Log at least 2 bodyweight entries to view your trend chart.
          </p>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
              >
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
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
                  domain={['dataMin - 1', 'dataMax + 1']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                  formatter={(value: number) => [`${value} ${weightUnit}`, 'Bodyweight']}
                />
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#60a5fa', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#93c5fd' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* History Log */}
      {metrics && metrics.length > 0 && (
        <section className="bg-[#121927] border border-slate-800/90 rounded-2xl divide-y divide-slate-800/70 overflow-hidden">
          {metrics.map((m) => (
            <div
              key={m.id}
              className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-100">
                  {new Date(`${m.date}T12:00:00`).toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </p>
                {m.notes && <p className="text-slate-500 mt-0.5">{m.notes}</p>}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right tabular-nums">
                  {m.bodyweight !== undefined && (
                    <p className="font-bold text-white">
                      {m.bodyweight} {weightUnit}
                    </p>
                  )}
                  {m.bodyFatPct !== undefined && (
                    <p className="text-[11px] text-slate-400">{m.bodyFatPct}% BF</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => db.bodyMetrics.delete(m.id)}
                  aria-label="Delete entry"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
