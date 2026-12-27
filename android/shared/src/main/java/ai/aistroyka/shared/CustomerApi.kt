package ai.aistroyka.shared

import kotlinx.serialization.Serializable

/**
 * Customer portal endpoints. Requires [AppRuntime.apiClientProfile] = `android_customer`.
 * Parity with iOS CustomerAPI / portal routes.
 */
object CustomerApi {

    suspend fun me(): MeResponse = ApiClient.request("me")

    suspend fun portalProjects(): List<PortalProjectDto> {
        val r: PortalProjectsResponse = ApiClient.request("portal/projects")
        return r.data.orEmpty()
    }

    suspend fun portalProject(id: String): PortalProjectViewDto {
        val r: PortalProjectViewResponse = ApiClient.request("portal/projects/$id")
        return r.data ?: throw ApiError(null, null, "No portal project data")
    }

    suspend fun changeOrders(projectId: String): List<ChangeOrderListItemDto> {
        val r: ChangeOrdersListResponse = ApiClient.request("portal/projects/$projectId/change-orders")
        return r.data.orEmpty()
    }

    suspend fun changeOrder(projectId: String, changeOrderId: String): ChangeOrderDetailDto {
        val r: ChangeOrderDetailResponse =
            ApiClient.request("portal/projects/$projectId/change-orders/$changeOrderId")
        return r.data ?: throw ApiError(null, null, "No change-order data")
    }

    suspend fun respondToChangeOrder(
        projectId: String,
        changeOrderId: String,
        decision: String,
        expectedUpdatedAt: String,
    ): ChangeOrderDetailDto {
        val body = ChangeOrderDecisionBody(decision = decision, expected_updated_at = expectedUpdatedAt)
        val json = ApiClient.json.encodeToString(ChangeOrderDecisionBody.serializer(), body)
        val r: ChangeOrderDetailResponse = ApiClient.request(
            path = "portal/projects/$projectId/change-orders/$changeOrderId/respond",
            method = "POST",
            jsonBody = json,
        )
        return r.data ?: throw ApiError(null, null, "No change-order data after respond")
    }

    suspend fun stakeholderNotifications(projectId: String, limit: Int = 30): StakeholderNotificationsResponse {
        return ApiClient.request("projects/$projectId/stakeholder-notifications?limit=$limit")
    }

    suspend fun markStakeholderNotificationRead(projectId: String, notificationId: String) {
        ApiClient.requestVoid(
            path = "projects/$projectId/stakeholder-notifications/$notificationId/read",
            method = "POST",
            jsonBody = "{}",
        )
    }

    suspend fun respondToPortalDecision(projectId: String, requestId: String, decision: String) {
        val body = DecisionBody(decision = decision)
        val json = ApiClient.json.encodeToString(DecisionBody.serializer(), body)
        ApiClient.requestVoid(
            path = "portal/projects/$projectId/decisions/$requestId/respond",
            method = "POST",
            jsonBody = json,
        )
    }

    suspend fun respondToEstimate(projectId: String, estimateId: String, decision: String) {
        val body = DecisionBody(decision = decision)
        val json = ApiClient.json.encodeToString(DecisionBody.serializer(), body)
        ApiClient.requestVoid(
            path = "projects/$projectId/estimates/$estimateId/respond",
            method = "POST",
            jsonBody = json,
        )
    }

    @Serializable
    private data class DecisionBody(
        val decision: String,
    )

    @Serializable
    private data class ChangeOrderDecisionBody(
        val decision: String,
        val expected_updated_at: String,
    )
}
