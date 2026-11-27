"use client";

import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { db } from "@/lib/offline/db";
import { saveCategory, deleteCategory } from "@/lib/offline/repository";
import { CATEGORY_COLORS, CATEGORY_COLOR_KEYS } from "@/lib/categories";
import { Dialog, focusFirstInvalid } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, SelectInput, TextInput } from "@/components/ui/field";
import { categorySchema, fieldErrors } from "@/lib/validation";
import { newId } from "@/lib/utils";
import type { EventCategory } from "@/types";

interface FormState {
  name: string;
  group: string;
  colorKey: string;
}

const COLOR_LABELS: Record<string, string> = {
  sage: "Celadon · sage",
  gold: "Porcelain · brass",
  blue: "Mineral · blue",
  plum: "Aubergine · plum",
  clay: "Oxidised copper · clay",
  teal: "Mineral teal",
  rose: "Oxidised copper · rose",
  indigo: "Aubergine · indigo",
  olive: "Celadon · olive",
  slate: "Aubergine · slate",
  amber: "Oxidised copper · amber",
  mint: "Celadon · mint",
  sandstone: "Porcelain · sandstone",
  coral: "Oxidised copper · coral",
  lilac: "Aubergine · lilac",
  forest: "Mineral teal · forest",
};

function colorLabel(key: string): string {
  return COLOR_LABELS[key] ?? key.replace(/-/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

export function CategoryManager() {
  const { permissions, session, toast } = useApp();
  const categories = useLiveQuery(() => db.categories.toArray(), [], [] as EventCategory[]);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({ name: "", group: "Choir Activities", colorKey: "sage" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const saveLock = useRef(false);

  const canManage = permissions.canManageCategories;

  const openAdd = () => {
    setEditingId(null);
    setForm({ name: "", group: "Choir Activities", colorKey: "sage" });
    setErrors({});
    setOpen(true);
  };

  const openEdit = (category: EventCategory) => {
    setEditingId(category.id);
    setForm({ name: category.name, group: category.group, colorKey: category.colorKey });
    setErrors({});
    setOpen(true);
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || saveLock.current) return;
    saveLock.current = true;
    try {
      const parsed = categorySchema.safeParse(form);
      if (!parsed.success) {
        setErrors(fieldErrors(parsed.error));
        window.setTimeout(() => focusFirstInvalid(document.querySelector<HTMLElement>("[data-dialog-panel]")), 0);
        return;
      }
      setBusy(true);
      try {
        const existing = editingId ? categories.find((item) => item.id === editingId) : undefined;
        const record: EventCategory = {
          id: existing?.id ?? newId(),
          name: parsed.data.name,
          group: parsed.data.group,
          colorKey: parsed.data.colorKey,
          order: existing?.order ?? categories.length + 1,
          archived: existing?.archived ?? false,
          version: existing?.version ?? 1,
          remoteVersion: existing?.remoteVersion ?? null,
          syncState: existing?.syncState ?? "pending",
        };
        await saveCategory(record, session?.displayName);
        toast(`“${parsed.data.name}” saved on this device`, "success");
        setOpen(false);
      } catch {
        toast("The category could not be saved", "error");
      } finally {
        setBusy(false);
      }
    } finally {
      saveLock.current = false;
    }
  };

  const archive = async (category: EventCategory) => {
    if (!window.confirm(`Archive "${category.name}"? It will be hidden from new events but can be restored later.`)) return;
    try {
      await deleteCategory(category.id, session?.displayName);
      toast("Category archived", "success");
    } catch {
      toast("The category could not be archived", "error");
    }
  };

  const restore = async (category: EventCategory) => {
    try {
      await saveCategory({ ...category, archived: false }, session?.displayName);
      toast("Category restored", "success");
    } catch {
      toast("The category could not be restored", "error");
    }
  };

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-7 sm:py-5">
        <div className="min-w-0">
          <h2 className="editorial-title text-xl text-ink">Event categories</h2>
          <p className="mt-1 text-xs text-muted">Groups used to organise the annual programme.</p>
        </div>
        {canManage ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={openAdd}><Plus size={15} aria-hidden="true" /> Add category</button>
        ) : null}
      </div>
      {categories.length === 0 ? (
        <EmptyState
          compact
          title="No categories yet"
          description="Add a category to group choir rehearsals, services and outreach together."
          action={canManage ? <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}><Plus size={15} aria-hidden="true" /> Add category</button> : null}
        />
      ) : (
        <ul className="divide-y divide-line">
          {categories.map((category) => (
            <li key={category.id} className="flex flex-wrap items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-muted/50 sm:px-7">
              <span
                className="h-9 w-9 shrink-0 rounded-lg border border-line"
                style={{ backgroundColor: CATEGORY_COLORS[category.colorKey]?.bg ?? CATEGORY_COLORS.sage!.bg }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{category.name}</span>
                <span className="block truncate text-xs text-muted">
                  {category.group} · {colorLabel(category.colorKey)}
                </span>
              </span>
              {category.archived ? <span className="chip bg-surface-subtle text-muted">Archived</span> : null}
              {canManage && category.archived ? (
                <button type="button" className="btn btn-secondary btn-sm min-h-11" onClick={() => void restore(category)}>
                  <RotateCcw size={14} aria-hidden="true" /> Restore
                </button>
              ) : null}
              {canManage && !category.archived ? (
                <>
                  <button type="button" className="btn-icon" aria-label={`Edit ${category.name}`} onClick={() => openEdit(category)}><Pencil size={16} aria-hidden="true" /></button>
                  <button type="button" className="btn-icon" aria-label={`Archive ${category.name}`} onClick={() => void archive(category)}><Trash2 size={16} aria-hidden="true" /></button>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editingId ? "Edit category" : "Add category"}
        description="Categories help members find the right activities quickly."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" form="category-form" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save category"}</button>
          </>
        }
      >
        <form id="category-form" className="space-y-5" onSubmit={(event) => void save(event)} noValidate>
          <div className="space-y-4">
            <p className="eyebrow">Category details</p>
            <Field label="Name" htmlFor="category-name" error={errors.name} required>
              <TextInput id="category-name" value={form.name} onChange={(change) => setForm((current) => ({ ...current, name: change.target.value }))} aria-invalid={Boolean(errors.name)} />
            </Field>
            <Field label="Group" htmlFor="category-group" error={errors.group} required>
              <TextInput id="category-group" value={form.group} onChange={(change) => setForm((current) => ({ ...current, group: change.target.value }))} aria-invalid={Boolean(errors.group)} />
            </Field>
          </div>
          <div className="border-t border-line pt-5">
            <Field label="Colour" htmlFor="category-color" error={errors.colorKey} hint="Nocturne roles keep every existing colour key intact.">
              <div className="flex items-center gap-3">
                <span
                  className="h-10 w-10 shrink-0 rounded-lg border border-line"
                  style={{ backgroundColor: CATEGORY_COLORS[form.colorKey]?.bg ?? CATEGORY_COLORS.sage!.bg }}
                  aria-hidden="true"
                />
                <SelectInput id="category-color" value={form.colorKey} onChange={(change) => setForm((current) => ({ ...current, colorKey: change.target.value }))}>
                  {CATEGORY_COLOR_KEYS.map((key) => <option key={key} value={key}>{colorLabel(key)}</option>)}
                </SelectInput>
              </div>
            </Field>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
