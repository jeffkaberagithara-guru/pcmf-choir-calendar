"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, CalendarDays, Eye, ListTodo, LockKeyhole,
  Music2, ShieldCheck, type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useApp } from "@/components/providers/app-provider";
import { ROLE_LABELS } from "@/lib/permissions";
import type { Role } from "@/types";

const ROLE_CARDS: { role: Role; icon: LucideIcon; description: string }[] = [
  {
    role: "choir_member",
    icon: Eye,
    description: "Browse the calendar and event details. Read-only, with no editing controls.",
  },
  {
    role: "event_coordinator",
    icon: ListTodo,
    description: "Manage follow-ups and view private event details on this device.",
  },
  {
    role: "calendar_admin",
    icon: CalendarDays,
    description: "Manage events, categories, responsibilities and follow-ups on this device.",
  },
  {
    role: "super_admin",
    icon: ShieldCheck,
    description: "Full local demo access, including settings, accounts and the audit trail.",
  },
];

export default function WelcomePage() {
  const router = useRouter();
  const { setLocalSession, supabaseConfigured } = useApp();

  const choose = (role: Role) => {
    setLocalSession(role, ROLE_LABELS[role]);
    router.push("/calendar");
  };

  return (
    <main className="grid min-h-dvh bg-canvas lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-surface-inverse px-6 py-10 text-on-inverse sm:px-12 lg:px-16 lg:py-14">
        <div className="pointer-events-none absolute -right-28 -top-28 h-96 w-96 rounded-full border border-on-inverse/10" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full border border-on-inverse/10" aria-hidden="true" />
        <div className="relative flex items-center gap-3">
          <BrandLogo size={48} className="h-12 w-12" priority />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-on-inverse">PCMF Choir</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-on-inverse/60">Calendar &amp; Events</p>
          </div>
        </div>
        <div className="relative my-16 max-w-xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-on-inverse/70">PCEA Kariobangi South</p>
          <h1 className="editorial-title mt-6 text-[34px] leading-[1.06] sm:text-[58px] lg:text-[64px]">
            A Year of Worship.<br />Fellowship. Service.
          </h1>
          <p className="mt-7 max-w-md text-base leading-relaxed text-on-inverse/75">
            One calm, dependable place for the choir&apos;s annual programme — beautifully organised, available offline, and simple for everyone to use.
          </p>
        </div>
        <div className="relative flex items-center gap-3 text-xs text-on-inverse/60">
          <Music2 size={15} aria-hidden="true" />
          <span>PCEA Kariobangi South · PCMF Choir</span>
        </div>
      </section>

      <section className="flex items-center justify-center bg-canvas px-6 py-12 sm:px-12">
        <div className="w-full max-w-md">
          <p className="eyebrow">Get started</p>
          <h2 className="editorial-title mt-3 text-3xl text-ink">Choose how to continue</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Each option starts a local demo role with its own permissions. You can switch roles at any time from Settings.
          </p>

          <div className="mt-8 space-y-3">
            {ROLE_CARDS.map(({ role, icon: Icon, description }) => (
              <button
                key={role}
                type="button"
                onClick={() => choose(role)}
                className="group flex w-full items-start gap-4 rounded-xl border border-line bg-surface p-5 text-left shadow-panel transition-colors hover:border-line-strong hover:bg-surface-muted"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                    Continue as {ROLE_LABELS[role]}
                    <ArrowRight size={15} className="text-faint transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">{description}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="mt-8 rounded-xl border border-line bg-note p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-ink"><LockKeyhole size={14} aria-hidden="true" /> About this device session</p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              These options create a local demo role and permission snapshot only — they do not authenticate a new user. Shared accounts and synchronisation require Supabase to be configured. After you continue, open Guide in the navigation for a full walkthrough.
            </p>
            {supabaseConfigured ? (
              <Link href="/signin" className="btn btn-secondary btn-sm mt-4">Sign in to the shared calendar</Link>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
