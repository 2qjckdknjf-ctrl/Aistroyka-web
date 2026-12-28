package ai.aistroyka.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CustomerNotificationErrorStateTest {
    @Test
    fun successfulMarkReadClearsPreviousError() {
        assertNull(
            CustomerNotificationErrorState.afterMarkReadAttempt(
                previous = "Could not mark as read.",
                succeeded = true,
                failureMessage = null,
            ),
        )
    }

    @Test
    fun failedMarkReadKeepsFailureMessage() {
        assertEquals(
            "Could not mark as read.",
            CustomerNotificationErrorState.afterMarkReadAttempt(
                previous = "Could not load updates.",
                succeeded = false,
                failureMessage = "Could not mark as read.",
            ),
        )
    }

    @Test
    fun failedMarkReadWithoutMessageKeepsPreviousError() {
        assertEquals(
            "Could not load updates.",
            CustomerNotificationErrorState.afterMarkReadAttempt(
                previous = "Could not load updates.",
                succeeded = false,
                failureMessage = "  ",
            ),
        )
    }
}
