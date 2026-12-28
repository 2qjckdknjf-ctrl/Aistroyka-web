package ai.aistroyka.shared

/**
 * Customer notification list load result.
 * A failed fetch must remain an error, not an empty successful list.
 */
data class CustomerNotificationsLoadState<T>(
    val items: List<T>,
    val unread: Int,
    val error: String?,
)

object CustomerNotificationsLoad {
    fun <T> afterFetch(
        previousItems: List<T>,
        previousUnread: Int,
        succeeded: Boolean,
        items: List<T>?,
        unread: Int?,
        failureMessage: String?,
    ): CustomerNotificationsLoadState<T> {
        if (succeeded) {
            return CustomerNotificationsLoadState(
                items = items.orEmpty(),
                unread = unread ?: 0,
                error = null,
            )
        }
        val message = failureMessage?.trim().orEmpty()
        return CustomerNotificationsLoadState(
            items = previousItems,
            unread = previousUnread,
            error = if (message.isNotEmpty()) failureMessage else "Could not load updates.",
        )
    }
}
