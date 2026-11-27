"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import {
  CalendarDays, CalendarRange, Check, ChevronDown, CloudOff, ListChecks,
  ListTodo, Menu, Moon, Plus, RefreshCw, Search, Settings, Sun, UserRound,
  UsersRound, X, Monitor, LogOut,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useApp } from "@/components/providers/app-provider";
import { formatInNairobi } from "@/lib/dates";
import { ROLE_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/events", label: "Events", icon: CalendarRange },
  { href: "/planner", label: "Quarterly Planner", icon: ListChecks },
  { href: "/follow-ups", label: "Follow-ups", icon: ListTodo },
  { href: "/responsibilities", label: "Responsibilities", icon: UsersRound },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

function pageTitle(pathname: string): string {
  if (pathname.startsWith("/calendar/week")) return "Weekly Timetable";
  if (pathname.startsWith("/calendar/day")) return "Daily Timeline";
  if (pathname.startsWith("/calendar/year")) return "Annual Calendar";
  if (pathname.startsWith("/calendar/agenda")) return "Agenda";
  if (pathname.startsWith("/events/")) return "Event Details";
  const found = NAV.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  return found?.label ?? "Calendar";
}

function Brand({ decorative = false, onDark = false }: { decorative?: boolean; onDark?: boolean }) {
  return (
    <Link href="/calendar" className="group flex min-h-11 items-center gap-3 rounded-lg focus-visible:outline-offset-4">
      <BrandLogo size={44} className="h-11 w-11 shrink-0" priority decorative={decorative} onDark={onDark} />
      <span className="hidden min-w-0 sm:block">
        <span className="block text-[13px] font-bold uppercase leading-tight tracking-[0.13em] text-ink">PCMF Choir</span>
        <span className="block truncate text-[10px] font-medium uppercase tracking-[0.14em] text-faint">Calendar &amp; Events</span>
      </span>
    </Link>
  );
}

function SyncIndicator({ compact = false, align = "right", dropUp = false }: { compact?: boolean; align?: "left" | "right"; dropUp?: boolean }) {
  const { sync, online, refreshSync, toast, initialized } = useApp();
  const [open, setOpen] = useState(false);
  const label = !online
    ? "Offline"
    : sync.status === "local-only"
      ? "On this device"
      : sync.status === "syncing"
        ? "Syncing"
        : sync.status === "error"
          ? "Sync issue"
          : sync.pendingCount > 0
            ? `${sync.pendingCount} pending`
            : "Synced";
  const tone = !online || sync.status === "error" || sync.conflictCount > 0
    ? "text-critical"
    : sync.pendingCount > 0 || sync.status === "local-only"
      ? "text-caution-text"
      : "text-positive";
  const dotTone = !online || sync.status === "error" || sync.conflictCount > 0
    ? "bg-critical"
    : sync.pendingCount > 0 || sync.status === "local-only"
      ? "bg-caution"
      : "bg-positive";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={compact ? "btn-icon min-h-11 min-w-11" : "btn btn-ghost btn-sm gap-1.5 px-2"}
        aria-expanded={open}
        aria-label={`Sync status: ${label}. Open details`}
      >
        {compact ? (
          <span className={cn("block h-2.5 w-2.5 rounded-full ring-2 ring-surface", dotTone)} aria-hidden="true" />
        ) : (
          <>
            {!online ? <CloudOff size={15} aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" className={sync.status === "syncing" ? "animate-spin" : ""} />}
            <span className={cn("hidden text-xs font-semibold lg:inline", tone)}>{label}</span>
            <ChevronDown size={13} aria-hidden="true" className="hidden lg:inline" />
          </>
        )}
      </button>
      {open ? (
        <>
          <button type="button" className="fixed inset-0 z-20 cursor-default" aria-label="Close sync details" onClick={() => setOpen(false)} />
          <div
            className={cn(
              "z-30 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-4 shadow-modal",
              compact ? "fixed left-4 top-[7.5rem]" : cn("absolute", dropUp ? "bottom-full mb-2" : "top-11", align === "left" ? "-left-5" : "right-0"),
            )}
          >
            <p className="eyebrow">Synchronisation</p>
            <p className="mt-2 text-sm font-semibold text-ink">{label}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {!online
                ? "You are offline. New changes stay on this device until you reconnect."
                : sync.status === "local-only"
                  ? "Local device mode. Configure Supabase to share the calendar across devices."
                  : sync.lastError ?? (sync.pendingCount > 0 ? "Changes are queued for upload." : "Everything is up to date.")}
            </p>
            <dl className="mt-3 space-y-1 border-t border-line pt-3 text-xs text-muted">
              <div className="flex justify-between gap-3"><dt>Pending changes</dt><dd className="font-semibold text-ink">{initialized ? sync.pendingCount : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt>Conflicts</dt><dd className="font-semibold text-ink">{initialized ? sync.conflictCount : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt>Last successful sync</dt><dd className="font-semibold text-ink">{sync.lastSuccessfulSyncAt ? new Date(sync.lastSuccessfulSyncAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Never"}</dd></div>
            </dl>
            <button
              type="button"
              className="btn btn-secondary btn-sm mt-4 w-full"
              disabled={!online || sync.inProgress}
              onClick={() => {
                void import("@/lib/sync/engine")
                  .then(({ syncNow }) => syncNow())
                  .then((snapshot) => {
                    toast(snapshot.lastError ?? "Synchronisation checked", snapshot.lastError ? "error" : "success");
                    return refreshSync();
                  });
                setOpen(false);
              }}
            >
              <RefreshCw size={14} aria-hidden="true" /> Sync now
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function ThemeControl({ dropUp = false }: { dropUp?: boolean }) {
  const { settings, updateSettings } = useApp();
  const [open, setOpen] = useState(false);
  const options = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ] as const;
  const current = options.find((option) => option.value === settings.themeMode) ?? options[2];
  const Icon = current.icon;
  return (
    <div className="relative">
      <button type="button" className="btn-icon" aria-label={`Theme: ${current.label}. Change theme`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Icon size={18} aria-hidden="true" />
      </button>
      {open ? (
        <>
          <button type="button" className="fixed inset-0 z-20 cursor-default" aria-label="Close theme menu" onClick={() => setOpen(false)} />
          <div className={cn("absolute right-0 z-30 w-40 rounded-xl border border-line bg-surface p-1.5 shadow-modal", dropUp ? "bottom-full mb-2" : "top-11")}>
            {options.map((option) => {
              const OptionIcon = option.icon;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => { updateSettings({ themeMode: option.value }); setOpen(false); }}
                  className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm text-ink hover:bg-surface-muted"
                  aria-current={settings.themeMode === option.value}
                >
                  <OptionIcon size={15} aria-hidden="true" />
                  <span className="flex-1">{option.label}</span>
                  {settings.themeMode === option.value ? <Check size={14} aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}

function ProfileMenu({ compact = false, dropUp = false }: { compact?: boolean; dropUp?: boolean }) {
  const { session, signOut } = useApp();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <div className="relative">
      <button type="button" className="btn-icon" aria-label="Profile menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <UserRound size={18} aria-hidden="true" />
      </button>
      {open ? (
        <>
          <button type="button" className="fixed inset-0 z-20 cursor-default" aria-label="Close profile menu" onClick={() => setOpen(false)} />
          <div
            className={cn(
              "z-30 w-[min(15rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-4 shadow-modal",
              compact ? "fixed right-4 top-[7.5rem]" : cn("absolute right-0", dropUp ? "bottom-full mb-2" : "top-11"),
            )}
          >
            <p className="text-sm font-semibold text-ink">{session?.displayName ?? "Choir member"}</p>
            <p className="mt-0.5 text-xs text-muted">{session ? ROLE_LABELS[session.role] : "No active session"}</p>
            <p className="mt-0.5 text-[11px] text-faint">{session?.mode === "supabase" ? "Shared account" : "This device only"}</p>
            <div className="divider my-3" />
            <Link href="/settings" className="btn btn-ghost btn-sm w-full justify-start" onClick={() => setOpen(false)}>
              <Settings size={15} aria-hidden="true" /> Settings
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm mt-1 w-full justify-start"
              onClick={() => { setOpen(false); void signOut().then(() => router.replace("/welcome")); }}
            >
              <LogOut size={15} aria-hidden="true" /> Switch account
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { initialized, authLoading, session, permissions, openQuickAdd, resolvedTheme } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const drawerPanelRef = useRef<HTMLDivElement | null>(null);
  const drawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const drawerNav = [
    { href: "/settings", label: "Settings", icon: Settings },
    ...NAV.slice(0, 5),
    { href: "/events?focus=search", label: "Search events", icon: Search },
  ];

  useEffect(() => {
    if (initialized && !authLoading && !session) router.replace("/welcome");
  }, [initialized, authLoading, session, router]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => drawerCloseRef.current?.focus(), 30);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        return;
      }
      if (event.key !== "Tab" || !drawerPanelRef.current) return;
      const focusable = Array.from(
        drawerPanelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      drawerTriggerRef.current?.focus();
      drawerTriggerRef.current = null;
    };
  }, [drawerOpen]);

  const openDrawer = (event: MouseEvent<HTMLButtonElement>) => {
    drawerTriggerRef.current = event.currentTarget;
    setDrawerOpen(true);
  };

  const closeDrawer = (restoreFocus = true) => {
    if (!restoreFocus) drawerTriggerRef.current = null;
    setDrawerOpen(false);
  };

  if (!initialized || !session) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas">
        <div className="text-center">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden="true" />
          <p className="text-sm text-muted">Preparing your calendar…</p>
        </div>
      </div>
    );
  }

  const title = pageTitle(pathname);

  return (
    <div className="min-h-dvh bg-canvas">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[80] focus:min-h-11 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent">
        Skip to main content
      </a>

      <aside data-no-print className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
        <div className="px-2"><Brand onDark={resolvedTheme === "dark"} /></div>
        <p className="eyebrow mt-10 px-3">Workspace</p>
        <nav className="mt-3 space-y-1" aria-label="Main navigation">
          {NAV.map((item) => {
            const active = pathname === item.href || (item.href !== "/calendar" && pathname.startsWith(`${item.href}/`)) || (item.href === "/calendar" && pathname.startsWith("/calendar"));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                  active ? "bg-accent-soft text-accent-text" : "text-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-xl border border-line bg-surface-muted/60 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-caution-text">A year of worship</p>
          <p className="editorial-title mt-2 text-base leading-snug text-ink">Fellowship.<br />Service.</p>
          <p className="mt-2 text-[11px] leading-relaxed text-faint">PCEA Kariobangi South PCMF Choir</p>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <header data-no-print className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur-md">
          <div className="mx-auto flex h-[68px] max-w-[1600px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-9">
            <div className="lg:hidden"><Brand onDark={resolvedTheme === "dark"} /></div>
            <div className="hidden min-w-0 flex-1 lg:block">
              <p className="editorial-title truncate text-xl text-ink">{title}</p>
              <p className="text-[11px] font-medium text-faint">{formatInNairobi("EEEE, d MMMM yyyy")} · Africa/Nairobi</p>
            </div>
            <div className="flex-1 lg:hidden" />
            <div className="hidden items-center gap-1 sm:flex">
              <SyncIndicator />
              <ThemeControl />
              <Link href="/events?focus=search" className="btn-icon" aria-label="Search events"><Search size={18} aria-hidden="true" /></Link>
              <ProfileMenu />
            </div>
            <div className="flex items-center gap-1 sm:hidden">
              <SyncIndicator compact />
              <ProfileMenu compact />
            </div>
            {permissions.canManageEvents ? (
              <button type="button" className="btn btn-primary" aria-label="Add Event" onClick={() => openQuickAdd()}>
                <Plus size={17} aria-hidden="true" /><span className="hidden sm:inline">Add Event</span>
              </button>
            ) : null}
            <button type="button" className="btn-icon lg:hidden" aria-label="Open navigation menu" onClick={openDrawer}>
              <Menu size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="border-t border-line px-4 py-2 lg:hidden">
            <p className="truncate text-xs font-semibold text-ink">{title}</p>
            <p className="text-[11px] text-faint">{formatInNairobi("EEE d MMM yyyy")} · Africa/Nairobi</p>
          </div>
        </header>

        <main id="main-content" className="mx-auto max-w-[1600px] px-4 pb-28 pt-6 sm:px-6 lg:px-9 lg:pb-14">
          {children}
        </main>
      </div>

      <nav data-no-print className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden" aria-label="Mobile navigation">
        {[NAV[0]!, NAV[1]!, NAV[2]!, NAV[3]!].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              aria-current={active ? "page" : undefined}
              data-nav-active={active ? "true" : undefined}
              className={cn("relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold", active ? "text-accent-text" : "text-faint")}
            >
              <Icon size={19} aria-hidden="true" /><span>{item.label === "Quarterly Planner" ? "Planner" : item.label === "Follow-ups" ? "Tasks" : item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          aria-label="Open navigation menu"
          data-nav-active={drawerOpen ? "true" : undefined}
          className="relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold text-faint"
          onClick={openDrawer}
        >
          <Menu size={19} aria-hidden="true" /><span>More</span>
        </button>
      </nav>

      {drawerOpen ? (
        <div data-no-print className="fixed inset-0 z-50 lg:hidden">
          <div aria-hidden="true" tabIndex={-1} className="absolute inset-0 bg-overlay/50" onClick={() => closeDrawer()} />
          <div
            ref={drawerPanelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="absolute inset-y-0 right-0 flex w-[min(20rem,calc(100vw-1rem))] flex-col overflow-y-auto bg-surface p-5 shadow-modal"
          >
            <div className="flex items-center justify-between gap-2">
              <Brand decorative onDark={resolvedTheme === "dark"} />
              <button ref={drawerCloseRef} type="button" className="btn-icon" onClick={() => closeDrawer()} aria-label="Close navigation menu"><X size={19} aria-hidden="true" /></button>
            </div>
            <nav className="mt-8 space-y-1" aria-label="Mobile drawer navigation">
              {drawerNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || (!item.href.includes("?") && pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => closeDrawer(false)}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium",
                      active ? "bg-accent-soft text-accent-text" : "text-ink hover:bg-surface-muted",
                    )}
                  >
                    <Icon size={18} aria-hidden="true" /> {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-auto flex items-center gap-1 border-t border-line pt-4">
              <SyncIndicator align="left" dropUp /><ThemeControl dropUp /><ProfileMenu dropUp />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
