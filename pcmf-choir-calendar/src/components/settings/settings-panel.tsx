"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, LogOut, RefreshCw, Upload } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useConflicts } from "@/hooks/use-choir-data";
import { CategoryManager } from "@/components/settings/category-manager";
import { PageHeader } from "@/components/ui/page-header";
import { Field, SelectInput, TextInput } from "@/components/ui/field";
import { db } from "@/lib/offline/db";
import { exportLocalData, importLocalData } from "@/lib/offline/repository";
import { exportBackup } from "@/lib/export";
import { resolveConflict, syncNow } from "@/lib/sync/engine";
import { getSupabase } from "@/lib/supabase/client";
import { INITIAL_YEAR } from "@/lib/dates";
import { ROLE_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type {
  AuditEntry, ChoirEvent, EventCategory, FollowUpTask, Responsibility,
  Role, SyncConflict,
} from "@/types";

const ROLES: Role[] = ["choir_member", "event_coordinator", "calendar_admin", "super_admin"];

const EMPTY_LOCAL_DATA = {
  events: [] as ChoirEvent[],
  categories: [] as EventCategory[],
  followups: [] as FollowUpTask[],
  responsibilities: [] as Responsibility[],
};

const ACTION_LABELS: Record<string, string> = {
  save: "Saved",
  create: "Created",
  edit: "Edited",
  delete: "Deleted",
  "edit-occurrence": "Edited one occurrence",
  "delete-occurrence": "Deleted one occurrence",
  "edit-future": "Edited future occurrences",
  "delete-future": "Deleted future occurrences",
};

const ENTITY_LABELS: Record<string, string> = {
  event: "Event",
  category: "Category",
  "follow-up": "Follow-up",
  responsibility: "Responsibility",
};

interface ProfileRow {
  id: string;
  role: Role;
  display_name: string;
  updated_at: string;
}

interface ConflictRecord {
  title?: string;
  name?: string;
  startDate?: string;
  dueDate?: string;
  status?: string;
  visibility?: string;
  internalNotes?: string;
}

function recordSummary(value: unknown): string {
  const record = (value && typeof value === "object" ? value : {}) as ConflictRecord;
  const label = record.title || record.name || "record";
  const date = record.startDate || record.dueDate || "";
  const status = record.status ? ` · ${record.status}` : "";
  const privacy = record.visibility === "private" || record.internalNotes ? " · private details" : "";
  return `${label}${date ? ` · ${date}` : ""}${status}${privacy}`;
}

function conflictTitle(
  conflict: SyncConflict,
  data: typeof EMPTY_LOCAL_DATA,
): string {
  switch (conflict.entity) {
    case "events": {
      const event = data.events.find((item) => item.id === conflict.entityId);
      return event ? `${event.title} · ${event.startDate}` : recordSummary(conflict.local);
    }
    case "categories": {
      const category = data.categories.find((item) => item.id === conflict.entityId);
      return category ? `${category.name} · ${category.group}` : recordSummary(conflict.local);
    }
    case "followups": {
      const task = data.followups.find((item) => item.id === conflict.entityId);
      return task ? `${task.title}${task.dueDate ? ` · ${task.dueDate}` : ""}` : recordSummary(conflict.local);
    }
    case "responsibilities": {
      const task = data.responsibilities.find((item) => item.id === conflict.entityId);
      return task ? `${task.title}${task.dueDate ? ` · ${task.dueDate}` : ""}` : recordSummary(conflict.local);
    }
  }
}

function friendlyAction(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/-/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

function SectionHeading({ title, description, aside }: { title: string; description: string; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="editorial-title text-xl text-ink">{title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
      </div>
      {aside}
    </div>
  );
}

function AccountRow({
  profile,
  onOptimistic,
  onSaved,
  onSelfSaved,
  reauthRequired,
  toast,
}: {
  profile: ProfileRow;
  onOptimistic: (profile: ProfileRow) => void;
  onSaved: () => void;
  onSelfSaved?: (role: Role, displayName: string) => void;
  reauthRequired: boolean;
  toast: (message: string, kind?: "success" | "error" | "info") => void;
}) {
  const [role, setRole] = useState<Role>(profile.role);
  const [name, setName] = useState(profile.display_name);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setRole(profile.role);
    setName(profile.display_name);
  }, [profile.role, profile.display_name]);

  const save = async () => {
    if (saving) return;
    const supabase = getSupabase();
    if (!supabase) {
      toast("Shared account management is not configured", "error");
      return;
    }
    setSaving(true);
    setNotice("");
    const original = { ...profile };
    const displayName = name.trim() || profile.display_name;
    onOptimistic({ ...profile, role, display_name: displayName, updated_at: new Date().toISOString() });
    try {
      const { error } = await supabase.rpc("set_profile_role", {
        p_user: profile.id,
        p_role: role,
        p_name: displayName,
      });
      if (error) throw error;
      onSaved();
      if (onSelfSaved) {
                        onSelfSaved(role, displayName);
        if (reauthRequired) setNotice("Saved. Sign out and back in to refresh your permissions.");
      }
      toast("Account updated", "success");
    } catch (error) {
      onOptimistic(original);
      toast(error instanceof Error ? error.message : "The account could not be updated", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="grid gap-3 border-b border-line px-5 py-4 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_11rem_minmax(0,1fr)_auto] sm:items-center">
      <span className="truncate text-xs text-faint" title={profile.id}>{profile.id}</span>
      <SelectInput
        aria-label={`Role for ${profile.display_name}`}
        className="h-11 min-h-11 py-1 text-xs"
        value={role}
        onChange={(change) => setRole(change.target.value as Role)}
      >
        {ROLES.map((item) => <option key={item} value={item}>{ROLE_LABELS[item]}</option>)}
      </SelectInput>
      <TextInput
        aria-label={`Display name for ${profile.display_name}`}
        className="h-11 min-h-11 py-1 text-xs"
        value={name}
        onChange={(change) => setName(change.target.value)}
      />
      <button type="button" className="btn btn-secondary btn-sm" disabled={saving} onClick={() => void save()}>
        {saving ? "Saving…" : "Save"}
      </button>
      <span className="text-[11px] text-faint sm:col-span-4">
        Updated {new Date(profile.updated_at).toLocaleString()}
      </span>
      {notice ? <span className="text-[11px] text-caution-text sm:col-span-4" role="status">{notice}</span> : null}
    </li>
  );
}

export function SettingsPanel() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const {
    settings, updateSettings, reloadLocalPreferences, session, setLocalSession, signOut, sync, refreshSync,
    supabaseConfigured, permissions, online, toast,
  } = useApp();
  const conflicts = useConflicts();
  const localData = useLiveQuery(async () => ({
    events: await db.events.toArray(),
    categories: await db.categories.toArray(),
    followups: await db.followups.toArray(),
    responsibilities: await db.responsibilities.toArray(),
  }), [], EMPTY_LOCAL_DATA);
  const audit = useLiveQuery(
    () => db.audit.orderBy("at").reverse().limit(50).toArray(),
    [], [] as AuditEntry[],
  );
  const [resolutions, setResolutions] = useState<Record<string, "keep_local" | "keep_remote">>({});
  const [busy, setBusy] = useState(false);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [profilesLoading, setProfilesLoading] = useState(false);

  const openConflicts = conflicts.filter((conflict) => !conflict.resolvedAt);
  const privateCount = localData.events.filter(
    (event) => event.visibility === "private" || Boolean(event.internalNotes.trim()),
  ).length;

  const syncSummary = !online || sync.status === "offline"
    ? { label: "Offline", className: "bg-caution-soft text-caution-text" }
    : sync.status === "error" || openConflicts.length > 0
      ? { label: "Needs attention", className: "bg-critical-soft text-critical" }
      : sync.status === "syncing"
        ? { label: "Syncing", className: "bg-accent-soft text-accent-text" }
        : sync.status === "local-only"
          ? { label: "Local device only", className: "bg-surface-subtle text-muted" }
          : sync.pendingCount > 0
            ? { label: "Waiting to sync", className: "bg-caution-soft text-caution-text" }
            : { label: "Up to date", className: "bg-positive-soft text-positive" };

  const loadProfiles = useCallback(async () => {
    const client = getSupabase();
    if (!client) return;
    setProfilesLoading(true);
    try {
      const { data, error } = await client
        .from("profiles")
        .select("id, role, display_name, updated_at")
        .order("display_name");
      if (error) throw error;
      setProfiles((data ?? []) as ProfileRow[]);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Accounts could not be loaded", "error");
    } finally {
      setProfilesLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (permissions.canManageAccounts && supabaseConfigured) void loadProfiles();
  }, [permissions.canManageAccounts, supabaseConfigured, loadProfiles]);

  const runSync = async () => {
    setBusy(true);
    try {
      const snapshot = await syncNow();
      toast(
        snapshot.status === "error"
          ? snapshot.lastError ?? "Sync failed"
          : snapshot.lastError ?? `Synchronisation: ${snapshot.status}`,
        snapshot.status === "error" ? "error" : "info",
      );
      await refreshSync();
    } catch {
      toast("Synchronisation could not be completed", "error");
    } finally {
      setBusy(false);
    }
  };

  const exportData = async () => {
    if (privateCount > 0 && !window.confirm(
      `This backup includes ${privateCount} private event(s) or internal note(s). Anyone with the file can read them. Download anyway?`,
    )) return;
    try {
      exportBackup(await exportLocalData());
      toast("Backup downloaded", "success");
    } catch {
      toast("The backup could not be created", "error");
    }
  };

  const importData = async (file: File) => {
    if (!window.confirm("Restore this backup? Current local data and pending changes will be replaced.")) return;
    try {
      await importLocalData(await file.text());
      reloadLocalPreferences();
      toast("Backup restored on this device", "success");
      await refreshSync();
    } catch {
      toast("This file is not a valid PCMF Choir backup", "error");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const resolve = async (id: string) => {
    try {
      await resolveConflict(id, resolutions[id] ?? "keep_remote");
      toast("Conflict resolved", "success");
      await refreshSync();
    } catch {
      toast("The conflict could not be resolved", "error");
    }
  };

  const switchRole = (role: Role) => {
    if (role !== "choir_member" && !window.confirm(
      `Switch the local demo role to ${ROLE_LABELS[role]}? This changes what you can edit on this device.`,
    )) return;
    setLocalSession(role, ROLE_LABELS[role]);
    toast(`Now using ${ROLE_LABELS[role]} permissions`, "success");
  };

  return (
    <>
      <PageHeader
        eyebrow="Workspace preferences"
        title="Settings"
        description="Personalise the calendar, manage its categories, and keep a safe copy of the choir's data on this device."
      />

      <div className="space-y-5">
        {permissions.canManageSettings ? (
          <section className="panel p-5 sm:p-7">
            <SectionHeading
              title="Appearance & defaults"
              description="These preferences are stored on this device."
            />
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Theme" htmlFor="settings-theme">
                <SelectInput id="settings-theme" value={settings.themeMode} onChange={(change) => updateSettings({ themeMode: change.target.value as "light" | "dark" | "system" })}>
                  <option value="system">Follow system</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </SelectInput>
              </Field>
              <Field label="Opening year" htmlFor="settings-year">
                <SelectInput id="settings-year" value={settings.initialYear} onChange={(change) => updateSettings({ initialYear: Number(change.target.value) })}>
                  {Array.from(new Set([
                    ...Array.from({ length: 21 }, (_, index) => INITIAL_YEAR - 5 + index),
                    settings.initialYear,
                  ])).sort((a, b) => a - b).map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Date format" htmlFor="settings-date-format">
                <SelectInput id="settings-date-format" value={settings.dateFormat} onChange={(change) => updateSettings({ dateFormat: change.target.value as "dd MMM yyyy" | "MMM d, yyyy" | "yyyy-MM-dd" })}>
                  <option value="dd MMM yyyy">24 September 2027</option>
                  <option value="MMM d, yyyy">Sep 24, 2027</option>
                  <option value="yyyy-MM-dd">2027-09-24</option>
                </SelectInput>
              </Field>
              <Field label="Time format" htmlFor="settings-time-format">
                <SelectInput id="settings-time-format" value={settings.timeFormat} onChange={(change) => updateSettings({ timeFormat: change.target.value as "24h" | "12h" })}>
                  <option value="24h">24 hour</option>
                  <option value="12h">12 hour</option>
                </SelectInput>
              </Field>
            </div>
            <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 rounded-xl border border-line bg-surface-subtle px-4 py-3 text-xs">
              <div className="flex gap-2"><dt className="text-muted">Week starts</dt><dd className="font-semibold text-ink">{settings.weekStart === 1 ? "Monday" : String(settings.weekStart)}</dd></div>
              <div className="flex gap-2"><dt className="text-muted">Timezone</dt><dd className="font-semibold text-ink">{settings.timezone}</dd></div>
            </dl>
          </section>
        ) : (
          <section className="panel p-5 sm:p-7">
            <SectionHeading
              title="Read-only preferences"
              description="Your role can view the workspace but cannot change appearance defaults or synchronisation options. An administrator with settings access can update them."
            />
          </section>
        )}

        <section className="panel p-5 sm:p-7">
          <SectionHeading
            title="Session & access"
            description={session
              ? `Signed in as ${session.displayName} (${ROLE_LABELS[session.role]}) · ${session.mode === "supabase" ? "Shared account" : "Local demo session"}`
              : "No active session."}
            aside={session ? <span className="chip bg-accent-soft text-accent-text">{ROLE_LABELS[session.role]}</span> : undefined}
          />
          <div className="mt-5 rounded-xl border border-line bg-surface-subtle p-4">
            <h3 className="text-sm font-semibold text-ink">Local demo role</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">Switching roles here only changes this device&apos;s permissions; it is not a shared account.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {session?.mode === "local" ? ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  className={cn("btn btn-sm min-h-11", session.role === role ? "bg-accent text-on-accent hover:bg-accent-hover" : "btn-secondary")}
                  aria-pressed={session.role === role}
                  onClick={() => switchRole(role)}
                >
                  {ROLE_LABELS[role]}
                </button>
              )) : null}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => { void signOut().then(() => router.replace("/welcome")); }}
            >
              <LogOut size={15} aria-hidden="true" /> Switch account
            </button>
            {supabaseConfigured && session?.mode !== "supabase" ? (
              <Link href="/signin" className="btn btn-secondary btn-sm">Sign in to shared calendar</Link>
            ) : null}
          </div>
        </section>

        {permissions.canManageAccounts ? (
          <section className="panel overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <SectionHeading
                title="Accounts"
                description="Shared accounts loaded from Supabase. Role changes take effect on the next sync."
                aside={profilesLoading ? <span className="chip bg-accent-soft text-accent-text">Loading</span> : undefined}
              />
            </div>
            {profilesLoading && profiles.length === 0 ? (
              <p className="p-5 text-sm text-muted">Loading accounts…</p>
            ) : profiles.length === 0 ? (
              <p className="p-5 text-sm text-muted">No shared accounts yet.</p>
            ) : (
              <ul>
                {profiles.map((profile) => {
                  const isSelf = session?.mode === "supabase"
                    ? profile.id === session?.userId
                    : Boolean(session) && (profile.id === session?.userId || profile.display_name === session?.displayName);
                  return (
                    <AccountRow
                      key={profile.id}
                      profile={profile}
                      toast={toast}
                      reauthRequired={isSelf && session?.mode === "supabase"}
                      onSelfSaved={isSelf ? (role, displayName) => {
                        if (session?.mode === "local") setLocalSession(role, displayName);
                      } : undefined}
                      onSaved={() => void loadProfiles()}
                      onOptimistic={(next) => setProfiles((current) => current.map((item) => item.id === next.id ? next : item))}
                    />
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}

        <CategoryManager />

        {permissions.canManageSettings ? (
          <section className="panel p-5 sm:p-7">
            <SectionHeading
              title="Data & synchronisation"
              description="Keep a portable backup, or share changes through Supabase when it is configured."
              aside={<span className={cn("chip", syncSummary.className)}>{syncSummary.label}</span>}
            />
            <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-line bg-surface-subtle p-3">
                <dt className="text-xs text-muted">Status</dt>
                <dd className="mt-1 text-sm font-semibold capitalize text-ink">{sync.status}</dd>
              </div>
              <div className="rounded-xl border border-line bg-surface-subtle p-3">
                <dt className="text-xs text-muted">Pending changes</dt>
                <dd className="mt-1 text-sm font-semibold text-ink">{sync.pendingCount}</dd>
              </div>
              <div className="rounded-xl border border-line bg-surface-subtle p-3">
                <dt className="text-xs text-muted">Open conflicts</dt>
                <dd className="mt-1 text-sm font-semibold text-ink">{openConflicts.length}</dd>
              </div>
              <div className="rounded-xl border border-line bg-surface-subtle p-3">
                <dt className="text-xs text-muted">Last successful sync</dt>
                <dd className="mt-1 text-sm font-semibold text-ink">{sync.lastSuccessfulSyncAt ? new Date(sync.lastSuccessfulSyncAt).toLocaleString() : "Never"}</dd>
              </div>
            </dl>
            {sync.lastError ? (
              <p className="mt-3 rounded-xl border border-line bg-caution-soft p-3 text-xs font-medium text-caution-text" role="status">{sync.lastError}</p>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void runSync()}><RefreshCw size={15} aria-hidden="true" /> {busy ? "Syncing…" : "Sync now"}</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void exportData()}><Download size={15} aria-hidden="true" /> Download backup</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={15} aria-hidden="true" /> Restore backup</button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="sr-only"
                aria-label="Restore backup file"
                onChange={(change) => {
                  const file = change.target.files?.[0];
                  if (file) {
                    change.target.value = "";
                    void importData(file);
                  }
                }}
              />
            </div>
            {privateCount > 0 ? (
              <p className="mt-3 rounded-xl border border-line bg-note p-3 text-xs font-medium text-caution-text">
                This device has {privateCount} private event(s) or internal note(s). Backups include them in plain text; share the file carefully.
              </p>
            ) : null}

            {openConflicts.length > 0 ? (
              <div className="mt-6 border-t border-line pt-5">
                <SectionHeading
                  title="Resolve conflicts"
                  description="Choose which version to keep for each record, then resolve it."
                  aside={<span className="chip bg-critical-soft text-critical">{openConflicts.length}</span>}
                />
                <ul className="mt-3 space-y-3">
                  {openConflicts.map((conflict) => (
                    <li key={conflict.id} className="rounded-xl border border-line bg-surface p-4">
                      <p className="text-sm font-semibold text-ink">{conflictTitle(conflict, localData)}</p>
                      <p className="mt-1 text-[11px] text-faint">{conflict.entity} · Detected {new Date(conflict.detectedAt).toLocaleString()}</p>
                      <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                        <div className="rounded-lg border border-line bg-surface-subtle p-2.5">
                          <dt className="font-semibold text-ink">This device</dt>
                          <dd className="mt-0.5 break-words text-muted">{recordSummary(conflict.local)}</dd>
                        </div>
                        <div className="rounded-lg border border-line bg-surface-subtle p-2.5">
                          <dt className="font-semibold text-ink">Shared version</dt>
                          <dd className="mt-0.5 break-words text-muted">{recordSummary(conflict.remote)}</dd>
                        </div>
                      </dl>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <SelectInput
                          aria-label="Conflict resolution"
                          className="h-11 min-h-11 w-auto py-1 text-xs"
                          value={resolutions[conflict.id] ?? "keep_remote"}
                          onChange={(change) => setResolutions((current) => ({ ...current, [conflict.id]: change.target.value as "keep_local" | "keep_remote" }))}
                        >
                          <option value="keep_remote">Keep shared version</option>
                          <option value="keep_local">Keep this device&apos;s version</option>
                        </SelectInput>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void resolve(conflict.id)}>Resolve</button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        ) : null}

        {permissions.canViewAudit ? (
          <section className="panel overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <SectionHeading
                title="Audit trail"
                description="The latest 50 changes recorded on this device."
              />
            </div>
            {audit.length === 0 ? (
              <p className="p-5 text-sm text-muted">No changes recorded yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {audit.map((entry) => (
                  <li key={entry.id} className="flex flex-col gap-2 px-5 py-3 text-xs sm:grid sm:grid-cols-[10rem_11rem_1fr_auto] sm:items-center sm:gap-4">
                    <span className="text-faint">{new Date(entry.at).toLocaleString()}</span>
                    <span className="chip justify-self-start bg-surface-subtle text-ink">{friendlyAction(entry.action)}</span>
                    <span className="text-muted">{ENTITY_LABELS[entry.entity] ?? entry.entity}</span>
                    <span className="min-w-0 truncate text-faint sm:text-right">{entry.actor}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>
    </>
  );
}
