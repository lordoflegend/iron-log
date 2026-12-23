import type { WeightUnit } from '@/types/workout';

export interface PlateDefinition {
  weight: number;
  color: string;
  heightPct: number; // visual height 45..100 for barbell diagram
  textColor: string;
}

export interface PlateBreakdownItem {
  plate: PlateDefinition;
  countPerSide: number;
}

export interface PlateCalculationResult {
  targetWeight: number;
  barWeight: number;
  achievableWeight: number;
  remainderPerSide: number;
  platesPerSide: PlateBreakdownItem[];
}

export const KG_PLATES: PlateDefinition[] = [
  { weight: 25, color: 'bg-red-600 border-red-400', heightPct: 100, textColor: 'text-white' },
  { weight: 20, color: 'bg-blue-600 border-blue-400', heightPct: 96, textColor: 'text-white' },
  { weight: 15, color: 'bg-amber-400 border-amber-200', heightPct: 88, textColor: 'text-slate-950' },
  { weight: 10, color: 'bg-emerald-600 border-emerald-400', heightPct: 80, textColor: 'text-white' },
  { weight: 5, color: 'bg-slate-100 border-slate-300', heightPct: 68, textColor: 'text-slate-950' },
  { weight: 2.5, color: 'bg-slate-600 border-slate-400', heightPct: 58, textColor: 'text-white' },
  { weight: 1.25, color: 'bg-slate-700 border-slate-500', heightPct: 48, textColor: 'text-slate-100' },
];

export const LB_PLATES: PlateDefinition[] = [
  { weight: 45, color: 'bg-blue-600 border-blue-400', heightPct: 100, textColor: 'text-white' },
  { weight: 35, color: 'bg-amber-400 border-amber-200', heightPct: 90, textColor: 'text-slate-950' },
  { weight: 25, color: 'bg-emerald-600 border-emerald-400', heightPct: 82, textColor: 'text-white' },
  { weight: 10, color: 'bg-slate-100 border-slate-300', heightPct: 68, textColor: 'text-slate-950' },
  { weight: 5, color: 'bg-slate-600 border-slate-400', heightPct: 58, textColor: 'text-white' },
  { weight: 2.5, color: 'bg-slate-700 border-slate-500', heightPct: 48, textColor: 'text-slate-100' },
];

export const BAR_PRESETS: Record<WeightUnit, { label: string; weight: number }[]> = {
  kg: [
    { label: 'Olympic (20 kg)', weight: 20 },
    { label: 'Light / Tech (15 kg)', weight: 15 },
    { label: 'EZ Bar (10 kg)', weight: 10 },
    { label: 'No Bar (0 kg)', weight: 0 },
  ],
  lb: [
    { label: 'Olympic (45 lb)', weight: 45 },
    { label: 'Light / Tech (35 lb)', weight: 35 },
    { label: 'EZ Bar (25 lb)', weight: 25 },
    { label: 'No Bar (0 lb)', weight: 0 },
  ],
};

export function calculatePlates(
  targetWeight: number,
  barWeight: number,
  unit: WeightUnit
): PlateCalculationResult {
  const safeTarget = Math.max(0, targetWeight);
  const safeBar = Math.max(0, barWeight);
  const availablePlates = unit === 'kg' ? KG_PLATES : LB_PLATES;

  if (safeTarget <= safeBar) {
    return {
      targetWeight: safeTarget,
      barWeight: safeBar,
      achievableWeight: safeBar,
      remainderPerSide: 0,
      platesPerSide: [],
    };
  }

  let remainingPerSide = (safeTarget - safeBar) / 2;
  const platesPerSide: PlateBreakdownItem[] = [];
  let loadedPerSide = 0;

  for (const plate of availablePlates) {
    const count = Math.floor((remainingPerSide + 1e-6) / plate.weight);
    if (count > 0) {
      platesPerSide.push({ plate, countPerSide: count });
      loadedPerSide += count * plate.weight;
      remainingPerSide = Math.max(0, remainingPerSide - count * plate.weight);
    }
  }

  const achievableWeight = Math.round((safeBar + loadedPerSide * 2) * 100) / 100;
  const remainderPerSide = Math.round(remainingPerSide * 100) / 100;

  return {
    targetWeight: safeTarget,
    barWeight: safeBar,
    achievableWeight,
    remainderPerSide,
    platesPerSide,
  };
}
