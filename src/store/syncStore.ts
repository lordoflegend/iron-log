import { create } from 'zustand';

export type SyncStatus =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'local-only'
  | 'error';

interface SyncStoreState {
  status: SyncStatus;
  lastSyncedAt: number | null;
  errorMessage: string | null;
  autoSyncEnabled: boolean;
  setStatus: (status: SyncStatus, errorMessage?: string | null) => void;
  setLastSyncedAt: (timestamp: number) => void;
  setAutoSyncEnabled: (enabled: boolean) => void;
}

const LAST_SYNC_KEY = 'ironlog-last-synced-at';
const AUTO_SYNC_KEY = 'ironlog-auto-sync-enabled';

function readStoredNumber(key: string): number | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isNaN(n) ? null : n;
  } catch {
    return null;
  }
}

function readStoredBool(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'true';
  } catch {
    return fallback;
  }
}

export const useSyncStore = create<SyncStoreState>((set) => ({
  status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle',
  lastSyncedAt: readStoredNumber(LAST_SYNC_KEY),
  errorMessage: null,
  autoSyncEnabled: readStoredBool(AUTO_SYNC_KEY, true),

  setStatus: (status, errorMessage = null) => set({ status, errorMessage }),

  setLastSyncedAt: (timestamp) => {
    try {
      localStorage.setItem(LAST_SYNC_KEY, String(timestamp));
    } catch {
      // ignore storage errors
    }
    set({ lastSyncedAt: timestamp });
  },

  setAutoSyncEnabled: (enabled) => {
    try {
      localStorage.setItem(AUTO_SYNC_KEY, String(enabled));
    } catch {
      // ignore storage errors
    }
    set({ autoSyncEnabled: enabled });
  },
}));
