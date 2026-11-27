import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CircleHelp,
  ClipboardList,
  Cloud,
  Download,
  FileText,
  ListChecks,
  LockKeyhole,
  Printer,
  RefreshCw,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

const SECTIONS = [
  { id: "start-here", label: "Start here" },
  { id: "what-it-is", label: "What the app is" },
  { id: "pages", label: "The pages" },
  { id: "calendar-views", label: "Calendar views" },
  { id: "create-event", label: "Creating an activity" },
  { id: "repeating-events", label: "Repeating activities" },
  { id: "meanings", label: "Statuses and terms" },
  { id: "roles", label: "Roles and permissions" },
  { id: "tasks", label: "Follow-ups and responsibilities" },
  { id: "privacy", label: "Privacy and notes" },
  { id: "sync-and-safety", label: "Sync, offline and backup" },
  { id: "print-and-export", label: "Print and export" },
  { id: "habits", label: "Good habits" },
  { id: "faq", label: "Common questions" },
] as const;

type Tone = "note" | "tip" | "caution";

const TONE_CLASSES: Record<Tone, string> = {
  note: "border-line bg-note text-ink",
  tip: "border-accent/30 bg-accent-soft text-accent-text",
  caution: "border-caution/40 bg-caution-soft text-caution-text",
};

