package ai.aistroyka.shared

/**
 * Customer change-order list load result.
 * A failed fetch must remain an error, not an empty successful list.
 */
data class CustomerChangeOrdersLoadState<T>(
    val items: List<T>,
    val error: String?,
)

object CustomerChangeOrdersLoad {
    fun <T> afterFetch(
        previousItems: List<T>,
        succeeded: Boolean,
        items: List<T>?,
        failureMessage: String?,
    ): CustomerChangeOrdersLoadState<T> {
        if (succeeded) {
            return CustomerChangeOrdersLoadState(
                items = items.orEmpty(),
                error = null,
            )
        }
        val message = failureMessage?.trim().orEmpty()
        return CustomerChangeOrdersLoadState(
            items = previousItems,
            error = if (message.isNotEmpty()) failureMessage else "Could not load change orders.",
        )
    }
}
