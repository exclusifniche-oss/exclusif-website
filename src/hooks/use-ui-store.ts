"use client";

import { create } from "zustand";

type Toast = { id: number; title: string; detail?: string };

type UiState = {
  bagOpen: boolean;
  searchOpen: boolean;
  menuOpen: boolean;
  toast: Toast | null;
  setBagOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setMenuOpen: (open: boolean) => void;
  notify: (title: string, detail?: string) => void;
  dismissToast: () => void;
};

let toastId = 0;

export const useUiStore = create<UiState>((set) => ({
  bagOpen: false,
  searchOpen: false,
  menuOpen: false,
  toast: null,
  setBagOpen: (bagOpen) => set({ bagOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  notify: (title, detail) => set({ toast: { id: ++toastId, title, detail } }),
  dismissToast: () => set({ toast: null }),
}));
