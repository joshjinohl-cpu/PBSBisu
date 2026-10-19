"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { appearanceRuntime } from "@/lib/appearance.mjs";
import { supabase } from "@/lib/supabase";

const AppearanceContext = createContext(null);
const runtime = appearanceRuntime();

export function AppearanceProvider({ children }) {
  const [appearance, setState] = useState(runtime.defaults);
  const [resolvedTheme, setResolvedTheme] = useState(null);
  const current = useRef(runtime.defaults);
  const revision = useRef(0);

  const commit = useCallback((value, explicit) => {
    const next = runtime.normalize(value);
    current.current = next;
    setState(next);
    setResolvedTheme(runtime.apply(next));
    runtime.write(next, explicit);
  }, []);

  const setAppearance = useCallback(value => {
    revision.current += 1;
    commit(typeof value === "function" ? value(current.current) : value, true);
  }, [commit]);

  useEffect(() => {
    let cancelled = false;
    const saved = runtime.read();
    const startedAt = revision.current;
    // Subscribe to browser state after hydration, keeping the server snapshot
    // stable. The bootstrap has already applied the visible theme.
    queueMicrotask(() => {
      if (!cancelled && revision.current === startedAt) commit(saved.appearance, saved.explicit);
    });
    // The existing shared database appearance remains the default, never a new
    // write path. A browser's explicit choice takes precedence over it.
    if (!saved.explicit) {
      supabase.from("settings").select("theme, accent_color, compact_mode").eq("id", 1).single()
        .then(({ data, error }) => {
          if (!cancelled && !error && data && revision.current === startedAt) {
            commit(data, false);
          }
        }).catch(() => {});
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystem = () => setResolvedTheme(runtime.apply(current.current));
    media.addEventListener("change", updateSystem);
    return () => { cancelled = true; media.removeEventListener("change", updateSystem); };
  }, [commit]);

  return <AppearanceContext.Provider value={{ appearance, setAppearance, resolvedTheme }}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const context = useContext(AppearanceContext);
  if (!context) throw new Error("useAppearance requires AppearanceProvider");
  return context;
}
