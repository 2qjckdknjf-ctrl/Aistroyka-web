import { describe, expect, it } from "vitest";
import { CreateProjectRequestSchema, CreateProjectResponseSchema } from "./projects.schema";

describe("CreateProjectRequestSchema", () => {
  it("accepts name-only payloads from existing clients", () => {
    expect(CreateProjectRequestSchema.parse({ name: "Site A" })).toEqual({ name: "Site A" });
  });

  it("accepts optional setup fields", () => {
    expect(
      CreateProjectRequestSchema.parse({
        name: "Site A",
        address: "Dubai Marina",
        client_label: "Owner LLC",
        notes: "Start after permit",
      })
    ).toMatchObject({
      name: "Site A",
      address: "Dubai Marina",
      client_label: "Owner LLC",
      notes: "Start after permit",
    });
  });

  it("rejects oversized notes", () => {
    expect(() =>
      CreateProjectRequestSchema.parse({
        name: "Site A",
        notes: "x".repeat(2001),
      })
    ).toThrow();
  });
});

describe("CreateProjectResponseSchema", () => {
  it("allows optional setup_persisted without breaking id-only clients", () => {
    expect(
      CreateProjectResponseSchema.parse({
        success: true,
        data: { id: "p1", setup_persisted: false },
      })
    ).toEqual({ success: true, data: { id: "p1", setup_persisted: false } });
  });
});
