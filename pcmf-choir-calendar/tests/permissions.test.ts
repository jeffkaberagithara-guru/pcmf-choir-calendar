import { describe, expect, it } from "vitest";
import { permissionsFor } from "@/lib/permissions";

describe("permissionsFor", () => {
  it("gives choir members read-only access", () => {
    const permissions = permissionsFor("choir_member");
    expect(Object.values(permissions).every((value) => value === false)).toBe(true);
  });

  it("lets coordinators manage events and follow-ups but not settings", () => {
    const permissions = permissionsFor("event_coordinator");
    expect(permissions.canManageEvents).toBe(false);
    expect(permissions.canManageFollowUps).toBe(true);
    expect(permissions.canViewPrivate).toBe(true);
    expect(permissions.canManageSettings).toBe(false);
    expect(permissions.canManageAccounts).toBe(false);
    expect(permissions.canViewAudit).toBe(false);
  });

  it("gives calendar admins event, category, and responsibility control", () => {
    const permissions = permissionsFor("calendar_admin");
    expect(permissions.canManageEvents).toBe(true);
    expect(permissions.canManageCategories).toBe(true);
    expect(permissions.canManageResponsibilities).toBe(true);
    expect(permissions.canManageSettings).toBe(false);
    expect(permissions.canManageAccounts).toBe(false);
  });

  it("gives super admins every permission", () => {
    const permissions = permissionsFor("super_admin");
    expect(permissions.canManageSettings).toBe(true);
    expect(permissions.canManageAccounts).toBe(true);
    expect(Object.values(permissions).every(Boolean)).toBe(true);
  });
});
