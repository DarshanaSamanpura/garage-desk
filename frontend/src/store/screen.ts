// The record the current page shows, for the Screen Assistant's description of the
// screen (shell/screen.ts). Set by a page while it is open; null elsewhere.

import { create } from "zustand";
import type { ScreenRecord } from "../types/screen";

interface ScreenState {
  record: ScreenRecord | null;
  setRecord: (record: ScreenRecord | null) => void;
}

export const useScreenState = create<ScreenState>()((set) => ({
  record: null,
  setRecord: (record) => set({ record }),
}));
