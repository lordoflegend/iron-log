import { useEffect } from 'react';
import { useSyncStore } from '@/store/syncStore';
import { registerSyncDbHooks, syncWithCloud } from '@/utils/cloudSync';

/**
 * Registers Dexie auto-sync hooks and synchronizes with Vercel Blob
 * on app launch, reconnect, and tab focus.
 */
export function useAutoSync(dbReady: boolean) {
  const autoSyncEnabled = useSyncStore((s) => s.autoSyncEnabled);

  useEffect(() => {
    if (!dbReady) return;
    registerSyncDbHooks();

    if (autoSyncEnabled) {
      void syncWithCloud({ silent: true });
    }

    const handleOnline = () => {
      if (useSyncStore.getState().autoSyncEnabled) {
        void syncWithCloud({ silent: true });
      }
    };

    const handleOffline = () => {
      useSyncStore.getState().setStatus('offline');
    };

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        useSyncStore.getState().autoSyncEnabled
      ) {
        const last = useSyncStore.getState().lastSyncedAt ?? 0;
        // Avoid spamming if we synced less than 15 seconds ago
        if (Date.now() - last > 15_000) {
          void syncWithCloud({ silent: true });
        }
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [dbReady, autoSyncEnabled]);
}
