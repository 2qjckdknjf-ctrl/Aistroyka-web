package ai.aistroyka.shared

/**
 * Customer project-detail notification error transitions.
 * Successful mark-read must clear a previous mark-read/load error.
 */
object CustomerNotificationErrorState {
    fun afterMarkReadAttempt(
        previous: String?,
        succeeded: Boolean,
        failureMessage: String?,
    ): String? {
        if (succeeded) return null
        val trimmed = failureMessage?.trim().orEmpty()
        if (trimmed.isNotEmpty()) return failureMessage
        return previous
    }
}
