package ai.aistroyka.shared

import java.util.Locale

/** Access checking has no browser destination, including for unknown status reasons. */
object NativeAccessPolicy {
    fun preferredLocale(raw: String? = null): String {
        val code = (raw ?: Locale.getDefault().language).lowercase(Locale.ROOT).take(2)
        return when (code) {
            "ru", "es", "it" -> code
            else -> "en"
        }
    }

    /**
     * Preserve the existing three apps' transport-error behavior: status failures
     * proceed to their existing authenticated bootstrap/tenant/role checks.
     * This is not proof of an active entitlement; changing that behavior is a
     * separate access-policy change. An explicit allowed=false still blocks entry.
     */
    suspend fun allowsEntry(fetchStatus: suspend () -> BillingAccessStatusDto): Boolean =
        try {
            fetchStatus().allowed
        } catch (_: Exception) {
            true
        }
}
