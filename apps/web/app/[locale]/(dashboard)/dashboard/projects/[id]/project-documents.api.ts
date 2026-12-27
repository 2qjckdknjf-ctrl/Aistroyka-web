
export const PROJECT_DOCUMENTS_MEDIA_BUCKET = "media";
export const PROJECT_DOCUMENTS_MAX_UPLOAD_MB = 25;

export interface ProjectDocumentRow {
  id: string;
  tenant_id: string;
  project_id: string;
  type: string;
  title: string;
  description?: string | null;
  status: string;
  object_path?: string | null;
  report_id?: string | null;
  task_id?: string | null;
  milestone_id?: string | null;
  decision_comment?: string | null;
  decided_by?: string | null;
  created_at: string;
  updated_at: string;
}

export function projectDocumentFileUrl(objectPath: string | null | undefined, projectId: string, documentId: string): string | null {
  if (!objectPath) return null;
  return `/api/v1/projects/${encodeURIComponent(projectId)}/documents/${encodeURIComponent(documentId)}/original`;
}

export function fileNameFromObjectPath(objectPath: string | null | undefined): string | null {
  if (!objectPath) return null;
  const parts = objectPath.split("/");
  const fileName = parts[parts.length - 1];
  return fileName || objectPath;
}

export async function fetchProjectDocuments(projectId: string): Promise<ProjectDocumentRow[]> {
  const res = await fetch(`/api/v1/projects/${projectId}/documents`, { credentials: "include" });
  if (!res.ok) return [];
  const json = await res.json();
  return json.data ?? [];
}

export async function createProjectDocument(
  projectId: string,
  body: {
    type: string;
    title: string;
    description?: string;
    report_id?: string;
    task_id?: string;
    milestone_id?: string;
  },
): Promise<ProjectDocumentRow> {
  const res = await fetch(`/api/v1/projects/${projectId}/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? "CREATE_FAILED");
  }
  const json = await res.json();
  return json.data;
}

export async function uploadProjectDocumentFile(
  projectId: string,
  documentId: string,
  file: File,
): Promise<ProjectDocumentRow> {
  const form = new FormData();
  form.set("file", file);
  const res = await fetch(`/api/v1/projects/${projectId}/documents/${documentId}/upload`, {
    method: "POST",
    credentials: "include",
    body: form,
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? "UPLOAD_FAILED");
  }
  const json = await res.json();
  const payload = json.data as ProjectDocumentRow | { document?: ProjectDocumentRow };
  if (payload && typeof payload === "object" && "document" in payload && payload.document) {
    return payload.document;
  }
  return payload as ProjectDocumentRow;
}

export type DocumentAnalysisObservation = {
  kind: string;
  label: string;
  uncertainty: string;
};

export type DocumentAnalysisPayload = {
  document_id: string;
  status: "advisory" | "unknown" | "failed";
  reason: string | null;
  human_review_required: true;
  file_kind: string;
  file_readable: boolean;
  source: string;
  observations: DocumentAnalysisObservation[];
  vision: {
    stage: string;
    risk_level: string;
    detected_issues: string[];
    recommendations: string[];
  } | null;
};

export async function fetchProjectDocumentAnalysis(
  projectId: string,
  documentId: string
): Promise<DocumentAnalysisPayload> {
  const res = await fetch(
    `/api/v1/projects/${projectId}/documents/${documentId}/analysis`,
    { credentials: "include" }
  );
  const json = (await res.json().catch(() => ({}))) as {
    data?: DocumentAnalysisPayload;
    error?: string;
  };
  if (!res.ok || !json.data) {
    throw new Error(json.error ?? "ANALYSIS_FAILED");
  }
  return json.data;
}

export async function runProjectDocumentAnalysis(
  projectId: string,
  documentId: string
): Promise<DocumentAnalysisPayload> {
  const res = await fetch(
    `/api/v1/projects/${projectId}/documents/${documentId}/analysis`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ include_vision: true }),
    }
  );
  const json = (await res.json().catch(() => ({}))) as {
    data?: DocumentAnalysisPayload;
    error?: string;
  };
  if (!res.ok || !json.data) {
    throw new Error(json.error ?? "ANALYSIS_FAILED");
  }
  return json.data;
}

export async function updateProjectDocument(
  projectId: string,
  documentId: string,
  body: {
    status?: string;
    report_id?: string;
    task_id?: string;
    milestone_id?: string;
    decision_comment?: string;
  },
): Promise<ProjectDocumentRow> {
  const res = await fetch(`/api/v1/projects/${projectId}/documents/${documentId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? "UPDATE_FAILED");
  }
  const json = await res.json();
  return json.data;
}
