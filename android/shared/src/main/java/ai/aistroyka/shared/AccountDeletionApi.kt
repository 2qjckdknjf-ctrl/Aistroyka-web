package ai.aistroyka.shared

import kotlinx.serialization.Serializable

@Serializable
data class AccountDeletionConfirmation(
    val confirm: String = "DELETE",
)

@Serializable
data class AccountDeletionStatus(
    val deleted: Boolean,
)

@Serializable
data class AccountDeletionResponse(
    val data: AccountDeletionStatus,
)

object AccountDeletionApi {
    suspend fun deleteOwnAccount(): AccountDeletionStatus {
        val json = ApiClient.json.encodeToString(
            AccountDeletionConfirmation.serializer(),
            AccountDeletionConfirmation(),
        )
        val response: AccountDeletionResponse = ApiClient.request(
            path = "account",
            method = "DELETE",
            jsonBody = json,
        )
        return response.data
    }
}
