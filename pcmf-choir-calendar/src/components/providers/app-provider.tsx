"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DISPLAY_TIMEZONE, INITIAL_YEAR } from "@/lib/dates";
import { permissionsFor, ROLE_LABELS } from "@/lib/permissions";
import { initializeLocalData } from "@/lib/offline/repository";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import type { SyncStateSnapshot } from "@/lib/sync/engine";
import { newId } from "@/lib/utils";
import type { AppSettings, LocalSession, PermissionSet, Role } from "@/types";

export interface Toast {
  id: string;
  message: string;
  kind: "success" | "error" | "info";
}

export interface SignInError extends Error {
  code?: string;
}

interface AppContextValue {
  initialized: boolean;
  authLoading: boolean;
  session: LocalSession | null;
  setLocalSession: (role: Role, displayName: string) => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  permissions: PermissionSet;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  reloadLocalPreferences: () => void;
  resolvedTheme: "light" | "dark";
  online: boolean;
  sync: SyncStateSnapshot;
  refreshSync: () => Promise<void>;
  toasts: Toast[];
  toast: (message: string, kind?: Toast["kind"]) => void;
  dismissToast: (id: string) => void;
  quickAdd: { open: boolean; date: string | null };
  openQuickAdd: (date?: string) => void;
  closeQuickAdd: () => void;
  supabaseConfigured: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  themeMode: "system",
  initialYear: INITIAL_YEAR,
  dateFormat: "dd MMM yyyy",
  timeFormat: "24h",
  weekStart: 1,
  timezone: "Africa/Nairobi",
};

const THEME_MODES: AppSettings["themeMode"][] = ["light", "dark", "system"];
const DATE_FORMATS: AppSettings["dateFormat"][] = ["dd MMM yyyy", "MMM d, yyyy", "yyyy-MM-dd"];
const TIME_FORMATS: AppSettings["timeFormat"][] = ["24h", "12h"];
const ROLES: Role[] = ["choir_member", "event_coordinator", "calendar_admin", "super_admin"];

const SESSION_KEY = "pcmf-session";
const SETTINGS_KEY = "pcmf-settings";

const AppContext = createContext<AppContextValue | null>(null);

export function sanitizeSettings(value: unknown): AppSettings {
  const raw = (value && typeof value === "object" ? value : {}) as Partial<AppSettings>;
  const year = Number(raw.initialYear);
  return {
    themeMode: THEME_MODES.includes(raw.themeMode as AppSettings["themeMode"])
      ? raw.themeMode as AppSettings["themeMode"]
      : DEFAULT_SETTINGS.themeMode,
    initialYear: Number.isFinite(year)
      ? Math.min(2200, Math.max(1900, Math.trunc(year)))
      : DEFAULT_SETTINGS.initialYear,
    dateFormat: DATE_FORMATS.includes(raw.dateFormat as AppSettings["dateFormat"])
      ? raw.dateFormat as AppSettings["dateFormat"]
      : DEFAULT_SETTINGS.dateFormat,
    timeFormat: TIME_FORMATS.includes(raw.timeFormat as AppSettings["timeFormat"])
      ? raw.timeFormat as AppSettings["timeFormat"]
      : DEFAULT_SETTINGS.timeFormat,
    weekStart: DEFAULT_SETTINGS.weekStart,
    timezone: DISPLAY_TIMEZONE,
  };
}

function readStoredSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    return raw ? sanitizeSettings(JSON.parse(raw)) : DEFAULT_SETTINGS;
  } catch {
    window.localStorage.removeItem(SETTINGS_KEY);
    return DEFAULT_SETTINGS;
  }
}

