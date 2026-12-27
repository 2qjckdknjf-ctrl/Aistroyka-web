"use client";

import { useState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  Badge,
  Skeleton,
  Button,
  Modal,
  Select,
  Input,
  Textarea,
} from "@/components/ui";
import { CanonSurface } from "@/components/canon/CanonSurface";
import { TaskChatPanel } from "@/components/dashboard/TaskChatPanel";
import { workerOptionLabel } from "@/lib/dashboard/worker-option-label";

interface TaskDetail {
  id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  status: string;
  assigned_to: string | null;
  due_date: string | null;
  report_id?: string | null;
  report_status?: string | null;
  created_at?: string;
  updated_at?: string;
  priority?: string | null;
}

function statusVariant(s: string): "neutral" | "success" | "warning" | "danger" {
  switch (s) {
    case "done":
      return "success";
    case "cancelled":
      return "danger";
    case "in_progress":
      return "warning";
    default:
      return "neutral";
  }
}

export function DashboardTaskDetailClient({
  taskId,
  skin = "default",
}: {
  taskId: string;
  skin?: "default" | "canon";
}) {
  const tDetail = useTranslations("dashboardDetail");
  const tCommon = useTranslations("common");
  const isCanon = skin === "canon";
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [workers, setWorkers] = useState<{ user_id: string; label?: string | null }[]>([]);
  const [assigningWorkerId, setAssigningWorkerId] = useState("");
  const [savingPriority, setSavingPriority] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const activeTaskIdRef = useRef(taskId);
  activeTaskIdRef.current = taskId;

  const fetchTask = (opts?: { clearCurrent?: boolean }) => {
    const requestedId = taskId;
    setLoading(true);
    // Clear only when switching task ids — routine assign/edit/priority refetch
    // must keep the panel + chat mounted (Bugbot).
    if (opts?.clearCurrent) {
      setTask(null);
      setError(null);
    }
    fetch(`/api/v1/tasks/${requestedId}`, { credentials: "include" })
      .then((r) => {
        if (r.status === 404) throw new Error("Not found");
        if (r.status === 403) throw new Error("Forbidden");
        if (!r.ok) throw new Error(r.statusText);
        return r.json();
      })
      .then((json: { data?: TaskDetail }) => {
        if (requestedId !== activeTaskIdRef.current) return;
        setTask(json.data ?? null);
        setError(null);
      })
      .catch((e) => {
        if (requestedId !== activeTaskIdRef.current) return;
        setError(e instanceof Error ? e.message : "Failed to load");
        setTask(null);
      })
      .finally(() => {
        if (requestedId !== activeTaskIdRef.current) return;
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchTask({ clearCurrent: true });
    // Intentionally only re-run when the selected task id changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchTask closes over latest taskId
  }, [taskId]);

  useEffect(() => {
    if (assignOpen && task) {
      const projectId = task.project_id;
      if (projectId) {
        fetch(`/api/v1/projects/${projectId}/workers?limit=100`, { credentials: "include" })
          .then((r) => (r.ok ? r.json() : { data: [] }))
          .then((json: { data?: { user_id: string; label?: string | null }[] }) => setWorkers(json.data ?? []));
      } else {
        fetch("/api/v1/workers", { credentials: "include" })
          .then((r) => (r.ok ? r.json() : { data: [] }))
          .then((json: { data?: { user_id: string; label?: string | null }[] }) => setWorkers(json.data ?? []));
      }
    } else {
      setWorkers([]);
      setAssigningWorkerId("");
    }
  }, [assignOpen, task]);

  const handleAssign = () => {
    if (!assigningWorkerId) return;
    fetch(`/api/v1/tasks/${taskId}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ worker_id: assigningWorkerId }),
    })
      .then((r) => {
        if (r.ok) {
          setAssignOpen(false);
          fetchTask();
        } else return Promise.reject();
      })
      .catch(() => {});
  };

  const patchPriority = (priority: string) => {
    if (savingPriority) return;
    setSavingPriority(true);
    fetch(`/api/v1/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ priority }),
    })
      .then((r) => (r.ok ? fetchTask() : Promise.reject()))
      .catch(() => {})
      .finally(() => setSavingPriority(false));
  };

  const patchStatus = (status: string) => {
    setActionError(null);
    fetch(`/api/v1/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    })
      .then(async (r) => {
        if (r.ok) {
          fetchTask();
          return;
        }
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? tDetail("taskStatusUpdateFailed"));
      })
      .catch((e) => {
        setActionError(e instanceof Error ? e.message : tDetail("taskStatusUpdateFailed"));
      });
  };

  const openEdit = () => {
    if (!task) return;
    setEditTitle(task.title);
    setEditDescription(task.description ?? "");
    setEditOpen(true);
  };

  const saveEdit = () => {
    if (!editTitle.trim() || savingEdit) return;
    setSavingEdit(true);
    fetch(`/api/v1/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        title: editTitle.trim(),
        description: editDescription.trim() || null,
      }),
    })
      .then((r) => {
        if (!r.ok) return Promise.reject();
        setEditOpen(false);
        return fetchTask();
      })
      .catch(() => {})
      .finally(() => setSavingEdit(false));
  };

  if (loading && !task) {
    return (
      <CanonSurface isCanon={isCanon}>
        <Skeleton lines={6} />
      </CanonSurface>
    );
  }

  if (error || !task) {
    return (
      <CanonSurface isCanon={isCanon}>
        <p className="text-aistroyka-text-secondary">{error ?? "Not found"}</p>
      </CanonSurface>
    );
  }

  return (
    <>
      <CanonSurface isCanon={isCanon} contentClassName="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-aistroyka-title3 font-semibold text-aistroyka-text-primary">
              {task.title}
            </h2>
            <Badge variant={statusVariant(task.status)} className="mt-1">
              {task.status}
            </Badge>
            <label className="mt-2 flex items-center gap-2 text-aistroyka-caption text-aistroyka-text-secondary">
              <span>{tDetail("priority")}</span>
              <Select
                value={task.priority === "low" || task.priority === "high" ? task.priority : "medium"}
                disabled={savingPriority}
                onChange={(e) => patchPriority(e.target.value)}
                aria-label={tDetail("priority")}
              >
                <option value="low">{tDetail("priorityLow")}</option>
                <option value="medium">{tDetail("priorityMedium")}</option>
                <option value="high">{tDetail("priorityHigh")}</option>
              </Select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={openEdit}>
              {tDetail("editDetails")}
            </Button>
            {(task.status === "pending" || task.status === "in_progress") && (
              <>
                <Button variant="secondary" size="sm" onClick={() => patchStatus("done")}>
                  {tDetail("markDone")}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => patchStatus("cancelled")}>
                  {tDetail("cancelTask")}
                </Button>
              </>
            )}
            <Button variant="secondary" size="sm" onClick={() => setAssignOpen(true)}>
              {task.assigned_to ? tDetail("reassign") : tDetail("assign")}
            </Button>
          </div>
        </div>
        {actionError ? (
          <p className="text-sm text-aistroyka-error" role="alert">
            {actionError}
          </p>
        ) : null}
        {task.description ? (
          <p className="text-aistroyka-body text-aistroyka-text-secondary whitespace-pre-wrap">{task.description}</p>
        ) : null}
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-aistroyka-caption">
          <div>
            <dt className="text-aistroyka-text-tertiary">{tDetail("project")}</dt>
            <dd>
              {task.project_id ? (
                <Link href={`/dashboard/projects/${task.project_id}`} className="text-aistroyka-accent hover:underline">
                  {task.project_id}
                </Link>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-aistroyka-text-tertiary">{tDetail("assigned")}</dt>
            <dd>
              {task.assigned_to ? (
                <Link href={`/dashboard/workers/${task.assigned_to}`} className="text-aistroyka-accent hover:underline">
                  {task.assigned_to}
                </Link>
              ) : (
                tDetail("unassigned")
              )}
            </dd>
          </div>
          <div>
            <dt className="text-aistroyka-text-tertiary">{tDetail("due")}</dt>
            <dd>{task.due_date ? new Date(task.due_date).toLocaleDateString() : "—"}</dd>
          </div>
          <div>
            <dt className="text-aistroyka-text-tertiary">{tDetail("linkedReport")}</dt>
            <dd>
              {task.report_id ? (
                <Link href={`/dashboard/daily-reports/${task.report_id}`} className="text-aistroyka-accent hover:underline">
                  {tDetail("viewReport")} ({task.report_status ?? ""})
                </Link>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>
      </CanonSurface>

      <TaskChatPanel taskId={taskId} />

      {editOpen ? (
        <Modal open={true} title={tDetail("editDetails")} onClose={() => setEditOpen(false)}>
          <div className="space-y-3">
            <label className="block text-aistroyka-caption font-medium text-aistroyka-text-secondary">
              {tDetail("taskTitle")}
              <Input
                className="mt-1"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </label>
            <label className="block text-aistroyka-caption font-medium text-aistroyka-text-secondary">
              {tDetail("description")}
              <Textarea
                className="mt-1"
                rows={4}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button type="button" onClick={saveEdit} disabled={savingEdit || !editTitle.trim()}>
                {savingEdit ? tCommon("loading") : tCommon("save")}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {assignOpen && (
        <Modal open={true} title={tDetail("assignTask")} onClose={() => setAssignOpen(false)}>
          <div className="space-y-3">
            <Select value={assigningWorkerId} onChange={(e) => setAssigningWorkerId(e.target.value)}>
              <option value="">{tDetail("selectWorker")}</option>
              {workers.map((w) => (
                <option key={w.user_id} value={w.user_id}>
                  {workerOptionLabel(w)}
                </option>
              ))}
            </Select>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setAssignOpen(false)}>
                {tDetail("cancel")}
              </Button>
              <Button onClick={handleAssign} disabled={!assigningWorkerId}>
                {tDetail("assign")}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
