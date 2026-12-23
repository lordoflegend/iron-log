import type { ReactNode } from 'react';
import {
  Cloud,
  CloudOff,
  Dumbbell,
  History,
  LayoutList,
  Play,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { useUiStore, type AppTab } from '@/store/uiStore';
import { useSyncStore } from '@/store/syncStore';
import { syncWithCloud } from '@/utils/cloudSync';
import { formatRelativeDate } from '@/utils/routineHelpers';

interface NavItem {
  id: AppTab;
  label: string;
  icon: typeof Dumbbell;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'workout', label: 'Workout', icon: Play },
  { id: 'routines', label: 'Routines', icon: LayoutList },
  { id: 'exercises', label: 'Exercises', icon: Dumbbell },
  { id: 'history', label: 'History', icon: History },
  { id: 'profile', label: 'Settings', icon: SlidersHorizontal },
];

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const activeTab = useUiStore((s) => s.activeTab);
  const setActiveTab = useUiStore((s) => s.setActiveTab);
  const syncStatus = useSyncStore((s) => s.status);
  const lastSyncedAt = useSyncStore((s) => s.lastSyncedAt);

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 bg-[#101622] border-r border-slate-800/80 z-30">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-800/80">
          <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <Dumbbell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white leading-none">
              IronLog
            </h1>
            <p className="text-[11px] text-slate-400 mt-1 leading-none">
              Offline Workout Tracker
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-500/15 text-blue-400 border border-blue-500/25'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className="w-4.5 h-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => void syncWithCloud()}
            className="w-full text-left rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 px-3.5 py-2.5 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {syncStatus === 'syncing' ? (
                  <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin shrink-0" />
                ) : syncStatus === 'offline' ? (
                  <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <Cloud
                    className={`w-3.5 h-3.5 shrink-0 ${
                      syncStatus === 'error'
                        ? 'text-rose-400'
                        : syncStatus === 'synced'
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                    }`}
                  />
                )}
                <span className="text-xs font-medium text-slate-300 truncate">
                  {syncStatus === 'syncing'
                    ? 'Syncing...'
                    : syncStatus === 'offline'
                      ? 'Offline Mode'
                      : syncStatus === 'error'
                        ? 'Sync Error'
                        : syncStatus === 'local-only'
                          ? 'Local Dev Mode'
                          : 'Cloud Sync'}
                </span>
              </div>
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  syncStatus === 'synced'
                    ? 'bg-emerald-400'
                    : syncStatus === 'syncing'
                      ? 'bg-blue-400 animate-pulse'
                      : syncStatus === 'offline'
                        ? 'bg-amber-400'
                        : syncStatus === 'error'
                          ? 'bg-rose-400'
                          : 'bg-slate-500'
                }`}
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1 truncate">
              {syncStatus === 'local-only'
                ? 'Syncs on deployed Vercel URL'
                : lastSyncedAt
                  ? `Synced ${formatRelativeDate(lastSyncedAt)}`
                  : 'Tap to sync with cloud'}
            </p>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8 min-h-screen">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#101622]/95 backdrop-blur-md border-t border-slate-800/90"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  isActive ? 'text-blue-400' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
