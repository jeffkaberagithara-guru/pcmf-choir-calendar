import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({
  isSupabaseConfigured: true,
  getSupabase: vi.fn(),
}));

vi.mock("@/lib/offline/db", () => ({
  db: {
    settings: {
      get: vi.fn().mockResolvedValue(undefined),
      put: vi.fn().mockResolvedValue(undefined),
    },
    syncOperations: {
      count: vi.fn().mockResolvedValue(0),
      toArray: vi.fn().mockResolvedValue([]),
    },
    conflicts: {
      toArray: vi.fn().mockResolvedValue([]),
    },
  },
}));

import { getSupabase } from "@/lib/supabase/client";
import { syncNow } from "@/lib/sync/engine";

describe("sync session routing", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it("keeps a local session offline without contacting Supabase", async () => {
    window.localStorage.setItem("pcmf-session", JSON.stringify({ mode: "local", role: "choir_member" }));

    const state = await syncNow();

    expect(state.status).toBe("local-only");
    expect(getSupabase).not.toHaveBeenCalled();
  });
});
