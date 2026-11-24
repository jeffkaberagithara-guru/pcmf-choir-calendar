"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { db } from "@/lib/offline/db";
import { saveCategory, deleteCategory } from "@/lib/offline/repository";
import { CATEGORY_COLORS, CATEGORY_COLOR_KEYS } from "@/lib/categories";
import { Dialog } from "@/components/ui/dialog";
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
  sage: "Sage green",
  gold: "Warm gold",
  blue: "Sky blue",
  plum: "Plum",
  clay: "Clay",
  teal: "Teal",
  rose: "Rose",
  indigo: "Indigo",
  olive: "Olive",
  slate: "Slate",
  amber: "Amber",
  mint: "Mint",
  sandstone: "Sandstone",
  coral: "Coral",
  lilac: "Lilac",
  forest: "Forest green",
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
    if (busy) return;
    const parsed = categorySchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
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
      toast("Category saved on this device", "success");
      setOpen(false);
    } catch {
      toast("The category could not be saved", "error");
    } finally {
      setBusy(false);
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
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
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
            <li key={category.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <span
                className="h-5 w-5 shrink-0 rounded-md border border-line"
                style={{ backgroundColor: CATEGORY_COLORS[category.colorKey]?.bg ?? CATEGORY_COLORS.sage!.bg }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{category.name}</span>
                <span className="block truncate text-xs text-faint">
                  {category.group} · {colorLabel(category.colorKey)}{category.archived ? " · Archived" : ""}
                </span>
              </span>
              {canManage && category.archived ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void restore(category)}>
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
        <form id="category-form" className="space-y-4" onSubmit={(event) => void save(event)}>
          <Field label="Name" htmlFor="category-name" error={errors.name} required>
            <TextInput id="category-name" value={form.name} onChange={(change) => setForm((current) => ({ ...current, name: change.target.value }))} />
          </Field>
          <Field label="Group" htmlFor="category-group" error={errors.group} required>
            <TextInput id="category-group" value={form.group} onChange={(change) => setForm((current) => ({ ...current, group: change.target.value }))} />
          </Field>
          <Field label="Colour" htmlFor="category-color" error={errors.colorKey}>
            <div className="flex items-center gap-2">
              <span
                className="h-8 w-8 shrink-0 rounded-md border border-line"
                style={{ backgroundColor: CATEGORY_COLORS[form.colorKey]?.bg ?? CATEGORY_COLORS.sage!.bg }}
                aria-hidden="true"
              />
              <SelectInput id="category-color" value={form.colorKey} onChange={(change) => setForm((current) => ({ ...current, colorKey: change.target.value }))}>
                {CATEGORY_COLOR_KEYS.map((key) => <option key={key} value={key}>{colorLabel(key)}</option>)}
              </SelectInput>
            </div>
          </Field>
        </form>
      </Dialog>
    </section>
  );
}
