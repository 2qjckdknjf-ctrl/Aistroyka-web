package ai.aistroyka.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CustomerNotificationsLoadStateTest {
    @Test
    fun successfulFetchReplacesListAndClearsError() {
        val result = CustomerNotificationsLoad.afterFetch(
            previousItems = listOf("old"),
            previousUnread = 1,
            succeeded = true,
            items = listOf("new"),
            unread = 0,
            failureMessage = "Could not load updates.",
        )
        assertEquals(listOf("new"), result.items)
        assertEquals(0, result.unread)
        assertNull(result.error)
    }

    @Test
    fun failedFetchKeepsPreviousListAndShowsError() {
        val result = CustomerNotificationsLoad.afterFetch(
            previousItems = listOf("old"),
            previousUnread = 1,
            succeeded = false,
            items = emptyList<String>(),
            unread = 0,
            failureMessage = "Could not load updates.",
        )
        assertEquals(listOf("old"), result.items)
        assertEquals(1, result.unread)
        assertEquals("Could not load updates.", result.error)
    }

    @Test
    fun failedFirstFetchDoesNotLookLikeAnEmptySuccess() {
        val result = CustomerNotificationsLoad.afterFetch(
            previousItems = emptyList<String>(),
            previousUnread = 0,
            succeeded = false,
            items = emptyList(),
            unread = 0,
            failureMessage = "Could not load updates.",
        )
        assertEquals(emptyList<String>(), result.items)
        assertEquals("Could not load updates.", result.error)
    }
}
