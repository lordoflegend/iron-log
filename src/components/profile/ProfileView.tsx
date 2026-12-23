import { useRef, useState, type ChangeEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Database,
  Disc,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Scale,
  Smartphone,
  Timer,
  Upload,
} from 'lucide-react';
import { db } from '@/db/database';
import type { WeightUnit } from '@/types/workout';
import { useSyncStore } from '@/store/syncStore';
import { syncWithCloud } from '@/utils/cloudSync';
import { formatRelativeDate } from '@/utils/routineHelpers';
import { PlateCalculatorModal } from '@/components/tools/PlateCalculatorModal';
import {
  exportHevyCsv,
  exportJsonBackup,
  importHevyCsv,
  importJsonBackup,
} from '@/utils/dataPortability';

const REST_TIMER_PRESETS = [30, 60, 90, 120, 150, 180];

export function ProfileView() {
  const settings = useLiveQuery(() => db.settings.get('default'));
  const stats = useLiveQuery(async () => {
    const [totalExercises, customExercises, totalRoutines, totalWorkouts] =
      await Promise.all([
        db.exercises.count(),
        db.exercises.filter((ex) => ex.isCustom).count(),
        db.routines.count(),
        db.workouts.count(),
      ]);
    return { totalExercises, customExercises, totalRoutines, totalWorkouts };
  });

  const [showPlateCalc, setShowPlateCalc] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const syncStatus = useSyncStore((s) => s.status);
  const lastSyncedAt = useSyncStore((s) => s.lastSyncedAt);
  const syncError = useSyncStore((s) => s.errorMessage);
  const autoSyncEnabled = useSyncStore((s) => s.autoSyncEnabled);
  const setAutoSyncEnabled = useSyncStore((s) => s.setAutoSyncEnabled);

  const weightUnit = settings?.weightUnit ?? 'kg';

  const updateSettings = async (
    patch: Partial<{
      weightUnit: WeightUnit;
      defaultRestTimerSec: number;
      keepScreenAwake: boolean;
      showRpe: boolean;
    }>
  ) => {
    const current = (await db.settings.get('default')) ?? {
      id: 'default' as const,
      weightUnit: 'kg' as WeightUnit,
      defaultRestTimerSec: 90,
      keepScreenAwake: true,
      showRpe: false,
    };
    await db.settings.put({ ...current, ...patch, updatedAt: Date.now() });
  };

  const handleExportJson = async () => {
    setBusy(true);
    setStatusMessage(null);
    try {
      await exportJsonBackup();
      setStatusMessage({
        kind: 'success',
        text: 'Full JSON backup downloaded successfully.',
      });
    } catch {
      setStatusMessage({ kind: 'error', text: 'Failed to export JSON backup.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const count = await exportHevyCsv();
      setStatusMessage({
        kind: 'success',
        text:
          count > 0
            ? `Exported ${count} workout${count === 1 ? '' : 's'} to Hevy-compatible CSV.`
            : 'Exported CSV header (no workouts logged yet).',
      });
    } catch {
      setStatusMessage({ kind: 'error', text: 'Failed to export CSV.' });
    } finally {
      setBusy(false);
    }
  };

  const handleJsonImportChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setStatusMessage(null);
    try {
      const text = await file.text();
      const res = await importJsonBackup(text);
      setStatusMessage({
        kind: 'success',
        text: `Restored ${res.workouts} workouts, ${res.routines} routines, ${res.exercises} custom exercises, and ${res.bodyMetrics} body entries.`,
      });
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to import JSON backup.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCsvImportChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setStatusMessage(null);
    try {
      const text = await file.text();
      const res = await importHevyCsv(text);
      setStatusMessage({
        kind: 'success',
        text: `Imported ${res.workouts} workout${res.workouts === 1 ? '' : 's'} from Hevy CSV${
          res.exercises > 0
            ? ` (+${res.exercises} new custom exercise${res.exercises === 1 ? '' : 's'})`
            : ''
        }.`,
      });
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to import Hevy CSV.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold tracking-tight text-white">
          Settings &amp; Tools
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Configure workout defaults, use gym calculators, and back up or migrate your
          data.
        </p>
      </header>

      {/* Summary Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Workouts" value={stats?.totalWorkouts ?? 0} />
        <StatCard label="Routines" value={stats?.totalRoutines ?? 0} />
        <StatCard label="Exercises" value={stats?.totalExercises ?? 0} />
        <StatCard label="Custom" value={stats?.customExercises ?? 0} />
      </section>

      {/* Cloud Sync (Phone <-> PC) */}
      <section className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                syncStatus === 'error'
                  ? 'bg-rose-500/15 text-rose-400'
                  : syncStatus === 'offline'
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'bg-emerald-500/15 text-emerald-400'
              }`}
            >
              {syncStatus === 'offline' ? (
                <CloudOff className="w-4.5 h-4.5" />
              ) : (
                <Cloud className="w-4.5 h-4.5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-white">
                  Cloud Sync (Phone &harr; PC)
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide border ${
                    syncStatus === 'synced'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : syncStatus === 'syncing'
                        ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                        : syncStatus === 'offline'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : syncStatus === 'error'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {syncStatus === 'syncing'
                    ? 'Syncing'
                    : syncStatus === 'synced'
                      ? 'Synced'
                      : syncStatus === 'offline'
                        ? 'Offline'
                        : syncStatus === 'local-only'
                          ? 'Local Dev'
                          : syncStatus === 'error'
                            ? 'Error'
                            : 'Ready'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {syncStatus === 'local-only'
                  ? 'Open your deployed Vercel URL on both PC and phone to sync via private Vercel Blob.'
                  : lastSyncedAt
                    ? `Last synced ${formatRelativeDate(lastSyncedAt)} · Private Vercel Blob`
                    : 'Syncs workouts, routines, custom exercises, and body metrics privately.'}
              </p>
              {syncError && syncStatus === 'error' && (
                <p className="text-xs text-rose-400 mt-1">{syncError}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={syncStatus === 'syncing'}
            onClick={() => void syncWithCloud()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
            />
            <span>{syncStatus === 'syncing' ? 'Syncing...' : 'Sync Now'}</span>
          </button>
        </div>

        <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-200">
              Automatic Background Sync
            </p>
            <p className="text-[11px] text-slate-500">
              Automatically merges changes on app open and after edits when online.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSyncEnabled}
            onClick={() => {
              const next = !autoSyncEnabled;
              setAutoSyncEnabled(next);
              if (next) void syncWithCloud({ silent: true });
            }}
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
              autoSyncEnabled ? 'bg-blue-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform mt-0.5 ${
                autoSyncEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Gym Tools */}
      <section className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
            <Disc className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Barbell Plate Calculator</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Visual per-side plate breakdown for Olympic, tech, or EZ bars. Also
              available inside active workouts.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowPlateCalc(true)}
          className="px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-semibold shrink-0 cursor-pointer"
        >
          Open
        </button>
      </section>

      {/* Preferences */}
      <section className="bg-[#121927] border border-slate-800/90 rounded-2xl divide-y divide-slate-800/80 overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
              <Scale className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Weight Unit</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Used across sets, volume totals, plate calculator, and PR tracking.
              </p>
            </div>
          </div>
          <div className="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-800 self-start sm:self-auto">
            {(['kg', 'lb'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => updateSettings({ weightUnit: unit })}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold uppercase transition-colors cursor-pointer ${
                  weightUnit === unit
                    ? 'bg-blue-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {unit}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
              <Timer className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Default Rest Timer</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Auto-applied when adding exercises to a workout or routine.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pl-0 sm:pl-12">
            {REST_TIMER_PRESETS.map((sec) => {
              const active = (settings?.defaultRestTimerSec ?? 90) === sec;
              const mins = Math.floor(sec / 60);
              const rem = sec % 60;
              const label = mins > 0 ? `${mins}m${rem > 0 ? ` ${rem}s` : ''}` : `${sec}s`;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => updateSettings({ defaultRestTimerSec: sec })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <ToggleRow
          icon={Activity}
          iconClass="bg-amber-500/10 text-amber-400"
          title="Track RPE on Sets"
          description="Show an optional RPE (Rate of Perceived Exertion) column while logging."
          checked={settings?.showRpe ?? false}
          onChange={(checked) => updateSettings({ showRpe: checked })}
        />

        <ToggleRow
          icon={Smartphone}
          iconClass="bg-emerald-500/10 text-emerald-400"
          title="Keep Screen Awake During Workouts"
          description="Uses the browser Wake Lock API when available during an active session."
          checked={settings?.keepScreenAwake ?? true}
          onChange={(checked) => updateSettings({ keepScreenAwake: checked })}
        />
      </section>

      {/* Data Portability: JSON Backup + Hevy CSV */}
      <section className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
            <Database className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Data Backup &amp; Hevy Import / Export
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Your data lives locally in IndexedDB. Export full JSON backups or import
              your existing workout history directly from a Hevy CSV export.
            </p>
          </div>
        </div>

        {statusMessage && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 border ${
              statusMessage.kind === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {statusMessage.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleExportJson}
            className="px-3.5 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-blue-400" />
            <span>Export Full Backup (JSON)</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => jsonInputRef.current?.click()}
            className="px-3.5 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-indigo-400" />
            <span>Restore Backup (JSON)</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleExportCsv}
            className="px-3.5 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Export Workouts (Hevy CSV)</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => csvInputRef.current?.click()}
            className="px-3.5 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-amber-400" />
            <span>Import from Hevy (CSV)</span>
          </button>
        </div>

        {/* Hidden file inputs */}
        <input
          ref={jsonInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleJsonImportChange}
          className="hidden"
        />
        <input
          ref={csvInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleCsvImportChange}
          className="hidden"
        />
      </section>

      {showPlateCalc && (
        <PlateCalculatorModal
          unit={weightUnit}
          onClose={() => setShowPlateCalc(false)}
        />
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-[#121927] border border-slate-800/90 rounded-2xl p-4">
      <p className="text-xs text-slate-400 font-medium">{label}</p>
      <p className="text-2xl font-bold text-white mt-1 tabular-nums">{value}</p>
    </div>
  );
}

function ToggleRow({
  icon: Icon,
  iconClass,
  title,
  description,
  checked,
  onChange,
}: {
  icon: typeof Activity;
  iconClass: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconClass}`}
        >
          <Icon className="w-4.5 h-4.5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <p className="text-xs text-slate-400 mt-0.5">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
          checked ? 'bg-blue-500' : 'bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform mt-0.5 ${
            checked ? 'translate-x-5.5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
}
