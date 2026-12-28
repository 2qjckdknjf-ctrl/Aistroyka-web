package ai.aistroyka.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CustomerActionsLoadStateTest {
    @Test
    fun successfulFetchReplacesListAndClearsError() {
        val result = CustomerActionsLoad.afterFetch(
            previousItems = listOf("old"),
            succeeded = true,
            items = listOf("new"),
            failureMessage = "Could not load actions.",
        )
        assertEquals(listOf("new"), result.items)
        assertNull(result.error)
    }

    @Test
    fun failedFetchKeepsPreviousListAndShowsError() {
        val result = CustomerActionsLoad.afterFetch(
            previousItems = listOf("old"),
            succeeded = false,
            items = emptyList<String>(),
            failureMessage = "Could not load actions.",
        )
        assertEquals(listOf("old"), result.items)
        assertEquals("Could not load actions.", result.error)
    }

    @Test
    fun failedFirstFetchDoesNotLookLikeAnEmptySuccess() {
        val result = CustomerActionsLoad.afterFetch(
            previousItems = emptyList<String>(),
            succeeded = false,
            items = emptyList(),
            failureMessage = "Could not load actions.",
        )
        assertEquals(emptyList<String>(), result.items)
        assertEquals("Could not load actions.", result.error)
    }
}
