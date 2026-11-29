package ai.aistroyka.shared

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class PortalProjectsResponse(val data: List<PortalProjectDto>? = null)

@Serializable
data class PortalProjectDto(
    val id: String,
    val name: String? = null,
)

@Serializable
data class PortalProjectViewResponse(val data: PortalProjectViewDto? = null)

@Serializable
data class PortalProjectViewDto(
    val project: PortalProjectDto,
    val progress: PortalProgressDto? = null,
    val milestones: List<PortalMilestoneDto> = emptyList(),
    val documents: List<PortalDocumentDto> = emptyList(),
    val decisions: List<PortalDecisionDto> = emptyList(),
    val handover: PortalHandoverDto? = null,
    @SerialName("customer_estimates") val customerEstimates: List<PortalEstimateDto> = emptyList(),
    @SerialName("client_requests") val clientRequests: List<PortalClientRequestDto> = emptyList(),
    val capabilities: PortalCapabilitiesDto? = null,
)

@Serializable
data class PortalProgressDto(
    @SerialName("tasks_done") val tasksDone: Int = 0,
    @SerialName("tasks_total") val tasksTotal: Int = 0,
)

@Serializable
data class PortalMilestoneDto(
    val id: String? = null,
    val title: String? = null,
    val status: String? = null,
)

@Serializable
data class PortalDocumentDto(
    val id: String? = null,
    val title: String? = null,
    val status: String? = null,
)

@Serializable
data class PortalDecisionDto(
    val id: String? = null,
    val title: String? = null,
    val status: String? = null,
)

@Serializable
data class PortalHandoverDto(
    val status: String? = null,
    @SerialName("handover_notes") val handoverNotes: String? = null,
    @SerialName("handed_over_at") val handedOverAt: String? = null,
    @SerialName("completed_at") val completedAt: String? = null,
)

@Serializable
data class PortalEstimateDto(
    val id: String,
    val title: String? = null,
    val status: String? = null,
    @SerialName("total_amount") val totalAmount: Double? = null,
    val currency: String? = null,
)

@Serializable
data class PortalClientRequestDto(
    val id: String,
    val kind: String? = null,
    @SerialName("action_mode") val actionMode: String? = null,
    val status: String? = null,
    val title: String? = null,
    val instructions: String? = null,
)

@Serializable
data class PortalCapabilitiesDto(
    @SerialName("can_respond_to_requests") val canRespondToRequests: Boolean? = null,
)

@Serializable
data class ChangeOrdersListResponse(val data: List<ChangeOrderListItemDto>? = null)

@Serializable
data class ChangeOrderListItemDto(
    val id: String,
    val kind: String? = null,
    val status: String? = null,
    val title: String? = null,
    @SerialName("updated_at") val updatedAt: String? = null,
    @SerialName("customer_amount_delta") val customerAmountDelta: Double? = null,
    val currency: String? = null,
) {
    val needsCustomerDecision: Boolean
        get() = status == "proposed" || status == "under_review"
}

@Serializable
data class ChangeOrderDetailResponse(val data: ChangeOrderDetailDto? = null)

@Serializable
data class ChangeOrderDetailDto(
    val id: String,
    val kind: String? = null,
    val status: String? = null,
    val title: String? = null,
    val description: String? = null,
    @SerialName("schedule_impact_level") val scheduleImpactLevel: String? = null,
    @SerialName("schedule_impact_summary") val scheduleImpactSummary: String? = null,
    @SerialName("schedule_delta_days") val scheduleDeltaDays: Int? = null,
    @SerialName("customer_amount_delta") val customerAmountDelta: Double? = null,
    val currency: String? = null,
    @SerialName("updated_at") val updatedAt: String? = null,
) {
    val needsCustomerDecision: Boolean
        get() = status == "proposed" || status == "under_review"
}

@Serializable
data class StakeholderNotificationsResponse(
    val data: List<StakeholderNotificationDto>? = null,
    val unread: Int = 0,
)

@Serializable
data class StakeholderNotificationDto(
    val id: String,
    val kind: String? = null,
    val title: String? = null,
    val body: String? = null,
    @SerialName("read_at") val readAt: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
) {
    val isUnread: Boolean get() = readAt == null
}
