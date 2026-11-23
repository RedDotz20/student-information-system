import { useCallback, useSyncExternalStore } from "react";

export const accents = [
  { id: "blue", label: "Blue", hue: 262 },
  { id: "violet", label: "Violet", hue: 293 },
  { id: "rose", label: "Rose", hue: 10 },
  { id: "orange", label: "Orange", hue: 50 },
  { id: "green", label: "Green", hue: 150 },
  { id: "teal", label: "Teal", hue: 195 },
] as const;

export type AccentId = (typeof accents)[number]["id"];

const STORAGE_KEY = "accent";
const DEFAULT_ACCENT: AccentId = "blue";
const listeners = new Set<() => void>();

const isAccent = (v: unknown): v is AccentId => accents.some((a) => a.id === v);

function read(): AccentId {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isAccent(v) ? v : DEFAULT_ACCENT;
  } catch {
    return DEFAULT_ACCENT;
  }
}

export function applyAccent(id: AccentId) {
  document.documentElement.dataset.accent = id;
}

export function setAccent(id: AccentId) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Storage blocked: accent still applies for this page load.
  }
  applyAccent(id);
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export function useAccent() {
  const accent = useSyncExternalStore(subscribe, read, () => DEFAULT_ACCENT);
  return [accent, useCallback((id: AccentId) => setAccent(id), [])] as const;
}
