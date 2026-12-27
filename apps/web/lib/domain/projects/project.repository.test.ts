import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { create, getById } from "./project.repository";

type QueryResult = { data: unknown; error: { code?: string; message?: string } | null };

function createClient(handlers: {
  select?: (columns: string) => QueryResult;
  insert?: (payload: Record<string, unknown>) => QueryResult;
}): SupabaseClient {
  return {
    from() {
      return {
        select(columns: string) {
          const result = handlers.select?.(columns) ?? { data: null, error: null };
          return {
            eq() {
              return this;
            },
            maybeSingle: async () => result,
          };
        },
        insert(payload: Record<string, unknown>) {
          const result = handlers.insert?.(payload) ?? { data: null, error: { message: "insert failed" } };
          return {
            select() {
              return {
                single: async () => result,
              };
            },
          };
        },
      };
    },
  } as unknown as SupabaseClient;
}

describe("project.repository setup fields", () => {
  it("reads dedicated setup columns when they exist", async () => {
    const supabase = createClient({
      select: (columns) => ({
        data: {
          id: "p1",
          name: "Villa",
          tenant_id: "t1",
          created_at: "2026-12-19",
          client_portal_enabled: false,
          address: columns.includes("address") ? "Marina" : undefined,
          client_label: "Owner",
          setup_notes: "Kickoff",
        },
        error: null,
      }),
    });
    const project = await getById(supabase, "p1", "t1");
    expect(project?.address).toBe("Marina");
    expect(project?.setup_notes).toBe("Kickoff");
  });

  it("falls back to the base project select when setup columns are missing", async () => {
    const supabase = createClient({
      select: (columns) => {
        if (columns.includes("setup_notes")) {
          return { data: null, error: { code: "PGRST204", message: "Could not find the 'address' column of 'projects'" } };
        }
        return {
          data: { id: "p1", name: "Villa", tenant_id: "t1", created_at: "2026-12-19", client_portal_enabled: false },
          error: null,
        };
      },
    });
    const project = await getById(supabase, "p1", "t1");
    expect(project?.name).toBe("Villa");
    expect(project?.setup_notes).toBeUndefined();
  });

  it("persists setup fields when the schema supports them", async () => {
    const supabase = createClient({
      insert: (payload) => ({
        data: {
          id: "p1",
          name: payload.name,
          tenant_id: payload.tenant_id,
          created_at: "2026-12-19",
          address: payload.address,
          client_label: payload.client_label,
          setup_notes: payload.setup_notes,
        },
        error: null,
      }),
    });
    const created = await create(supabase, "t1", "Villa", {
      address: "Marina",
      client_label: "Owner",
      setup_notes: "Kickoff",
    });
    expect(created?.setupPersisted).toBe(true);
    expect(created?.project.setup_notes).toBe("Kickoff");
  });

  it("falls back to name-only insert when setup columns are missing", async () => {
    const supabase = createClient({
      insert: (payload) => {
        if ("address" in payload) {
          return { data: null, error: { code: "PGRST204", message: "Could not find the 'address' column of 'projects'" } };
        }
        return {
          data: { id: "p1", name: payload.name, tenant_id: payload.tenant_id, created_at: "2026-12-19" },
          error: null,
        };
      },
    });
    const created = await create(supabase, "t1", "Villa", { address: "Marina", setup_notes: "Kickoff" });
    expect(created?.setupPersisted).toBe(false);
    expect(created?.project.name).toBe("Villa");
  });
});
