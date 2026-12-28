package ai.aistroyka.shared

/**
 * Customer actions inbox load result.
 * A failed fetch must remain an error, not an empty successful list.
 */
data class CustomerActionsLoadState<T>(
    val items: List<T>,
    val error: String?,
)

object CustomerActionsLoad {
    fun <T> afterFetch(
        previousItems: List<T>,
        succeeded: Boolean,
        items: List<T>?,
        failureMessage: String?,
    ): CustomerActionsLoadState<T> {
        if (succeeded) {
            return CustomerActionsLoadState(
                items = items.orEmpty(),
                error = null,
            )
        }
        val message = failureMessage?.trim().orEmpty()
        return CustomerActionsLoadState(
            items = previousItems,
            error = if (message.isNotEmpty()) failureMessage else "Could not load actions.",
        )
    }
}
