import { useMemo, useState } from 'react';
import { Flame, X } from 'lucide-react';
import type { WeightUnit, WorkoutSet } from '@/types/workout';
import {
  generateWarmupPlan,
  warmupStepsToSets,
} from '@/utils/warmupGenerator';

interface WarmupGeneratorModalProps {
  exerciseName: string;
  unit: WeightUnit;
  initialWorkingWeight?: number;
  defaultBarWeight: number;
  onApply: (warmupSets: WorkoutSet[]) => void;
  onClose: () => void;
}

export function WarmupGeneratorModal({
  exerciseName,
  unit,
  initialWorkingWeight,
  defaultBarWeight,
  onApply,
  onClose,
}: WarmupGeneratorModalProps) {
  const [workingWeight, setWorkingWeight] = useState<number>(
    initialWorkingWeight && initialWorkingWeight > 0
      ? initialWorkingWeight
      : unit === 'kg'
        ? 80
        : 185
  );
  const [barWeight, setBarWeight] = useState<number>(defaultBarWeight);

  const steps = useMemo(
    () => generateWarmupPlan(workingWeight, unit, barWeight),
    [workingWeight, unit, barWeight]
  );

  const handleInsert = () => {
    if (steps.length === 0) return;
    onApply(warmupStepsToSets(steps));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#121927] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white leading-none">
                Warm-up Generator
              </h3>
              <p className="text-xs text-slate-400 truncate mt-1">
                {exerciseName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close warm-up generator"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Working Weight ({unit})
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                value={workingWeight || ''}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setWorkingWeight(Number.isNaN(n) || n < 0 ? 0 : n);
                }}
                autoFocus
                className="w-full h-10 rounded-xl bg-slate-900 border border-slate-700 px-3 text-sm font-bold text-white tabular-nums focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Starting Bar ({unit})
              </label>
              <select
                value={barWeight}
                onChange={(e) => setBarWeight(Number(e.target.value))}
                className="w-full h-10 rounded-xl bg-slate-900 border border-slate-700 px-3 text-xs font-semibold text-white focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value={0} className="bg-slate-900">
                  None / Machine (0 {unit})
                </option>
                {unit === 'kg' ? (
                  <>
                    <option value={10} className="bg-slate-900">
                      EZ Bar (10 kg)
                    </option>
                    <option value={15} className="bg-slate-900">
                      Light Bar (15 kg)
                    </option>
                    <option value={20} className="bg-slate-900">
                      Olympic Bar (20 kg)
                    </option>
                  </>
                ) : (
                  <>
                    <option value={25} className="bg-slate-900">
                      EZ Bar (25 lb)
                    </option>
                    <option value={35} className="bg-slate-900">
                      Light Bar (35 lb)
                    </option>
                    <option value={45} className="bg-slate-900">
                      Olympic Bar (45 lb)
                    </option>
                  </>
                )}
              </select>
            </div>
          </div>

          {/* Preview Ramp */}
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 divide-y divide-slate-800/70 overflow-hidden">
            {steps.length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-500">
                Enter a working weight above the bar weight to generate warm-up sets.
              </p>
            ) : (
              steps.map((s, idx) => (
                <div
                  key={`${s.weight}-${idx}`}
                  className="px-4 py-2.5 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold flex items-center justify-center text-[10px]">
                      W
                    </span>
                    <span className="text-slate-400 font-medium">{s.label}</span>
                  </div>
                  <span className="font-bold text-white tabular-nums">
                    {s.weight} {unit} &times; {s.reps} reps
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={steps.length === 0}
              onClick={handleInsert}
              className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-sm font-bold cursor-pointer"
            >
              Insert {steps.length} Set{steps.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
