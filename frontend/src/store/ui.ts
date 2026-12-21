// UI state the shell shares: whether the assistant panel and the narrow-screen
// menu are open. Server state never lives here (frontend/CLAUDE.md).

import { create } from "zustand";

interface UiState {
  assistantOpen: boolean;
  menuOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  setMenuOpen: (open: boolean) => void;
}

export const useUi = create<UiState>()((set) => ({
  assistantOpen: false,
  menuOpen: false,
  setAssistantOpen: (assistantOpen) => set({ assistantOpen }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
}));