function readStoredSession(): LocalSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalSession>;
    if (!parsed.role || !ROLES.includes(parsed.role)) {
      window.localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return {
      role: parsed.role,
      displayName: typeof parsed.displayName === "string" ? parsed.displayName : ROLE_LABELS[parsed.role],
      email: typeof parsed.email === "string" ? parsed.email : "",
      userId: typeof parsed.userId === "string" ? parsed.userId : undefined,
      mode: parsed.mode === "supabase" ? "supabase" : "local",
      permissionSnapshotAt: typeof parsed.permissionSnapshotAt === "string"
        ? parsed.permissionSnapshotAt
        : new Date().toISOString(),
    };
  } catch {
    window.localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

function authError(error: unknown, fallbackMessage: string, fallbackCode: string): SignInError {
  const source = error as { message?: string; code?: string } | null;
  const result = new Error(source?.message || fallbackMessage) as SignInError;
  result.code = source?.code || fallbackCode;
  return result;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = pathname === "/welcome" || pathname === "/signin";
  const [initialized, setInitialized] = useState(false);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [session, setSession] = useState<LocalSession | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [systemDark, setSystemDark] = useState(false);
  const [online, setOnline] = useState(true);
  const [sync, setSync] = useState<SyncStateSnapshot>({
    status: "idle", lastSyncAt: null, lastSuccessfulSyncAt: null,
    lastError: null, pendingCount: 0, conflictCount: 0, inProgress: false,
  });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [quickAdd, setQuickAdd] = useState<{ open: boolean; date: string | null }>({ open: false, date: null });

  useEffect(() => {
    setSettings(readStoredSettings());
    setSession(readStoredSession());
  }, []);

  const toast = useCallback((message: string, kind: Toast["kind"] = "info") => {
    const id = newId();
    setToasts((current) => [...current, { id, message, kind }]);
    if (kind === "error") return;
    window.setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 4800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const reloadLocalPreferences = useCallback(() => {
    setSettings(readStoredSettings());
    setSession(readStoredSession());
  }, []);

  const refreshSync = useCallback(async () => {
    try {
      const { readSyncState } = await import("@/lib/sync/engine");
      setSync(await readSyncState());
    } catch {
      setSync((current) => ({ ...current, inProgress: false }));
      toast("Sync status could not be loaded", "error");
    }
  }, [toast]);

  const runSync = useCallback(() => {
    void import("@/lib/sync/engine")
      .then(({ syncNow }) => syncNow())
      .then(setSync)
      .catch(() => {
        setSync((current) => ({
          ...current,
          inProgress: false,
          status: current.status === "syncing" ? "error" : current.status,
        }));
        toast("Synchronisation could not be completed", "error");
      });
  }, [toast]);

  const loadProfile = useCallback(async (
    client: SupabaseClient,
    user: { id: string; email?: string },
  ): Promise<void> => {
    const { data: profile, error } = await client
      .from("profiles")
      .select("role, display_name")
      .eq("id", user.id)
      .maybeSingle();
    if (error) throw error;
    const role = ROLES.includes(profile?.role as Role) ? profile?.role as Role : "choir_member";
    const next: LocalSession = {
      role,
      displayName: String(profile?.display_name ?? user.email?.split("@")[0] ?? "Choir member"),
      email: user.email ?? "",
      userId: user.id,
      mode: "supabase",
      permissionSnapshotAt: new Date().toISOString(),
    };
    setSession(next);
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<void> => {
    const client = getSupabase();
    if (!client) {
      throw authError(null, "Shared sign-in is not configured for this installation.", "not_configured");
    }
    setAuthLoading(true);
    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.user) throw new Error("Sign-in did not return a user");
      await loadProfile(client, data.user);
    } catch (error) {
      throw authError(error, "Sign-in failed. Check your details and try again.", "sign_in_failed");
    } finally {
      setAuthLoading(false);
    }
  }, [loadProfile]);

  const signOut = useCallback(async (): Promise<void> => {
    try {
      if (session?.mode === "supabase") await getSupabase()?.auth.signOut();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not sign out of the shared calendar", "error");
    } finally {
      window.localStorage.removeItem(SESSION_KEY);
      setSession(null);
      setAuthLoading(false);
    }
  }, [session, toast]);

  const setLocalSession = useCallback((role: Role, displayName: string): void => {
    const next: LocalSession = {
      role,
      displayName: displayName || ROLE_LABELS[role],
      email: "",
      mode: "local",
      permissionSnapshotAt: new Date().toISOString(),
    };
    setSession(next);
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  }, []);

  const clearStaleSupabaseSession = useCallback(() => {
    if (readStoredSession()?.mode !== "supabase") return;
    setLocalSession("choir_member", ROLE_LABELS.choir_member);
  }, [setLocalSession]);

  const updateSettings = useCallback((patch: Partial<AppSettings>): void => {
    setSettings((current) => sanitizeSettings({ ...current, ...patch }));
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      if (window.location.pathname === "/welcome" || window.location.pathname === "/signin") {
        setOnline(navigator.onLine);
        setSystemDark(window.matchMedia("(prefers-color-scheme: dark)").matches);
        if (active) setInitialized(true);
        return;
      }
      try {
        await initializeLocalData();
      } catch {
        toast("Local storage is unavailable in this browser", "error");
      }
      setOnline(navigator.onLine);
      setSystemDark(window.matchMedia("(prefers-color-scheme: dark)").matches);
      try {
        await refreshSync();
      } catch {
        toast("Sync status could not be loaded", "error");
        setSync((current) => ({ ...current, inProgress: false }));
      }
      if (active) setInitialized(true);
    }
    void load().catch(() => {
      if (active) setInitialized(true);
    });
    return () => { active = false; };
  }, [isAuthPage, refreshSync, toast]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);

  const resolvedTheme = settings.themeMode === "system" ? (systemDark ? "dark" : "light") : settings.themeMode;

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    const content = resolvedTheme === "dark" ? "#151820" : "#2B2233";
    const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
    if (metas.length === 0) {
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.content = content;
      document.head.appendChild(meta);
      return;
    }
    metas.forEach((meta) => { meta.content = content; });
  }, [resolvedTheme]);

  useEffect(() => {
    if (!initialized) return;
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      window.localStorage.removeItem(SETTINGS_KEY);
    }
  }, [initialized, settings]);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      if (!isAuthPage) runSync();
    };
    const goOffline = () => {
      setOnline(false);
      if (!isAuthPage) void refreshSync();
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [isAuthPage, refreshSync, runSync]);

  useEffect(() => {
    if (isAuthPage || !initialized || !session || !online) return;
    runSync();
    const timer = window.setInterval(runSync, 120_000);
    return () => window.clearInterval(timer);
  }, [isAuthPage, initialized, session, online, runSync]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      clearStaleSupabaseSession();
      setAuthLoading(false);
      return;
    }
    const client = getSupabase();
    if (!client) {
      clearStaleSupabaseSession();
      setAuthLoading(false);
      return;
    }

    void client.auth.getSession()
      .then(async ({ data, error }) => {
        if (error) throw error;
        if (data.session?.user) await loadProfile(client, data.session.user);
        else clearStaleSupabaseSession();
      })
      .catch((error) => {
        toast(error instanceof Error ? error.message : "Could not load your shared profile", "error");
      })
      .finally(() => setAuthLoading(false));

    const { data: listener } = client.auth.onAuthStateChange((event, authSession) => {
      if (authSession?.user) {
        void loadProfile(client, authSession.user)
          .then(() => (isAuthPage ? undefined : refreshSync()))
          .catch((error) => {
            toast(error instanceof Error ? error.message : "Could not load your shared profile", "error");
          });
        return;
      }
      clearStaleSupabaseSession();
      if (event === "SIGNED_OUT") {
        window.localStorage.removeItem(SESSION_KEY);
        setSession(null);
        setAuthLoading(false);
        if (!isAuthPage) void refreshSync();
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [clearStaleSupabaseSession, isAuthPage, loadProfile, refreshSync, toast]);

  const value = useMemo<AppContextValue>(() => ({
    initialized,
    authLoading,
    session,
    setLocalSession,
    signIn,
    signOut,
    permissions: permissionsFor(session?.role ?? "choir_member"),
    settings,
    updateSettings,
    reloadLocalPreferences,
    resolvedTheme,
    online,
    sync,
    refreshSync,
    toasts,
    toast,
    dismissToast,
    quickAdd,
    openQuickAdd: (date?: string) => setQuickAdd({ open: true, date: date ?? null }),
    closeQuickAdd: () => setQuickAdd({ open: false, date: null }),
    supabaseConfigured: isSupabaseConfigured,
  }), [
    initialized, authLoading, session, setLocalSession, signIn, signOut, settings,
    updateSettings, reloadLocalPreferences, resolvedTheme, online, sync, refreshSync, toasts, toast,
    dismissToast, quickAdd,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
