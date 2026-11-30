package ai.aistroyka.shared

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class MeResponse(val data: MeData? = null) {
    @Serializable
    data class MeData(
        @SerialName("tenant_id") val tenantId: String? = null,
        @SerialName("user_id") val userId: String? = null,
        val role: String? = null,
        val email: String? = null,
        @SerialName("tenant_name") val tenantName: String? = null,
    )
}

@Serializable
data class ReportListItemDto(
    val id: String,
    @SerialName("user_id") val userId: String? = null,
    @SerialName("day_id") val dayId: String? = null,
    val status: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("submitted_at") val submittedAt: String? = null,
    @SerialName("task_id") val taskId: String? = null,
    @SerialName("project_id") val projectId: String? = null,
    @SerialName("media_count") val mediaCount: Int? = null,
    @SerialName("analysis_status") val analysisStatus: String? = null,
)

@Serializable
data class ReportsListResponse(val data: List<ReportListItemDto>? = null)

@Serializable
data class ReportMediaItemDto(
    @SerialName("media_id") val mediaId: String? = null,
    @SerialName("upload_session_id") val uploadSessionId: String? = null,
)

@Serializable
data class ReportDetailDto(
    val id: String? = null,
    @SerialName("tenant_id") val tenantId: String? = null,
    @SerialName("user_id") val userId: String? = null,
    @SerialName("task_id") val taskId: String? = null,
    @SerialName("day_id") val dayId: String? = null,
    val status: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("submitted_at") val submittedAt: String? = null,
    @SerialName("reviewed_at") val reviewedAt: String? = null,
    @SerialName("reviewed_by") val reviewedBy: String? = null,
    @SerialName("manager_note") val managerNote: String? = null,
    val media: List<ReportMediaItemDto>? = null,
)

@Serializable
data class ReportDetailResponse(val data: ReportDetailDto? = null)

@Serializable
data class TaskDetailDto(
    val id: String? = null,
    val title: String? = null,
    val status: String? = null,
    @SerialName("project_id") val projectId: String? = null,
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("assigned_to") val assignedTo: String? = null,
    @SerialName("report_id") val reportId: String? = null,
    @SerialName("report_status") val reportStatus: String? = null,
)

@Serializable
data class TaskDetailResponse(val data: TaskDetailDto? = null)

/** GET /api/v1/reports/:id/analysis-status — flat JSON (not wrapped in data). */
@Serializable
data class ReportAnalysisStatusDto(
    val status: String,
    @SerialName("reportId") val reportId: String? = null,
    val jobCount: Int? = null,
    val summary: AnalysisJobSummaryDto? = null,
)

@Serializable
data class AnalysisJobSummaryDto(
    val mediaTotal: Int? = null,
    val analyzed: Int? = null,
    val failed: Int? = null,
)

@Serializable
data class ProjectMediaItemDto(
    val id: String,
    @SerialName("file_url") val fileUrl: String,
    val type: String? = null,
    @SerialName("uploaded_at") val uploadedAt: String? = null,
)

@Serializable
data class ProjectMediaListResponse(val data: List<ProjectMediaItemDto>? = null)

@Serializable
data class OpsOverviewDto(
    val kpis: OpsOverviewKpisDto? = null,
    val queues: OpsOverviewQueuesDto? = null,
)

/** Mirrors `getOpsOverview` JSON (mixed camelCase + snake_case in kpis). */
@Serializable
data class OpsOverviewKpisDto(
    val activeProjects: Int? = null,
    val activeWorkersToday: Int? = null,
    val reportsToday: Int? = null,
    val stuckUploads: Int? = null,
    val offlineDevices: Int? = null,
    val failedJobs24h: Int? = null,
    @SerialName("tasks_assigned_today") val tasksAssignedToday: Int? = null,
    @SerialName("tasks_completed_today") val tasksCompletedToday: Int? = null,
    @SerialName("tasks_open_today") val tasksOpenToday: Int? = null,
    @SerialName("tasks_overdue") val tasksOverdue: Int? = null,
)

