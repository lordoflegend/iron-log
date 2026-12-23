import { useMemo, useState } from 'react';
import { Disc, Minus, Plus, X } from 'lucide-react';
import type { WeightUnit } from '@/types/workout';
import {
  BAR_PRESETS,
  calculatePlates,
  type PlateDefinition,
} from '@/utils/plateCalculator';

interface PlateCalculatorModalProps {
  unit: WeightUnit;
  initialWeight?: number;
  initialBarWeight?: number;
  onClose: () => void;
}

export function PlateCalculatorModal({
  unit,
  initialWeight,
  initialBarWeight,
  onClose,
}: PlateCalculatorModalProps) {
  const defaultBar = initialBarWeight ?? (unit === 'kg' ? 20 : 45);
  const step = unit === 'kg' ? 2.5 : 5;

  const [targetWeight, setTargetWeight] = useState<number>(
    initialWeight && initialWeight > 0 ? initialWeight : unit === 'kg' ? 100 : 225
  );
  const [barWeight, setBarWeight] = useState<number>(defaultBar);

  const result = useMemo(
    () => calculatePlates(targetWeight, barWeight, unit),
    [targetWeight, barWeight, unit]
  );

  // Flatten per-side plates into individual visual discs ordered heaviest -> lightest
  const visualPlates = useMemo(() => {
    const list: PlateDefinition[] = [];
    for (const item of result.platesPerSide) {
      for (let i = 0; i < item.countPerSide; i++) {
        list.push(item.plate);
      }
    }
    return list;
  }, [result.platesPerSide]);

  const adjust = (delta: number) => {
    setTargetWeight((w) => Math.max(0, Math.round((w + delta) * 100) / 100));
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
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center">
              <Disc className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-none">
                Plate Calculator
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Exact plates to load per side
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close plate calculator"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Target Weight Input + Steppers */}
          <div className="space-y-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-center">
              Target Weight ({unit})
            </label>
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => adjust(-step)}
                className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                aria-label={`Decrease by ${step}`}
              >
                <Minus className="w-4.5 h-4.5" />
              </button>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                value={targetWeight || ''}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setTargetWeight(Number.isNaN(n) || n < 0 ? 0 : n);
                }}
                className="w-32 h-12 rounded-xl bg-slate-900 border border-slate-700 text-center text-2xl font-bold text-white tabular-nums focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => adjust(step)}
                className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                aria-label={`Increase by ${step}`}
              >
                <Plus className="w-4.5 h-4.5" />
              </button>
            </div>
          </div>

          {/* Bar Weight Presets */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Barbell Weight
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {BAR_PRESETS[unit].map((preset) => (
                <button
                  key={preset.weight}
                  type="button"
                  onClick={() => setBarWeight(preset.weight)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    barWeight === preset.weight
                      ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Visual Barbell Sleeve Diagram */}
          <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-medium">Load Per Side</span>
              <span className="font-bold text-white tabular-nums">
                Total: {result.achievableWeight} {unit}
              </span>
            </div>

            <div className="h-28 flex items-center justify-center overflow-x-auto no-scrollbar py-2">
              <div className="flex items-center">
                {/* Bar shaft */}
                <div className="w-10 h-3 bg-slate-500 rounded-l-sm" />
                {/* Collar */}
                <div className="w-2.5 h-7 bg-slate-400 rounded-xs" />

                {/* Loaded plates */}
                <div className="flex items-center gap-0.5 px-0.5">
                  {visualPlates.length === 0 ? (
                    <div className="px-4 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-500">
                      Empty bar
                    </div>
                  ) : (
                    visualPlates.map((plate, idx) => (
                      <div
                        key={`${plate.weight}-${idx}`}
                        style={{ height: `${Math.round(plate.heightPct * 0.96)}px` }}
                        className={`min-w-6 px-1 rounded-sm border flex items-center justify-center text-[10px] font-extrabold shadow-sm ${plate.color} ${plate.textColor}`}
                      >
                        {plate.weight}
                      </div>
                    ))
                  )}
                </div>

                {/* Sleeve end */}
                <div className="w-8 h-3.5 bg-slate-600 rounded-r-sm" />
              </div>
            </div>

            {/* Text breakdown */}
            {result.platesPerSide.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 justify-center pt-1">
                {result.platesPerSide.map((item) => (
                  <span
                    key={item.plate.weight}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200 tabular-nums"
                  >
                    {item.countPerSide}&times; {item.plate.weight} {unit}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-center text-xs text-slate-500">
                {targetWeight < barWeight
                  ? `Target is lighter than the ${barWeight} ${unit} bar.`
                  : 'No plates needed — lift the empty bar.'}
              </p>
            )}

            {result.remainderPerSide > 0 && (
              <p className="text-center text-[11px] text-amber-300">
                Closest standard load: {result.achievableWeight} {unit} (short{' '}
                {result.remainderPerSide * 2} {unit} total)
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
