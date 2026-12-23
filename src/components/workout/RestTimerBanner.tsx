import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, Timer, X } from 'lucide-react';
import { useActiveWorkoutStore } from '@/store/activeWorkoutStore';
import { formatElapsedTime, playRestTimerChime } from '@/utils/workoutMetrics';

export function RestTimerBanner() {
  const restTimer = useActiveWorkoutStore((s) => s.restTimer);
  const adjustRestTimer = useActiveWorkoutStore((s) => s.adjustRestTimer);
  const skipRestTimer = useActiveWorkoutStore((s) => s.skipRestTimer);

  const [remainingSec, setRemainingSec] = useState(0);
  const finishedRef = useRef<number | null>(null);

  useEffect(() => {
    if (!restTimer) {
      setRemainingSec(0);
      return;
    }

    const update = () => {
      const msLeft = restTimer.endsAt - Date.now();
      if (msLeft <= 0) {
        if (finishedRef.current !== restTimer.endsAt) {
          finishedRef.current = restTimer.endsAt;
          playRestTimerChime();
          skipRestTimer();
        }
        setRemainingSec(0);
      } else {
        setRemainingSec(Math.ceil(msLeft / 1000));
      }
    };

    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [restTimer, skipRestTimer]);

  if (!restTimer || remainingSec <= 0) return null;

  const progress = Math.min(
    100,
    Math.max(0, (remainingSec / Math.max(1, restTimer.totalSec)) * 100)
  );

  return (
    <div className="bg-[#121c30] border border-blue-500/35 rounded-2xl overflow-hidden shadow-lg shadow-blue-950/40">
      <div className="px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <Timer className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold text-white tabular-nums leading-none">
                {formatElapsedTime(remainingSec)}
              </span>
              <span className="text-[11px] font-medium text-blue-300 uppercase tracking-wider">
                Rest
              </span>
            </div>
            {restTimer.exerciseName && (
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {restTimer.exerciseName}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => adjustRestTimer(-15)}
            className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            <Minus className="w-3 h-3" />
            <span>15s</span>
          </button>
          <button
            type="button"
            onClick={() => adjustRestTimer(15)}
            className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>15s</span>
          </button>
          <button
            type="button"
            onClick={skipRestTimer}
            aria-label="Skip rest timer"
            className="px-2.5 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Skip</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Countdown progress track */}
      <div className="h-1 bg-slate-800/90 w-full">
        <div
          className="h-full bg-blue-500 transition-[width] duration-200 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
