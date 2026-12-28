package ai.aistroyka.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CustomerChangeOrdersLoadStateTest {
    @Test
    fun successfulFetchReplacesListAndClearsError() {
        val result = CustomerChangeOrdersLoad.afterFetch(
            previousItems = listOf("old"),
            succeeded = true,
            items = listOf("new"),
            failureMessage = "Could not load change orders.",
        )
        assertEquals(listOf("new"), result.items)
        assertNull(result.error)
    }

    @Test
    fun failedFetchKeepsPreviousListAndShowsError() {
        val result = CustomerChangeOrdersLoad.afterFetch(
            previousItems = listOf("old"),
            succeeded = false,
            items = emptyList<String>(),
            failureMessage = "Could not load change orders.",
        )
        assertEquals(listOf("old"), result.items)
        assertEquals("Could not load change orders.", result.error)
    }

    @Test
    fun failedFirstFetchDoesNotLookLikeAnEmptySuccess() {
        val result = CustomerChangeOrdersLoad.afterFetch(
            previousItems = emptyList<String>(),
            succeeded = false,
            items = emptyList(),
            failureMessage = "Could not load change orders.",
        )
        assertEquals(emptyList<String>(), result.items)
        assertEquals("Could not load change orders.", result.error)
    }
}
