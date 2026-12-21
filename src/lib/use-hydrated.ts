"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const ready = () => true;
const server = () => false;

// Keep JS-only controls inert until their event handlers are attached.
export function useHydrated() {
  return useSyncExternalStore(subscribe, ready, server);
}
