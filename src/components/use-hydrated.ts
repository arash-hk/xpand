"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
/** false during SSR and before hydration, true once React has taken over the page. */
export const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);
