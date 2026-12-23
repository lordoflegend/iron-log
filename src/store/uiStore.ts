import { create } from 'zustand';

export type AppTab = 'workout' | 'routines' | 'exercises' | 'history' | 'profile';

interface UiState {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeTab: 'workout',
  setActiveTab: (activeTab) => set({ activeTab }),
}));
