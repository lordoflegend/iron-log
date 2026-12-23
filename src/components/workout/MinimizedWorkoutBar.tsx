import { useEffect, useState } from 'react';
import { ChevronUp, Timer } from 'lucide-react';
import { useActiveWorkoutStore } from '@/store/activeWorkoutStore';
import { formatElapsedTime } from '@/utils/workoutMetrics';

export function MinimizedWorkoutBar() {
  const activeWorkout = useActiveWorkoutStore((s) => s.activeWorkout);
  const isExpanded = useActiveWorkoutStore((s) => s.isExpanded);
  const restTimer = useActiveWorkoutStore((s) => s.restTimer);
  const setExpanded = useActiveWorkoutStore((s) => s.setExpanded);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [restLeftSec, setRestLeftSec] = useState(0);

  useEffect(() => {
    if (!activeWorkout || isExpanded) return;
    const tick = () => {
      const now = Date.now();
      setElapsedSec(Math.max(0, Math.floor((now - activeWorkout.startedAt) / 1000)));
      if (restTimer) {
        setRestLeftSec(Math.max(0, Math.ceil((restTimer.endsAt - now) / 1000)));
      } else {
        setRestLeftSec(0);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [activeWorkout, isExpanded, restTimer]);

  if (!activeWorkout || isExpanded) return null;

  return (
    <div className="fixed bottom-18 md:bottom-5 left-3 right-3 md:left-72 md:right-6 z-30 pointer-events-none">
      <div className="max-w-3xl mx-auto pointer-events-auto">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="w-full px-4 py-3 rounded-2xl bg-[#142038]/95 backdrop-blur-md border border-blue-500/40 shadow-xl shadow-black/50 flex items-center justify-between gap-3 hover:bg-[#192846] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <div className="text-left min-w-0">
              <p className="text-sm font-bold text-white truncate">
                {activeWorkout.title || 'Active Workout'}
              </p>
              <p className="text-xs text-blue-300 tabular-nums">
                In progress &middot; {formatElapsedTime(elapsedSec)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {restLeftSec > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/20 border border-blue-500/40 text-blue-300 text-xs font-bold tabular-nums">
                <Timer className="w-3.5 h-3.5" />
                {formatElapsedTime(restLeftSec)}
              </span>
            )}
            <span className="p-1.5 rounded-lg bg-blue-500 text-white">
              <ChevronUp className="w-4 h-4" />
            </span>
          </div>
        </button>
      </div>
    </div>
  );
}
