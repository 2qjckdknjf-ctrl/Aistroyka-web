import { describe, it, expect } from "vitest";
import { buildPriorityItems, hasOpsData, localizePriorityItem, localizePriorityItems } from "./priority-actions";

describe("buildPriorityItems", () => {
  it("returns empty when no queues have items", () => {
    const data = {
      kpis: { tasks_overdue: 0, stuckUploads: 0, failedJobs24h: 0 },
      queues: {
        tasksOverdue: [],
        tasksOpenToday: [],
        reportsPendingReview: [],
        workersOpenShiftNoReportToday: [],
        stuckUploads: [],
        aiFailed: [],
      },
    };
    expect(buildPriorityItems(data)).toEqual([]);
    expect(hasOpsData(data)).toBe(false);
  });

  it("adds overdue tasks with correct href", () => {
    const data = {
      kpis: { tasks_overdue: 1, stuckUploads: 0, failedJobs24h: 0 },
      queues: {
        tasksOverdue: [{ id: "task-1", title: "Install wiring", due_date: "2025-03-10" }],
        tasksOpenToday: [],
        reportsPendingReview: [],
        workersOpenShiftNoReportToday: [],
        stuckUploads: [],
        aiFailed: [],
      },
    };
    const items = buildPriorityItems(data);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: "Install wiring",
      reason: "Task past due date",
      href: "/dashboard/tasks/task-1",
      priority: "high",
    });
    expect(items[0]).not.toHaveProperty("sortKey");
  });

  it("adds stuck uploads when kpis.stuckUploads > 0", () => {
    const data = {
      kpis: { tasks_overdue: 0, stuckUploads: 3, failedJobs24h: 0 },
      queues: {
        tasksOverdue: [],
        tasksOpenToday: [],
        reportsPendingReview: [],
        workersOpenShiftNoReportToday: [],
        stuckUploads: [],
        aiFailed: [],
      },
    };
    const items = buildPriorityItems(data);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: "3 upload(s) stuck >4h",
      href: "/dashboard/uploads?stuck=1",
      priority: "medium",
    });
  });

  it("orders overdue before AI failed (both high)", () => {
    const data = {
      kpis: { tasks_overdue: 1, stuckUploads: 0, failedJobs24h: 2 },
      queues: {
        tasksOverdue: [{ id: "t1", title: "Overdue task", due_date: "2025-01-01" }],
        tasksOpenToday: [],
        reportsPendingReview: [],
        workersOpenShiftNoReportToday: [],
        stuckUploads: [],
        aiFailed: [],
      },
    };
    const items = buildPriorityItems(data);
    expect(items[0].id).toBe("overdue-t1");
    expect(items[1].id).toBe("ai-failed");
    expect(items[1].priority).toBe("high");
  });

  it("limits to 7 items", () => {
    const data = {
      kpis: { tasks_overdue: 0, stuckUploads: 0, failedJobs24h: 0 },
      queues: {
        tasksOverdue: Array.from({ length: 10 }, (_, i) => ({
          id: `t-${i}`,
          title: `Task ${i}`,
          due_date: "2025-03-01",
        })),
        tasksOpenToday: [],
        reportsPendingReview: [],
        workersOpenShiftNoReportToday: [],
        stuckUploads: [],
        aiFailed: [],
      },
    };
    const items = buildPriorityItems(data);
    expect(items).toHaveLength(7);
  });

  it("uses a resolved worker label when a shift is open without a report", () => {
    const data = {
      kpis: { tasks_overdue: 0, stuckUploads: 0, failedJobs24h: 0 },
      queues: {
        tasksOverdue: [],
        tasksOpenToday: [],
        reportsPendingReview: [],
        workersOpenShiftNoReportToday: [
          { user_id: "abcdef12-3456", user_label: "Alex Builder", day_date: "2026-12-19" },
        ],
        stuckUploads: [],
        aiFailed: [],
      },
    };
    const items = buildPriorityItems(data);
    expect(items[0]).toMatchObject({
      title: "Shift open — no report (2026-12-19)",
      reason: "Worker Alex Builder",
      href: "/dashboard/workers/abcdef12-3456",
    });
  });
});

describe("localizePriorityItems", () => {
  const t = (key: string, values?: Record<string, string | number>) => {
    if (!values) return key;
    return `${key}:${JSON.stringify(values)}`;
  };

  it("localizes known generated templates and leaves task titles unchanged", () => {
    const items = localizePriorityItems(
      [
        {
          id: "overdue-t1",
          title: "Install wiring",
          reason: "Task past due date",
          href: "/dashboard/tasks/t1",
          priority: "high",
        },
        {
          id: "ai-failed",
          title: "2 AI job(s) failed (24h)",
          reason: "Review failures and retry or fix inputs",
          href: "/dashboard/ai?status=failed",
          priority: "high",
        },
        {
          id: "stuck-uploads",
          title: "3 upload(s) stuck >4h",
          reason: "May block analysis — check media pipeline",
          href: "/dashboard/uploads?stuck=1",
          priority: "medium",
        },
        {
          id: "report-r1",
          title: "Report pending approval",
          reason: "Report 12345678… needs review",
          href: "/dashboard/reports/r1",
          priority: "medium",
        },
        {
          id: "noreport-u1-2026-12-19",
          title: "Shift open — no report (2026-12-19)",
          reason: "Worker Alex Builder",
          href: "/dashboard/workers/u1",
          priority: "medium",
        },
        {
          id: "open-t2",
          title: "Pour slab",
          reason: "Due today",
          href: "/dashboard/tasks/t2",
          priority: "medium",
        },
      ],
      t
    );
    expect(items[0].title).toBe("Install wiring");
    expect(items[0].reason).toBe("priorityTaskPastDue");
    expect(items[1].title).toBe('priorityAiFailedTitle:{"count":2}');
    expect(items[2].title).toBe('priorityStuckUploadsTitle:{"count":3}');
    expect(items[3].reason).toBe('priorityReportPendingReason:{"id":"12345678…"}');
    expect(items[4].title).toBe('priorityShiftOpenTitle:{"date":"2026-12-19"}');
    expect(items[5].reason).toBe("priorityDueToday");
  });

  it("passes unknown copy through unchanged", () => {
    const item = localizePriorityItem(
      {
        id: "custom",
        title: "Custom title",
        reason: "Custom reason",
        href: "/dashboard",
        priority: "low",
      },
      t
    );
    expect(item.title).toBe("Custom title");
    expect(item.reason).toBe("Custom reason");
  });
});
