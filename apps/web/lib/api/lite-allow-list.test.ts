import { describe, expect, it } from "vitest";
import { checkLiteAllowList } from "./lite-allow-list";

describe("checkLiteAllowList", () => {
  it("returns null for web client", () => {
    expect(checkLiteAllowList("/api/v1/projects", "GET", "web")).toBeNull();
    expect(checkLiteAllowList("/api/v1/admin/jobs", "GET", "web")).toBeNull();
  });

  it("returns null for ios_full and android_full", () => {
    expect(checkLiteAllowList("/api/v1/projects", "GET", "ios_full")).toBeNull();
    expect(checkLiteAllowList("/api/v1/admin/jobs", "GET", "android_full")).toBeNull();
  });

  it("does not treat ios_customer as a lite worker client", () => {
    expect(checkLiteAllowList("/api/v1/portal/projects", "GET", "ios_customer")).toBeNull();
    expect(checkLiteAllowList("/api/v1/admin/jobs", "GET", "ios_customer")).toBeNull();
  });

  it("returns null for lite client GET /api/v1/projects (worker project list)", () => {
    expect(checkLiteAllowList("/api/v1/projects", "GET", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/projects", "GET", "android_lite")).toBeNull();
  });

  it("returns 403 for lite client POST /api/v1/projects", () => {
    const r = checkLiteAllowList("/api/v1/projects", "POST", "ios_lite");
    expect(r).not.toBeNull();
    expect(r!.status).toBe(403);
    expect(r!.body.code).toBe("lite_client_path_forbidden");
  });

  it("returns 403 for android_lite on admin path", () => {
    const r = checkLiteAllowList("/api/v1/admin/ai/usage", "GET", "android_lite");
    expect(r).not.toBeNull();
    expect(r!.status).toBe(403);
  });

  it("returns null for lite client on allowed path /api/v1/config", () => {
    expect(checkLiteAllowList("/api/v1/config", "GET", "ios_lite")).toBeNull();
  });

  it("returns null for lite client on allowed path /api/v1/worker/*", () => {
    expect(checkLiteAllowList("/api/v1/worker/tasks/today", "GET", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/worker", "GET", "android_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/worker/issues", "GET", "ios_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/worker/issues", "POST", "ios_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/worker/documents", "GET", "ios_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/worker/site-join", "POST", "ios_lite")).toBeNull();
  });

  it("returns null for lite client on allowed path /api/v1/sync/*", () => {
    expect(checkLiteAllowList("/api/v1/sync/bootstrap", "GET", "ios_lite")).toBeNull();
  });

  it("returns null for lite client on allowed path /api/v1/media/upload-sessions*", () => {
    expect(checkLiteAllowList("/api/v1/media/upload-sessions", "POST", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/media/upload-sessions/123/finalize", "POST", "android_lite")).toBeNull();
  });

  it("returns null for lite client on allowed path /api/v1/reports/:id/analysis-status", () => {
    expect(checkLiteAllowList("/api/v1/reports/abc-123/analysis-status", "GET", "ios_lite")).toBeNull();
  });

  it("returns null for lite GET /api/v1/reports/:id (worker read scope enforced in route)", () => {
    expect(checkLiteAllowList("/api/v1/reports/abc", "GET", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/reports/abc", "PATCH", "ios_lite")).not.toBeNull();
  });

  it("returns null for lite GET /api/v1/tasks/:id (worker task detail)", () => {
    expect(checkLiteAllowList("/api/v1/tasks/task-uuid-1", "GET", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/tasks/task-uuid-1", "PATCH", "ios_lite")).not.toBeNull();
  });

  it("returns null for lite task chat messages paths", () => {
    expect(checkLiteAllowList("/api/v1/tasks/task-uuid-1/messages", "GET", "ios_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/tasks/task-uuid-1/messages", "POST", "android_worker")).toBeNull();
    expect(
      checkLiteAllowList("/api/v1/tasks/task-uuid-1/messages/msg-1", "DELETE", "ios_lite")
    ).toBeNull();
  });

  it("returns null for lite client on /api/v1/devices/*", () => {
    expect(checkLiteAllowList("/api/v1/devices/register", "POST", "ios_lite")).toBeNull();
  });

  it("returns null for lite user-scoped notifications inbox", () => {
    expect(checkLiteAllowList("/api/v1/notifications", "GET", "ios_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/notifications/unread-count", "GET", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/notifications/read-all", "POST", "android_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/notifications/read-all", "PATCH", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/notifications/n1/read", "PATCH", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/notifications/n1/opened", "POST", "ios_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/notifications/n1/opened", "POST", "android_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/notifications", "POST", "ios_lite")).not.toBeNull();
  });

  it("allows lite clients to delete only their own account path", () => {
    expect(checkLiteAllowList("/api/v1/account", "DELETE", "ios_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/account", "DELETE", "android_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/account", "GET", "ios_lite")).not.toBeNull();
    expect(checkLiteAllowList("/api/v1/account/other", "DELETE", "ios_worker")).not.toBeNull();
  });

  it("allows lite clients to submit and list in-workspace UGC reports", () => {
    expect(checkLiteAllowList("/api/v1/ugc/reports", "POST", "ios_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/ugc/reports", "GET", "android_worker")).toBeNull();
    expect(checkLiteAllowList("/api/v1/ugc/reports/other", "POST", "ios_worker")).not.toBeNull();
  });

  it("returns null for lite activation + help paths (worker intelligence surfaces)", () => {
    expect(checkLiteAllowList("/api/v1/activation/status", "GET", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/help/hints", "POST", "android_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/help/assistant", "POST", "ios_lite")).toBeNull();
    expect(checkLiteAllowList("/api/v1/help/assistant/events", "POST", "android_lite")).toBeNull();
  });

  it("returns 403 for lite client on manager AI routes (copilot, intelligence, analyze-image)", () => {
    const blocked = [
      ["/api/v1/projects/p1/copilot", "GET"],
      ["/api/v1/projects/p1/copilot/chat/stream", "POST"],
      ["/api/v1/projects/p1/intelligence", "GET"],
      ["/api/v1/ai/analyze-image", "POST"],
      ["/api/v1/ai/memory/context", "GET"],
    ] as const;
    for (const [path, method] of blocked) {
      const r = checkLiteAllowList(path, method, "ios_lite");
      expect(r, `${method} ${path}`).not.toBeNull();
      expect(r!.status).toBe(403);
      expect(r!.body.code).toBe("lite_client_path_forbidden");
    }
  });

  it("returns 403 for lite on help paths with wrong method or extra help routes", () => {
    expect(checkLiteAllowList("/api/v1/activation/status", "POST", "ios_lite")).not.toBeNull();
    expect(checkLiteAllowList("/api/v1/help/hints", "GET", "ios_lite")).not.toBeNull();
    expect(checkLiteAllowList("/api/v1/help/query", "POST", "ios_lite")).not.toBeNull();
    expect(checkLiteAllowList("/api/v1/help/assistant/metrics", "GET", "android_lite")).not.toBeNull();
  });

  it("ignores non-/api/v1 paths", () => {
    expect(checkLiteAllowList("/api/health", "GET", "ios_lite")).toBeNull();
  });

  it("returns null for lite Stage2a quantity snapshot paths (A03)", () => {
    expect(
      checkLiteAllowList("/api/v1/projects/p1/quantities/snapshots", "GET", "ios_worker")
    ).toBeNull();
    expect(
      checkLiteAllowList("/api/v1/projects/p1/quantities/snapshots", "POST", "android_lite")
    ).toBeNull();
    expect(
      checkLiteAllowList("/api/v1/projects/p1/quantities/snapshots/extra", "GET", "ios_lite")
    ).not.toBeNull();
  });
});
