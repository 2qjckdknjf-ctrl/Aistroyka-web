package ai.aistroyka.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AccountDeletionApiTest {
    @Test
    fun encodesDeleteConfirmationOnly() {
        val json = ApiClient.json.encodeToString(
            AccountDeletionConfirmation.serializer(),
            AccountDeletionConfirmation(),
        )
        assertTrue(json.contains("\"confirm\":\"DELETE\""))
        assertEquals("{\"confirm\":\"DELETE\"}", json)
    }

    @Test
    fun decodesDeletedStatus() {
        val decoded = ApiClient.json.decodeFromString(
            AccountDeletionResponse.serializer(),
            """{"data":{"deleted":true}}""",
        )
        assertTrue(decoded.data.deleted)
    }
}