@Serializable
data class OpsOverviewQueuesDto(
    @SerialName("reportsPendingReview") val reportsPendingReview: List<OpsQueueReportItemDto>? = null,
)

@Serializable
data class OpsQueueReportItemDto(
    val id: String? = null,
    val status: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
)

/** GET /api/v1/projects/:id/completeness/templates — AIS-RULE-015 (contractor-internal). */
@Serializable
data class CompletenessTemplatesResponse(
    val data: CompletenessTemplatesData? = null,
) {
    @Serializable
    data class CompletenessTemplatesData(
        val templates: List<TradeCompletenessTemplateDto>? = null,
    )
}

@Serializable
data class TradeCompletenessTemplateDto(
    val id: String,
    val version: String? = null,
    val status: String? = null,
    val trade: String,
    @SerialName("work_element_type") val workElementType: String? = null,
    @SerialName("requirement_count") val requirementCount: Int? = null,
)

@Serializable
data class CompletenessEvaluateBody(
    @SerialName("template_id") val templateId: String,
    val inventory: List<CompletenessEvidenceInventoryItemDto> = emptyList(),
)

@Serializable
data class CompletenessEvidenceInventoryItemDto(
    @SerialName("evidence_kind") val evidenceKind: String,
    val status: String,
    @SerialName("source_ref") val sourceRef: String? = null,
)

@Serializable
data class CompletenessEvaluateResponse(
    val data: CompletenessEvaluateResultDto? = null,
)

@Serializable
data class CompletenessEvaluateResultDto(
    @SerialName("evaluation_id") val evaluationId: String? = null,
    val evaluation: TradeCompletenessEvaluationDto,
)

@Serializable
data class TradeCompletenessEvaluationDto(
    val templateId: String,
    val templateVersion: String? = null,
    val trade: String? = null,
    val verdict: String,
    val missingRequiredCount: Int = 0,
    val missingRecommendedCount: Int = 0,
    val questions: List<String> = emptyList(),
)

/** GET /api/v1/projects/:id/reconciliation/findings — AIS-RECON-017. */
@Serializable
data class ReconciliationFindingsResponse(
    val data: ReconciliationFindingsData? = null,
) {
    @Serializable
    data class ReconciliationFindingsData(
        val findings: List<ReconciliationFindingDto>? = null,
    )
}

@Serializable
data class ReconciliationFindingDto(
    val id: String,
    @SerialName("project_id") val projectId: String? = null,
    val kind: String,
    val status: String,
    val title: String,
    val summary: String,
    @SerialName("expected_quantity") val expectedQuantity: Double? = null,
    @SerialName("observed_quantity") val observedQuantity: Double? = null,
    val unit: String? = null,
    val uncertainty: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
)

/** GET /api/v1/projects/:id/defects — punch list (Phase 8). */
@Serializable
data class DefectListResponse(
    val data: List<DefectListItemDto>? = null,
)

@Serializable
data class DefectListItemDto(
    val id: String,
    val title: String,
    val status: String,
    @SerialName("is_blocking") val isBlocking: Boolean = false,
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("updated_at") val updatedAt: String? = null,
)

/**
 * GET /api/v1/projects/:id/defects/:defectId.
 * Manager audience returns the full row + events; stakeholder audience returns a public subset,
 * so everything beyond id/title/status is optional.
 */
@Serializable
data class DefectDetailResponse(
    val data: DefectDetailDto? = null,
    val audience: String? = null,
)

@Serializable
data class DefectDetailDto(
    val id: String,
    val title: String,
    val status: String,
    val description: String? = null,
    @SerialName("is_blocking") val isBlocking: Boolean = false,
    @SerialName("due_date") val dueDate: String? = null,
    val severity: String? = null,
    @SerialName("resolution_note") val resolutionNote: String? = null,
    @SerialName("resolved_at") val resolvedAt: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("updated_at") val updatedAt: String? = null,
    val events: List<DefectEventDto> = emptyList(),
)

@Serializable
data class DefectEventDto(
    val id: String,
    @SerialName("from_status") val fromStatus: String? = null,
    @SerialName("to_status") val toStatus: String,
    val note: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
)
