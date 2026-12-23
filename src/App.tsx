import { useEffect, useState } from 'react';
import { ensureDatabaseSeeded } from '@/db/database';
import { useAutoSync } from '@/hooks/useAutoSync';
import { useUiStore } from '@/store/uiStore';
import { AppShell } from '@/components/layout/AppShell';
import { ExercisesView } from '@/components/exercises/ExercisesView';
import { HistoryView } from '@/components/history/HistoryView';
import { ProfileView } from '@/components/profile/ProfileView';
import { RoutinesView } from '@/components/routines/RoutinesView';
import { WorkoutView } from '@/components/workout/WorkoutView';
import { ActiveWorkoutSheet } from '@/components/workout/ActiveWorkoutSheet';
import { MinimizedWorkoutBar } from '@/components/workout/MinimizedWorkoutBar';
import { WorkoutSummaryModal } from '@/components/workout/WorkoutSummaryModal';

export function App() {
  const activeTab = useUiStore((s) => s.activeTab);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    ensureDatabaseSeeded().then(() => {
      if (mounted) setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useAutoSync(ready);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#0b0f17] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          <p className="text-xs font-medium text-slate-400">Initializing IronLog...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <AppShell>
        {activeTab === 'workout' && <WorkoutView />}
        {activeTab === 'routines' && <RoutinesView />}
        {activeTab === 'exercises' && <ExercisesView />}
        {activeTab === 'history' && <HistoryView />}
        {activeTab === 'profile' && <ProfileView />}
      </AppShell>

      <MinimizedWorkoutBar />
      <ActiveWorkoutSheet />
      <WorkoutSummaryModal />
    </>
  );
}
export default App;
