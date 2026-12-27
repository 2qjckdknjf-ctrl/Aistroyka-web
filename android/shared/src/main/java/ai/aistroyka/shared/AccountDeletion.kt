package ai.aistroyka.shared

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable

enum class AccountDeletionFailure { AUTH_REQUIRED, BLOCKED, UNAVAILABLE, LOCAL_CLEANUP, UNRESOLVED }
data class AccountDeletionState(val deleting: Boolean = false, val failure: AccountDeletionFailure? = null, val deleted: Boolean = false)

@Serializable
internal data class AccountDeletionRequest(val confirm: String)
@Serializable
internal data class AccountDeletionData(val deleted: Boolean = false)
@Serializable
internal data class AccountDeletionResponse(val data: AccountDeletionData? = null)

object AccountDeletionApi {
    suspend fun deleteOwnAccount() {
        val response: AccountDeletionResponse = ApiClient.request(
            path = "account",
            method = "DELETE",
            jsonBody = ApiClient.json.encodeToString(AccountDeletionRequest.serializer(), AccountDeletionRequest("DELETE")),
        )
        // Never clear the session on a generic 2xx or malformed success body.
        requireConfirmedDeletion(response)
    }

    internal fun requireConfirmedDeletion(response: AccountDeletionResponse) {
        if (response.data?.deleted != true) {
            throw ApiError(null, "account_deletion_unavailable", "Account deletion was not confirmed.")
        }
    }
}

/** Only an explicit UI confirmation calls this controller; failures keep the session and local drafts. */
class AccountDeletionController(
    private val scope: CoroutineScope,
    private val request: suspend () -> Unit = { AccountDeletionApi.deleteOwnAccount() },
    private val clearSession: suspend () -> Unit = { AuthService.signOut() },
    private val beforeClearSession: suspend () -> Unit = {},
    private val beforeRequest: suspend () -> Unit = {},
    private val onRequestFailure: suspend (Exception) -> AccountDeletionFailure? = { null },
    initialServerConfirmed: Boolean = false,
    initialFailure: AccountDeletionFailure? = null,
    private val onDeleted: suspend () -> Unit,
) {
    private var serverConfirmed = initialServerConfirmed
    private val mutableState = MutableStateFlow(AccountDeletionState(failure = initialFailure))
    val state: StateFlow<AccountDeletionState> = mutableState.asStateFlow()

    fun clearFailure() {
        if (!mutableState.value.deleting && mutableState.value.failure !in setOf(AccountDeletionFailure.LOCAL_CLEANUP, AccountDeletionFailure.UNRESOLVED)) {
            mutableState.value = mutableState.value.copy(failure = null)
        }
    }

    fun deleteConfirmed() {
        if (mutableState.value.deleting || mutableState.value.deleted) return
        mutableState.value = AccountDeletionState(deleting = true)
        scope.launch {
            var requestStarted = false
            try {
                if (!serverConfirmed) {
                    beforeRequest()
                    requestStarted = true
                    request()
                    serverConfirmed = true
                }
            } catch (e: CancellationException) {
                mutableState.value = AccountDeletionState()
                throw e
            } catch (e: Exception) {
                val override = if (requestStarted) {
                    try { onRequestFailure(e) } catch (_: Exception) { AccountDeletionFailure.UNRESOLVED }
                } else null
                val error = e as? ApiError
                mutableState.value = AccountDeletionState(failure = override ?: when {
                    error?.statusCode == 401 -> AccountDeletionFailure.AUTH_REQUIRED
                    error?.code == "account_deletion_blocked" || error?.statusCode == 409 -> AccountDeletionFailure.BLOCKED
                    else -> AccountDeletionFailure.UNAVAILABLE
                })
                return@launch
            }
            // Authentication is cleared only after the server explicitly confirms deletion.
            try {
                beforeClearSession()
                clearSession()
                onDeleted()
                mutableState.value = AccountDeletionState(deleted = true)
            } catch (e: CancellationException) {
                mutableState.value = AccountDeletionState(failure = AccountDeletionFailure.LOCAL_CLEANUP)
                throw e
            } catch (_: Exception) {
                mutableState.value = AccountDeletionState(failure = AccountDeletionFailure.LOCAL_CLEANUP)
            }
        }
    }

    fun resetForNewSession() {
        if (!mutableState.value.deleting) {
            serverConfirmed = false
            mutableState.value = AccountDeletionState()
        }
    }
}
