"use client";
import { useCallback, useSyncExternalStore } from "react";

const cache = new Map<string, { raw: string | null; value: unknown }>();
const EVT = "local-store";
export function readLocal<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage blocked */ }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value: unknown = fallback;
  try { if (raw) value = JSON.parse(raw); } catch { /* damaged value */ }
  cache.set(key, { raw, value });
  return value as T;
}
export function writeLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(EVT));
}
const subscribe = (fn: () => void) => {
  window.addEventListener(EVT, fn); window.addEventListener("storage", fn);
  return () => { window.removeEventListener(EVT, fn); window.removeEventListener("storage", fn); };
};
/** localStorage as React state. `fallback` must be a stable reference. */
export function useLocal<T>(key: string, fallback: T): [T, (v: T) => void] {
  const value = useSyncExternalStore(subscribe, () => readLocal(key, fallback), () => fallback);
  return [value, useCallback((v: T) => writeLocal(key, v), [key])];
}
