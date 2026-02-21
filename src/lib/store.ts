"use client";

import { create } from "zustand";
import type { Scan, ScanResult } from "./types";

interface ScanStore {
  currentScan: Scan | null;
  scans: Scan[];
  isPolling: boolean;

  setCurrentScan: (scan: Scan | null) => void;
  updateCurrentScan: (updates: Partial<Scan>) => void;
  setScans: (scans: Scan[]) => void;
  setIsPolling: (polling: boolean) => void;

  startPolling: (scanId: string) => void;
  stopPolling: () => void;
}

let pollInterval: ReturnType<typeof setInterval> | null = null;

export const useScanStore = create<ScanStore>((set, get) => ({
  currentScan: null,
  scans: [],
  isPolling: false,

  setCurrentScan: (scan) => set({ currentScan: scan }),
  updateCurrentScan: (updates) =>
    set((state) => ({
      currentScan: state.currentScan
        ? { ...state.currentScan, ...updates }
        : null,
    })),
  setScans: (scans) => set({ scans }),
  setIsPolling: (polling) => set({ isPolling: polling }),

  startPolling: (scanId: string) => {
    if (pollInterval) clearInterval(pollInterval);
    set({ isPolling: true });

    const poll = async () => {
      try {
        const res = await fetch(`/api/results/${scanId}`);
        if (!res.ok) return;
        const data = await res.json();

        set({ currentScan: deserializeScan(data) });

        if (data.status === "completed" || data.status === "failed") {
          get().stopPolling();
        }
      } catch {
        // Silently retry on next interval
      }
    };

    poll();
    pollInterval = setInterval(poll, 2000);
  },

  stopPolling: () => {
    if (pollInterval) {
      clearInterval(pollInterval);
      pollInterval = null;
    }
    set({ isPolling: false });
  },
}));

function deserializeScan(data: Record<string, unknown>): Scan {
  return {
    ...data,
    createdAt: new Date(data.createdAt as string),
    updatedAt: new Date(data.updatedAt as string),
  } as Scan;
}
