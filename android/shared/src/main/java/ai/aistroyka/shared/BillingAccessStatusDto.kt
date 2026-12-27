package ai.aistroyka.shared

import kotlinx.serialization.Serializable

/**
 * Native access decision only. Website URLs are deliberately absent: ApiClient's
 * ignoreUnknownKeys decoder discards them before they can enter UI or saved state.
 */
@Serializable
data class BillingAccessStatusDto(
    val allowed: Boolean = false,
    val reason: String? = null,
)