function Section({
  id,
  eyebrow,
  title,
  icon: Icon,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
          <Icon size={20} aria-hidden="true" />
        </span>
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="editorial-title mt-2 text-2xl text-ink sm:text-3xl">{title}</h2>
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Callout({
  title,
  tone = "note",
  children,
}: {
  title: string;
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <div className={`rounded-xl border p-4 sm:p-5 ${TONE_CLASSES[tone]}`}>
      <p className="text-sm font-semibold">{title}</p>
      <div className="mt-2 text-sm leading-relaxed opacity-90">{children}</div>
    </div>
  );
}

function Steps({ items }: { items: { title: string; body: ReactNode }[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, index) => (
        <li key={item.title} className="flex gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-on-accent">
            {index + 1}
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">{item.title}</p>
            <div className="mt-1 text-sm leading-relaxed text-muted">{item.body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function InfoTable({
  label,
  headings,
  rows,
}: {
  label: string;
  headings: [string, string, string];
  rows: { term: string; meaning: ReactNode; guide: ReactNode }[];
}) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead className="bg-surface-muted text-xs uppercase tracking-[0.08em] text-faint">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">{headings[0]}</th>
            <th scope="col" className="px-4 py-3 font-semibold">{headings[1]}</th>
            <th scope="col" className="px-4 py-3 font-semibold">{headings[2]}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.term} className="align-top">
              <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold text-ink">{row.term}</th>
              <td className="px-4 py-3 leading-relaxed text-muted">{row.meaning}</td>
              <td className="px-4 py-3 leading-relaxed text-muted">{row.guide}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DefinitionGrid({ items }: { items: { term: string; meaning: ReactNode }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.term} className="rounded-xl border border-line bg-surface p-4">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-accent-text">{item.term}</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">{item.meaning}</p>
        </div>
      ))}
    </div>
  );
}

export function UserGuide() {
  return (
    <div id="top" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <header className="mb-10">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
            <BookOpen size={22} aria-hidden="true" />
          </span>
          <div>
            <p className="eyebrow">User guide</p>
            <p className="text-xs text-faint">PCMF Choir Calendar &amp; Events</p>
          </div>
        </div>
        <h1 className="editorial-title mt-6 max-w-3xl text-4xl text-ink sm:text-5xl">
          How to use the choir calendar
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-relaxed text-muted">
          This guide explains the app in plain language: where to find things, what each page does, what every status means, and what each role is allowed to do. Read it from top to bottom, or jump to the section you need.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/calendar" className="btn btn-primary">
            Open the calendar
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link href="#start-here" className="btn btn-secondary">
            Start learning
          </Link>
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
        <aside aria-label="Guide contents" className="lg:sticky lg:top-24 lg:self-start">
          <div className="panel p-4">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-faint">On this page</p>
            <nav className="mt-3 flex flex-wrap gap-2 lg:block lg:space-y-1">
              {SECTIONS.map((section) => (
                <Link
                  key={section.id}
                  href={`#${section.id}`}
                  className="block rounded-lg px-3 py-2 text-xs font-medium text-muted transition-colors hover:bg-surface-muted hover:text-ink lg:text-sm"
                >
                  {section.label}
                </Link>
              ))}
            </nav>
          </div>
          <p className="mt-4 px-3 text-xs leading-relaxed text-faint">
            The guide is available offline after the app has been opened once.
          </p>
        </aside>

        <div className="min-w-0 space-y-16">
          <Section id="start-here" eyebrow="First steps" title="Start here" icon={BookOpen}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              You do not need to learn everything at once. Most people only need a few habits: find the date, understand the activity, update any work assigned to them, and check that their changes have saved.
            </p>
            <Steps
              items={[
                {
                  title: "Choose how you are using the app",
                  body: "Use a shared account if Supabase has been configured. Otherwise, choose a local demo role to explore the app on this device only.",
                },
                {
                  title: "Look at the calendar first",
                  body: "The month view gives the widest picture. Switch to week or day when you need detail, or agenda when you need a forward-looking list.",
                },
                {
                  title: "Use Events when you need to search",
                  body: "The Events register can filter by search text, status, category, year and period. It is the best place to find an activity you remember by name.",
                },
                {
                  title: "Add an activity if your role allows it",
                  body: "Open Add Event, press n on the keyboard, or use the add button on a day. Give the activity a clear title, category, date and coordinator.",
                },
                {
                  title: "Track the work separately",
                  body: "Use Follow-ups and Responsibilities for tasks linked to an activity. A calendar entry says what is happening; a task says who must do something about it.",
                },
                {
                  title: "Check sync before you close the app",
                  body: "If you are using a shared account, look for the sync status. Pending means your change is queued; success means it is up to date.",
                },
              ]}
            />
            <Callout title="A quick keyboard shortcut" tone="tip">
              If your role can manage events, pressing <span className="font-semibold">n</span> anywhere in the workspace opens the Quick Add dialog.
            </Callout>
          </Section>

          <Section id="what-it-is" eyebrow="The big picture" title="What this app is" icon={FileText}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              This is more than a list of dates. It is one place for the choir&apos;s programme, the people responsible for it, the work that follows it, and the permissions that keep sensitive details in the right hands.
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                {
                  title: "The plan",
                  body: "Activities, services, rehearsals, outreach and meetings are recorded as events. Recurring events can repeat daily, weekly, monthly, yearly or on custom weekdays.",
                },
                {
                  title: "The work",
                  body: "Follow-ups and responsibilities turn a plan into action. Each task can have an owner, due date, priority, status, notes and a linked event.",
                },
                {
                  title: "The trust",
                  body: "Roles control who can edit, who can see private details, who can manage settings and who can change accounts. Sync and backups keep a reliable history.",
                },
              ].map((card) => (
                <div key={card.title} className="panel p-5">
                  <h3 className="section-title text-ink">{card.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{card.body}</p>
                </div>
              ))}
            </div>
            <DefinitionGrid
              items={[
                { term: "Event / activity", meaning: "One planned item on the calendar, such as a rehearsal, service, concert or meeting." },
                { term: "Occurrence", meaning: "One dated instance of an event. A weekly rehearsal has many occurrences but one event record." },
                { term: "Category", meaning: "A label that groups activities, such as Choir Activities or Outreach & Service, and gives them a colour." },
                { term: "Follow-up", meaning: "Work connected to an activity, usually after it or as a result of it." },
                { term: "Responsibility", meaning: "Work that helps deliver an activity, such as setup, sound, transport or hospitality." },
                { term: "Internal note", meaning: "A note visible only to organisers with private access; it is not for general reading." },
              ]}
            />
          </Section>

          <Section id="pages" eyebrow="Navigation" title="The pages, one by one" icon={ListChecks}>
            <div role="region" aria-label="Page overview" tabIndex={0} className="overflow-x-auto rounded-xl border border-line bg-surface">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead className="bg-surface-muted text-xs uppercase tracking-[0.08em] text-faint">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Page</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Use it for</th>
                    <th scope="col" className="px-4 py-3 font-semibold">What you will find</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[
                    ["Calendar", "Seeing the programme", "Month, week, day, year and agenda views, plus CSV, ICS and print actions."],
                    ["Events", "Searching and managing the register", "Filterable list of activities, detail pages, edit/delete controls and exports."],
                    ["Quarterly Planner", "Planning ahead", "A quarter-by-quarter planning view for the wider programme."],
                    ["Follow-ups", "Managing post-event work", "Task cards with owner, due date, priority, status and linked event."],
                    ["Responsibilities", "Managing assignments", "The same task tools, focused on the work needed to deliver activities."],
                    ["Print", "Producing paper or PDF copies", "Month, week, day, quarter, year and agenda print layouts."],
                    ["Settings", "Appearance, session, sync and backup", "Theme controls, role switching, accounts, categories, conflicts, audit and backup/restore."],
                    ["Guide", "Learning how everything works", "This plain-language reference, available whenever you need it."],
                  ].map(([page, use, contents]) => (
                    <tr key={page} className="align-top">
                      <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold text-ink">{page}</th>
                      <td className="px-4 py-3 text-muted">{use}</td>
                      <td className="px-4 py-3 leading-relaxed text-muted">{contents}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Callout title="Start with the right page">
              Use <span className="font-semibold">Calendar</span> for time, <span className="font-semibold">Events</span> for search, <span className="font-semibold">Follow-ups</span> and <span className="font-semibold">Responsibilities</span> for work, and <span className="font-semibold">Settings</span> for control of the app itself.
            </Callout>
          </Section>

          <Section id="calendar-views" eyebrow="Daily use" title="Calendar views explained" icon={CalendarDays}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Every view reads the same events. Changing view changes only how you see them, not the underlying information.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {[
                ["Month", "The whole month at a glance. Each day shows up to two activity chips; “+N more” means additional activities are hidden in that cell. Use Previous, Next, Today and the year selector to move around."],
                ["Week", "A timetable for one week. Activities that overlap are placed side by side so you can see clashes and busy periods."],
                ["Day", "One day split into all-day/multi-day items and timed items. Use it when you need the exact order and times."],
                ["Year", "Twelve small monthly grids with counts. Best for spotting busy seasons and planning the year."],
                ["Agenda", "A forward-looking list for the next twelve months, grouped into Today, Tomorrow, This week, Next week, This month and Upcoming."],
              ].map(([title, body]) => (
                <div key={title} className="panel p-5">
                  <h3 className="font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
                </div>
              ))}
            </div>
            <Callout title="Clicking through" tone="tip">
              Click a date to work with that day. Click an activity chip to open its detail page. If your role allows editing, you can add an activity directly from a day cell.
            </Callout>
          </Section>

          <Section id="create-event" eyebrow="Core workflow" title="Creating an activity" icon={ClipboardList}>
            <Steps
              items={[
                { title: "Open the form", body: "Use Add Event, press n, or choose the add action on a calendar day." },
                { title: "Write a clear title", body: "Use the name people will recognise, not private shorthand. Titles must be between 2 and 120 characters." },
                { title: "Choose a category", body: "Pick the group that best describes the activity. Categories keep colours, filters and reports consistent." },
                { title: "Set the dates and times", body: "The end date cannot be before the start date. For timed events, the end time must be after the start time. Use All day when exact times do not apply." },
                { title: "Add the practical details", body: "Include the venue, coordinator and a description. A coordinator gives people one person to ask." },
                { title: "Choose the status", body: "Use Draft while shaping the idea, Proposed while awaiting approval, and Confirmed only once it is settled." },
                { title: "Set visibility and notes", body: "Published activities are visible to the intended calendar audience. Private visibility and internal notes require the right role." },
                { title: "Add recurrence, people and files", body: "Repeat the activity only when needed. Add assigned people and safe attachment links where they help." },
                { title: "Save and review", body: "Open the saved activity to confirm the date, time, category and status before telling others." },
              ]}
            />
            <InfoTable
              label="Activity field guide"
              headings={["Field", "What it means", "Good practice"]}
              rows={[
                { term: "Title", meaning: "The public name of the activity.", guide: "Be specific: “Saturday choir rehearsal” is better than “Practice”." },
                { term: "Category", meaning: "The colour and grouping used across the calendar.", guide: "Choose the closest existing category before asking for a new one." },
                { term: "Start / end date", meaning: "The first and last day of the activity.", guide: "For one-day activities, keep both dates the same." },
                { term: "All day", meaning: "Marks an activity without a fixed start and end time.", guide: "Use it for retreats, travel days and whole-day programmes." },
                { term: "Start / end time", meaning: "The timed window for a non-all-day activity.", guide: "Use 24-hour time and allow enough time for setup and cleanup." },
                { term: "Venue", meaning: "Where the activity happens.", guide: "Keep it short and recognisable; 160 characters maximum." },
                { term: "Coordinator", meaning: "The person leading or organising the activity.", guide: "Name one main contact wherever possible." },
                { term: "Description", meaning: "Background, expectations or instructions.", guide: "Write for someone seeing the activity for the first time; 4,000 characters maximum." },
                { term: "Status", meaning: "How settled the activity is.", guide: "Do not mark something Confirmed before approval." },
                { term: "Visibility", meaning: "Published or Private.", guide: "Use Private only when the activity itself should not be generally visible." },
                { term: "Internal notes", meaning: "Organiser-only information.", guide: "Keep sensitive details here, not in the public description." },
                { term: "People", meaning: "Choir members connected to the activity.", guide: "Use this for clear ownership rather than informal mentions." },
                { term: "Attachments", meaning: "Links to useful documents or images.", guide: "Use trusted HTTP(S), blob or supported document/image/text data links." },
                { term: "Recurrence", meaning: "The repeat rule for the activity.", guide: "Start simple; complex rules should be checked in week and day views." },
              ]}
            />
          </Section>

          <Section id="repeating-events" eyebrow="Recurrence" title="Repeating activities" icon={RefreshCw}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              A recurring event is one activity rule that produces many dated occurrences. This is ideal for rehearsals, services and regular meetings.
            </p>
            <DefinitionGrid
              items={[
                { term: "Frequency", meaning: "How often the activity repeats: never, daily, weekly, monthly, yearly or custom." },
                { term: "Interval", meaning: "The gap between repeats, from 1 to 365. An interval of 2 with weekly frequency means every two weeks." },
                { term: "Weekdays", meaning: "The selected days for weekly or custom recurrence, such as Monday and Thursday." },
                { term: "End date", meaning: "Stop repeating after a specific date. Use this when the series has a known finish." },
                { term: "Count", meaning: "Stop after a number of occurrences, from 1 to 500. Use this when you know how many sessions there will be." },
              ]}
            />
            <Callout title="End date and count" tone="caution">
              Use either an end date or an occurrence count, not both. Decide which is easier to maintain: a fixed calendar date or a fixed number of sessions.
            </Callout>
            <InfoTable
              label="Recurrence edit choices"
              headings={["Edit choice", "What it changes", "When to use it"]}
              rows={[
                { term: "This occurrence", meaning: "Changes only the selected date. The rest of the series stays as it was.", guide: "Use for a one-off venue change, cancellation or rescheduled session." },
                { term: "This and following", meaning: "Ends the old series at that date and starts a new continuation with your changes.", guide: "Use when a time, venue or pattern changes permanently from that date onward." },
                { term: "Entire series", meaning: "Changes or deletes every occurrence of the activity.", guide: "Use only when the whole programme should change." },
              ]}
            />
          </Section>

          <Section id="meanings" eyebrow="Shared language" title="Statuses and terms" icon={FileText}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              These labels appear across the calendar, events register and task pages. Using them consistently makes reports and conversations much easier.
            </p>
            <InfoTable
              label="Event status meanings"
              headings={["Status", "Meaning", "Use it when"]}
              rows={[
                { term: "Draft", meaning: "An early version that is still being prepared.", guide: "The idea exists, but details may still change." },
                { term: "Proposed", meaning: "A complete suggestion awaiting approval.", guide: "You want leaders to review it before it is treated as fixed." },
                { term: "Confirmed", meaning: "The activity is approved and ready to be treated as real.", guide: "Date, time, venue and leadership are settled enough for people to rely on." },
                { term: "Postponed", meaning: "The activity is still intended but moved to another time.", guide: "Keep the record visible so nobody plans around the old date." },
                { term: "Cancelled", meaning: "The activity will not happen.", guide: "Preserve the record for history, but make the cancellation clear." },
                { term: "Completed", meaning: "The activity happened and is closed.", guide: "Use after the event, especially when follow-ups are recorded." },
              ]}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="panel p-5">
                <h3 className="font-semibold text-ink">Task status</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  <span className="font-semibold">Pending</span> means not started. <span className="font-semibold">In progress</span> means someone is actively working on it. <span className="font-semibold">Completed</span> means finished. <span className="font-semibold">Cancelled</span> means it will no longer be done.
                </p>
              </div>
              <div className="panel p-5">
                <h3 className="font-semibold text-ink">Priority</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  <span className="font-semibold">Low</span> is routine. <span className="font-semibold">Medium</span> is the default and needs normal attention. <span className="font-semibold">High</span> means time-sensitive or blocking other work.
                </p>
              </div>
            </div>
          </Section>

          <Section id="roles" eyebrow="Permissions" title="Roles and what each one does" icon={ShieldCheck}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Permissions are attached to the role, not to the person&apos;s name. A role decides which buttons appear and which details can be seen. On a shared calendar, the role comes from the account profile. In local demo mode, the role only affects this device.
            </p>
            <div role="region" aria-label="Role permissions" tabIndex={0} className="overflow-x-auto rounded-xl border border-line bg-surface">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="bg-surface-muted text-xs uppercase tracking-[0.08em] text-faint">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Role</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Best understood as</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Can do</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Cannot do</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <tr className="align-top">
                    <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold text-ink">Super Admin</th>
                    <td className="px-4 py-3 text-muted">Full system administrator</td>
                    <td className="px-4 py-3 text-muted">Manage events, categories, follow-ups, responsibilities, settings, accounts, audit history and private details.</td>
                    <td className="px-4 py-3 text-muted">No built-in restriction inside the app.</td>
                  </tr>
                  <tr className="align-top">
                    <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold text-ink">Calendar Admin</th>
                    <td className="px-4 py-3 text-muted">Daily programme manager</td>
                    <td className="px-4 py-3 text-muted">Manage events, categories, follow-ups, responsibilities and private details.</td>
                    <td className="px-4 py-3 text-muted">Cannot manage settings, accounts or the audit trail.</td>
                  </tr>
                  <tr className="align-top">
                    <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold text-ink">Event Coordinator</th>
                    <td className="px-4 py-3 text-muted">Task and activity coordinator</td>
                    <td className="px-4 py-3 text-muted">Manage follow-ups and view private event details.</td>
                    <td className="px-4 py-3 text-muted">Cannot manage events, categories, responsibilities, settings, accounts or audit.</td>
                  </tr>
                  <tr className="align-top">
                    <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold text-ink">Choir Member</th>
                    <td className="px-4 py-3 text-muted">General reader</td>
                    <td className="px-4 py-3 text-muted">Browse published calendar information and event details.</td>
                    <td className="px-4 py-3 text-muted">Cannot edit records or view private events.</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <Callout title="If a button is missing">
              That is usually intentional. Ask a Calendar Admin or Super Admin to make the change, or ask an administrator to review the account role. On a shared account, changing your own role may require signing out and back in before permissions refresh.
            </Callout>
          </Section>

          <Section id="tasks" eyebrow="Getting work done" title="Follow-ups and responsibilities" icon={ListChecks}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Both pages use the same task tools, but they answer different questions.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="panel p-5">
                <h3 className="section-title text-ink">Follow-ups</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Use these for what must happen because of an activity: sending a report, thanking a guest, recording feedback, filing documents or planning the next step.
                </p>
              </div>
              <div className="panel p-5">
                <h3 className="section-title text-ink">Responsibilities</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Use these for what must happen to deliver an activity: setup, sound, singing arrangement, transport, ushering, refreshments or cleanup.
                </p>
              </div>
            </div>
            <InfoTable
              label="Task field guide"
              headings={["Task field", "What it means", "Good practice"]}
              rows={[
                { term: "Title", meaning: "The action to be done.", guide: "Start with a verb: “Book the hall”, “Send attendance”, “Prepare slides”." },
                { term: "Owner / assignee", meaning: "The person responsible for the task.", guide: "Assign one clear owner, even if several people help." },
                { term: "Due date", meaning: "When the task should be finished.", guide: "Set it before the event when the task affects the event." },
                { term: "Priority", meaning: "How urgent or blocking the task is.", guide: "Reserve High for work that cannot wait." },
                { term: "Status", meaning: "The current progress of the task.", guide: "Update it as soon as the work starts or finishes." },
                { term: "Linked event", meaning: "The activity this task belongs to.", guide: "Link it so the task can be seen from the event detail page." },
              ]}
            />
            <Callout title="Filtering tasks" tone="tip">
              Search by text, status, priority or event. When you open a task from an event, the app can preserve the event link so the context is not lost.
            </Callout>
          </Section>

          <Section id="privacy" eyebrow="Confidentiality" title="Privacy and internal notes" icon={LockKeyhole}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Some information is not meant for everyone. The app separates ordinary calendar information from private activity visibility and organiser-only notes.
            </p>
            <InfoTable
              label="Privacy and note visibility"
              headings={["Concept", "Who can see it", "How to use it"]}
              rows={[
                { term: "Published event", meaning: "Visible according to the normal calendar audience and role.", guide: "Use for ordinary choir activities and public programme details." },
                { term: "Private event", meaning: "Super Admin, Calendar Admin and Event Coordinator; hidden from Choir Member.", guide: "Use when the activity itself should not be generally visible." },
                { term: "Internal notes", meaning: "Organisers with private access.", guide: "Use for sensitive context, contact details or decisions not meant for a public description." },
                { term: "Attachments", meaning: "Anyone who can open the event and the link.", guide: "Use trusted links only; supported data links are limited to safe document, image and text types." },
                { term: "Backup file", meaning: "Whoever holds the downloaded JSON file.", guide: "Store it carefully because it includes private details and internal notes in plain text." },
              ]}
            />
            <Callout title="Simple privacy rule" tone="caution">
              If you would not say it in front of the whole choir, do not put it in a published description. Put it in an internal note only if your role allows it.
            </Callout>
          </Section>

          <Section id="sync-and-safety" eyebrow="Reliability" title="Sync, offline and backup" icon={Cloud}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              The app is local-first. Your changes are saved on the device first, then queued for upload when a shared account and internet connection are available.
            </p>
            <InfoTable
              label="Sync status meanings"
              headings={["Status", "What it means", "What to do"]}
              rows={[
                { term: "local-only", meaning: "You are in local demo mode or Supabase is not configured.", guide: "Nothing will be uploaded. Use backup if you need to move the data." },
                { term: "offline", meaning: "The device has no usable connection.", guide: "Keep working; changes stay on the device and will sync after reconnecting." },
                { term: "pending", meaning: "There are changes waiting to upload.", guide: "Wait for Sync now or the automatic sync cycle to finish." },
                { term: "syncing", meaning: "The app is currently sending or receiving changes.", guide: "Avoid closing the tab until it finishes if possible." },
                { term: "success", meaning: "The device is up to date with the shared calendar.", guide: "No action needed." },
                { term: "error", meaning: "Sync failed and will retry.", guide: "Check the last error in Settings and confirm connection and configuration." },
                { term: "conflict", meaning: "The same record changed on another device and this device.", guide: "Compare the versions in Settings before choosing one." },
              ]}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="panel p-5">
                <h3 className="font-semibold text-ink">Offline use</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Once the app has been opened, its shell and key pages are cached. You can install it from the browser or iPhone/iPad home screen prompt. When offline, work is saved locally and an offline banner reminds you to reconnect once.
                </p>
              </div>
              <div className="panel p-5">
                <h3 className="font-semibold text-ink">Backup and restore</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Download a backup from Settings before major clean-up, restore or migration. Restoring replaces local data and queues, filters unsafe attachment links, and marks the restored device as local-only until sync is available.
                </p>
              </div>
            </div>
            <Callout title="Conflicts are a decision, not an error to ignore" tone="caution">
              “Keep shared version” discards this device&apos;s change. “Keep this device&apos;s version” overwrites the shared record on the next successful sync. Read both before choosing.
            </Callout>
          </Section>

          <Section id="print-and-export" eyebrow="Sharing outside the app" title="Print and export" icon={Printer}>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Sometimes a meeting, notice board or personal calendar needs an offline copy. The app provides print layouts, downloads and a full backup file.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="panel p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
                  <Printer size={18} aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold text-ink">Print</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Choose month, week, day, quarter, year or agenda. The print page uses an A4 portrait layout and hides navigation and buttons through the browser print dialog.
                </p>
              </div>
              <div className="panel p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
                  <Download size={18} aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold text-ink">Export</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  CSV includes date, title, category, status, times, all-day flag, venue, coordinator and description. ICS can be imported into calendar apps and uses Africa/Nairobi time.
                </p>
              </div>
            </div>
            <Callout title="Exports are snapshots">
              A downloaded CSV or ICS file will not update automatically when the calendar changes. Download a fresh copy when you need current information.
            </Callout>
          </Section>

          <Section id="habits" eyebrow="Recommended practice" title="Good habits for a well-kept calendar" icon={ShieldCheck}>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                "Use a clear title and the correct category so filters and colours remain useful.",
                "Set realistic dates, times and a named coordinator before publishing.",
                "Keep status honest: Draft, Proposed, Confirmed, Postponed, Cancelled and Completed each carry meaning.",
                "Put sensitive or organiser-only information in private notes, not public descriptions.",
                "Update task status on the same day work starts or finishes.",
                "Check sync status before leaving a shared device.",
                "Download a backup before restoring, bulk editing or changing devices.",
                "Read both versions carefully when resolving a conflict.",
                "Use week and day views to check recurring events after creating them.",
                "Let new members browse as Choir Member first; extra permissions can be granted later.",
              ].map((habit) => (
                <div key={habit} className="flex gap-3 rounded-xl border border-line bg-surface p-4">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-positive-soft text-positive">
                    <ListChecks size={13} aria-hidden="true" />
                  </span>
                  <p className="text-sm leading-relaxed text-muted">{habit}</p>
                </div>
              ))}
            </div>
          </Section>

          <Section id="faq" eyebrow="Helpful answers" title="Common questions" icon={CircleHelp}>
            <div className="space-y-3">
              {[
                ["Why can’t I see an event?", "It may be private, outside the selected year or period, or hidden by the current filter. Choir Members cannot see private events."],
                ["Why can’t I edit anything?", "Your role may be read-only. Choir Members can browse but not edit. Event Coordinators can manage follow-ups, but not events."],
                ["Why did my change stay on this device?", "Local demo mode, missing Supabase configuration or being offline keeps changes local. Check the sync status in Settings."],
                ["What if two people edit the same event?", "The app records a conflict. In Settings, compare the shared version with this device’s version before choosing which one to keep."],
                ["How do I add an activity quickly?", "If your role allows it, press n on the keyboard or use Add Event on the calendar."],
                ["Can I use the app without internet?", "Yes, after the app has loaded once. Pages are cached and changes are saved on the device; reconnect once when possible so shared changes can sync."],
                ["How do I change my role?", "In local demo mode, use Settings. On a shared calendar, an administrator changes the account profile and you may need to sign out and back in."],
                ["What does “+N more” mean?", "That month cell contains more activities than can be shown. Open the day or week view to see them all."],
                ["Does changing calendar view change any data?", "No. Views only change how the same events are displayed."],
              ].map(([question, answer]) => (
                <details key={question} className="group rounded-xl border border-line bg-surface p-4 open:bg-surface-muted">
                  <summary className="cursor-pointer list-none text-sm font-semibold text-ink marker:hidden">
                    {question}
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{answer}</p>
                </details>
              ))}
            </div>
            <Callout title="Still stuck?" tone="tip">
              Ask a Calendar Admin or Super Admin to confirm your role, check whether the item is private, and review the sync status in Settings.
            </Callout>
          </Section>

          <footer className="border-t border-line pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-faint">PCMF Choir Calendar &amp; Events · User guide</p>
              <Link href="#top" className="text-xs font-semibold text-accent-text hover:underline">
                Back to top
              </Link>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
