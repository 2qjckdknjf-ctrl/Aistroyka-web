package ai.aistroyka.shared

import kotlinx.serialization.Serializable

@Serializable
data class UgcReportRequest(
    val kind: String,
    val contentType: String? = null,
    val targetId: String? = null,
    val targetUserId: String? = null,
    val reason: String,
    val details: String,
)

@Serializable
data class UgcReportTicketDto(
    val id: String,
    val subject: String,
    val status: String,
)

@Serializable
data class UgcReportResponse(
    val data: UgcReportTicketDto,
)

object UgcReportApi {
    suspend fun submit(body: UgcReportRequest): UgcReportTicketDto {
        val json = ApiClient.json.encodeToString(UgcReportRequest.serializer(), body)
        val response: UgcReportResponse = ApiClient.request(
            path = "ugc/reports",
            method = "POST",
            jsonBody = json,
        )
        return response.data
    }
}
